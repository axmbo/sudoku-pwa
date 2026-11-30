// @ts-check
// Comando de publicação da homologação (spec 006; contrato no plano, "Contrato do
// pages-apply.mjs"). Roda na raiz do repositório. Uso:
// node scripts/ci/pages-apply.mjs prepare --operation publish|retire|init|restore --work-dir <d>
//   [--version <tag>] [--commit <sha>] [--build-dir <d>] [--expect <resumo>,<resumo>]
//   [--remote origin] [--base-url <url>] [--margin <s>]
// node scripts/ci/pages-apply.mjs confirm --work-dir <d>
// node scripts/ci/pages-apply.mjs settle --confirmed <v> --restored <v> --since <v> --max-age <v>
//   --url <url>
// Saída: 0 fase concluída; 1 erro inesperado; 2 uso incorreto; 3 recusa do registro; 4
// armazenamento ausente, já existente ou corrompido; 5 proveniência não confirmada; 6 estado no ar
// divergente ou sem resposta; 7 conferência no ar falhou; 8 envio do armazenamento recusado.

import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { decide, emptyLedger, parseLedger } from './ledger.mjs';
import { ghRunner, onMain, sha256, verifyProvenance } from './provenance.mjs';
import { assertIntegrity, buildNextSite, ledgerDigest } from './site.mjs';
import {
  assertRootUnchanged,
  encodePath,
  observeRoot,
  readMaxAge,
  settleGone,
  waitGone,
  waitOnline,
  waitPublished,
  waitState,
} from './wait-url.mjs';

/**
 * @typedef {import('./ledger.mjs').Ledger} Ledger
 * @typedef {import('./ledger.mjs').Operation} Operation
 * @typedef {Readonly<Record<string, string | undefined>>} Options opção vazia conta como ausente
 * @typedef {'publish' | 'retire' | 'init' | 'restore'} RunOperation
 *
 * @typedef {{
 *   readonly operation: RunOperation,
 *   readonly name?: string,
 *   readonly url?: string,
 *   readonly remote: string,
 *   readonly base: string,
 *   readonly baseUrl: string,
 *   readonly margin: number,
 *   readonly maxAge: number,
 *   readonly root: import('./wait-url.mjs').Observed,
 *   readonly next: Ledger,
 *   readonly previousDigest: string,
 *   readonly nextDigest: string,
 * }} Plan o que o `prepare` deixa para o `confirm`; `base` vazia é o `init`
 */

const BASE_URL = 'https://sudoku.axmbo.dev/';
/** Segundos além da janela de cache. */
const MARGIN = 120;
const STORE_BRANCH = fileURLToPath(new URL('store-branch.sh', import.meta.url));
/** @type {readonly RunOperation[]} */
const OPERATIONS = ['publish', 'retire', 'init', 'restore'];

const USAGE =
  'Uso: pages-apply.mjs prepare --operation publish|retire|init|restore --work-dir <d> ' +
  '[--version <tag>] [--commit <sha>] [--build-dir <d>] [--expect <resumo>,<resumo>] ' +
  '[--remote origin] [--base-url <url>] [--margin <s>]\n' +
  '     pages-apply.mjs confirm --work-dir <d>\n' +
  '     pages-apply.mjs settle --confirmed <v> --restored <v> --since <v> --max-age <v> --url <url>';

const EXIT_CODES = {
  unexpected: 1,
  'name-not-prerelease': 3,
  'name-bound-to-other-content': 3,
  'not-online': 3,
  'storage-missing': 4,
  'storage-exists': 4,
  'storage-corrupt': 4,
  provenance: 5,
  'live-state-diverged': 6,
  'url-check-failed': 7,
  'cache-window-incomplete': 7,
  'store-push-rejected': 8,
};

/** @type {import('./wait-url.mjs').Deps} */
const LIVE = {
  fetch: (url, init) => fetch(url, init),
  clock: {
    now: () => Date.now() / 1000,
    sleep: (seconds) => new Promise((done) => setTimeout(done, seconds * 1000)),
  },
};

const PHASES = {
  prepare: {
    stage: 'prepare',
    options: [
      'operation',
      'work-dir',
      'version',
      'commit',
      'build-dir',
      'expect',
      'remote',
      'base-url',
      'margin',
    ],
    run: prepare,
  },
  confirm: { stage: 'deploy', options: ['work-dir'], run: confirm },
  settle: {
    stage: 'settle',
    options: ['confirmed', 'restored', 'since', 'max-age', 'url'],
    run: settle,
  },
};

class UsageError extends Error {}

class Failure extends Error {
  /**
   * @param {keyof typeof EXIT_CODES} reason
   * @param {string} detail
   */
  constructor(reason, detail) {
    super(detail);
    this.reason = reason;
  }
}

process.exitCode = await run(process.argv.slice(2));

/**
 * @param {readonly string[]} argv
 * @returns {Promise<number>} o código de saída
 */
async function run([name = '', ...args]) {
  const phase = Object.hasOwn(PHASES, name)
    ? PHASES[/** @type {keyof typeof PHASES} */ (name)]
    : undefined;
  try {
    if (!phase) throw new UsageError(`fase desconhecida: "${name}"`);
    await phase.run(parseOptions(args, phase.options));
    return 0;
  } catch (error) {
    if (error instanceof UsageError || !phase) {
      process.stderr.write(`Erro: ${messageOf(error)}\n${USAGE}\n`);
      return 2;
    }
    const reason = error instanceof Failure ? error.reason : 'unexpected';
    const detail = oneLine(messageOf(error));
    process.stderr.write(`Erro: ${reason}: ${detail}\n`);
    emit({ stage: phase.stage, reason, detail });
    return EXIT_CODES[reason];
  }
}

/**
 * Monta em `<work-dir>` o site, o armazenamento seguinte e o plano; não muda o remoto.
 *
 * @param {Options} options
 */
async function prepare(options) {
  const operation = OPERATIONS.find((known) => known === options.operation);
  if (!operation) throw new UsageError('--operation ausente ou desconhecida');
  const work = required(options, 'work-dir');
  const repo = process.env.GITHUB_REPOSITORY?.trim();
  if (!repo) throw new UsageError('GITHUB_REPOSITORY ausente');
  const margin = readSeconds(options, 'margin') ?? MARGIN;
  const publication = readChange(operation, options);
  const buildDir = options['build-dir'];
  const remote = options.remote ?? 'origin';
  const baseUrl = options['base-url'] ?? BASE_URL;

  mkdirSync(work, { recursive: true });
  const storeDir = join(work, 'storage');
  const base = fetchStorage(operation, storeDir, remote);
  const current = operation === 'init' ? emptyLedger() : readStorage(storeDir);
  const previousDigest = ledgerDigest(current);
  const restored =
    operation === 'restore' && options.expect
      ? matchExpected(previousDigest, options.expect)
      : undefined;

  const here = { cwd: process.cwd(), env: process.env };
  assertProvenance(
    { current, operation: publication, storeDir, buildDir },
    { repo, gh: ghRunner(here), isOnMain: onMain(`refs/remotes/${remote}/main`, here) },
  );

  const { maxAge, root } = await failingAs('live-state-diverged', async () => {
    const url = stateUrl(baseUrl);
    const maxAge = await readMaxAge(url, LIVE);
    if (operation !== 'restore') {
      const init = operation === 'init';
      await waitState({ url, digest: previousDigest, init, timeout: maxAge + margin }, LIVE);
    }
    return { maxAge, root: await observeRoot(baseUrl, LIVE) };
  });

  // `init` e `restore` não mudam o registro.
  const decision = publication
    ? decide(current, publication)
    : /** @type {const} */ ({ kind: 'apply', next: current });
  if (decision.kind === 'refused') {
    emit({ decision: 'refused' });
    throw new Failure(decision.reason, `o registro recusa ${operation} de ${publication?.name}`);
  }
  const url = publication && new URL(`hml/${publication.name}/`, baseUrl).href;
  if (decision.kind === 'unchanged') {
    emit({ decision: 'unchanged', url });
    return;
  }

  const { next } = decision;
  const siteDir = join(work, 'site');
  buildNextSite({
    storeDir,
    outDir: siteDir,
    // Fora da publicação, a montagem só copia as versões no ar: qualquer retirada serve.
    operation: publication ?? { kind: 'retire', name: '' },
    next,
    ...(buildDir !== undefined && { buildDir }),
  });
  writeNextStorage(join(work, 'store'), siteDir, next);

  const nextDigest = ledgerDigest(next);
  /** @type {Plan} */
  const plan = {
    operation,
    ...(publication && url && { name: publication.name, url }),
    remote,
    base,
    baseUrl,
    margin,
    maxAge,
    root,
    next,
    previousDigest,
    nextDigest,
  };
  writeFileSync(join(work, 'plan.json'), JSON.stringify(plan));
  emit({
    decision: 'apply',
    url,
    previous_digest: previousDigest,
    next_digest: nextDigest,
    max_age: String(maxAge),
    restored,
  });
}

/**
 * Confere no ar o que o `prepare` montou e só então envia o armazenamento.
 *
 * @param {Options} options
 */
async function confirm(options) {
  const work = required(options, 'work-dir');
  const plan = /** @type {Plan} */ (JSON.parse(readFileSync(join(work, 'plan.json'), 'utf8')));
  const goneSince = await failingAs('url-check-failed', () => checkDeployed(plan));
  // O `restore` devolve ao ar o que o armazenamento já tem.
  if (plan.operation !== 'restore') pushStorage(join(work, 'store'), plan);
  emit({
    confirmed: 'true',
    url: plan.url,
    gone_since: goneSince === undefined ? undefined : String(Math.ceil(goneSince)),
  });
}

/**
 * Espera a janela de cache de uma retirada aplicada e confere o 404.
 *
 * @param {Options} options
 */
async function settle(options) {
  const since = readSeconds(options, 'since');
  const maxAge = readSeconds(options, 'max-age');
  if (options.confirmed !== 'true' && options.restored !== 'next') {
    emit({ concluded: 'false' });
    return;
  }
  const target = {
    url: options.url ?? '',
    ...(since !== undefined && { since }),
    ...(maxAge !== undefined && { maxAge }),
  };
  try {
    await failingAs('cache-window-incomplete', () => settleGone(target, LIVE));
  } catch (error) {
    emit({ concluded: 'false' });
    throw error;
  }
  emit({ concluded: 'true' });
}

/**
 * A operação sobre o registro; `init` e `restore` não têm.
 *
 * @param {RunOperation} operation
 * @param {Options} options
 * @returns {Operation | undefined}
 */
function readChange(operation, options) {
  if (operation === 'retire') return { kind: 'retire', name: required(options, 'version') };
  if (operation !== 'publish') return undefined;
  const name = required(options, 'version');
  const commit = required(options, 'commit');
  const files = hashFiles(required(options, 'build-dir'));
  return { kind: 'publish', name, commit, files };
}

/**
 * Proveniência dos arquivos novos e de todos os que continuam no ar, cada versão com a tag e o
 * commit dela.
 *
 * @param {{
 *   current: Ledger,
 *   operation: Operation | undefined,
 *   storeDir: string,
 *   buildDir: string | undefined,
 * }} input
 * @param {Parameters<typeof verifyProvenance>[1]} deps
 */
function assertProvenance({ current, operation, storeDir, buildDir = '' }, deps) {
  const leaving = operation?.kind === 'retire' ? operation.name : undefined;
  const kept = current.versions
    .filter(({ name, state }) => state === 'online' && name !== leaving)
    .map((version) => ({ ...version, dir: join(storeDir, 'site', 'hml', version.name) }));
  const added = operation?.kind === 'publish' ? [{ ...operation, dir: buildDir }] : [];

  for (const { name, commit, files, dir } of [...added, ...kept]) {
    const paths = Object.keys(files).map((path) => join(dir, path));
    const result = verifyProvenance({ files: paths, name, commit }, deps);
    if (!result.ok) {
      const file = result.file === null ? '' : ` ${relative(dir, result.file)}`;
      throw new Failure('provenance', `${name}${file}: ${result.reason}: ${result.detail}`);
    }
  }
}

/**
 * Caminho relativo, separado por `/`, e hash de cada arquivo regular; o que não for regular a
 * montagem recusa.
 *
 * @param {string} dir
 * @returns {import('./ledger.mjs').FileHashes}
 */
function hashFiles(dir) {
  return Object.fromEntries(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const file = join(entry.parentPath, entry.name);
        return [relative(dir, file).split(sep).join('/'), sha256(readFileSync(file))];
      }),
  );
}

/** @param {readonly string[]} args */
function storeBranch(args) {
  return spawnSync('bash', [STORE_BRANCH, ...args], { encoding: 'utf8' });
}

/**
 * Copia a `gh-pages` para `dest` e devolve o commit dela; no `init`, ela não pode existir e o
 * commit é vazio.
 *
 * @param {RunOperation} operation
 * @param {string} dest
 * @param {string} remote
 */
function fetchStorage(operation, dest, remote) {
  const init = operation === 'init';
  const args = ['fetch', '--dest', dest, '--remote', remote, ...(init ? ['--init'] : [])];
  const r = storeBranch(args);
  if (r.status === 4) throw new Failure(init ? 'storage-exists' : 'storage-missing', r.stderr);
  if (r.status !== 0) throw new Failure('unexpected', r.error?.message ?? r.stderr);
  return /^base=(\w*)$/m.exec(r.stdout)?.[1] ?? '';
}

/**
 * Envia sobre o commit base, sem forçar; sem base, cria a branch.
 *
 * @param {string} src
 * @param {Plan} plan
 */
function pushStorage(src, { remote, base }) {
  const args = ['push', '--src', src, '--remote', remote, ...(base ? ['--base', base] : [])];
  const r = storeBranch(args);
  if (r.status === 8) throw new Failure('store-push-rejected', r.stderr);
  if (r.status !== 0) throw new Failure('unexpected', r.error?.message ?? r.stderr);
}

/**
 * Registro do armazenamento, com os arquivos conferidos.
 *
 * @param {string} dir
 */
function readStorage(dir) {
  try {
    const ledger = parseLedger(readFileSync(join(dir, 'ledger.json'), 'utf8'));
    assertIntegrity(dir, ledger);
    return ledger;
  } catch (error) {
    throw new Failure('storage-corrupt', messageOf(error));
  }
}

/**
 * @param {string} dir
 * @param {string} siteDir
 * @param {Ledger} next
 */
function writeNextStorage(dir, siteDir, next) {
  mkdirSync(dir);
  cpSync(siteDir, join(dir, 'site'), { recursive: true });
  writeFileSync(join(dir, 'ledger.json'), JSON.stringify(next));
}

/**
 * Qual dos dois resumos esperados é o do armazenamento.
 *
 * @param {string} digest
 * @param {string} expect `<anterior>,<próximo>`
 */
function matchExpected(digest, expect) {
  const [previous, next] = expect.split(',').map((each) => each.trim());
  if (digest === previous) return 'previous';
  if (digest === next) return 'next';
  throw new Failure('storage-corrupt', `armazenamento fora dos resumos esperados: ${digest}`);
}

/**
 * Confere o site no ar, num prazo só; na retirada, devolve o instante do primeiro 404.
 *
 * @param {Plan} plan
 */
async function checkDeployed(plan) {
  const { operation, name, url = '', baseUrl, next, nextDigest } = plan;
  const deadline = LIVE.clock.now() + plan.maxAge + plan.margin;
  const remaining = () => Math.max(0, deadline - LIVE.clock.now());

  const state = { url: stateUrl(baseUrl), digest: nextDigest, init: false };
  await waitState({ ...state, timeout: remaining() }, LIVE);
  let goneSince;
  if (operation === 'retire') goneSince = await waitGone({ url, timeout: remaining() }, LIVE);
  if (operation === 'publish') {
    const files = next.versions.find((version) => version.name === name)?.files ?? {};
    for (const [path, hash] of Object.entries(files)) {
      const file = `${url}${encodePath(path)}`;
      await waitPublished({ url: file, hash, timeout: remaining() }, LIVE);
    }
  }
  await waitOnline({ baseUrl, ledger: next, timeout: remaining() }, LIVE);
  await assertRootUnchanged({ url: baseUrl, observed: plan.root }, LIVE);
  return goneSince;
}

/** @param {string} baseUrl */
function stateUrl(baseUrl) {
  return new URL('hml/state.sha256', baseUrl).href;
}

/**
 * A falha do passo sai com o motivo dado.
 *
 * @template T
 * @param {keyof typeof EXIT_CODES} reason
 * @param {() => Promise<T>} step
 * @returns {Promise<T>}
 */
async function failingAs(reason, step) {
  try {
    return await step();
  } catch (error) {
    throw new Failure(reason, messageOf(error));
  }
}

/**
 * Só as opções da fase; a vazia ou só com espaços, como o YAML a entrega, conta como ausente.
 *
 * @param {string[]} args
 * @param {readonly string[]} names
 * @returns {Options}
 */
function parseOptions(args, names) {
  const options = Object.fromEntries(
    names.map((name) => [name, { type: /** @type {const} */ ('string') }]),
  );
  let values;
  try {
    ({ values } = parseArgs({ args, options }));
  } catch (error) {
    throw new UsageError(messageOf(error));
  }
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => String(value).trim() !== ''),
  );
}

/**
 * @param {Options} options
 * @param {string} name
 */
function required(options, name) {
  const value = options[name];
  if (value === undefined) throw new UsageError(`--${name} ausente`);
  return value;
}

/**
 * @param {Options} options
 * @param {string} name
 */
function readSeconds(options, name) {
  const value = options[name];
  if (value === undefined) return undefined;
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds < 0) {
    throw new UsageError(`--${name} não é um número de segundos: "${value}"`);
  }
  return seconds;
}

/**
 * Uma linha `chave=valor` em `GITHUB_OUTPUT` ou, sem a variável, no stdout; sem valor, a chave não
 * sai.
 *
 * @param {Readonly<Record<string, string | undefined>>} outputs
 */
function emit(outputs) {
  const text = Object.entries(outputs)
    .flatMap(([key, value]) => (value === undefined ? [] : [`${key}=${oneLine(value)}\n`]))
    .join('');
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, text);
  else process.stdout.write(text);
}

/** @param {string} text a quebra de linha criaria outra chave nas saídas */
function oneLine(text) {
  return text.replace(/\s+/g, ' ').trim();
}

/** @param {unknown} error */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}
