// @ts-check
// Conferência de uma versão publicada em homologação (spec 006, CA-006-12). Uso:
// node scripts/ci/verify-published.mjs --version <tag> --ledger <arquivo> --repo <dono/repo>
//   --base-url <url> [--main-ref refs/remotes/origin/main]

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseLedger } from './ledger.mjs';
import { ghRunner, onMain, sha256, verifyProvenance } from './provenance.mjs';
import { encodePath } from './wait-url.mjs';

/**
 * @typedef {import('./provenance.mjs').GhRunner} GhRunner
 *
 * @typedef {{
 *   readonly cwd: string,
 *   readonly gh: GhRunner,
 *   readonly download: (url: string) => Promise<Uint8Array | null>,
 * }} Deps `download` devolve `null` para o que não está no ar
 *
 * @typedef {{
 *   readonly version: string,
 *   readonly ledger: string,
 *   readonly repo: string,
 *   readonly baseUrl: string,
 *   readonly mainRef: string,
 * }} Options
 */

const USAGE =
  'Uso: verify-published.mjs --version <tag> --ledger <arquivo> --repo <dono/repo> ' +
  '--base-url <url> [--main-ref refs/remotes/origin/main]';
const EXIT_CODES = {
  unexpected: 1,
  'not-online': 3,
  'storage-corrupt': 4,
  provenance: 5,
  'live-state-diverged': 6,
};

class Failure extends Error {
  /**
   * @param {keyof typeof EXIT_CODES} reason
   * @param {string | null} file
   * @param {string} detail
   */
  constructor(reason, file, detail) {
    super(detail);
    this.reason = reason;
    this.file = file;
  }
}

/**
 * Não grava `GITHUB_OUTPUT` nem altera o repositório.
 *
 * @param {readonly string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} [deps]
 * @returns {Promise<number>} código de saída
 */
export async function runVerifyPublished(argv, env, deps = defaultDeps(env)) {
  const options = readOptions(argv);
  if (!options) {
    console.error(USAGE);
    return 2;
  }
  const dir = mkdtempSync(join(tmpdir(), 'verify-published-'));
  try {
    const approved = await verify(options, env, deps, dir);
    for (const path of approved) console.log(`OK: ${path}`);
    return 0;
  } catch (error) {
    const failure = error instanceof Failure ? error : unexpected(null, error);
    const detail = failure.message.replace(/\s*[\r\n]+\s*/g, ' ');
    console.error(`Erro: ${failure.reason}: ${failure.file ?? '-'} ${detail}`);
    return EXIT_CODES[failure.reason];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Lança `Failure` na primeira reprovação.
 *
 * @param {Options} options
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} deps
 * @param {string} dir pasta temporária dos arquivos baixados
 * @returns {Promise<string[]>} arquivos aprovados
 */
async function verify({ version, ledger, repo, baseUrl, mainRef }, env, deps, dir) {
  const { commit, files } = onlineVersion(resolve(deps.cwd, ledger), version);
  const versionUrl = `${baseUrl.replace(/\/+$/, '')}/hml/${version}`;
  const downloaded = await downloadFiles(versionUrl, files, deps, dir);

  /** @param {readonly string[]} targets */
  const provenanceOf = (targets) =>
    verifyProvenance(
      { files: targets, name: version, commit },
      {
        repo,
        gh: deps.gh,
        isOnMain: onMain(mainRef, { cwd: deps.cwd, env }),
      },
    );

  const result = provenanceOf([...downloaded.keys()]);
  if (!result.ok) {
    const path = downloaded.get(result.file ?? '') ?? null;
    throw new Failure('provenance', path, `${result.reason}: ${result.detail}`);
  }
  assertRejectsAltered(downloaded, provenanceOf, dir);
  return [...downloaded.values()];
}

/**
 * Baixa cada arquivo e confere o hash do registro.
 *
 * @param {string} versionUrl
 * @param {import('./ledger.mjs').FileHashes} files
 * @param {Deps} deps
 * @param {string} dir
 * @returns {Promise<Map<string, string>>} arquivo em disco -> caminho no registro
 */
async function downloadFiles(versionUrl, files, deps, dir) {
  /** @type {Map<string, string>} */
  const downloaded = new Map();
  for (const [path, hash] of Object.entries(files)) {
    const url = `${versionUrl}/${encodePath(path)}`;
    const content = await deps.download(url).catch((error) => {
      throw unexpected(path, error);
    });
    if (content === null) {
      throw new Failure('live-state-diverged', path, `${url} não está no ar`);
    }
    if (sha256(content) !== hash) {
      throw new Failure('live-state-diverged', path, `${url} difere do hash do registro`);
    }
    // Nome numerado: o caminho do registro não escolhe onde se grava.
    const file = join(dir, String(downloaded.size));
    writeFileSync(file, content);
    downloaded.set(file, path);
  }
  return downloaded;
}

/**
 * Prova de que a conferência reprova: a cópia alterada de um arquivo tem de ser recusada pelo
 * `gh`; outra reprovação não conta. O `gh` também sai com erro por rede, limite de requisições ou
 * autenticação, por isso a recusa só vale se o original ainda passar depois dela.
 *
 * @param {Map<string, string>} downloaded não vazio: a lista vazia já foi reprovada
 * @param {(targets: readonly string[]) => import('./provenance.mjs').ProvenanceResult} provenanceOf
 * @param {string} dir
 */
function assertRejectsAltered(downloaded, provenanceOf, dir) {
  const [[original, path] = ['', '']] = downloaded;
  const altered = join(dir, 'alterada');
  writeFileSync(altered, Buffer.concat([readFileSync(original), Buffer.from('\nalterado')]));
  const result = provenanceOf([altered]);
  if (result.ok) throw new Failure('provenance', path, 'a cópia alterada foi aprovada');
  if (result.reason !== 'attestation-rejected') {
    throw new Failure(
      'provenance',
      path,
      `a cópia alterada não foi conferida: ${result.reason}: ${result.detail}`,
    );
  }
  const again = provenanceOf([original]);
  if (!again.ok) {
    throw new Failure(
      'provenance',
      path,
      `a recusa da cópia alterada não conta, o original deixou de passar: ${again.reason}: ` +
        again.detail,
    );
  }
}

/**
 * @param {string} file registro de publicações
 * @param {string} name
 */
function onlineVersion(file, name) {
  let ledger;
  try {
    ledger = parseLedger(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Failure('storage-corrupt', null, messageOf(error));
  }
  const version = ledger.versions.find((known) => known.name === name);
  if (version?.state !== 'online') {
    const state = version ? 'retirada' : 'fora do registro';
    throw new Failure('not-online', null, `a versão '${name}' está ${state}`);
  }
  return version;
}

/**
 * @param {readonly string[]} argv
 * @returns {Options | null} `null` no uso incorreto
 */
function readOptions(argv) {
  const text = /** @type {const} */ ({ type: 'string' });
  let values;
  try {
    values = parseArgs({
      args: [...argv],
      options: {
        version: text,
        ledger: text,
        repo: text,
        'base-url': text,
        'main-ref': text,
      },
    }).values;
  } catch {
    return null;
  }
  const { version, ledger, repo, 'base-url': baseUrl } = values;
  if (!version || !ledger || !repo || !baseUrl) return null;
  // Nome completo: uma tag ou branch chamada `origin/main` não toma o lugar da referência.
  const mainRef = values['main-ref'] || 'refs/remotes/origin/main';
  return { version, ledger, repo, baseUrl, mainRef };
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {Deps}
 */
function defaultDeps(env) {
  const cwd = process.cwd();
  return {
    cwd,
    gh: ghRunner({ cwd, env }),
    download: async (url) => {
      const response = await fetch(url);
      return response.status === 200 ? new Uint8Array(await response.arrayBuffer()) : null;
    },
  };
}

/**
 * @param {string | null} file
 * @param {unknown} error
 */
function unexpected(file, error) {
  return new Failure('unexpected', file, messageOf(error));
}

/** @param {unknown} error */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}

if (import.meta.main) {
  process.exitCode = await runVerifyPublished(process.argv.slice(2), process.env);
}
