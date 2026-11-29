// @ts-check
// Montagem do site de homologação (spec 006) a partir do armazenamento (`ledger.json` e `site/`).

import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * @typedef {import('./ledger.mjs').Ledger} Ledger
 * @typedef {import('./ledger.mjs').Operation} Operation
 * @typedef {import('./ledger.mjs').FileHashes} FileHashes
 */

/**
 * Resumo do registro em forma canônica: a ordem das chaves não conta.
 *
 * @param {Ledger} ledger
 */
export function ledgerDigest(ledger) {
  return sha256(JSON.stringify(ledger, sortKeys));
}

/**
 * Grava em `outDir`, que não pode existir, a nova raiz do site; o armazenamento não muda. Se
 * lançar, não deixa `outDir`.
 *
 * @param {{
 *   readonly storeDir: string,
 *   readonly outDir: string,
 *   readonly operation: Operation,
 *   readonly next: Ledger,
 *   readonly buildDir?: string,
 * }} input
 */
export function buildNextSite({ storeDir, outDir, operation, next, buildDir }) {
  /** @type {Map<string, string>} versão publicada agora -> pasta do build conferido */
  const published = new Map();
  if (operation.kind === 'publish') {
    if (buildDir === undefined) throw new Error('publicação sem a pasta do build');
    assertFiles(buildDir, listFiles(buildDir), operation.files);
    published.set(operation.name, buildDir);
  }

  // Sem `recursive`: um destino que já existe é recusado, e só o que se criou aqui é apagado.
  mkdirSync(outDir);
  try {
    mkdirSync(join(outDir, 'hml'));
    for (const { name, state } of next.versions) {
      if (state !== 'online') continue;
      const source = published.get(name) ?? join(storeDir, 'site', 'hml', name);
      copyFiles(source, join(outDir, 'hml', name));
    }
    writeFileSync(join(outDir, 'hml', 'state.sha256'), ledgerDigest(next));
  } catch (error) {
    rmSync(outDir, { recursive: true, force: true });
    throw error;
  }
}

/**
 * Lança se o armazenamento não for exatamente o que o registro descreve.
 *
 * @param {string} storeDir
 * @param {Ledger} ledger
 */
export function assertIntegrity(storeDir, ledger) {
  const paths = listFiles(storeDir).filter((path) => path !== 'ledger.json');
  const outside = paths.find((path) => !path.startsWith('site/hml/'));
  if (outside !== undefined) throw new Error(`arquivo fora de hml/: ${outside}`);

  const online = ledger.versions.filter(({ state }) => state === 'online');
  assertFiles(storeDir, paths, {
    'site/hml/state.sha256': sha256(ledgerDigest(ledger)),
    ...Object.fromEntries(
      online.flatMap(({ name, files }) =>
        Object.entries(files).map(([path, hash]) => [`site/hml/${name}/${path}`, hash]),
      ),
    ),
  });
}

/**
 * Lança no primeiro caminho faltando, alterado ou sobrando.
 *
 * @param {string} root
 * @param {readonly string[]} paths arquivos encontrados, relativos a `root`
 * @param {FileHashes} expected
 */
function assertFiles(root, paths, expected) {
  const found = new Set(paths);
  for (const [path, hash] of Object.entries(expected)) {
    if (!found.has(path)) throw new Error(`arquivo faltando: ${path}`);
    if (sha256(readFileSync(join(root, path))) !== hash) {
      throw new Error(`arquivo alterado: ${path}`);
    }
  }
  const extra = paths.find((path) => !Object.hasOwn(expected, path));
  if (extra !== undefined) throw new Error(`arquivo sobrando: ${extra}`);
}

/**
 * Arquivos sob `root`, com o caminho relativo separado por `/`. Link simbólico e entrada não
 * regular lançam sem serem abertos.
 *
 * @param {string} root
 * @param {string} [prefix]
 * @returns {string[]}
 */
function listFiles(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return listFiles(root, `${path}/`);
    if (entry.isSymbolicLink()) throw new Error(`link simbólico recusado: ${path}`);
    if (!entry.isFile()) throw new Error(`entrada não regular recusada: ${path}`);
    return [path];
  });
}

/**
 * @param {string} source
 * @param {string} target
 */
function copyFiles(source, target) {
  for (const path of listFiles(source)) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    copyFileSync(join(source, path), join(target, path));
  }
}

/** @param {string | Uint8Array} content */
function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

/**
 * Substituidor do `JSON.stringify` que fixa a ordem das chaves de cada objeto.
 *
 * @param {string} _key
 * @param {unknown} value
 */
function sortKeys(_key, value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)));
}
