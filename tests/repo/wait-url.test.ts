import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Ledger } from './ledger-contract';
import { sha256 } from './site-contract';

// Contrato de `wait-url.mjs`, fixado aqui: instantes em segundos desde a época e durações em
// segundos; toda função recebe a busca e o relógio. Falhar é rejeitar com o motivo.
interface Deps {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  readonly clock: {
    now(): number;
    sleep(seconds: number): Promise<void>;
  };
}

interface WaitModule {
  /** `max-age` do `Cache-Control` da URL; 600 na falta. */
  readMaxAge(url: string, deps: Deps): Promise<number>;
  /** Até o prazo, 200 com o hash do corpo. */
  waitPublished(target: { url: string; hash: string; timeout: number }, deps: Deps): Promise<void>;
  /** Até o prazo, 404; devolve o instante do primeiro. */
  waitGone(target: { url: string; timeout: number }, deps: Deps): Promise<number>;
  /** Espera até `since + maxAge` (agora e 600 na falta) e confere o 404. */
  settleGone(target: { url: string; since?: number; maxAge?: number }, deps: Deps): Promise<void>;
  /** Até o prazo, corpo igual ao resumo; com `init`, o 404 também passa. */
  waitState(
    target: { url: string; digest: string; init: boolean; timeout: number },
    deps: Deps,
  ): Promise<void>;
  /** O que a raiz responde; o valor vai para o `plan.json`, logo passa por JSON. */
  observeRoot(url: string, deps: Deps): Promise<unknown>;
  assertRootUnchanged(target: { url: string; observed: unknown }, deps: Deps): Promise<void>;
  /** Até o prazo, o `index.html` de cada versão no ar do registro, com o hash dele. */
  waitOnline(
    target: { baseUrl: string; ledger: Ledger; timeout: number },
    deps: Deps,
  ): Promise<void>;
}

async function loadWaitUrl(): Promise<WaitModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/wait-url.mjs');
}

const BASE = 'https://exemplo.invalid/';
const URL_INDEX = `${BASE}hml/v0.1.0-rc.1/index.html`;
const URL_STATE = `${BASE}hml/state.sha256`;
const T0 = 1_000_000;
const TIMEOUT = 720;
/** Folga aceita entre o prazo e a última tentativa: o intervalo entre tentativas não passa disso. */
const SLACK = 60;

type Reply =
  { readonly status: number; readonly body?: string; readonly cacheControl?: string } | Error;

const OK: Reply = { status: 200, body: 'novo' };
const OLD: Reply = { status: 200, body: 'antigo' };
const GONE: Reply = { status: 404, body: 'não encontrado' };
const BROKEN: Reply = { status: 500, body: 'erro' };
const OFFLINE: Reply = new TypeError('fetch failed');

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Servidor e relógio falsos: o tempo só anda quando o módulo dorme. */
function world(respond: (path: string, at: number) => Reply) {
  let time = T0;
  let slept = 0;
  const requests: { path: string; at: number; reply: Reply }[] = [];
  const deps: Deps = {
    clock: {
      now: () => time,
      async sleep(seconds) {
        time += Math.max(0, seconds);
        slept += Math.max(0, seconds);
        await tick();
      },
    },
    async fetch(url) {
      await tick();
      const path = new URL(url).pathname;
      const reply = respond(path, time);
      requests.push({ path, at: time, reply });
      if (reply instanceof Error) throw reply;
      const headers = new Headers();
      if (reply.cacheControl !== undefined) headers.set('cache-control', reply.cacheControl);
      return new Response(reply.body ?? '', { status: reply.status, headers });
    },
  };
  return {
    deps,
    requests,
    elapsed: () => time - T0,
    now: () => time,
    slept: () => slept,
  };
}

/** Responde `before` até o instante `T0 + after` e `then` dali em diante. */
const changing = (before: Reply, after: number, then: Reply) =>
  world((_path, at) => (at < T0 + after ? before : then));

const always = (reply: Reply) => world(() => reply);

/** A falha veio no prazo: nem antes dele, nem muito depois. */
function expectDeadline(elapsed: number): void {
  expect(elapsed).toBeGreaterThanOrEqual(TIMEOUT);
  expect(elapsed).toBeLessThanOrEqual(TIMEOUT + SLACK);
}

describe('conferência da publicação', () => {
  const target = { url: URL_INDEX, hash: sha256('novo'), timeout: TIMEOUT };

  it('CA-006-11: passa com 200 e o hash, e não com outro status e o mesmo corpo', async () => {
    const module = await loadWaitUrl();

    await expect(module.waitPublished(target, always(OK).deps)).resolves.toBeUndefined();
    await expect(
      module.waitPublished(target, always({ status: 404, body: 'novo' }).deps),
    ).rejects.toThrow(/\b404\b/);
  });

  it('CA-006-11: 200 com o hash antigo até o prazo falha', async () => {
    const module = await loadWaitUrl();
    const updated = changing(OLD, TIMEOUT - SLACK, OK);
    await expect(module.waitPublished(target, updated.deps)).resolves.toBeUndefined();

    const stale = always(OLD);

    await expect(module.waitPublished(target, stale.deps)).rejects.toThrow(/hash diferente/);
    expectDeadline(stale.elapsed());
  });
});

describe('conferência da retirada', () => {
  const target = { url: URL_INDEX, timeout: TIMEOUT };
  const notGone = [
    { answer: '200', reply: OLD, motive: /\b200\b/ },
    { answer: '500', reply: BROKEN, motive: /\b500\b/ },
    { answer: 'erro de rede', reply: OFFLINE, motive: /fetch failed/ },
  ];

  it.each(notGone)(
    'CA-006-22: $answer até o prazo não conta como retirada',
    async ({ reply, motive }) => {
      const module = await loadWaitUrl();
      const server = always(reply);

      await expect(module.waitGone(target, server.deps)).rejects.toThrow(motive);
      expectDeadline(server.elapsed());
    },
  );

  it('CA-006-22: devolve o instante do primeiro 404, depois de 200, 500 e erro de rede', async () => {
    const module = await loadWaitUrl();
    const server = world((_path, at) => {
      if (at < T0 + 60) return OLD;
      if (at < T0 + 120) return BROKEN;
      if (at < T0 + 180) return OFFLINE;
      return GONE;
    });

    const since = await module.waitGone(target, server.deps);

    const first = server.requests.find(({ reply }) => reply === GONE);
    expect(first?.at).toBeGreaterThanOrEqual(T0 + 180);
    expect(since).toBe(first?.at);
  });

  /** A conferência do fim aconteceu depois da janela, e a espera não passou muito dela. */
  function expectWindow(server: ReturnType<typeof world>, end: number): void {
    expect(server.now()).toBeGreaterThanOrEqual(end);
    expect(server.now()).toBeLessThanOrEqual(end + SLACK);
    expect(server.requests.at(-1)?.at).toBeGreaterThanOrEqual(end);
  }

  it('CA-006-22: conclui só depois do max-age contado do primeiro 404, conferido de novo', async () => {
    const module = await loadWaitUrl();
    const server = always(GONE);
    const since = T0 - 200;

    await module.settleGone({ url: URL_INDEX, since, maxAge: 300 }, server.deps);

    expectWindow(server, since + 300);
  });

  it.each(notGone)(
    'CA-006-22: $answer na conferência do fim não conclui',
    async ({ reply, motive }) => {
      const module = await loadWaitUrl();
      const server = changing(GONE, 300, reply);

      await expect(
        module.settleGone({ url: URL_INDEX, since: T0, maxAge: 300 }, server.deps),
      ).rejects.toThrow(motive);
      expect(server.now()).toBeGreaterThanOrEqual(T0 + 300);
    },
  );

  it('CA-006-22: sem o instante inicial, a janela conta a partir de agora', async () => {
    const module = await loadWaitUrl();
    const server = always(GONE);

    await module.settleGone({ url: URL_INDEX, maxAge: 300 }, server.deps);

    expectWindow(server, T0 + 300);
  });

  it('CA-006-22: sem o max-age, a janela é de 600 s', async () => {
    const module = await loadWaitUrl();
    const server = always(GONE);

    await module.settleGone({ url: URL_INDEX, since: T0 }, server.deps);

    expectWindow(server, T0 + 600);
  });

  it('CA-006-22: instante já vencido não espera, mas confere o 404', async () => {
    const module = await loadWaitUrl();
    const expired = { url: URL_INDEX, since: T0 - 10_000, maxAge: 600 };
    const server = always(GONE);

    await module.settleGone(expired, server.deps);

    expect(server.slept()).toBe(0);
    expect(server.requests.length).toBeGreaterThanOrEqual(1);
    await expect(module.settleGone(expired, always(OLD).deps)).rejects.toThrow(/\b200\b/);
  });

  it.each([
    { header: 'max-age=300', expected: 300 },
    { header: 'public, max-age=60', expected: 60 },
    { header: 'no-cache', expected: 600 },
    { header: undefined, expected: 600 },
  ])(
    'CA-006-22: a janela lida com Cache-Control $header é $expected s',
    async ({ header, expected }) => {
      const module = await loadWaitUrl();
      const server = always({
        status: 200,
        ...(header === undefined ? {} : { cacheControl: header }),
      });

      await expect(module.readMaxAge(URL_INDEX, server.deps)).resolves.toBe(expected);
      expect(server.requests.map(({ path }) => path)).toEqual([new URL(URL_INDEX).pathname]);
    },
  );
});

describe('estado no ar', () => {
  const digest = sha256('registro');
  const same: Reply = { status: 200, body: digest };
  const other: Reply = { status: 200, body: sha256('outro registro') };
  const state = (init: boolean) => ({ url: URL_STATE, digest, init, timeout: TIMEOUT });

  it.each([{ init: false }, { init: true }])(
    'CA-006-11: resumo igual passa (init: $init)',
    async ({ init }) => {
      const module = await loadWaitUrl();

      await expect(module.waitState(state(init), always(same).deps)).resolves.toBeUndefined();
    },
  );

  it('CA-006-21: resposta antiga que se atualiza dentro do prazo passa', async () => {
    const module = await loadWaitUrl();
    const server = changing(other, TIMEOUT - SLACK, same);

    await expect(module.waitState(state(false), server.deps)).resolves.toBeUndefined();
  });

  it('CA-006-11: 404 passa no início e falha fora dele', async () => {
    const module = await loadWaitUrl();

    await expect(module.waitState(state(true), always(GONE).deps)).resolves.toBeUndefined();
    await expect(module.waitState(state(false), always(GONE).deps)).rejects.toThrow(/\b404\b/);
  });

  it.each([{ init: false }, { init: true }])(
    'CA-006-11: resumo diferente até o prazo falha (init: $init)',
    async ({ init }) => {
      const module = await loadWaitUrl();
      const server = always(other);

      await expect(module.waitState(state(init), server.deps)).rejects.toThrow(/resumo diferente/);
      expectDeadline(server.elapsed());
    },
  );

  it.each([
    { answer: '500', reply: BROKEN, motive: /\b500\b/, init: false },
    { answer: '500', reply: BROKEN, motive: /\b500\b/, init: true },
    { answer: 'erro de rede', reply: OFFLINE, motive: /fetch failed/, init: false },
    { answer: 'erro de rede', reply: OFFLINE, motive: /fetch failed/, init: true },
  ])('CA-006-11: $answer falha com o motivo (init: $init)', async ({ reply, motive, init }) => {
    const module = await loadWaitUrl();

    await expect(module.waitState(state(init), always(reply).deps)).rejects.toThrow(motive);
  });
});

describe('raiz', () => {
  /** Observa com uma resposta e confere com outra; a observação passa por JSON no caminho. */
  async function recheck(before: Reply, after: Reply): Promise<void> {
    const module = await loadWaitUrl();
    const observed: unknown = JSON.parse(
      JSON.stringify(await module.observeRoot(BASE, always(before).deps)),
    );
    await module.assertRootUnchanged({ url: BASE, observed }, always(after).deps);
  }

  it.each([
    { answer: '200 com o mesmo corpo', reply: OK },
    { answer: '404', reply: GONE },
  ])('CA-006-14: $answer antes e depois passa', async ({ reply }) => {
    await expect(recheck(reply, reply)).resolves.toBeUndefined();
  });

  it.each([
    { change: 'outro corpo', before: OK, after: OLD, motive: /hash diferente/ },
    { change: '200 que vira 404', before: OK, after: GONE, motive: /\b404\b/ },
    { change: '404 que vira 200', before: GONE, after: OK, motive: /\b200\b/ },
    { change: '200 que vira 500', before: OK, after: BROKEN, motive: /\b500\b/ },
  ])('CA-006-14: falha com $change', async ({ before, after, motive }) => {
    await expect(recheck(before, before)).resolves.toBeUndefined();

    const changed = recheck(before, after);

    await expect(changed).rejects.toThrow(motive);
    await expect(changed).rejects.toThrow(/raiz/);
  });
});

describe('index.html das versões no ar', () => {
  const [first, second, retired] = ['v0.1.0-rc.1', 'v0.1.0-rc.10', 'v0.2.0-rc.1'] as const;
  const version = (name: string, state: 'online' | 'retired') => ({
    name,
    commit: 'a'.repeat(40),
    state,
    files: { 'index.html': sha256(name), 'assets/app.js': sha256('js') },
  });
  const ledger: Ledger = {
    schema: 1,
    versions: [version(first, 'online'), version(second, 'online'), version(retired, 'retired')],
  };
  const target = { baseUrl: BASE, ledger, timeout: TIMEOUT };

  /** Cada versão no ar serve o próprio `index.html`, salvo as respostas trocadas. */
  function server(replaced: Readonly<Record<string, Reply>> = {}) {
    return world((path) => {
      const name = [first, second].find((each) =>
        [`/hml/${each}/`, `/hml/${each}/index.html`].includes(path),
      );
      if (name === undefined) return GONE;
      return replaced[name] ?? { status: 200, body: name };
    });
  }

  it('CA-006-21: passa quando cada versão no ar responde como no registro', async () => {
    const module = await loadWaitUrl();
    const served = server();

    await expect(module.waitOnline(target, served.deps)).resolves.toBeUndefined();

    const asked = new Set(served.requests.map(({ path }) => path.split('/')[2]));
    expect([...asked].sort()).toEqual([first, second]);
  });

  it.each([
    { name: first, answer: 'diferente', reply: OLD, motive: /hash diferente/ },
    { name: second, answer: 'diferente', reply: OLD, motive: /hash diferente/ },
    { name: first, answer: 'ausente', reply: GONE, motive: /\b404\b/ },
    { name: second, answer: 'ausente', reply: GONE, motive: /\b404\b/ },
  ])('CA-006-23: falha com o index.html de $name $answer', async ({ name, reply, motive }) => {
    const module = await loadWaitUrl();

    const checked = module.waitOnline(target, server({ [name]: reply }).deps);

    await expect(checked).rejects.toThrow(motive);
    await expect(checked).rejects.toThrow(`/hml/${name}/`);
  });

  it('CA-006-21: o prazo é um só para o conjunto das versões no ar', async () => {
    const module = await loadWaitUrl();
    // A primeira passa aos 600 s e a segunda aos 1200: cada uma caberia num prazo próprio.
    const staggered = world((path, at) => {
      const name = path.split('/')[2] ?? '';
      return at < T0 + (name === first ? 600 : 1200) ? OLD : { status: 200, body: name };
    });

    await expect(module.waitOnline(target, staggered.deps)).rejects.toThrow(`/hml/${second}/`);
    expectDeadline(staggered.elapsed());

    // A primeira só passa no fim do prazo: a segunda ainda é conferida.
    const lastMoment = world((path, at) => {
      const name = path.split('/')[2] ?? '';
      return name === first && at < T0 + TIMEOUT ? OLD : { status: 200, body: name };
    });

    await expect(module.waitOnline(target, lastMoment.deps)).resolves.toBeUndefined();
  });
});

describe('limite de tempo por requisição', () => {
  /** Teto do limite de uma requisição, em milissegundos. */
  const REQUEST_LIMIT = SLACK * 1000;
  const NAMES = ['v0.1.0-rc.1', 'v0.1.0-rc.10'];
  const ledger: Ledger = {
    schema: 1,
    versions: NAMES.map((name) => ({
      name,
      commit: 'a'.repeat(40),
      state: 'online',
      files: { 'index.html': sha256('novo') },
    })),
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** O limite é o `AbortSignal.timeout`; com `cut`, ele vence logo, sem esperar o tempo real. */
  function spyLimits({ cut = false } = {}): number[] {
    const limits: number[] = [];
    const real = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((milliseconds) => {
      limits.push(milliseconds);
      if (!cut) return real(milliseconds);
      const controller = new AbortController();
      setImmediate(() => controller.abort(new DOMException('tempo esgotado', 'TimeoutError')));
      return controller.signal;
    });
    return limits;
  }

  it.each<[string, (module: WaitModule, deps: Deps) => Promise<unknown>]>([
    ['readMaxAge', (module, deps) => module.readMaxAge(URL_STATE, deps)],
    [
      'waitPublished',
      (module, deps) =>
        module.waitPublished({ url: URL_INDEX, hash: sha256('novo'), timeout: TIMEOUT }, deps),
    ],
    ['waitGone', (module, deps) => module.waitGone({ url: URL_INDEX, timeout: TIMEOUT }, deps)],
    ['settleGone', (module, deps) => module.settleGone({ url: URL_INDEX }, deps)],
    [
      'waitState',
      (module, deps) =>
        module.waitState({ url: URL_STATE, digest: 'x', init: false, timeout: TIMEOUT }, deps),
    ],
    ['observeRoot', (module, deps) => module.observeRoot(BASE, deps)],
    [
      'assertRootUnchanged',
      async (module, deps) => {
        const observed = await module.observeRoot(BASE, deps);
        await module.assertRootUnchanged({ url: BASE, observed }, deps);
      },
    ],
    [
      'waitOnline',
      (module, deps) => module.waitOnline({ baseUrl: BASE, ledger, timeout: TIMEOUT }, deps),
    ],
  ])('CA-006-11: %s dá a cada requisição um limite de tempo próprio', async (_name, call) => {
    const module = await loadWaitUrl();
    const limits = spyLimits();
    const served = always(OK);
    const signals: unknown[] = [];

    // O desfecho de cada função não importa aqui, só as requisições dela.
    await call(module, {
      ...served.deps,
      fetch(url, init) {
        signals.push(init?.signal);
        return served.deps.fetch(url, init);
      },
    }).catch(() => undefined);

    expect(signals).not.toEqual([]);
    for (const signal of signals) expect(signal).toBeInstanceOf(AbortSignal);
    expect(new Set(signals).size).toBe(signals.length);
    expect(limits.length).toBeGreaterThanOrEqual(signals.length);
    for (const limit of limits) {
      expect(limit).toBeGreaterThan(0);
      expect(limit).toBeLessThanOrEqual(REQUEST_LIMIT);
    }
  });

  it('CA-006-11: a requisição pendurada é cortada, repetida, e a espera vence no prazo', async () => {
    const module = await loadWaitUrl();
    spyLimits({ cut: true });
    const served = always(OK);
    let requests = 0;
    // Nunca responde: só o sinal encerra a requisição. Sem sinal, responde, para o teste acabar.
    const fetch: Deps['fetch'] = (_url, init) => {
      requests += 1;
      const signal = init?.signal;
      if (!signal) return Promise.resolve(new Response('novo'));
      return new Promise((_resolve, reject) => {
        if (signal.aborted) reject(signal.reason);
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
    };

    const waiting = module.waitPublished(
      { url: URL_INDEX, hash: sha256('novo'), timeout: TIMEOUT },
      { ...served.deps, fetch },
    );

    await expect(waiting).rejects.toThrow(URL_INDEX);
    expect(requests).toBeGreaterThan(1);
    expectDeadline(served.elapsed());
  });
});
