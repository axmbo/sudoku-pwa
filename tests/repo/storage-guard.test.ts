// Guarda do isolamento entre versões (spec 006): as versões de homologação dividem a origem com o
// endereço principal, então o jogo não usa armazenamento do navegador sem tratar o isolamento antes.
// Varredura de texto: não pega nome montado em tempo de execução nem dependência de npm que grave.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const FORBIDDEN: Readonly<Record<string, RegExp>> = {
  localStorage: /\blocalStorage\b/,
  sessionStorage: /\bsessionStorage\b/,
  indexedDB: /\bindexedDB\b/,
  caches: /\bcaches\b/,
  'document.cookie': /\bdocument\??\.cookie\b/,
  cookieStore: /\bcookieStore\b/,
  'navigator.storage': /\bnavigator\??\.storage\b/,
  serviceWorker: /\bserviceWorker\b/,
  // A persistência do ADR 0004 usa IndexedDB sem citar o nome.
  'idb-keyval': /\bidb-keyval\b/,
};

const used = (text: string): string[] =>
  Object.entries(FORBIDDEN)
    .filter(([, pattern]) => pattern.test(text))
    .map(([api]) => api);

/** `index.html` e os arquivos de `src/`, fora os testes. */
function shippedSources(): string[] {
  const underSrc = readdirSync(join(ROOT, 'src'), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(ROOT.length))
    .filter((path) => !/\.(test|spec)\.[a-z]+$/.test(path));
  return ['index.html', ...underSrc.sort()];
}

describe('guarda de armazenamento', () => {
  it('CA-006-15, CA-006-33, CA-006-34: index.html e src/ não usam armazenamento do navegador', () => {
    expect(existsSync(join(ROOT, 'src'))).toBe(true);
    const sources = shippedSources();
    expect(sources).toEqual(
      expect.arrayContaining(['index.html', 'src/main.tsx', 'src/ui/App.tsx']),
    );
    expect(sources.filter((path) => path.includes('.test.'))).toEqual([]);

    // Controle positivo: cada padrão acha o uso que deveria achar.
    const samples: Readonly<Record<string, string>> = {
      localStorage: 'window.localStorage.getItem("a")',
      sessionStorage: 'sessionStorage.clear()',
      indexedDB: 'indexedDB.open("a")',
      caches: 'await caches.keys()',
      'document.cookie': 'document.cookie = "a=1"',
      cookieStore: 'cookieStore.set("a", "1")',
      'navigator.storage': 'navigator?.storage.persist()',
      serviceWorker: 'navigator.serviceWorker.register("sw.js")',
      'idb-keyval': "import { get } from 'idb-keyval'",
    };
    expect(Object.values(samples).map(used)).toEqual(Object.keys(FORBIDDEN).map((api) => [api]));

    const offending = sources.flatMap((path) =>
      used(readFileSync(join(ROOT, path), 'utf8')).map((api) => `${path}: ${api}`),
    );
    expect(offending).toEqual([]);
  });
});
