// @ts-check
// Conferência no ar da homologação (spec 006). Instantes em segundos desde a época e durações em
// segundos; a busca e o relógio entram por parâmetro.

import { createHash } from 'node:crypto';

/**
 * @typedef {{
 *   readonly fetch: (url: string, init?: RequestInit) => Promise<Response>,
 *   readonly clock: { now(): number, sleep(seconds: number): Promise<void> },
 * }} Deps
 *
 * @typedef {{ readonly status: number, readonly hash: string }} Observed
 */

const DEFAULT_MAX_AGE = 600;
const RETRY_INTERVAL = 10;
/** Em milissegundos, com o corpo: sem limite, uma requisição pendurada passa do prazo. */
const REQUEST_LIMIT = 30_000;

/**
 * Caminho de arquivo do registro como caminho de URL: `#` ou `?` não a truncam.
 *
 * @param {string} path separado por `/`
 */
export function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

/**
 * `max-age` do `Cache-Control` da URL; 600 na falta.
 *
 * @param {string} url
 * @param {Deps} deps
 */
export async function readMaxAge(url, deps) {
  const { headers } = await get(url, deps);
  const found = /\bmax-age=(\d+)/.exec(headers.get('cache-control') ?? '');
  return found ? Number(found[1]) : DEFAULT_MAX_AGE;
}

/**
 * Até o prazo, 200 com o hash do corpo.
 *
 * @param {{ url: string, hash: string, timeout: number }} target
 * @param {Deps} deps
 * @returns {Promise<void>}
 */
export function waitPublished({ url, hash, timeout }, deps) {
  return retry(timeout, deps, async () => {
    const response = await get(url, deps);
    expectStatus(url, response.status, 200);
    if (sha256(response.body) !== hash) throw new Error(`${url}: hash diferente do esperado`);
  });
}

/**
 * Até o prazo, 404; devolve o instante do primeiro.
 *
 * @param {{ url: string, timeout: number }} target
 * @param {Deps} deps
 * @returns {Promise<number>}
 */
export function waitGone({ url, timeout }, deps) {
  return retry(timeout, deps, async () => {
    expectStatus(url, (await get(url, deps)).status, 404);
    return deps.clock.now();
  });
}

/**
 * Espera a janela de cache terminar, contada de `since` (agora, na falta), e confere o 404.
 *
 * @param {{ url: string, since?: number, maxAge?: number }} target
 * @param {Deps} deps
 */
export async function settleGone({ url, since, maxAge = DEFAULT_MAX_AGE }, deps) {
  const now = deps.clock.now();
  const remaining = (since ?? now) + maxAge - now;
  if (remaining > 0) await deps.clock.sleep(remaining);
  expectStatus(url, (await get(url, deps)).status, 404);
}

/**
 * Até o prazo, corpo igual ao resumo do registro; no início (`init`), o 404 também passa.
 *
 * @param {{ url: string, digest: string, init: boolean, timeout: number }} target
 * @param {Deps} deps
 * @returns {Promise<void>}
 */
export function waitState({ url, digest, init, timeout }, deps) {
  return retry(timeout, deps, async () => {
    const { status, body } = await get(url, deps);
    if (init && status === 404) return;
    expectStatus(url, status, 200);
    if (body.toString() !== digest) throw new Error(`${url}: resumo diferente do esperado`);
  });
}

/**
 * O que a raiz responde; serializável em JSON.
 *
 * @param {string} url
 * @param {Deps} deps
 * @returns {Promise<Observed>}
 */
export async function observeRoot(url, deps) {
  try {
    const { status, body } = await get(url, deps);
    return { status, hash: sha256(body) };
  } catch (cause) {
    throw new Error(`raiz sem resposta: ${messageOf(cause)}`, { cause });
  }
}

/**
 * Confere, uma vez, que a raiz responde como em `observeRoot`.
 *
 * @param {{ url: string, observed: unknown }} target
 * @param {Deps} deps
 */
export async function assertRootUnchanged({ url, observed }, deps) {
  const before = /** @type {Observed} */ (observed);
  const after = await observeRoot(url, deps);
  if (after.status !== before.status) {
    throw new Error(`raiz mudou: respondia ${before.status} e agora responde ${after.status}`);
  }
  if (after.hash !== before.hash) throw new Error('raiz mudou: hash diferente do observado');
}

/**
 * Até o prazo, um só para o conjunto, o `index.html` de cada versão no ar do registro, com o hash
 * dele.
 *
 * @param {{ baseUrl: string, ledger: import('./ledger.mjs').Ledger, timeout: number }} target
 * @param {Deps} deps
 */
export async function waitOnline({ baseUrl, ledger, timeout }, deps) {
  const deadline = deps.clock.now() + timeout;
  for (const { name, state, files } of ledger.versions) {
    if (state !== 'online') continue;
    const url = new URL(`hml/${name}/index.html`, baseUrl).href;
    const hash = files['index.html'];
    if (hash === undefined) throw new Error(`${url}: versão sem index.html no registro`);
    const remaining = Math.max(0, deadline - deps.clock.now());
    await waitPublished({ url, hash, timeout: remaining }, deps);
  }
}

/**
 * Repete a conferência até ela não lançar; vencido o prazo, lança o último motivo.
 *
 * @template T
 * @param {number} timeout
 * @param {Deps} deps
 * @param {() => Promise<T>} check
 * @returns {Promise<T>}
 */
async function retry(timeout, { clock }, check) {
  const deadline = clock.now() + timeout;
  for (;;) {
    try {
      return await check();
    } catch (error) {
      if (clock.now() >= deadline) throw error;
    }
    await clock.sleep(Math.min(RETRY_INTERVAL, deadline - clock.now()));
  }
}

/**
 * Resposta com o corpo já lido; a falha de rede sai com a URL.
 *
 * @param {string} url
 * @param {Deps} deps
 */
async function get(url, { fetch }) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_LIMIT) });
    const body = Buffer.from(await response.arrayBuffer());
    return { status: response.status, headers: response.headers, body };
  } catch (cause) {
    throw new Error(`${url}: ${messageOf(cause)}`, { cause });
  }
}

/**
 * @param {string} url
 * @param {number} status
 * @param {number} expected
 */
function expectStatus(url, status, expected) {
  if (status !== expected) throw new Error(`${url}: esperava ${expected}, respondeu ${status}`);
}

/** @param {unknown} error */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

/** @param {Uint8Array} content */
function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}
