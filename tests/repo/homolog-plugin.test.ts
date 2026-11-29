// @vitest-environment jsdom
// jsdom só pelo DOMParser que lê o HTML gerado; o build roda em processo separado.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

// Com o ambiente jsdom, `new URL()` não serve para `fileURLToPath`: parte do caminho em texto.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const viteBin = join(root, 'node_modules/vite/bin/vite.js');

const NAME = 'v0.1.0-rc.1';
const OTHER_NAME = 'v12.0.7-homolog-b.2';
const NOT_PRERELEASE = 'não é de pré-versão';

const SPAWN_TIMEOUT = 60_000;
// Cada caso faz no máximo três builds.
const BUILD_TIMEOUT = 200_000;

interface Build {
  readonly status: number | null;
  readonly stderr: string;
  readonly outDir: string;
}

const outDirs: string[] = [];
const successfulBuilds = new Map<string | undefined, Build>();

/** `vite build` real pelo `vite.config.ts`, fora de `dist/`; `undefined` remove a variável. */
function build(version: string | undefined): Build {
  const outDir = mkdtempSync(join(tmpdir(), 'sudoku-homolog-'));
  outDirs.push(outDir);
  // O processo do build não herda o modo de teste do Vitest nem a variável do ambiente.
  const dropped = /^(VITEST.*|TEST|MODE|DEV|PROD|SSR|BASE_URL|HOMOLOG_VERSION)$/;
  const env: NodeJS.ProcessEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !dropped.test(key)),
  );
  env.NODE_ENV = 'production';
  if (version !== undefined) env.HOMOLOG_VERSION = version;
  const result = spawnSync(
    process.execPath,
    [viteBin, 'build', '--outDir', outDir, '--emptyOutDir'],
    { cwd: root, env, encoding: 'utf8', timeout: SPAWN_TIMEOUT },
  );
  return { status: result.status, stderr: result.stderr, outDir };
}

function successfulBuild(version: string | undefined): Build {
  const cached = successfulBuilds.get(version);
  if (cached) return cached;
  const result = build(version);
  expect(result.status, result.stderr).toBe(0);
  successfulBuilds.set(version, result);
  return result;
}

function readHtml(result: Build): string {
  const file = join(result.outDir, 'index.html');
  expect(existsSync(file), 'index.html ausente no build').toBe(true);
  return readFileSync(file, 'utf8');
}

function parseHtml(result: Build): Document {
  return new DOMParser().parseFromString(readHtml(result), 'text/html');
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();
}

function banner(page: Document): Element {
  const found = page.querySelectorAll('header.homolog');
  expect(found, 'header.homolog no HTML').toHaveLength(1);
  return found[0] as Element;
}

afterAll(() => {
  for (const dir of outDirs) rmSync(dir, { recursive: true, force: true });
});

describe('build de homologação', () => {
  it(
    'CA-006-30: com a variável há um meta robots noindex, nofollow; sem ela, nenhum',
    () => {
      const homolog = parseHtml(successfulBuild(NAME));
      const robots = homolog.querySelectorAll('meta[name="robots"]');
      expect(robots, 'meta robots com a variável').toHaveLength(1);
      expect(robots[0]?.getAttribute('content')).toBe('noindex, nofollow');
      expect(robots[0]?.parentElement).toBe(homolog.head);

      const plain = parseHtml(successfulBuild(undefined));
      expect(plain.querySelector('#app'), 'build comum sem #app').not.toBeNull();
      expect(plain.querySelectorAll('meta[name="robots"]')).toHaveLength(0);
    },
    BUILD_TIMEOUT,
  );

  it(
    'CA-006-31: header.homolog mostra "Homologação" e o nome informado, antes de #app',
    () => {
      for (const name of [NAME, OTHER_NAME]) {
        const page = parseHtml(successfulBuild(name));
        const header = banner(page);
        expect(header.textContent?.trim()).toBe(`Homologação: ${name}`);
        expect(header.parentElement).toBe(page.body);
        const app = page.querySelector('#app');
        expect(app, '#app ausente').not.toBeNull();
        expect(
          header.compareDocumentPosition(app as Element) & Node.DOCUMENT_POSITION_FOLLOWING,
          'header.homolog deve vir antes de #app',
        ).toBeTruthy();
      }

      const plain = parseHtml(successfulBuild(undefined));
      expect(plain.querySelector('#app'), 'build comum sem #app').not.toBeNull();
      expect(plain.querySelectorAll('.homolog')).toHaveLength(0);
    },
    BUILD_TIMEOUT,
  );

  it(
    'CA-006-32: a identificação é texto lido na navegação, sem foco nem região viva',
    () => {
      const page = parseHtml(successfulBuild(NAME));
      const header = banner(page);
      expect(header.textContent).toContain('Homologação');
      expect(header.textContent).toContain(NAME);

      const forbidden = ['aria-hidden', 'aria-live', 'tabindex', 'autofocus', 'hidden', 'inert'];
      const subtree = [header, ...header.querySelectorAll('*')];
      for (const element of [page.documentElement, page.body, ...subtree]) {
        for (const attribute of forbidden) {
          expect(
            element.hasAttribute(attribute),
            `${element.tagName.toLowerCase()} com ${attribute}`,
          ).toBe(false);
        }
        expect(element.getAttribute('role') ?? '').not.toMatch(/alert|status|log|marquee|timer/);
      }
      expect(
        header.querySelectorAll('a, button, input, select, textarea, summary, [contenteditable]'),
      ).toHaveLength(0);
    },
    BUILD_TIMEOUT,
  );

  it.each(['v0.1.0', 'v0.1.0-rc.1</header>'])(
    'CA-006-27: o build falha com o motivo quando HOMOLOG_VERSION é %j',
    (name) => {
      const result = build(name);
      expect(result.status, result.stderr).toBe(1);
      expect(result.stderr).toContain(NOT_PRERELEASE);
      expect(result.stderr).toContain(name);
      expect(existsSync(join(result.outDir, 'index.html'))).toBe(false);
    },
    BUILD_TIMEOUT,
  );

  it(
    'CA-006-30: HOMOLOG_VERSION presente e vazia falha o build com motivo próprio',
    () => {
      const result = build('');
      expect(result.status, result.stderr).toBe(1);
      expect(result.stderr).toMatch(/HOMOLOG_VERSION.*vazia/);
      expect(result.stderr).not.toContain(NOT_PRERELEASE);
      expect(existsSync(join(result.outDir, 'index.html'))).toBe(false);
    },
    BUILD_TIMEOUT,
  );

  it(
    'CA-006-03: com e sem a variável o build só difere pelas duas inserções, com assets em ./',
    () => {
      const plain = successfulBuild(undefined);
      const homolog = successfulBuild(NAME);

      const files = listFiles(plain.outDir);
      expect(files).toContain('index.html');
      expect(files.some((file) => file.endsWith('.js'))).toBe(true);
      expect(files.some((file) => file.endsWith('.css'))).toBe(true);
      expect(listFiles(homolog.outDir)).toEqual(files);
      for (const file of files.filter((name) => name !== 'index.html')) {
        const same = readFileSync(join(plain.outDir, file)).equals(
          readFileSync(join(homolog.outDir, file)),
        );
        expect(same, `${file} difere entre os builds`).toBe(true);
      }

      for (const result of [plain, homolog]) {
        const references = [...parseHtml(result).querySelectorAll('[src], link[href]')].map(
          (element) => element.getAttribute('src') ?? element.getAttribute('href') ?? '',
        );
        expect(references.some((reference) => reference.endsWith('.js'))).toBe(true);
        expect(references.some((reference) => reference.endsWith('.css'))).toBe(true);
        for (const reference of references) {
          expect(reference).toMatch(/^\.\//);
          expect(existsSync(join(result.outDir, reference)), `${reference} não existe`).toBe(true);
        }
      }

      const insertions = [
        /<meta\b[^>]*\bname="robots"[^>]*>/g,
        /<header\b[^>]*\bclass="homolog"[^>]*>[\s\S]*?<\/header>/g,
      ];
      let stripped = readHtml(homolog);
      for (const insertion of insertions) {
        expect(stripped.match(insertion), `inserção ${insertion.source}`).toHaveLength(1);
        stripped = stripped.replace(insertion, '');
      }
      // Só o espaço entre tags é ignorado: a posição das quebras de linha é do plugin.
      const normalize = (html: string) => html.replace(/>\s+</g, '><').trim();
      expect(normalize(stripped)).toBe(normalize(readHtml(plain)));
    },
    BUILD_TIMEOUT,
  );

  it('CA-006-31: .homolog usa as cores de texto e fundo do tema e não se sobrepõe ao jogo', () => {
    const file = join(root, 'src/ui/styles.css');
    expect(existsSync(file)).toBe(true);
    const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const declarations = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector]) => /\.homolog(?![\w-])/.test(selector ?? ''))
      .flatMap(([, , body]) => (body ?? '').split(';'))
      .map((declaration) => declaration.trim())
      .filter((declaration) => declaration !== '')
      .map((declaration) => {
        const colon = declaration.indexOf(':');
        return {
          property: declaration.slice(0, colon).trim().toLowerCase(),
          value: declaration.slice(colon + 1).trim(),
        };
      });
    const valuesOf = (...properties: string[]) =>
      declarations.filter((d) => properties.includes(d.property)).map((d) => d.value);

    const colors = valuesOf('color');
    const backgrounds = valuesOf('background', 'background-color');
    expect(colors, 'color em .homolog').not.toHaveLength(0);
    expect(backgrounds, 'fundo em .homolog').not.toHaveLength(0);
    for (const value of colors) expect(value).toBe('var(--color-text)');
    for (const value of backgrounds) expect(value).toBe('var(--color-bg)');
    for (const value of valuesOf('position')) expect(value).not.toMatch(/fixed|absolute|sticky/);
  });
});
