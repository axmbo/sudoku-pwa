/**
 * Site de homologação montado (spec 006, T07): duas versões e um build comum, montados pelos
 * scripts reais e servidos localmente. Limites: o jogo não grava nada hoje, então CA-006-15, 33 e
 * 34 passam por ausência de escrita; o CA-006-29 aqui é local, os CA-006-17 e 19 reais são no
 * Android e o cache do CA-006-22 só se confere com tag real.
 */
import { devices, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide, emptyLedger, type Ledger, type Operation } from '../scripts/ci/ledger.mjs';
import { assertIntegrity, buildNextSite, ledgerDigest } from '../scripts/ci/site.mjs';
import { at, cell, notesOf, seriousViolations } from './helpers';
import { NEUTRAL_PATH, startStaticServer, type StaticServer } from './static-server';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIRST = 'v0.1.0-hml.1';
const SECOND = 'v0.1.0-hml.2';
const VERSIONS = [FIRST, SECOND];

interface Site {
  /** Pasta temporária com tudo o que foi montado. */
  readonly work: string;
  readonly common: string;
  /** Raiz do site depois de publicar a primeira, depois a segunda, depois retirar a primeira. */
  readonly onlyFirst: string;
  readonly both: string;
  readonly firstRetired: string;
  /** Caminhos dos arquivos de cada versão, relativos à pasta dela. */
  readonly files: Readonly<Record<string, readonly string[]>>;
}

let site: Site;
let server: StaticServer;

test.beforeAll(async () => {
  test.setTimeout(180_000);
  site = mountSite(mkdtempSync(join(tmpdir(), 'sudoku-hml-')));
  server = await startStaticServer({ principalDir: site.common, siteDir: site.both });
});

test.afterAll(async () => {
  await server?.close();
  if (site) rmSync(site.work, { recursive: true, force: true });
});

test.beforeEach(() => {
  server.deploy(site.both);
});

function build(outDir: string, version?: string): void {
  const env = { ...process.env };
  delete env['HOMOLOG_VERSION'];
  if (version !== undefined) env['HOMOLOG_VERSION'] = version;
  execFileSync(
    process.execPath,
    [
      join(ROOT, 'node_modules/vite/bin/vite.js'),
      'build',
      '--outDir',
      outDir,
      '--emptyOutDir',
      '--logLevel',
      'warn',
    ],
    { cwd: ROOT, env, stdio: 'pipe' },
  );
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((path) => statSync(join(dir, path)).isFile())
    .sort();
}

function apply(ledger: Ledger, operation: Operation): Ledger {
  const decision = decide(ledger, operation);
  if (decision.kind !== 'apply') throw new Error(`operação não aplicada: ${decision.kind}`);
  return decision.next;
}

/** Monta os três builds e compõe o armazenamento como o plano descreve para a publicação. */
function mountSite(work: string): Site {
  const common = join(work, 'common');
  build(common);

  const store = join(work, 'store');
  let ledger = emptyLedger();
  mkdirSync(join(store, 'site', 'hml'), { recursive: true });
  writeFileSync(join(store, 'ledger.json'), JSON.stringify(ledger));
  writeFileSync(join(store, 'site', 'hml', 'state.sha256'), ledgerDigest(ledger));

  const files: Record<string, string[]> = {};
  const publish = (name: string, commit: string, outDir: string): void => {
    const buildDir = join(work, `build-${name}`);
    build(buildDir, name);
    const paths = filesUnder(buildDir);
    files[name] = paths;
    const operation: Operation = {
      kind: 'publish',
      name,
      commit,
      files: Object.fromEntries(
        paths.map((path) => [
          path,
          createHash('sha256')
            .update(readFileSync(join(buildDir, path)))
            .digest('hex'),
        ]),
      ),
    };
    const next = apply(ledger, operation);
    buildNextSite({ storeDir: store, outDir, operation, next, buildDir });

    ledger = next;
    writeFileSync(join(store, 'ledger.json'), JSON.stringify(ledger));
    rmSync(join(store, 'site'), { recursive: true });
    cpSync(outDir, join(store, 'site'), { recursive: true });
    assertIntegrity(store, ledger);
  };

  const onlyFirst = join(work, 'out-1');
  publish(FIRST, 'a'.repeat(40), onlyFirst);
  const both = join(work, 'out-2');
  publish(SECOND, 'b'.repeat(40), both);

  const firstRetired = join(work, 'out-3');
  const retire: Operation = { kind: 'retire', name: FIRST };
  buildNextSite({
    storeDir: store,
    outDir: firstRetired,
    operation: retire,
    next: apply(ledger, retire),
  });

  return { work, common, onlyFirst, both, firstRetired, files };
}

const versionUrl = (version: string): string => `${server.origin}/hml/${version}/`;
const principalUrl = (): string => `${server.origin}/`;

const identification = (page: Page, version: string) =>
  page.getByText(`Homologação: ${version}`, { exact: true });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function open(page: Page, url: string): Promise<void> {
  const response = await page.goto(url);
  expect(response?.status(), url).toBe(200);
  await expect(page.getByRole('gridcell')).toHaveCount(81);
}

/** Uma partida curta, por toque e teclado, que passa por valor, conflito, anotação e histórico. */
async function play(page: Page): Promise<void> {
  await cell(page, 1, 3).tap();
  await button(page, 'Inserir 5').tap();
  await button(page, 'Anotar').tap();
  await cell(page, 1, 4).tap();
  await button(page, 'Inserir 2').tap();
  await button(page, 'Desfazer').tap();
  await button(page, 'Refazer').tap();
  await button(page, 'Anotar').tap();
  await cell(page, 1, 6).tap();
  await page.keyboard.press('8');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('8');

  await expect(cell(page, 1, 3)).toHaveText('5');
  await expect(cell(page, 1, 3)).toHaveClass(/is-conflict/);
  expect(await notesOf(page, 1, 4)).toBe('2');
  await expect(cell(page, 1, 6)).toHaveText('8');
}

interface StorageSnapshot {
  readonly local: Readonly<Record<string, string | null>>;
  readonly session: Readonly<Record<string, string | null>>;
  readonly databases: readonly unknown[];
  readonly caches: readonly unknown[];
  readonly serviceWorkers: readonly string[];
  readonly cookies: readonly unknown[];
}

/** Tudo o que a origem guarda no aparelho, lido de uma página que não é o jogo. */
async function storageSnapshot(page: Page): Promise<StorageSnapshot> {
  await page.goto(server.origin + NEUTRAL_PATH);
  const stored = await page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>): Promise<T> =>
      new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const dump = (storage: Storage): Record<string, string | null> =>
      Object.fromEntries(
        Object.keys(storage)
          .sort()
          .map((key) => [key, storage.getItem(key)]),
      );

    const databases = [];
    const names = (await indexedDB.databases()).map((info) => info.name ?? '').sort();
    for (const name of names) {
      const database = await done(indexedDB.open(name));
      const stores = [];
      for (const store of Array.from(database.objectStoreNames)) {
        const objects = database.transaction(store).objectStore(store);
        const [keys, values] = await Promise.all([
          done(objects.getAllKeys()),
          done(objects.getAll()),
        ]);
        stores.push({ store, keys, values });
      }
      databases.push({ name, version: database.version, stores });
      database.close();
    }

    const cached = [];
    for (const name of (await caches.keys()).sort()) {
      const cache = await caches.open(name);
      const entries = [];
      for (const request of await cache.keys()) {
        entries.push([request.url, await (await cache.match(request))?.text()]);
      }
      cached.push({ name, entries });
    }

    return {
      local: dump(localStorage),
      session: dump(sessionStorage),
      databases,
      caches: cached,
      serviceWorkers: (await navigator.serviceWorker.getRegistrations()).map(
        (registration) => registration.scope,
      ),
    };
  });
  const cookies = (await page.context().cookies()).sort((a, b) => (a.name < b.name ? -1 : 1));
  return { ...stored, cookies };
}

const MECHANISMS = ['local', 'session', 'idb', 'cache', 'cookie'] as const;
const PRINCIPAL = 'principal';

/**
 * Planta dados dos donos pedidos nos cinco armazenamentos e confere que estão lá. Os do principal
 * usam os nomes que o jogo provavelmente usaria (`sudoku:game`, `keyval-store` do idb-keyval).
 */
async function plant(page: Page, owners: readonly string[]): Promise<StorageSnapshot> {
  await page.goto(server.origin + NEUTRAL_PATH);
  await page.evaluate(
    async ({ owners, principal }) => {
      for (const owner of owners) {
        const own = owner !== principal;
        const mark = (mechanism: string): string => `plantado:${mechanism}:${owner}`;
        const key = own ? `sudoku:${owner}:game` : 'sudoku:game';
        localStorage.setItem(key, mark('local'));
        sessionStorage.setItem(key, mark('session'));
        const path = own ? `/hml/${owner}/` : '/';
        const cookie = own ? `sudoku-${owner}` : 'sudoku-game';
        document.cookie = `${cookie}=${mark('cookie')}; path=${path}; max-age=3600`;
        const cache = await caches.open(own ? `sudoku-${owner}` : 'sudoku');
        await cache.put(`${path}index.html`, new Response(mark('cache')));
        await new Promise<void>((resolve, reject) => {
          const request = indexedDB.open(own ? `sudoku-${owner}` : 'keyval-store', 1);
          request.onupgradeneeded = () => request.result.createObjectStore('keyval');
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const database = request.result;
            const transaction = database.transaction('keyval', 'readwrite');
            transaction.objectStore('keyval').put(mark('idb'), 'game');
            transaction.onerror = () => reject(transaction.error);
            transaction.oncomplete = () => {
              database.close();
              resolve();
            };
          };
        });
      }
    },
    { owners: [...owners], principal: PRINCIPAL },
  );
  const snapshot = await storageSnapshot(page);
  const text = JSON.stringify(snapshot);
  for (const owner of owners) {
    for (const mechanism of MECHANISMS) {
      expect(text, 'dado plantado presente').toContain(`plantado:${mechanism}:${owner}`);
    }
  }
  return snapshot;
}

/** Espera uma leitura ou escrita assíncrona que o jogo venha a fazer depois de desenhar. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
}

interface AxNode {
  readonly role: string;
  readonly name: string;
  readonly description: string;
  readonly value: string;
  readonly properties: Readonly<Record<string, unknown>>;
  readonly children: readonly AxNode[];
}

/** Árvore de acessibilidade do Chromium, sem identificadores internos, URL e caixas de layout. */
async function accessibilityTree(page: Page): Promise<AxNode> {
  const session = await page.context().newCDPSession(page);
  const { nodes } = await session.send('Accessibility.getFullAXTree');
  await session.detach();
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const walk = (id: string): AxNode[] => {
    const node = at(byId.get(id));
    const children = (node.childIds ?? []).flatMap(walk);
    if (node.ignored) return children;
    const role = String(node.role?.value ?? '');
    if (role === 'InlineTextBox') return [];
    return [
      {
        role,
        name: String(node.name?.value ?? ''),
        description: String(node.description?.value ?? ''),
        value: String(node.value?.value ?? ''),
        properties: Object.fromEntries(
          (node.properties ?? [])
            .filter((property) => property.name !== 'url')
            .map((property) => [property.name, property.value.value]),
        ),
        children,
      },
    ];
  };
  return at(walk(at(nodes.find((node) => node.parentId === undefined)).nodeId)[0]);
}

/** Confere que a única diferença para o build comum é a identificação, lida como texto simples. */
function expectSameTreeButIdentification(homolog: AxNode, common: AxNode, version: string): void {
  const text = `Homologação: ${version}`;
  expect(JSON.stringify(common)).toContain('Grade de Sudoku');
  expect(JSON.stringify(common)).not.toContain('Homologação');

  const isIdentification = (node: AxNode): boolean => JSON.stringify(node).includes(text);
  // Sem `live` (não é anunciada a cada jogada) nem `focusable`: só texto na leitura.
  expect(homolog.children.filter(isIdentification)).toEqual([
    {
      role: 'banner',
      name: '',
      description: '',
      value: '',
      properties: {},
      children: [
        {
          role: 'StaticText',
          name: text,
          description: '',
          value: '',
          properties: {},
          children: [],
        },
      ],
    },
  ]);
  expect({
    ...homolog,
    children: homolog.children.filter((node) => !isIdentification(node)),
  }).toEqual(common);
}

/** Ordem esperada do Tab na tela inicial: a grade (uma parada) e cada controle. */
const TAB_STOPS = [
  'Linha 1, coluna 1, 5, pista',
  ...Array.from({ length: 9 }, (_, i) => `Inserir ${i + 1}`),
  'Apagar',
  'Anotar desligado',
  'Desfazer',
  'Refazer',
];

interface Stop {
  readonly label: string;
  readonly visibleFocus: boolean;
}

/**
 * Percorre a página só com Tab, uma volta inteira. Foco visível: elemento na tela, em
 * `:focus-visible`, com contorno de ao menos 2 px que nenhum outro tem naquele momento. Na grade o
 * contorno é o da célula selecionada, que não muda ao receber o foco (CA-005-11).
 */
async function tabThrough(page: Page): Promise<{ stops: Stop[]; afterLast: string[] }> {
  const focused = () =>
    page.evaluate(() => {
      const element = document.activeElement;
      if (element === null || element === document.body) return null;
      const outlineOf = (target: Element): string => {
        const style = getComputedStyle(target);
        return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`;
      };
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return {
        label: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
        visibleFocus:
          element.matches(':focus-visible') &&
          style.outlineStyle !== 'none' &&
          parseFloat(style.outlineWidth) >= 2 &&
          box.top >= 0 &&
          box.bottom <= innerHeight &&
          Array.from(document.querySelectorAll('body *')).every(
            (other) => other === element || outlineOf(other) !== outlineOf(element),
          ),
      };
    });

  const stops: Stop[] = [];
  for (let i = 0; i < TAB_STOPS.length; i += 1) {
    await page.keyboard.press('Tab');
    const now = await focused();
    stops.push(now ?? { label: '(fora da página)', visibleFocus: false });
  }
  const afterLast: string[] = [];
  for (let i = 0; i < 2; i += 1) {
    await page.keyboard.press('Tab');
    afterLast.push((await focused())?.label ?? '(fora da página)');
  }
  return { stops, afterLast };
}

/** Avança com Tab até o botão ficar com o foco; falha se não chegar em uma volta. */
async function tabTo(page: Page, name: string): Promise<void> {
  const target = button(page, name);
  for (let i = 0; i <= TAB_STOPS.length + 1; i += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  await expect(target).toBeFocused();
}

const CONTROLS = '[role="gridcell"], button';

/** Células e botões cujo centro, já na tela, está coberto por outro elemento. */
async function coveredControls(page: Page): Promise<string[]> {
  await expect(page.locator(CONTROLS)).toHaveCount(94);
  return page.locator(CONTROLS).evaluateAll((elements) =>
    elements.flatMap((element) => {
      element.scrollIntoView({ block: 'center', inline: 'center' });
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return element.contains(hit)
        ? []
        : [element.getAttribute('aria-label') ?? element.textContent ?? ''];
    }),
  );
}

/** Grade e controles cuja caixa cruza a da identificação na rolagem atual. */
async function overlappingIdentification(page: Page, version: string): Promise<string[]> {
  return identification(page, version).evaluate((own) => {
    const a = own.getBoundingClientRect();
    return Array.from(
      document.querySelectorAll(
        '[role="grid"], [role="gridcell"], button, input, select, a[href], [tabindex]',
      ),
    )
      .filter((element) => {
        const b = element.getBoundingClientRect();
        // Meio pixel de folga: caixas encostadas não se sobrepõem.
        return (
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5
        );
      })
      .map((element) => element.getAttribute('aria-label') ?? element.textContent ?? '');
  });
}

/** Cópia de `TEXT_200` de `a11y.spec.ts` (importar um spec registraria os testes dele). */
const TEXT_200 = (): void => {
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.style.setProperty('font-size', '200%');
  });
};

interface Violation {
  readonly directive: string;
  readonly blocked: string;
}

/** Escuta `securitypolicyviolation` em toda página do contexto, desde antes da carga. */
async function listenToCspViolations(context: BrowserContext): Promise<Violation[]> {
  const violations: Violation[] = [];
  await context.exposeBinding('reportCspViolation', (_source, violation: Violation) => {
    violations.push(violation);
  });
  await context.addInitScript(() => {
    document.addEventListener(
      'securitypolicyviolation',
      (event) => {
        const { reportCspViolation } = window as unknown as {
          reportCspViolation: (violation: { directive: string; blocked: string }) => void;
        };
        reportCspViolation({ directive: event.effectiveDirective, blocked: event.blockedURI });
      },
      true,
    );
  });
  return violations;
}

for (const version of VERSIONS) {
  test(`CA-006-33: ${version} abre pela primeira vez, com dados plantados, como num contexto limpo`, async ({
    page,
    browser,
  }) => {
    const others = [PRINCIPAL, ...VERSIONS.filter((other) => other !== version)];
    const firstOpen = async (target: Page) => {
      const requests: string[] = [];
      target.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
      await open(target, versionUrl(version));
      await expect(identification(target, version)).toBeVisible();
      await settle(target);
      return {
        html: await target.evaluate(() => document.documentElement.outerHTML),
        title: await target.title(),
        tree: await accessibilityTree(target),
        screen: (await target.screenshot({ fullPage: true, animations: 'disabled' })).toString(
          'base64',
        ),
        requests: requests.sort(),
      };
    };

    await plant(page, others);
    const planted = await firstOpen(page);

    const cleanContext = await browser.newContext(devices['Pixel 7']);
    const clean = await firstOpen(await cleanContext.newPage());
    await cleanContext.close();

    expect(planted).toEqual(clean);
  });
}

test('CA-006-15, CA-006-34: jogar nas duas versões não altera os dados plantados do principal nem das versões', async ({
  page,
}) => {
  const before = await plant(page, [PRINCIPAL, ...VERSIONS]);

  for (const version of VERSIONS) {
    await open(page, versionUrl(version));
    await play(page);
    await page.reload();
    await play(page);
    await settle(page);
  }

  // Igualdade total: hoje o jogo não grava nada, nem os dados da própria versão.
  expect(await storageSnapshot(page)).toEqual(before);
});

test('CA-006-16: abrir e jogar só pede arquivos da versão, não grava nada e não viola a CSP', async ({
  page,
  context,
}) => {
  const violations = await listenToCspViolations(context);
  // Nada sai da máquina, nem quando o teste falha.
  await context.route(
    (url) => url.origin !== server.origin,
    (route) => route.abort(),
  );
  const requests: { version: string; method: string; url: string; body: string | null }[] = [];
  const sockets: string[] = [];
  let current = '';
  context.on('request', (request) => {
    if (new URL(request.url()).pathname === NEUTRAL_PATH) return;
    requests.push({
      version: current,
      method: request.method(),
      url: request.url(),
      body: request.postData(),
    });
  });
  page.on('websocket', (socket) => sockets.push(socket.url()));

  for (const version of VERSIONS) {
    current = version;
    await open(page, versionUrl(version));
    await play(page);
    await page.reload();
    await play(page);
    await settle(page);
  }

  expect(violations).toEqual([]);

  for (const version of VERSIONS) {
    const own = requests.filter((request) => request.version === version);
    expect(own.some((request) => request.url.endsWith('.js'))).toBe(true);
    expect(own.some((request) => request.url.endsWith('.css'))).toBe(true);
  }
  const unexpected = requests.filter(({ version, method, url, body }) => {
    const allowed = ['', ...at(site.files[version])].map((path) => versionUrl(version) + path);
    return method !== 'GET' || body !== null || !allowed.includes(url);
  });
  expect(unexpected).toEqual([]);
  expect(sockets).toEqual([]);

  expect(await storageSnapshot(page)).toEqual({
    local: {},
    session: {},
    databases: [],
    caches: [],
    serviceWorkers: [],
    cookies: [],
  });

  // Controle positivo: sem ele, uma escuta que não ouve nada passaria.
  await open(page, versionUrl(FIRST));
  expect(violations).toEqual([]);
  await page.evaluate(() => {
    const image = document.createElement('img');
    image.src = 'https://terceiro.invalid/pixel.png';
    document.body.append(image);
  });
  await expect
    .poll(() => violations)
    .toEqual([{ directive: 'img-src', blocked: 'https://terceiro.invalid/pixel.png' }]);
});

test('CA-006-17: por toque, cada célula escolhida e cada controle respondem na versão publicada', async ({
  page,
}) => {
  await open(page, versionUrl(FIRST));
  await expect(identification(page, FIRST)).toBeVisible();

  await cell(page, 1, 3).tap();
  await expect(cell(page, 1, 3)).toHaveAttribute('tabindex', '0');
  for (let digit = 1; digit <= 9; digit += 1) {
    await button(page, `Inserir ${digit}`).tap();
    await expect(cell(page, 1, 3)).toHaveText(String(digit));
  }
  await button(page, 'Apagar').tap();
  await expect(cell(page, 1, 3)).toHaveText('');

  await button(page, 'Anotar').tap();
  await expect(button(page, 'Anotar')).toHaveAttribute('aria-pressed', 'true');
  await cell(page, 9, 1).tap();
  await button(page, 'Inserir 3').tap();
  await expect.poll(() => notesOf(page, 9, 1)).toBe('3');
  await button(page, 'Desfazer').tap();
  await expect.poll(() => notesOf(page, 9, 1)).toBe('');
  await button(page, 'Refazer').tap();
  await expect.poll(() => notesOf(page, 9, 1)).toBe('3');
});

test('CA-006-18, CA-006-32: só com teclado se chega à grade e aos controles e se joga, com foco visível e sem parada na identificação', async ({
  page,
  context,
}) => {
  const common = await context.newPage();
  await open(common, principalUrl());
  const commonWalk = await tabThrough(common);
  await common.close();

  await open(page, versionUrl(FIRST));
  await expect(identification(page, FIRST)).toBeVisible();
  const walk = await tabThrough(page);

  expect(walk.stops).toEqual(TAB_STOPS.map((label) => ({ label, visibleFocus: true })));
  expect(walk.afterLast, 'o foco sai do último controle e volta à grade').toContain(TAB_STOPS[0]);
  expect(walk).toEqual(commonWalk);

  await open(page, versionUrl(FIRST));
  await page.keyboard.press('Tab');
  await expect(cell(page, 1, 1)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('4');
  await expect(cell(page, 1, 3)).toHaveText('4');
  await tabTo(page, 'Inserir 6');
  await page.keyboard.press('Enter');
  await expect(cell(page, 1, 3)).toHaveText('6');
  await tabTo(page, 'Apagar');
  await page.keyboard.press('Space');
  await expect(cell(page, 1, 3)).toHaveText('');
  await tabTo(page, 'Anotar');
  await page.keyboard.press('Enter');
  await expect(button(page, 'Anotar')).toHaveAttribute('aria-pressed', 'true');
  await tabTo(page, 'Desfazer');
  await page.keyboard.press('Enter');
  await expect(cell(page, 1, 3)).toHaveText('6');
  await tabTo(page, 'Refazer');
  await page.keyboard.press('Enter');
  await expect(cell(page, 1, 3)).toHaveText('');
  // De volta à grade, de trás para a frente, até a célula onde o jogo estava.
  await tabTo(page, 'Refazer');
  for (let i = 0; i < TAB_STOPS.length - 1; i += 1) await page.keyboard.press('Shift+Tab');
  await expect(cell(page, 1, 3)).toBeFocused();
});

test('CA-006-19, CA-006-32: a árvore acessível é a do build comum mais a identificação, sem violação séria', async ({
  page,
  context,
}) => {
  const common = await context.newPage();
  await open(common, principalUrl());
  await open(page, versionUrl(FIRST));
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await expect(common.locator('html')).toHaveAttribute('lang', 'pt-BR');

  expectSameTreeButIdentification(
    await accessibilityTree(page),
    await accessibilityTree(common),
    FIRST,
  );
  expect(await seriousViolations(page)).toEqual([]);

  await identification(page, FIRST).evaluate((element) => {
    new MutationObserver(() => {
      element.setAttribute('data-changed', 'true');
    }).observe(element, { childList: true, characterData: true, subtree: true });
  });
  // Os mesmos passos nas duas páginas: estados e anúncios também têm de coincidir.
  await common.bringToFront();
  await play(common);
  const commonPlayed = await accessibilityTree(common);
  await page.bringToFront();
  await play(page);
  const homologPlayed = await accessibilityTree(page);
  await expect(page.getByRole('status')).not.toHaveText('');
  expectSameTreeButIdentification(homologPlayed, commonPlayed, FIRST);
  await expect(identification(page, FIRST)).not.toHaveAttribute('data-changed', 'true');

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    expect(await seriousViolations(page), colorScheme).toEqual([]);
  }
});

test('CA-006-20: cada versão abre na própria pasta com o próprio nome, e a anterior mantém o endereço', async ({
  page,
  request,
}) => {
  server.deploy(site.onlyFirst);
  await open(page, versionUrl(FIRST));
  await expect(identification(page, FIRST)).toBeVisible();
  // Fora do navegador: o 404 não fica no cache dele.
  expect((await request.get(versionUrl(SECOND))).status()).toBe(404);

  server.deploy(site.both);
  expect(versionUrl(SECOND)).not.toBe(versionUrl(FIRST));
  for (const [version, other] of [
    [FIRST, SECOND],
    [SECOND, FIRST],
  ] as const) {
    await open(page, versionUrl(version));
    await expect(identification(page, version)).toBeVisible();
    await expect(page.locator('body')).not.toContainText(other);
  }
  // Sem a barra final, o endereço leva à mesma pasta.
  await open(page, versionUrl(FIRST).slice(0, -1));
  await expect(identification(page, FIRST)).toBeVisible();
});

test('CA-006-22: retirada a versão, recarregar dá 404 e a outra continua no ar', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await open(page, versionUrl(FIRST));
  await open(other, versionUrl(SECOND));
  expect(existsSync(join(site.both, 'hml', FIRST, 'index.html'))).toBe(true);

  server.deploy(site.firstRetired);

  const reloaded = await page.reload();
  expect(reloaded?.status()).toBe(404);
  await expect(page.getByRole('gridcell')).toHaveCount(0);
  await expect(identification(page, FIRST)).toHaveCount(0);
  for (const path of at(site.files[FIRST])) {
    const response = await context.request.get(versionUrl(FIRST) + path);
    expect(response.status(), path).toBe(404);
  }
  expect(existsSync(join(site.firstRetired, 'hml', FIRST))).toBe(false);

  expect((await other.reload())?.status()).toBe(200);
  await expect(identification(other, SECOND)).toBeVisible();
  await play(other);
});

test('CA-006-29, CA-006-30: a versão abre direto no jogo, sem tela de acesso, e pede para não ser listada', async ({
  page,
  request,
}) => {
  for (const version of VERSIONS) {
    // O HTML como o buscador o recebe, antes de qualquer script.
    const raw = await request.get(versionUrl(version), { maxRedirects: 0 });
    expect(raw.status()).toBe(200);
    expect(raw.headers()['www-authenticate']).toBeUndefined();
    expect(await raw.text()).toMatch(/<meta name="robots" content="noindex, nofollow">/);

    await open(page, versionUrl(version));
    expect(page.url()).toBe(versionUrl(version));
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('input, form, dialog, [role="dialog"], [aria-modal]')).toHaveCount(0);
    expect(await coveredControls(page)).toEqual([]);

    await open(page, versionUrl(version));
    await page.keyboard.press('Tab');
    await expect(cell(page, 1, 1)).toBeFocused();
    await play(page);
  }
});

for (const text200 of [false, true]) {
  const size = text200 ? 'com texto a 200%' : 'com texto normal';
  test(`CA-006-31: em 320 px ${size}, a identificação aparece sem rolar e não cobre grade nem controles`, async ({
    page,
  }) => {
    if (text200) await page.addInitScript(TEXT_200);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const version of VERSIONS) {
      await open(page, versionUrl(version));
      const fontSize = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).fontSize),
      );
      expect(fontSize).toBe(text200 ? 32 : 16);

      const own = identification(page, version);
      await expect(own).toBeVisible();
      await expect(own).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
      const shown = await own.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(element);
        return {
          clipped:
            element.scrollWidth > element.clientWidth ||
            element.scrollHeight > element.clientHeight,
          withinWidth: box.left >= 0 && box.right <= innerWidth,
          // Nada por cima do texto, linha a linha.
          uncovered: Array.from(range.getClientRects()).every((line) =>
            element.contains(
              document.elementFromPoint(line.x + line.width / 2, line.y + line.height / 2),
            ),
          ),
        };
      });
      expect(shown).toEqual({ clipped: false, withinWidth: true, uncovered: true });

      await expect(page.locator(CONTROLS)).toHaveCount(94);
      expect(await overlappingIdentification(page, version)).toEqual([]);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      expect(await overlappingIdentification(page, version)).toEqual([]);
      expect(await coveredControls(page)).toEqual([]);
    }
  });
}
