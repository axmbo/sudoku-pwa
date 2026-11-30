// @ts-check
// Conferência do pedido de publicação ou retirada em homologação (spec 006).
// Uso: node scripts/ci/check-request.mjs [--jobs <arquivo.json>]

import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { isPrereleaseName } from './release-name.mjs';

/**
 * @typedef {(tag: string, signersFile: string, mainRef: string) => {
 *   readonly status: number | null,
 *   readonly stderr: string,
 * }} TagVerifier
 *
 * @typedef {{ readonly cwd: string, readonly verifyTag: TagVerifier }} Deps
 *
 * @typedef {{ readonly stage: string, readonly reason: string, readonly detail: string }} Refusal
 *
 * @typedef {Record<string, string>} Outputs
 */

const VERIFY_TAG = fileURLToPath(new URL('./verify-tag.sh', import.meta.url));
const RELEASE_WORKFLOW = '.github/workflows/release.yml';
const SIGNERS = '.github/allowed_signers_tags';
// Nome completo: uma tag ou branch chamada `origin/main` não toma o lugar da referência.
const MAIN_REF = 'refs/remotes/origin/main';
const VARIABLES = ['GITHUB_EVENT_NAME', 'GITHUB_EVENT_PATH', 'GITHUB_REF', 'GITHUB_REPOSITORY'];
/**
 * Operações do disparo manual: o nome em `inputs.operacao` e o interno.
 *
 * @type {ReadonlyMap<unknown, 'retire' | 'init' | 'restore'>}
 */
export const MANUAL_OPERATIONS = new Map([
  ['retirar', 'retire'],
  ['iniciar', 'init'],
  ['restaurar', 'restore'],
]);
/**
 * Jobs de `release.yml` que precisam ter sucesso, na ordem, e a etapa de cada um.
 *
 * @type {readonly (readonly [name: string, stage: string])[]}
 */
const REQUIRED_JOBS = [
  ['verify-tag', 'tag-verify'],
  ['build', 'tag-build'],
  ['attest', 'tag-attest'],
];

class UsageError extends Error {}

/**
 * @param {readonly string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} [deps]
 * @returns {number} código de saída: 0 aceito, 1 erro inesperado, 2 uso, 3 recusado
 */
export function runCheckRequest(argv, env, deps = defaultDeps(env)) {
  /** @type {Outputs} */
  const outputs = {};
  try {
    const refusal = check(argv, env, deps, outputs);
    writeOutputs(env, { ...outputs, ...refusal });
    return refusal ? 3 : 0;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    if (error instanceof UsageError) {
      console.error(`${detail}\nUso: check-request.mjs [--jobs <arquivo.json>]`);
      return 2;
    }
    writeOutputs(env, { ...outputs, stage: 'check', reason: 'unexpected', detail });
    return 1;
  }
}

/**
 * Preenche `outputs` com o que o evento permitir ler e, se aceito, com o resto.
 *
 * @param {readonly string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} deps
 * @param {Outputs} outputs
 * @returns {Refusal | null}
 */
function check(argv, env, deps, outputs) {
  const jobsFile = readJobsOption(argv);
  const missing = VARIABLES.find((name) => !env[name]);
  if (missing) throw new UsageError(`variável ausente: ${missing}`);

  const eventName = env.GITHUB_EVENT_NAME;
  if (eventName !== 'workflow_run' && eventName !== 'workflow_dispatch') {
    throw new UsageError(`evento não tratado: ${eventName}`);
  }
  if (eventName === 'workflow_run' && jobsFile === undefined) {
    throw new UsageError('publicação sem --jobs');
  }
  const event = readJson(String(env.GITHUB_EVENT_PATH));

  if (eventName === 'workflow_dispatch') return checkManual(event.inputs, env, outputs);
  return checkPublication(event.workflow_run, String(jobsFile), env, deps, outputs);
}

/**
 * @param {any} inputs `inputs` do evento manual
 * @param {NodeJS.ProcessEnv} env
 * @param {Outputs} outputs
 * @returns {Refusal | null}
 */
function checkManual(inputs, env, outputs) {
  const operation = MANUAL_OPERATIONS.get(inputs.operacao);
  if (!operation) throw new UsageError(`operação desconhecida: ${inputs.operacao}`);
  outputs.operation = operation;
  const version = String(inputs.version ?? '');
  const given = version.trim() !== '';
  if (given) outputs.version = version;

  if (env.GITHUB_REF !== 'refs/heads/main') return notMain(env);
  if (operation === 'retire' && !given) {
    return refused('check', 'version-required', 'retirar exige a versão');
  }
  if (operation !== 'retire' && given) {
    return refused('check', 'version-not-allowed', `${inputs.operacao} não aceita versão`);
  }
  return null;
}

/**
 * @param {any} run `workflow_run` do evento: a execução de origem
 * @param {string} jobsFile
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} deps
 * @param {Outputs} outputs
 * @returns {Refusal | null}
 */
function checkPublication(run, jobsFile, env, deps, outputs) {
  const tag = String(run.head_branch ?? '');
  outputs.operation = 'publish';
  if (tag !== '') outputs.version = tag;

  if (env.GITHUB_REF !== 'refs/heads/main') return notMain(env);
  const repository = run.head_repository?.full_name;
  if (
    run.path !== RELEASE_WORKFLOW ||
    run.event !== 'push' ||
    repository !== env.GITHUB_REPOSITORY
  ) {
    return refused(
      'check',
      'origin-not-release',
      `origem recusada: ${run.path}, evento ${run.event}, repositório ${repository}`,
    );
  }

  const ref = `refs/tags/${tag}`;
  const found = git(['show-ref', '--verify', '--quiet', ref], env, deps);
  if (found.status === 1) return refused('check', 'tag-moved', `a tag '${tag}' não existe`);
  if (found.status !== 0) throw new Error(`git show-ref falhou: ${found.stderr}`);

  const verified = verifyWithMainList(tag, env, deps);
  if (verified.status === 1) {
    return refused('tag-verify', 'tag-rejected', errorLine(verified.stderr));
  }
  if (verified.status !== 0) {
    throw new Error(`verify-tag.sh saiu com status ${verified.status}: ${verified.stderr}`);
  }
  if (!isPrereleaseName(tag)) {
    return refused('tag-verify', 'name-not-prerelease', `'${tag}' não é de pré-versão`);
  }

  const parsed = git(['rev-parse', '--verify', `${ref}^{commit}`], env, deps);
  if (parsed.status !== 0) throw new Error(`git rev-parse falhou: ${parsed.stderr}`);
  const commit = parsed.stdout.trim();
  if (commit !== run.head_sha) {
    return refused(
      'check',
      'tag-moved',
      `a tag marca ${commit}; a execução foi de ${run.head_sha}`,
    );
  }

  const failedJob = refuseFailedJob(jobsFile);
  if (failedJob) return failedJob;
  outputs.commit = commit;
  return null;
}

/**
 * Recusa pelo primeiro job exigido sem sucesso, inclusive o que não está na lista.
 *
 * @param {string} jobsFile resposta da API de jobs da execução de origem
 * @returns {Refusal | null}
 */
function refuseFailedJob(jobsFile) {
  /** @type {{ readonly name: string, readonly conclusion: string | null }[]} */
  const jobs = readJson(jobsFile).jobs;
  for (const [name, stage] of REQUIRED_JOBS) {
    const conclusion = jobs.find((job) => job.name === name)?.conclusion;
    if (conclusion !== 'success') {
      const detail = `job ${name} sem sucesso (conclusão: ${conclusion ?? 'n/d'})`;
      return refused(stage, 'tag-job-failed', detail);
    }
  }
  return null;
}

/**
 * Verifica a tag com a lista de chaves da `main`; sem ela na `main`, o arquivo não é criado.
 *
 * @param {string} tag
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} deps
 */
function verifyWithMainList(tag, env, deps) {
  const dir = mkdtempSync(join(tmpdir(), 'tag-signers-'));
  try {
    const file = join(dir, 'allowed_signers_tags');
    const list = git(['show', `${MAIN_REF}:${SIGNERS}`], env, deps);
    if (list.status === 0) writeFileSync(file, list.stdout);
    return deps.verifyTag(tag, file, MAIN_REF);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {Deps}
 */
function defaultDeps(env) {
  const cwd = process.cwd();
  return {
    cwd,
    verifyTag: (tag, signersFile, mainRef) => {
      const r = spawnSync('bash', [VERIFY_TAG, tag, signersFile, mainRef], {
        cwd,
        env,
        encoding: 'utf8',
      });
      return { status: r.status, stderr: r.stderr ?? String(r.error) };
    },
  };
}

/**
 * @param {readonly string[]} args
 * @param {NodeJS.ProcessEnv} env
 * @param {Deps} deps
 */
function git(args, env, { cwd }) {
  return spawnSync('git', args, { cwd, env, encoding: 'utf8' });
}

/**
 * @param {readonly string[]} argv
 * @returns {string | undefined}
 */
function readJobsOption(argv) {
  try {
    return parseArgs({ args: [...argv], options: { jobs: { type: 'string' } } }).values.jobs;
  } catch (cause) {
    throw new UsageError(cause instanceof Error ? cause.message : String(cause), { cause });
  }
}

/** @param {string} file */
function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * A linha `Erro:` do script, que vem depois do que o Git escrever.
 *
 * @param {string} stderr
 */
function errorLine(stderr) {
  const line = stderr.split('\n').findLast((text) => text.startsWith('Erro:'));
  return line ?? `verify-tag.sh recusou a tag sem linha de erro: ${stderr}`;
}

/** @param {NodeJS.ProcessEnv} env */
function notMain(env) {
  return refused('check', 'not-main', `pedido a partir de ${env.GITHUB_REF}, não da main`);
}

/**
 * @param {string} stage
 * @param {string} reason
 * @param {string} detail
 * @returns {Refusal}
 */
function refused(stage, reason, detail) {
  return { stage, reason, detail };
}

/**
 * Uma linha por chave, em `GITHUB_OUTPUT` ou, sem a variável, na saída padrão.
 *
 * @param {NodeJS.ProcessEnv} env
 * @param {Outputs} outputs
 */
function writeOutputs(env, outputs) {
  const text = Object.entries(outputs)
    .map(([key, value]) => `${key}=${value.replace(/[\r\n]/g, ' ')}\n`)
    .join('');
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, text);
  else process.stdout.write(text);
}

if (import.meta.main) {
  process.exitCode = runCheckRequest(process.argv.slice(2), process.env);
}
