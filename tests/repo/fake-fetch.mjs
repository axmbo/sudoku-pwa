// @ts-check
// Só para os casos de URL base e margem padrão do `pages-apply.mjs` (spec 006, T08b; exceção ao
// servidor local autorizada pelo Diretor em 30/11/2026). Carregado por `node --import` no processo
// do comando: troca o `fetch` por um site em memória, sem nunca chamar o original, e simula o
// relógio (`setTimeout` não espera e adianta o `Date.now`).
// `FAKE_SITE` aponta um JSON `{ base, files, log }`; cada pedido vira uma linha `{ url, at }` no
// `log`, com `at` em segundos simulados desde a carga.
import { appendFileSync, readFileSync } from 'node:fs';

const { base, files, log } =
  /** @type {{ base: string, files: Record<string, string>, log: string }} */ (
    JSON.parse(readFileSync(process.env.FAKE_SITE ?? '', 'utf8'))
  );

const START = 1_800_000_000_000;
let now = START;
const realSetTimeout = globalThis.setTimeout;

Date.now = () => now;
globalThis.setTimeout = /** @type {typeof setTimeout} */ (
  /** @type {unknown} */ (
    (/** @type {() => void} */ callback, ms = 0) => {
      // Ao menos 1 ms, como o relógio real: sem isso, uma sobra ínfima de prazo não passaria.
      now += Math.max(1, Math.ceil(ms));
      return realSetTimeout(callback, 0);
    }
  )
);

globalThis.fetch = async (/** @type {string | URL | Request} */ input) => {
  const url = input instanceof Request ? input.url : String(input);
  appendFileSync(log, `${JSON.stringify({ url, at: (now - START) / 1000 })}\n`);
  if (!url.startsWith(base)) throw new Error(`endereço fora de ${base}: ${url}`);

  const path = url.slice(base.length);
  const key = path === '' || path.endsWith('/') ? `${path}index.html` : path;
  const content = Object.hasOwn(files, key) ? files[key] : undefined;
  return new Response(content ?? 'não encontrado', {
    status: content === undefined ? 404 : 200,
    headers: { 'cache-control': 'max-age=0' },
  });
};
