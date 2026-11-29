import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Ledger, Operation } from './ledger-contract';
import {
  assemble,
  buildOf,
  emptyStore,
  hashesOf,
  loadSite,
  nextLedger,
  publication,
  readTree,
  removeTempDirs,
  snapshot,
  tempDir,
  writeTree,
  type Published,
  type SiteModule,
  type Tree,
} from './site-contract';

// Um nome é prefixo do outro.
const A = 'v0.1.0-rc.1';
const B = 'v0.1.0-rc.10';
const RETIRED = 'v0.2.0-rc.1';
const UNLISTED = 'v9.9.9-rc.1';
const COMMIT_A = 'a'.repeat(40);
const COMMIT_B = 'b'.repeat(40);
const CHILD_TIMEOUT = 10_000;
const FIFO_TEST_TIMEOUT = 30_000;

afterEach(removeTempDirs);

async function publish(
  site: SiteModule,
  current: Published,
  name: string,
  commit: string,
  build: Tree,
): Promise<Published> {
  const operation = publication(name, commit, build);
  return assemble(site, current, operation, await nextLedger(current.ledger, operation), build);
}

async function retire(site: SiteModule, current: Published, name: string): Promise<Published> {
  const operation: Operation = { kind: 'retire', name };
  return assemble(site, current, operation, await nextLedger(current.ledger, operation));
}

function version(published: Published, name: string): Tree {
  return readTree(join(published.out, 'hml', name));
}

/** A mensagem com que a chamada lançou; terminar sem lançar falha o teste. */
function refusal(action: () => void): string {
  try {
    action();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error('esperava uma recusa, mas a chamada terminou');
}

interface Fixture {
  readonly store: string;
  /** Fora do armazenamento: destino dos links simbólicos. */
  readonly outside: string;
  readonly ledger: Ledger;
}

/** Armazenamento aceito, montado à mão: duas versões no ar e uma retirada, sem pasta. */
function acceptedStore(site: SiteModule): Fixture {
  const dir = tempDir();
  const store = join(dir, 'store');
  const outside = join(dir, 'outside');
  const ledger: Ledger = {
    schema: 1,
    versions: [
      { name: A, commit: COMMIT_A, state: 'online', files: hashesOf(buildOf('um')) },
      { name: B, commit: COMMIT_B, state: 'online', files: hashesOf(buildOf('dois')) },
      { name: RETIRED, commit: COMMIT_A, state: 'retired', files: hashesOf(buildOf('retirada')) },
    ],
  };
  writeTree(outside, {});
  writeTree(join(store, 'site', 'hml', A), buildOf('um'));
  writeTree(join(store, 'site', 'hml', B), buildOf('dois'));
  writeTree(store, {
    'ledger.json': JSON.stringify(ledger),
    'site/hml/state.sha256': site.ledgerDigest(ledger),
  });
  return { store, outside, ledger };
}

/** Move a entrada para `outside` e deixa no lugar um link simbólico: os bytes são os mesmos. */
function replaceWithLink(path: string, outside: string): void {
  const target = join(outside, basename(path));
  renameSync(path, target);
  symlinkSync(target, path);
}

function replaceWithFifo(path: string): void {
  rmSync(path);
  const made = spawnSync('mkfifo', [path], { encoding: 'utf8' });
  expect(made.status).toBe(0);
}

// Ler um FIFO sem escritor bloqueia a thread, e o limite do Vitest não interrompe código síncrono:
// a chamada roda em outro processo, com limite próprio.
const CHILD = `
const [url, name, args] = process.argv.slice(1);
try {
  const site = await import(url);
  site[name](...JSON.parse(args));
} catch (error) {
  process.stderr.write(String(error?.message ?? error));
  process.exit(3);
}
`;
const SITE_URL = new URL('../../scripts/ci/site.mjs', import.meta.url).href;

function callInChild(name: 'assertIntegrity' | 'buildNextSite', args: readonly unknown[]) {
  const child = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', CHILD, '--', SITE_URL, name, JSON.stringify(args)],
    { encoding: 'utf8', timeout: CHILD_TIMEOUT, killSignal: 'SIGKILL' },
  );
  return { status: child.status, stderr: child.stderr };
}

describe('montagem do site', () => {
  it('CA-006-14: publicar e retirar não criam nem alteram nada fora de hml/', async () => {
    const site = await loadSite();
    const empty = emptyStore(site);
    const first = await publish(site, empty, A, COMMIT_A, buildOf('um'));

    const publishB = publication(B, COMMIT_B, buildOf('dois'));
    const retireA: Operation = { kind: 'retire', name: A };
    for (const operation of [publishB, retireA]) {
      const dir = tempDir();
      const buildDir = join(dir, 'build');
      writeTree(buildDir, buildOf('dois'));
      writeTree(join(dir, 'vizinho'), { 'index.html': 'principal' });
      const around = snapshot(dir);
      const storeBefore = snapshot(first.store);

      site.buildNextSite({
        storeDir: first.store,
        outDir: join(dir, 'out'),
        operation,
        next: await nextLedger(first.ledger, operation),
        ...(operation.kind === 'publish' ? { buildDir } : {}),
      });

      expect(readdirSync(join(dir, 'out'))).toEqual(['hml']);
      const outside = Object.fromEntries(
        Object.entries(snapshot(dir)).filter(([path]) => !path.startsWith('out/')),
      );
      expect(outside).toEqual(around);
      expect(snapshot(first.store)).toEqual(storeBefore);
    }
  });

  it('CA-006-20: cada versão publicada ganha pasta própria, e a anterior mantém a sua', async () => {
    const site = await loadSite();

    const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
    expect(version(first, A)).toEqual(buildOf('um'));

    const second = await publish(site, first, B, COMMIT_B, buildOf('dois'));
    expect(readdirSync(join(second.out, 'hml')).sort()).toEqual([A, B, 'state.sha256'].sort());
    expect(version(second, A)).toEqual(buildOf('um'));
    expect(version(second, B)).toEqual(buildOf('dois'));
  });

  it('CA-006-21: a versão no ar fica idêntica depois de publicar outra e de retirá-la', async () => {
    const site = await loadSite();
    const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
    const second = await publish(site, first, B, COMMIT_B, buildOf('dois'));
    expect(version(second, A)).toEqual(buildOf('um'));

    const third = await retire(site, second, B);

    expect(version(third, A)).toEqual(buildOf('um'));
  });

  it('CA-006-23: retirar uma versão não muda a outra', async () => {
    const site = await loadSite();
    const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
    const second = await publish(site, first, B, COMMIT_B, buildOf('dois'));

    const third = await retire(site, second, A);

    expect(version(third, B)).toEqual(buildOf('dois'));
  });

  it('CA-006-22: a retirada remove a pasta da versão', async () => {
    const site = await loadSite();
    const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
    const second = await publish(site, first, B, COMMIT_B, buildOf('dois'));
    expect(existsSync(join(second.out, 'hml', A))).toBe(true);

    const third = await retire(site, second, A);

    expect(readdirSync(join(third.out, 'hml')).sort()).toEqual([B, 'state.sha256'].sort());
  });

  it('CA-006-22: grava o resumo do registro, e o site não fica vazio sem versões', async () => {
    const site = await loadSite();
    const digestIn = (published: Published) =>
      readFileSync(join(published.out, 'hml', 'state.sha256'), 'utf8');

    const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
    expect(digestIn(first)).toBe(site.ledgerDigest(first.ledger));
    const second = await publish(site, first, B, COMMIT_B, buildOf('dois'));
    expect(digestIn(second)).toBe(site.ledgerDigest(second.ledger));
    const third = await retire(site, second, A);
    expect(digestIn(third)).toBe(site.ledgerDigest(third.ledger));
    const last = await retire(site, third, B);

    expect(readTree(last.out)).toEqual({ 'hml/state.sha256': site.ledgerDigest(last.ledger) });
  });

  it.each([
    { place: 'no build de entrada', of: 'build' },
    { place: 'numa versão que continua no ar', of: 'store' },
  ])(
    'CA-006-11: erro de leitura $place lança o motivo, sem saída nem mudança no armazenamento',
    async ({ of }) => {
      const site = await loadSite();
      const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
      const dir = tempDir();
      const buildDir = join(dir, 'build');
      writeTree(buildDir, buildOf('dois'));
      const operation = publication(B, COMMIT_B, buildOf('dois'));
      const input = {
        storeDir: first.store,
        operation,
        next: await nextLedger(first.ledger, operation),
        buildDir,
      };
      expect(() => site.buildNextSite({ ...input, outDir: join(dir, 'aceita') })).not.toThrow();
      const storeBefore = snapshot(first.store);
      const unreadable = join(
        of === 'build' ? buildDir : join(first.store, 'site', 'hml', A),
        'assets/app.css',
      );

      chmodSync(unreadable, 0o000);
      try {
        // Como root a permissão não vale, e a fixture não provaria nada.
        expect(() => readFileSync(unreadable)).toThrow(/EACCES/);
        const message = refusal(() => site.buildNextSite({ ...input, outDir: join(dir, 'out') }));
        expect(message).toMatch(/EACCES/);
        expect(existsSync(join(dir, 'out'))).toBe(false);
      } finally {
        chmodSync(unreadable, 0o644);
      }
      expect(snapshot(first.store)).toEqual(storeBefore);
    },
  );
});

describe('resumo do registro', () => {
  const files = { 'index.html': '1'.repeat(64), 'assets/app.js': '2'.repeat(64) };
  const entry = { name: A, commit: COMMIT_A, state: 'online' as const, files };
  const ledger: Ledger = { schema: 1, versions: [entry] };

  it('CA-006-11: é o mesmo para registros iguais com outra ordem de chaves', async () => {
    const site = await loadSite();
    const reordered: Ledger = {
      versions: [
        {
          files: { 'assets/app.js': '2'.repeat(64), 'index.html': '1'.repeat(64) },
          state: 'online',
          commit: COMMIT_A,
          name: A,
        },
      ],
      schema: 1,
    };

    expect(site.ledgerDigest(ledger)).toMatch(/^[0-9a-f]{64}$/);
    expect(site.ledgerDigest(reordered)).toBe(site.ledgerDigest(ledger));
  });

  it.each([
    { change: 'o estado', changed: { ...entry, state: 'retired' as const } },
    { change: 'o commit', changed: { ...entry, commit: COMMIT_B } },
    {
      change: 'o hash de um arquivo',
      changed: { ...entry, files: { ...files, 'assets/app.js': '3'.repeat(64) } },
    },
  ])('CA-006-11: muda quando muda $change', async ({ changed }) => {
    const site = await loadSite();

    expect(site.ledgerDigest({ schema: 1, versions: [changed] })).not.toBe(
      site.ledgerDigest(ledger),
    );
  });
});

describe('integridade do armazenamento', () => {
  it('CA-006-11: aceita o armazenamento vazio com o resumo do registro vazio', async () => {
    const site = await loadSite();
    const { store, ledger } = emptyStore(site);

    expect(() => site.assertIntegrity(store, ledger)).not.toThrow();
  });

  it.each([
    { defect: 'arquivo na raiz do armazenamento', path: 'CNAME', named: 'CNAME' },
    { defect: 'arquivo na raiz do site', path: 'site/index.html', named: 'index.html' },
    { defect: 'pasta do site fora de hml/', path: 'site/outra/x.txt', named: 'outra' },
  ])('CA-006-14: recusa $defect', async ({ path, named }) => {
    const site = await loadSite();
    const { store, ledger } = acceptedStore(site);
    expect(() => site.assertIntegrity(store, ledger)).not.toThrow();

    writeTree(store, { [path]: 'principal' });

    const message = refusal(() => site.assertIntegrity(store, ledger));
    expect(message).toMatch(/fora de hml/);
    expect(message).toContain(named);
  });

  const hml = (store: string, ...path: string[]) => join(store, 'site', 'hml', ...path);

  it.each<{ defect: string; motive: RegExp; named: string; damage: (f: Fixture) => void }>([
    {
      defect: 'arquivo alterado, do mesmo tamanho',
      motive: /alterado/,
      named: 'app.js',
      damage: ({ store }) =>
        writeFileSync(hml(store, B, 'assets', 'app.js'), buildOf('sido')['assets/app.js'] ?? ''),
    },
    {
      defect: 'arquivo faltando',
      motive: /faltando/,
      named: 'app.css',
      damage: ({ store }) => rmSync(hml(store, B, 'assets', 'app.css')),
    },
    {
      defect: 'arquivo sobrando numa versão',
      motive: /sobrando/,
      named: 'extra.js',
      damage: ({ store }) => writeFileSync(hml(store, B, 'assets', 'extra.js'), 'extra'),
    },
    {
      defect: 'arquivo solto em hml/',
      motive: /sobrando/,
      named: 'solto.txt',
      damage: ({ store }) => writeFileSync(hml(store, 'solto.txt'), 'solto'),
    },
    {
      defect: 'pasta de versão não listada',
      motive: /sobrando/,
      named: UNLISTED,
      damage: ({ store }) => writeTree(hml(store, UNLISTED), buildOf('um')),
    },
    {
      defect: 'pasta de versão retirada, com os bytes do registro',
      motive: /sobrando/,
      named: RETIRED,
      damage: ({ store }) => writeTree(hml(store, RETIRED), buildOf('retirada')),
    },
    {
      defect: 'versão no ar sem a pasta',
      motive: /faltando/,
      named: B,
      damage: ({ store }) => rmSync(hml(store, B), { recursive: true }),
    },
    {
      defect: 'state.sha256 ausente',
      motive: /faltando/,
      named: 'state.sha256',
      damage: ({ store }) => rmSync(hml(store, 'state.sha256')),
    },
    {
      defect: 'state.sha256 diferente do registro',
      motive: /alterado/,
      named: 'state.sha256',
      damage: ({ store }) => writeFileSync(hml(store, 'state.sha256'), '0'.repeat(64)),
    },
    {
      defect: 'arquivo trocado por link para os mesmos bytes',
      motive: /link simbólico/,
      named: 'app.js',
      damage: ({ store, outside }) => replaceWithLink(hml(store, B, 'assets', 'app.js'), outside),
    },
    {
      defect: 'pasta de versão trocada por link para o mesmo conteúdo',
      motive: /link simbólico/,
      named: B,
      damage: ({ store, outside }) => replaceWithLink(hml(store, B), outside),
    },
    {
      defect: 'state.sha256 trocado por link para os mesmos bytes',
      motive: /link simbólico/,
      named: 'state.sha256',
      damage: ({ store, outside }) => replaceWithLink(hml(store, 'state.sha256'), outside),
    },
  ])('CA-006-11: recusa $defect', async ({ motive, named, damage }) => {
    const site = await loadSite();
    const fixture = acceptedStore(site);
    expect(() => site.assertIntegrity(fixture.store, fixture.ledger)).not.toThrow();

    damage(fixture);

    const message = refusal(() => site.assertIntegrity(fixture.store, fixture.ledger));
    expect(message).toMatch(motive);
    expect(message).toContain(named);
  });

  it.each([
    { entry: 'arquivo de uma versão', path: [B, 'assets', 'app.js'] },
    { entry: 'state.sha256', path: ['state.sha256'] },
  ])(
    'CA-006-11: recusa FIFO no lugar de $entry, sem bloquear',
    async ({ path }) => {
      const site = await loadSite();
      const { store, ledger } = acceptedStore(site);
      expect(callInChild('assertIntegrity', [store, ledger])).toEqual({ status: 0, stderr: '' });

      replaceWithFifo(hml(store, ...path));

      const refused = callInChild('assertIntegrity', [store, ledger]);
      expect(refused.status).toBe(3);
      expect(refused.stderr).toMatch(/não regular/);
      expect(refused.stderr).toContain(path.at(-1));
    },
    FIFO_TEST_TIMEOUT,
  );
});

describe('entradas não regulares no build', () => {
  /** Uma publicação aceita, já montada uma vez para provar que o build limpo passa. */
  async function acceptedBuild() {
    const site = await loadSite();
    const { store, ledger } = emptyStore(site);
    const dir = tempDir();
    const buildDir = join(dir, 'build');
    const outside = join(dir, 'outside');
    writeTree(buildDir, buildOf('um'));
    writeTree(outside, {});
    const operation = publication(A, COMMIT_A, buildOf('um'));
    const input = {
      storeDir: store,
      operation,
      next: await nextLedger(ledger, operation),
      buildDir,
    };
    return { site, input, dir, buildDir, outside };
  }

  it.each([
    { entry: 'um arquivo', path: 'assets/app.js', named: 'app.js' },
    { entry: 'uma pasta', path: 'assets', named: 'assets' },
  ])(
    'CA-006-11: recusa link no lugar de $entry do build, com o mesmo conteúdo',
    async ({ path, named }) => {
      const { site, input, dir, buildDir, outside } = await acceptedBuild();
      site.buildNextSite({ ...input, outDir: join(dir, 'aceita') });
      expect(readTree(join(dir, 'aceita', 'hml', A))).toEqual(buildOf('um'));

      replaceWithLink(join(buildDir, path), outside);

      const message = refusal(() => site.buildNextSite({ ...input, outDir: join(dir, 'out') }));
      expect(message).toMatch(/link simbólico/);
      expect(message).toContain(named);
      expect(existsSync(join(dir, 'out'))).toBe(false);
    },
  );

  it(
    'CA-006-11: recusa FIFO no build de entrada, sem bloquear',
    async () => {
      const { input, dir, buildDir } = await acceptedBuild();
      expect(callInChild('buildNextSite', [{ ...input, outDir: join(dir, 'aceita') }])).toEqual({
        status: 0,
        stderr: '',
      });

      replaceWithFifo(join(buildDir, 'assets', 'app.js'));

      const refused = callInChild('buildNextSite', [{ ...input, outDir: join(dir, 'out') }]);
      expect(refused.status).toBe(3);
      expect(refused.stderr).toMatch(/não regular/);
      expect(refused.stderr).toContain('app.js');
      expect(existsSync(join(dir, 'out'))).toBe(false);
    },
    FIFO_TEST_TIMEOUT,
  );
});

describe('conferência do build contra a operação', () => {
  it.each<{ defect: string; motive: RegExp; path: string; damage: (file: string) => void }>([
    {
      defect: 'arquivo alterado, do mesmo tamanho',
      motive: /alterado/,
      path: 'assets/app.js',
      damage: (file) => writeFileSync(file, buildOf('sido')['assets/app.js'] ?? ''),
    },
    {
      defect: 'arquivo faltando',
      motive: /faltando/,
      path: 'assets/app.css',
      damage: (file) => rmSync(file),
    },
    {
      defect: 'arquivo sobrando',
      motive: /sobrando/,
      path: 'assets/extra.js',
      damage: (file) => writeFileSync(file, 'extra'),
    },
  ])('CA-006-11: na publicação, recusa build com $defect', async ({ motive, path, damage }) => {
    const site = await loadSite();
    const first = await publish(site, emptyStore(site), A, COMMIT_A, buildOf('um'));
    const dir = tempDir();
    const buildDir = join(dir, 'build');
    writeTree(buildDir, buildOf('dois'));
    const operation = publication(B, COMMIT_B, buildOf('dois'));
    const input = {
      storeDir: first.store,
      operation,
      next: await nextLedger(first.ledger, operation),
      buildDir,
    };
    site.buildNextSite({ ...input, outDir: join(dir, 'aceita') });
    expect(readTree(join(dir, 'aceita', 'hml', B))).toEqual(buildOf('dois'));
    const storeBefore = snapshot(first.store);

    damage(join(buildDir, path));

    const message = refusal(() => site.buildNextSite({ ...input, outDir: join(dir, 'out') }));
    expect(message).toMatch(motive);
    expect(message).toContain(path);
    expect(existsSync(join(dir, 'out'))).toBe(false);
    expect(snapshot(first.store)).toEqual(storeBefore);
  });
});
