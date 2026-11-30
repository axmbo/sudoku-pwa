// @ts-check
// Resultado de uma publicação ou operação em homologação, informado ao Diretor (spec 006).
// Uso: node scripts/ci/report.mjs [--operation publish|retire|init|restore] [--version <tag>]
//      [--measurement <measure.json>]
// Lê `NEEDS_JSON`, `GITHUB_EVENT_NAME` e `GITHUB_EVENT_PATH`; escreve em `GITHUB_STEP_SUMMARY`.

import { appendFileSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

/**
 * @typedef {'publish' | 'retire' | 'init' | 'restore'} RunOperation
 *
 * @typedef {'check' | 'prepare' | 'deploy' | 'rollback' | 'settle'} JobName
 *
 * @typedef {'tag-verify' | 'tag-build' | 'tag-attest' | JobName} Stage
 *
 * @typedef {import('./ledger.mjs').Refusal
 *   | 'not-main' | 'origin-not-release' | 'tag-rejected' | 'tag-moved' | 'tag-job-failed'
 *   | 'version-required' | 'version-not-allowed'
 *   | 'storage-missing' | 'storage-exists' | 'storage-corrupt' | 'provenance'
 *   | 'live-state-diverged' | 'url-check-failed' | 'store-push-rejected'
 *   | 'cache-window-incomplete' | 'cancelled' | 'unexpected'} ReasonCode
 *
 * @typedef {{
 *   readonly result: 'success' | 'failure' | 'cancelled' | 'skipped',
 *   readonly outputs: Readonly<Record<string, string>>,
 * }} JobFact
 *
 * @typedef {{
 *   readonly operation: RunOperation,
 *   readonly jobs: Readonly<Record<JobName, JobFact>>,
 * }} RunFacts
 *
 * @typedef {{ readonly kind: 'published', readonly url: string, readonly confirmedByRollback: boolean }
 *   | { readonly kind: 'unchanged', readonly url: string }
 *   | { readonly kind: 'retired' }
 *   | { readonly kind: 'retire-unfinished', readonly reason: ReasonCode }
 *   | { readonly kind: 'initialized' | 'restored' }
 *   | {
 *       readonly kind: 'refused' | 'failed',
 *       readonly stage: Stage,
 *       readonly reason: ReasonCode,
 *       readonly detail: string,
 *       readonly live: 'unchanged' | 'unconfirmed',
 *     }} Outcome
 *
 * @typedef {import('./measure.mjs').Measurement} Measurement
 */

/** @type {readonly RunOperation[]} */
const OPERATIONS = ['publish', 'retire', 'init', 'restore'];
/** @type {ReadonlyMap<unknown, RunOperation>} */
const MANUAL_OPERATIONS = new Map([
  ['retirar', 'retire'],
  ['iniciar', 'init'],
  ['restaurar', 'restore'],
]);
/** @type {readonly JobName[]} */
const JOB_NAMES = ['check', 'prepare', 'deploy', 'rollback', 'settle'];
/** Motivos que são recusa do pedido; com qualquer outro, antes do envio, houve falha. */
const REFUSALS = new Set([
  'not-main',
  'origin-not-release',
  'tag-moved',
  'tag-rejected',
  'name-not-prerelease',
  'name-bound-to-other-content',
  'not-online',
  'version-required',
  'version-not-allowed',
]);
const SUCCESS_KINDS = new Set(['published', 'unchanged', 'initialized', 'restored', 'retired']);

class UsageError extends Error {}

/**
 * A primeira situação que casa decide (plano 006, "Resultado ao Diretor").
 *
 * @param {RunFacts} facts
 * @returns {Outcome}
 */
export function toOutcome({ operation, jobs }) {
  const { check, prepare, deploy, rollback, settle } = jobs;
  if (check.result !== 'success') return stoppedBeforeDeploy('check', check);
  if (prepare.result !== 'success') {
    const stopped = stoppedBeforeDeploy('prepare', prepare);
    // Só o `prepare` observa o site: a divergência vinda dele deixa o estado em dúvida.
    return stopped.reason === 'live-state-diverged' ? { ...stopped, live: 'unconfirmed' } : stopped;
  }
  const url = prepare.outputs.url ?? '';
  if (prepare.outputs.decision === 'unchanged') return { kind: 'unchanged', url };
  if (deploy.outputs.confirmed === 'true') return applied(operation, settle, url, false);

  // `restored` sai antes do envio da reversão: sem o sucesso dela, não prova o que está no ar.
  const restored = rollback.result === 'success' ? rollback.outputs.restored : undefined;
  if (restored === 'next') return applied(operation, settle, url, true);
  return {
    kind: 'failed',
    ...problemOf('deploy', deploy),
    live: restored === 'previous' ? 'unchanged' : 'unconfirmed',
  };
}

/**
 * @param {'check' | 'prepare'} name
 * @param {JobFact} job
 */
function stoppedBeforeDeploy(name, job) {
  const problem = problemOf(name, job);
  return {
    kind: /** @type {'refused' | 'failed'} */ (REFUSALS.has(problem.reason) ? 'refused' : 'failed'),
    ...problem,
    live: /** @type {'unchanged' | 'unconfirmed'} */ ('unchanged'),
  };
}

/**
 * Etapa, motivo e detalhe pelas saídas do job; sem elas, pelo que se sabe dele.
 *
 * @param {JobName} name
 * @param {JobFact} job
 * @returns {{ stage: Stage, reason: ReasonCode, detail: string }}
 */
function problemOf(name, { result, outputs }) {
  return {
    stage: /** @type {Stage} */ (outputs.stage || name),
    reason: /** @type {ReasonCode} */ (
      outputs.reason || (result === 'cancelled' ? 'cancelled' : 'unexpected')
    ),
    detail: outputs.detail ?? '',
  };
}

/**
 * O armazenamento foi enviado: o resultado é o da operação pedida.
 *
 * @param {RunOperation} operation
 * @param {JobFact} settle
 * @param {string} url
 * @param {boolean} confirmedByRollback
 * @returns {Outcome}
 */
function applied(operation, settle, url, confirmedByRollback) {
  switch (operation) {
    case 'publish':
      return { kind: 'published', url, confirmedByRollback };
    case 'init':
      return { kind: 'initialized' };
    case 'restore':
      return { kind: 'restored' };
    case 'retire':
      return settle.outputs.concluded === 'true'
        ? { kind: 'retired' }
        : { kind: 'retire-unfinished', reason: problemOf('settle', settle).reason };
  }
}

/**
 * @param {string} version nome da versão; vazio nas operações sem versão
 * @param {Outcome} outcome
 * @param {Measurement} [measurement] sem ela, a publicação mostra `n/d`
 * @returns {string} texto em Markdown para o resumo da execução
 */
export function renderReport(version, outcome, measurement) {
  const lines = ['## Homologação', ''];
  if (version !== '') lines.push(`Tag: ${version}`, '');
  lines.push(...describeOutcome(outcome));
  if (outcome.kind === 'published' || measurement) {
    lines.push('', ...describeMeasurement(measurement));
  }
  return `${lines.join('\n')}\n`;
}

/**
 * @param {Outcome} outcome
 * @returns {string[]} um parágrafo ou item por linha
 */
function describeOutcome(outcome) {
  switch (outcome.kind) {
    case 'published': {
      const lines = ['Resultado: versão publicada.', '', `Endereço: ${outcome.url}`];
      if (outcome.confirmedByRollback) lines.push('', 'Publicação confirmada pela reversão.');
      return lines;
    }
    case 'unchanged':
      return ['Resultado: a versão já estava no ar; nada mudou.', '', `Endereço: ${outcome.url}`];
    case 'retired':
      return ['Resultado: retirada concluída.'];
    case 'retire-unfinished':
      return [
        'Resultado: a retirada foi aplicada, mas não foi concluída: falta confirmar que o ' +
          'endereço deixou de abrir o jogo.',
        '',
        `Motivo: ${outcome.reason}`,
      ];
    case 'initialized':
      return ['Resultado: armazenamento iniciado.'];
    case 'restored':
      return ['Resultado: site restaurado.'];
    case 'refused':
    case 'failed': {
      const lines = [
        `Resultado: ${outcome.kind === 'refused' ? 'pedido recusado' : 'falha'}.`,
        '',
        `- Etapa: ${outcome.stage}`,
        `- Motivo: ${outcome.reason}`,
      ];
      if (outcome.detail !== '') lines.push(`- Detalhe: ${outcome.detail}`);
      lines.push(
        '',
        outcome.live === 'unchanged'
          ? 'Nada novo foi publicado.'
          : 'Estado no ar não confirmado: confira o site antes de uma nova operação.',
      );
      return lines;
    }
  }
}

/**
 * @param {Measurement | undefined} measurement
 * @returns {string[]}
 */
function describeMeasurement(measurement) {
  const status = { met: 'orçamento atendido', 'not-met': 'orçamento não atendido', 'n/d': 'n/d' };
  const met = new Map([
    [true, 'atende'],
    [false, 'não atende'],
  ]);
  return [
    `Medição em celular: ${status[measurement?.status ?? 'n/d']}`,
    '',
    ...(measurement?.rows ?? []).map(
      (row) => `- ${row.metric}: ${row.value}${row.met === 'n/d' ? '' : ` (${met.get(row.met)})`}`,
    ),
  ];
}

/**
 * @param {readonly string[]} argv
 * @param {NodeJS.ProcessEnv} env
 * @returns {number} código de saída: 0 sucesso, 1 recusa, falha ou erro inesperado, 2 uso
 */
function runReport(argv, env) {
  try {
    const options = readOptions(argv);
    const jobs = readJobs(env.NEEDS_JSON);
    const event = readEvent(env);
    const operation = readOperation(given(options.operation), event);
    const version = given(options.version) ?? event.version ?? '';
    const file = given(options.measurement);

    const outcome = toOutcome({ operation, jobs });
    const measurement = file === undefined ? undefined : readMeasurement(file);
    writeSummary(given(env.GITHUB_STEP_SUMMARY), renderReport(version, outcome, measurement));
    return SUCCESS_KINDS.has(outcome.kind) ? 0 : 1;
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(
        `${error.message}\nUso: report.mjs [--operation publish|retire|init|restore] ` +
          '[--version <tag>] [--measurement <measure.json>]',
      );
      return 2;
    }
    console.error(message(error));
    return 1;
  }
}

/** @param {readonly string[]} argv */
function readOptions(argv) {
  try {
    return parseArgs({
      args: [...argv],
      options: {
        operation: { type: 'string' },
        version: { type: 'string' },
        measurement: { type: 'string' },
      },
    }).values;
  } catch (cause) {
    throw new UsageError(message(cause), { cause });
  }
}

/**
 * Opção ou entrada vazia ou só com espaços vale como ausente.
 *
 * @param {unknown} value
 * @returns {string | undefined}
 */
function given(value) {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/**
 * Os fatos de cada job; o que não estiver em `NEEDS_JSON` vale `skipped`.
 *
 * @param {string | undefined} text `toJSON(needs)` do workflow
 * @returns {RunFacts['jobs']}
 */
function readJobs(text) {
  const json = given(text);
  if (json === undefined) throw new UsageError('NEEDS_JSON ausente');
  /** @type {unknown} */
  let needs;
  try {
    needs = JSON.parse(json);
  } catch (cause) {
    throw new UsageError(`NEEDS_JSON ilegível: ${message(cause)}`, { cause });
  }
  if (!isObject(needs) || !Object.values(needs).every(isObject)) {
    throw new UsageError('NEEDS_JSON de forma errada: esperado um objeto por job');
  }
  const entries = JOB_NAMES.map((name) => {
    const entry = /** @type {Partial<JobFact>} */ (needs[name] ?? {});
    return [name, { result: entry.result ?? 'skipped', outputs: entry.outputs ?? {} }];
  });
  return /** @type {RunFacts['jobs']} */ (Object.fromEntries(entries));
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * O que o evento permite deduzir; arquivo ausente ou ilegível não deduz nada.
 *
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ operation?: RunOperation | undefined, version?: string | undefined }}
 */
function readEvent(env) {
  const name = env.GITHUB_EVENT_NAME;
  if (name !== 'workflow_run' && name !== 'workflow_dispatch') return {};
  /** @type {any} */
  const event = readJson(env.GITHUB_EVENT_PATH);
  if (name === 'workflow_run') {
    return { operation: 'publish', version: given(event?.workflow_run?.head_branch) };
  }
  return {
    operation: MANUAL_OPERATIONS.get(event?.inputs?.operacao),
    version: given(event?.inputs?.version),
  };
}

/**
 * @param {string | undefined} option
 * @param {{ operation?: RunOperation | undefined }} event
 * @returns {RunOperation}
 */
function readOperation(option, event) {
  if (option === undefined) {
    if (event.operation) return event.operation;
    throw new UsageError('sem --operation e sem como deduzir a operação do evento');
  }
  const operation = OPERATIONS.find((name) => name === option);
  if (!operation) throw new UsageError(`operação desconhecida em --operation: ${option}`);
  return operation;
}

/**
 * @param {string} file
 * @returns {Measurement | undefined} `undefined` se ilegível ou de forma errada
 */
function readMeasurement(file) {
  const value = readJson(file);
  return isMeasurement(value) ? value : undefined;
}

/**
 * @param {unknown} value
 * @returns {value is Measurement}
 */
function isMeasurement(value) {
  if (!isObject(value) || !Array.isArray(value.rows)) return false;
  return (
    ['met', 'not-met', 'n/d'].includes(/** @type {string} */ (value.status)) &&
    value.rows.every(
      (row) =>
        isObject(row) &&
        typeof row.metric === 'string' &&
        (typeof row.value === 'number' || row.value === 'n/d') &&
        (typeof row.met === 'boolean' || row.met === 'n/d'),
    )
  );
}

/**
 * @param {string | undefined} file
 * @returns {unknown} `undefined` se o arquivo estiver ausente ou ilegível
 */
function readJson(file) {
  if (given(file) === undefined) return undefined;
  try {
    return JSON.parse(readFileSync(String(file), 'utf8'));
  } catch {
    return undefined;
  }
}

/**
 * @param {string | undefined} file sem ele, o texto sai na saída padrão
 * @param {string} text
 */
function writeSummary(file, text) {
  if (file === undefined) {
    process.stdout.write(text);
    return;
  }
  try {
    appendFileSync(file, text);
  } catch (cause) {
    throw new Error(`não foi possível gravar o resumo em ${file}: ${message(cause)}`, { cause });
  }
}

/** @param {unknown} error */
function message(error) {
  return error instanceof Error ? error.message : String(error);
}

if (import.meta.main) {
  process.exitCode = runReport(process.argv.slice(2), process.env);
}
