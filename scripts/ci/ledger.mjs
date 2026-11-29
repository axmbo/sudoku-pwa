// @ts-check
// Registro de publicações de homologação (spec 006): decisão pura, sem disco nem rede.

import { isPrereleaseName } from './release-name.mjs';

/**
 * @typedef {Readonly<Record<string, string>>} FileHashes caminho relativo -> SHA-256 em hexadecimal
 *
 * @typedef {{
 *   readonly name: string,
 *   readonly commit: string,
 *   readonly state: 'online' | 'retired',
 *   readonly files: FileHashes,
 * }} PublishedVersion
 *
 * @typedef {{
 *   readonly schema: 1,
 *   readonly versions: readonly PublishedVersion[],
 * }} Ledger só publicações confirmadas
 *
 * @typedef {{
 *   readonly kind: 'publish',
 *   readonly name: string,
 *   readonly commit: string,
 *   readonly files: FileHashes,
 * } | { readonly kind: 'retire', readonly name: string }} Operation
 *
 * @typedef {'name-not-prerelease' | 'name-bound-to-other-content' | 'not-online'} Refusal
 *
 * @typedef {{ readonly kind: 'apply', readonly next: Ledger }
 *   | { readonly kind: 'unchanged' }
 *   | { readonly kind: 'refused', readonly reason: Refusal }} Decision
 */

const VERSION_FIELDS = ['name', 'commit', 'state', 'files'];
/** @type {readonly unknown[]} o que se confere contra a lista vem do JSON, sem tipo garantido */
const STATES = ['online', 'retired'];

/**
 * Só a operação init usa.
 *
 * @returns {Ledger}
 */
export function emptyLedger() {
  return { schema: 1, versions: [] };
}

/**
 * Registro ilegível lança; a ausência dele é erro de quem lê.
 *
 * @param {string} text
 * @returns {Ledger}
 */
export function parseLedger(text) {
  if (text.trim() === '') throw new Error('registro vazio');
  let ledger;
  try {
    ledger = JSON.parse(text);
  } catch (cause) {
    throw new Error('JSON ilegível no registro', { cause });
  }
  if (ledger === null) throw new Error('registro nulo');
  if (ledger.schema !== 1) throw new Error('schema desconhecido no registro');
  if (ledger.versions === undefined) throw new Error('campo ausente no registro: versions');

  if (!Array.isArray(ledger.versions)) {
    throw new Error('campo versions do registro não é uma lista');
  }

  const names = new Set();
  for (const version of ledger.versions) checkVersion(version, names);
  return ledger;
}

/**
 * Lança no primeiro defeito da versão.
 *
 * @param {unknown} version
 * @param {Set<string>} names nomes das versões anteriores; recebe o desta
 */
function checkVersion(version, names) {
  if (!isObject(version)) throw new Error('versão do registro não é um objeto');
  for (const field of VERSION_FIELDS) {
    if (version[field] === undefined) throw new Error(`campo ausente no registro: ${field}`);
  }
  const { name, commit, state, files } = version;
  if (typeof name !== 'string') throw new Error('campo name do registro não é texto');
  requireFilledText(commit, 'campo commit');
  if (!isObject(files)) throw new Error('campo files do registro não é um objeto');
  for (const hash of Object.values(files)) requireFilledText(hash, 'valor em files');
  if (!isPrereleaseName(name)) throw new Error(`"${name}" não é de pré-versão`);
  if (names.has(name)) throw new Error(`nome repetido no registro: "${name}"`);
  if (!STATES.includes(state)) throw new Error(`estado desconhecido no registro: "${state}"`);
  names.add(name);
}

/**
 * Objeto no sentido do JSON: nem `null` nem lista.
 *
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @param {string} label como a mensagem de recusa cita o valor
 */
function requireFilledText(value, label) {
  if (typeof value !== 'string') throw new Error(`${label} do registro não é texto`);
  if (value.trim() === '') throw new Error(`${label} do registro está vazio`);
}

/**
 * @param {Ledger} ledger
 * @param {Operation} operation
 * @returns {Decision}
 */
export function decide(ledger, operation) {
  const known = ledger.versions.find((version) => version.name === operation.name);

  if (operation.kind === 'retire') {
    if (known?.state !== 'online') return refused('not-online');
    return applied(ledger, { ...known, state: 'retired' });
  }

  const { name, commit, files } = operation;
  if (!isPrereleaseName(name)) return refused('name-not-prerelease');
  if (known && known.commit !== commit) return refused('name-bound-to-other-content');
  if (known?.state === 'online') return { kind: 'unchanged' };
  return applied(ledger, { name, commit, state: 'online', files });
}

/**
 * @param {Refusal} reason
 * @returns {Decision}
 */
function refused(reason) {
  return { kind: 'refused', reason };
}

/**
 * O registro com a versão acrescentada, ou trocada pela de mesmo nome.
 *
 * @param {Ledger} ledger
 * @param {PublishedVersion} changed
 * @returns {Decision}
 */
function applied(ledger, changed) {
  const others = ledger.versions.filter((version) => version.name !== changed.name);
  return { kind: 'apply', next: { schema: 1, versions: [...others, changed] } };
}
