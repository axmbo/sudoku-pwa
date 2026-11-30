import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  loadReport,
  NOTHING_PUBLISHED,
  UNCONFIRMED,
  type JobFact,
  type JobName,
  type Measurement,
  type Outcome,
  type ReasonCode,
  type RunFacts,
  type RunOperation,
  type Stage,
} from './report-contract';
import { removeTempDirs, tempDir } from './site-contract';

const script = fileURLToPath(new URL('../../scripts/ci/report.mjs', import.meta.url));
const SPAWN_TIMEOUT = 20_000;

const TAG = 'v0.1.0-rc.1';
// Três endereços diferentes: só o do `prepare` pode chegar ao relatório.
const PREPARE_URL = 'https://sudoku.example/hml/v0.1.0-rc.1/';
const DEPLOY_URL = 'https://endereco-do-envio.example/';
const ROLLBACK_URL = 'https://endereco-da-reversao.example/';
const DETAIL = 'saída do comando que parou';

const CONCLUDED = /retirada( foi)? concluída/i;
const NOT_CONCLUDED = /não( foi)? concluída/i;
const NOT_APPLIED = /não( foi)? aplicada/i;
const BY_ROLLBACK = /confirmada pela reversão/i;

/** O código inteiro: `check` não casa dentro de `url-check-failed`. */
function token(code: string): RegExp {
  return new RegExp(`(?<![\\w-])${code}(?![\\w-])`, 'i');
}

const job = (result: JobFact['result'], outputs: JobFact['outputs'] = {}): JobFact => ({
  result,
  outputs,
});
const ok = (outputs: JobFact['outputs'] = {}) => job('success', outputs);
const SKIPPED = job('skipped');

const APPLY = ok({ decision: 'apply', url: PREPARE_URL });
const UNCHANGED = ok({ decision: 'unchanged', url: PREPARE_URL });
const CONFIRMED = ok({ confirmed: 'true', url: DEPLOY_URL });
const SETTLED = ok({ concluded: 'true' });

function broke(
  stage: Stage,
  reason: ReasonCode,
  result: JobFact['result'] = 'failure',
  extra: JobFact['outputs'] = {},
): JobFact {
  return job(result, { stage, reason, detail: DETAIL, ...extra });
}

const DEPLOY_FAILED = broke('deploy', 'url-check-failed', 'failure', { url: DEPLOY_URL });
const reverted = (restored: string, result: JobFact['result'] = 'success') =>
  job(result, { restored, url: ROLLBACK_URL });
const UNSETTLED = broke('settle', 'cache-window-incomplete', 'failure', { concluded: 'false' });

/** Uma execução em que o `check` passou e o `prepare` decidiu publicar; o resto não rodou. */
function facts(
  jobs: Partial<Record<JobName, JobFact>> = {},
  operation: RunOperation = 'publish',
): RunFacts {
  return {
    operation,
    jobs: {
      check: ok(),
      prepare: APPLY,
      deploy: SKIPPED,
      rollback: SKIPPED,
      settle: SKIPPED,
      ...jobs,
    },
  };
}

async function outcomeOf(run: RunFacts): Promise<Outcome> {
  return (await loadReport()).toOutcome(run);
}

async function render(outcome: Outcome, measurement?: Measurement): Promise<string> {
  return (await loadReport()).renderReport(TAG, outcome, measurement);
}

const stopped = (
  kind: 'refused' | 'failed',
  stage: Stage,
  reason: ReasonCode,
  live: 'unchanged' | 'unconfirmed' = 'unchanged',
) => ({ kind, stage, reason, detail: expect.any(String), live });

const published = (confirmedByRollback: boolean) => ({
  kind: 'published' as const,
  url: PREPARE_URL,
  confirmedByRollback,
});

function measured(lcpMet: boolean): Measurement {
  return {
    status: lcpMet ? 'met' : 'not-met',
    rows: [
      { metric: 'lcp-ms', value: 2345, met: lcpMet },
      { metric: 'tbt-ms', value: 123, met: true },
      { metric: 'performance', value: 97, met: true },
      { metric: 'accessibility', value: 100, met: true },
      { metric: 'best-practices', value: 96, met: true },
    ],
  };
}

const VALUES = [/(?<!\d)2[.\s]?345(?!\d)/, /(?<!\d)123(?!\d)/, /(?<!\d)97(?!\d)/, /100/, /96/];

describe('report.mjs: renderReport', () => {
  it('CA-006-02: publicação e nome já no ar mostram a tag e o endereço, sem dizer que nada foi publicado', async () => {
    for (const outcome of [published(false), { kind: 'unchanged', url: PREPARE_URL } as const]) {
      const text = await render(outcome);

      expect(text).toMatch(token(TAG));
      expect(text).toContain(PREPARE_URL);
      expect(text).not.toMatch(NOTHING_PUBLISHED);
      expect(text).not.toMatch(UNCONFIRMED);
      expect(text).not.toMatch(BY_ROLLBACK);
    }
  });

  it('CA-006-02: a publicação confirmada pela reversão é marcada como tal', async () => {
    const text = await render(published(true));

    expect(text).toContain(PREPARE_URL);
    expect(text).toMatch(BY_ROLLBACK);
    expect(text).not.toMatch(NOTHING_PUBLISHED);
    expect(text).not.toMatch(UNCONFIRMED);
  });

  it('CA-006-02: cada resultado de sucesso tem um texto próprio', async () => {
    const outcomes: Outcome[] = [
      published(false),
      { kind: 'unchanged', url: PREPARE_URL },
      { kind: 'retired' },
      { kind: 'initialized' },
      { kind: 'restored' },
    ];
    const texts = await Promise.all(outcomes.map((outcome) => render(outcome)));

    expect(new Set(texts).size).toBe(outcomes.length);
    for (const text of texts) {
      expect(text.trim()).not.toBe('');
      expect(text).not.toMatch(NOTHING_PUBLISHED);
      expect(text).not.toMatch(UNCONFIRMED);
    }
  });

  it.each([
    { ca: 'CA-006-02', kind: 'refused', stage: 'check', reason: 'not-main' },
    { ca: 'CA-006-11', kind: 'failed', stage: 'prepare', reason: 'storage-corrupt' },
    { ca: 'CA-006-11', kind: 'failed', stage: 'deploy', reason: 'url-check-failed' },
    { ca: 'CA-006-09', kind: 'failed', stage: 'tag-build', reason: 'tag-job-failed' },
    { ca: 'CA-006-10', kind: 'failed', stage: 'tag-attest', reason: 'tag-job-failed' },
    { ca: 'CA-006-10', kind: 'failed', stage: 'prepare', reason: 'provenance' },
    { ca: 'CA-006-25', kind: 'refused', stage: 'prepare', reason: 'name-bound-to-other-content' },
    { ca: 'CA-006-27', kind: 'refused', stage: 'prepare', reason: 'name-not-prerelease' },
    { ca: 'CA-006-24', kind: 'refused', stage: 'prepare', reason: 'not-online' },
  ] as const)(
    '$ca: $kind em $stage por $reason mostra tag, etapa, motivo e que nada novo foi publicado',
    async ({ kind, stage, reason }) => {
      const text = await render({ kind, stage, reason, detail: DETAIL, live: 'unchanged' });

      expect(text).toMatch(token(TAG));
      expect(text).toMatch(token(stage));
      expect(text).toMatch(token(reason));
      expect(text).toMatch(NOTHING_PUBLISHED);
      expect(text).not.toMatch(UNCONFIRMED);
    },
  );

  it.each([
    { stage: 'deploy', reason: 'url-check-failed' },
    { stage: 'prepare', reason: 'live-state-diverged' },
  ] as const)(
    'CA-006-11: estado não confirmado ($reason) diz isso e nunca que nada foi publicado',
    async ({ stage, reason }) => {
      const text = await render({
        kind: 'failed',
        stage,
        reason,
        detail: DETAIL,
        live: 'unconfirmed',
      });

      expect(text).toMatch(token(TAG));
      expect(text).toMatch(token(stage));
      expect(text).toMatch(token(reason));
      expect(text).toMatch(UNCONFIRMED);
      expect(text).not.toMatch(NOTHING_PUBLISHED);
    },
  );

  it('CA-006-22: a retirada concluída é informada com a tag', async () => {
    const text = await render({ kind: 'retired' });

    expect(text).toMatch(token(TAG));
    expect(text).toMatch(CONCLUDED);
    expect(text).not.toMatch(NOT_CONCLUDED);
    expect(text).not.toMatch(NOTHING_PUBLISHED);
    expect(text).not.toMatch(UNCONFIRMED);
  });

  it('CA-006-24: a retirada não concluída traz o motivo e não se diz "não aplicada"', async () => {
    const text = await render({ kind: 'retire-unfinished', reason: 'cache-window-incomplete' });

    expect(text).toMatch(token(TAG));
    expect(text).toMatch(NOT_CONCLUDED);
    expect(text).toMatch(token('cache-window-incomplete'));
    expect(text).not.toMatch(CONCLUDED);
    expect(text).not.toMatch(NOT_APPLIED);
    expect(text).not.toMatch(NOTHING_PUBLISHED);
    expect(text).not.toMatch(UNCONFIRMED);
  });

  it('CA-006-13: o resumo da tag traz cada métrica e o valor medido', async () => {
    const measurement = measured(true);
    const text = await render(published(false), measurement);

    expect(text).toMatch(token(TAG));
    expect(text).toContain(PREPARE_URL);
    for (const { metric } of measurement.rows) expect(text).toMatch(token(metric));
    for (const value of VALUES) expect(text).toMatch(value);
    expect(text).not.toMatch(/n\/d/);
  });

  it('CA-006-13: o resumo distingue orçamento atendido de não atendido', async () => {
    const met = await render(published(false), measured(true));
    const notMet = await render(published(false), measured(false));

    expect(notMet).not.toBe(met);
    expect(notMet).toMatch(VALUES[0] ?? /impossível/);
    expect(notMet).not.toMatch(NOTHING_PUBLISHED);
  });

  it.each([
    { name: 'sem medição', measurement: undefined },
    { name: 'com medição vazia', measurement: { status: 'n/d', rows: [] } satisfies Measurement },
    {
      name: 'com uma métrica sem valor',
      measurement: {
        status: 'n/d',
        rows: [
          { metric: 'lcp-ms', value: 'n/d', met: 'n/d' },
          { metric: 'tbt-ms', value: 123, met: true },
        ],
      } satisfies Measurement,
    },
  ])('CA-006-13: publicação $name mostra n/d', async ({ measurement }) => {
    const text = await render(published(false), measurement);

    expect(text).toMatch(token(TAG));
    expect(text).toMatch(/n\/d/);
  });
});

describe('report.mjs: toOutcome, tabela "Resultado ao Diretor"', () => {
  // Linha 1. Os jobs seguintes dizem sucesso de propósito: a primeira situação que casa decide.
  it.each([
    { ca: 'CA-006-02', kind: 'refused', stage: 'check', reason: 'not-main' },
    { ca: 'CA-006-02', kind: 'refused', stage: 'tag-verify', reason: 'tag-rejected' },
    { ca: 'CA-006-09', kind: 'failed', stage: 'tag-build', reason: 'tag-job-failed' },
    { ca: 'CA-006-10', kind: 'failed', stage: 'tag-attest', reason: 'tag-job-failed' },
  ] as const)(
    '$ca: check sem sucesso ($stage, $reason) decide, com o estado inalterado',
    async ({ kind, stage, reason }) => {
      const outcome = await outcomeOf(
        facts({
          check: broke(stage, reason),
          prepare: broke('prepare', 'live-state-diverged'),
          deploy: CONFIRMED,
          rollback: reverted('next'),
          settle: SETTLED,
        }),
      );

      expect(outcome).toEqual({ kind, stage, reason, detail: DETAIL, live: 'unchanged' });
    },
  );

  it.each([
    { ca: 'CA-006-25', kind: 'refused', reason: 'name-bound-to-other-content' },
    { ca: 'CA-006-10', kind: 'failed', reason: 'provenance' },
  ] as const)(
    '$ca: prepare sem sucesso ($reason) decide, com o estado inalterado',
    async ({ kind, reason }) => {
      const outcome = await outcomeOf(
        facts({
          prepare: broke('prepare', reason, 'failure', { decision: 'unchanged' }),
          deploy: CONFIRMED,
          rollback: reverted('next'),
        }),
      );

      expect(outcome).toEqual({
        kind,
        stage: 'prepare',
        reason,
        detail: DETAIL,
        live: 'unchanged',
      });
    },
  );

  it('CA-006-11: divergência no prepare deixa o estado no ar não confirmado', async () => {
    const outcome = await outcomeOf(facts({ prepare: broke('prepare', 'live-state-diverged') }));

    expect(outcome).toEqual({
      kind: 'failed',
      stage: 'prepare',
      reason: 'live-state-diverged',
      detail: DETAIL,
      live: 'unconfirmed',
    });
  });

  it('CA-006-02: nome já no ar dá unchanged com o endereço do prepare', async () => {
    const outcome = await outcomeOf(
      facts({
        prepare: UNCHANGED,
        deploy: CONFIRMED,
        rollback: reverted('previous', 'failure'),
      }),
    );

    expect(outcome).toEqual({ kind: 'unchanged', url: PREPARE_URL });
  });

  it.each([
    { operation: 'publish', expected: published(false) },
    { operation: 'init', expected: { kind: 'initialized' } },
    { operation: 'restore', expected: { kind: 'restored' } },
  ] as const)(
    'CA-006-02: deploy confirmado em $operation dá o sucesso da operação',
    async ({ operation, expected }) => {
      const outcome = await outcomeOf(facts({ deploy: CONFIRMED }, operation));

      expect(outcome).toEqual(expected);
    },
  );

  it.each(['failure', 'cancelled'] as const)(
    'CA-006-11: com confirmed, o deploy que termina em %s continua publicado, sem olhar a reversão',
    async (result) => {
      const outcome = await outcomeOf(
        facts({
          deploy: job(result, { confirmed: 'true', url: DEPLOY_URL }),
          rollback: reverted('previous'),
        }),
      );

      expect(outcome).toEqual(published(false));
    },
  );

  const SETTLE_CASES = [
    { name: 'não confirma o 404', settle: UNSETTLED, reason: 'cache-window-incomplete' },
    { name: 'é cancelado sem saída', settle: job('cancelled'), reason: 'cancelled' },
    { name: 'falha sem saída', settle: job('failure'), reason: 'unexpected' },
    { name: 'é pulado', settle: SKIPPED, reason: 'unexpected' },
  ] as const;

  it('CA-006-22: retirada confirmada pelo deploy e concluída pelo settle dá retired', async () => {
    const outcome = await outcomeOf(facts({ deploy: CONFIRMED, settle: SETTLED }, 'retire'));

    expect(outcome).toEqual({ kind: 'retired' });
  });

  it.each(SETTLE_CASES)(
    'CA-006-24: retirada confirmada em que o settle $name fica não concluída',
    async ({ settle, reason }) => {
      const outcome = await outcomeOf(facts({ deploy: CONFIRMED, settle }, 'retire'));

      expect(outcome).toEqual({ kind: 'retire-unfinished', reason });
    },
  );

  it.each([
    { operation: 'publish', expected: published(true) },
    { operation: 'init', expected: { kind: 'initialized' } },
    { operation: 'restore', expected: { kind: 'restored' } },
  ] as const)(
    'CA-006-02: sem confirmed, a reversão com restored=next confirma $operation',
    async ({ operation, expected }) => {
      for (const deploy of [DEPLOY_FAILED, job('cancelled'), SKIPPED]) {
        const outcome = await outcomeOf(facts({ deploy, rollback: reverted('next') }, operation));

        expect(outcome).toEqual(expected);
      }
    },
  );

  it('CA-006-22: retirada confirmada pela reversão e concluída dá retired', async () => {
    const outcome = await outcomeOf(
      facts({ deploy: DEPLOY_FAILED, rollback: reverted('next'), settle: SETTLED }, 'retire'),
    );

    expect(outcome).toEqual({ kind: 'retired' });
  });

  it.each(SETTLE_CASES)(
    'CA-006-22: retirada confirmada pela reversão em que o settle $name nunca é "não aplicada"',
    async ({ settle, reason }) => {
      const outcome = await outcomeOf(
        facts({ deploy: DEPLOY_FAILED, rollback: reverted('next'), settle }, 'retire'),
      );

      expect(outcome).toEqual({ kind: 'retire-unfinished', reason });
      const text = await render(outcome);
      expect(text).toMatch(NOT_CONCLUDED);
      expect(text).not.toMatch(NOT_APPLIED);
      expect(text).not.toMatch(NOTHING_PUBLISHED);
    },
  );

  it.each(['publish', 'retire', 'init', 'restore'] as const)(
    'CA-006-11: reversão com restored=previous em %s dá a falha do deploy, com o estado inalterado',
    async (operation) => {
      // A reversão confirma o que ela repôs: o `confirmed` dela não vale pelo do deploy.
      const rollback = ok({ restored: 'previous', confirmed: 'true', url: ROLLBACK_URL });
      const outcome = await outcomeOf(
        facts({ deploy: DEPLOY_FAILED, rollback, settle: UNSETTLED }, operation),
      );

      expect(outcome).toEqual({
        kind: 'failed',
        stage: 'deploy',
        reason: 'url-check-failed',
        detail: DETAIL,
        live: 'unchanged',
      });
    },
  );

  const UNPROVEN = [
    { name: 'é pulada', rollback: SKIPPED },
    { name: 'é pulada com restored=next', rollback: reverted('next', 'skipped') },
    { name: 'é cancelada com restored=next', rollback: reverted('next', 'cancelled') },
    { name: 'é cancelada com restored=previous', rollback: reverted('previous', 'cancelled') },
    { name: 'falha com restored=next', rollback: reverted('next', 'failure') },
    { name: 'falha com restored=previous', rollback: reverted('previous', 'failure') },
    { name: 'tem sucesso sem restored', rollback: ok() },
    { name: 'tem sucesso com restored vazio', rollback: reverted('') },
  ] as const;

  it.each(UNPROVEN)(
    'CA-006-11: sem confirmed e a reversão $name, o estado no ar não é confirmado',
    async ({ rollback }) => {
      for (const operation of ['publish', 'retire'] as const) {
        const outcome = await outcomeOf(
          facts({ deploy: DEPLOY_FAILED, rollback, settle: SETTLED }, operation),
        );

        expect(outcome).toEqual({
          kind: 'failed',
          stage: 'deploy',
          reason: 'url-check-failed',
          detail: DETAIL,
          live: 'unconfirmed',
        });
      }
    },
  );

  const NO_OUTPUT = [
    { result: 'cancelled', reason: 'cancelled' },
    { result: 'failure', reason: 'unexpected' },
    { result: 'skipped', reason: 'unexpected' },
  ] as const;

  describe.each(NO_OUTPUT)('job $result sem saída própria', ({ result, reason }) => {
    it(`CA-006-02: no check, dá falha em check por ${reason}, mesmo com o resto verde`, async () => {
      const outcome = await outcomeOf(
        facts({ check: job(result), prepare: UNCHANGED, deploy: CONFIRMED }),
      );

      expect(outcome).toEqual(stopped('failed', 'check', reason));
    });

    it(`CA-006-02: no prepare, dá falha em prepare por ${reason}`, async () => {
      const outcome = await outcomeOf(facts({ prepare: job(result), deploy: CONFIRMED }));

      expect(outcome).toEqual(stopped('failed', 'prepare', reason));
    });

    it(`CA-006-11: no deploy, dá falha em deploy por ${reason}, sem estado confirmado`, async () => {
      const outcome = await outcomeOf(facts({ deploy: job(result) }));

      expect(outcome).toEqual(stopped('failed', 'deploy', reason, 'unconfirmed'));
    });

    it(`CA-006-11: no deploy revertido, mantém o motivo ${reason} com o estado inalterado`, async () => {
      const outcome = await outcomeOf(
        facts({ deploy: job(result), rollback: reverted('previous') }),
      );

      expect(outcome).toEqual(stopped('failed', 'deploy', reason));
    });
  });

  it('CA-006-02: prepare pulado não vira unchanged', async () => {
    const outcome = await outcomeOf(facts({ prepare: job('skipped', UNCHANGED.outputs) }));

    expect(outcome).toEqual(stopped('failed', 'prepare', 'unexpected'));
  });

  it.each([
    { ca: 'CA-006-02', kind: 'refused', reason: 'not-main' },
    { ca: 'CA-006-02', kind: 'refused', reason: 'origin-not-release' },
    { ca: 'CA-006-02', kind: 'refused', reason: 'tag-moved' },
    { ca: 'CA-006-02', kind: 'refused', reason: 'tag-rejected' },
    { ca: 'CA-006-27', kind: 'refused', reason: 'name-not-prerelease' },
    { ca: 'CA-006-25', kind: 'refused', reason: 'name-bound-to-other-content' },
    { ca: 'CA-006-24', kind: 'refused', reason: 'not-online' },
    { ca: 'CA-006-24', kind: 'refused', reason: 'version-required' },
    { ca: 'CA-006-02', kind: 'refused', reason: 'version-not-allowed' },
    { ca: 'CA-006-09', kind: 'failed', reason: 'tag-job-failed' },
    { ca: 'CA-006-10', kind: 'failed', reason: 'provenance' },
    { ca: 'CA-006-11', kind: 'failed', reason: 'storage-corrupt' },
    { ca: 'CA-006-02', kind: 'failed', reason: 'unexpected' },
    { ca: 'CA-006-11', kind: 'failed', reason: 'storage-missing' },
    { ca: 'CA-006-11', kind: 'failed', reason: 'storage-exists' },
    { ca: 'CA-006-11', kind: 'failed', reason: 'url-check-failed' },
    { ca: 'CA-006-11', kind: 'failed', reason: 'store-push-rejected' },
    { ca: 'CA-006-24', kind: 'failed', reason: 'cache-window-incomplete' },
    { ca: 'CA-006-02', kind: 'failed', reason: 'cancelled' },
  ] as const)('$ca: o motivo $reason dá $kind', async ({ kind, reason }) => {
    const byCheck = await outcomeOf(facts({ check: broke('check', reason) }));
    const byPrepare = await outcomeOf(facts({ prepare: broke('prepare', reason) }));

    expect(byCheck).toEqual(stopped(kind, 'check', reason));
    expect(byPrepare).toEqual(stopped(kind, 'prepare', reason));
  });
});

type Needs = Partial<Record<JobName, JobFact>>;

interface Call {
  /** `null`: sem a variável. */
  readonly needs?: Needs | string | null;
  readonly argv?: readonly string[];
  readonly eventName?: string;
  /** Texto cru ou objeto do arquivo do evento. */
  readonly event?: unknown;
  readonly eventPath?: string;
  readonly summary?: boolean;
  /** Valor de `GITHUB_STEP_SUMMARY` no lugar do arquivo temporário. */
  readonly summaryPath?: string;
}

const PUBLISHED_RUN: Needs = { check: ok(), prepare: APPLY, deploy: CONFIRMED };
const RETIRED_RUN: Needs = { ...PUBLISHED_RUN, settle: SETTLED };

function run(call: Call = {}) {
  const dir = tempDir();
  const summaryFile = join(dir, 'summary.md');
  const outputFile = join(dir, 'output');
  const env: Record<string, string> = {
    PATH: process.env.PATH ?? '',
    GITHUB_OUTPUT: outputFile,
  };
  const needs = call.needs === undefined ? PUBLISHED_RUN : call.needs;
  if (needs !== null) env.NEEDS_JSON = typeof needs === 'string' ? needs : JSON.stringify(needs);
  if (call.eventName !== undefined) env.GITHUB_EVENT_NAME = call.eventName;
  if (call.event !== undefined) {
    const file = join(dir, 'event.json');
    writeFileSync(file, typeof call.event === 'string' ? call.event : JSON.stringify(call.event));
    env.GITHUB_EVENT_PATH = file;
  }
  if (call.eventPath !== undefined) env.GITHUB_EVENT_PATH = call.eventPath;
  if (call.summary !== false) env.GITHUB_STEP_SUMMARY = call.summaryPath ?? summaryFile;

  const reply = spawnSync(process.execPath, [script, ...(call.argv ?? [])], {
    cwd: dir,
    env,
    encoding: 'utf8',
    timeout: SPAWN_TIMEOUT,
  });
  const read = (file: string) => (existsSync(file) ? readFileSync(file, 'utf8') : '');
  return {
    status: reply.status,
    stdout: reply.stdout,
    stderr: reply.stderr,
    summary: read(summaryFile),
    output: read(outputFile),
  };
}

const named = (operation: RunOperation, version = TAG) => [
  '--operation',
  operation,
  '--version',
  version,
];

const WORKFLOW_RUN = {
  eventName: 'workflow_run',
  event: { workflow_run: { head_branch: TAG } },
};

const dispatch = (operacao: string, version?: string) => ({
  eventName: 'workflow_dispatch',
  event: { inputs: { operacao, ...(version === undefined ? {} : { version }) } },
});

describe('report.mjs: comando', () => {
  afterEach(removeTempDirs);

  it.each([
    { name: 'published', operation: 'publish', needs: PUBLISHED_RUN, expected: published(false) },
    {
      name: 'published pela reversão',
      operation: 'publish',
      needs: { check: ok(), prepare: APPLY, deploy: DEPLOY_FAILED, rollback: reverted('next') },
      expected: published(true),
    },
    {
      name: 'unchanged',
      operation: 'publish',
      needs: { check: ok(), prepare: UNCHANGED },
      expected: { kind: 'unchanged', url: PREPARE_URL },
    },
    {
      name: 'initialized',
      operation: 'init',
      needs: PUBLISHED_RUN,
      expected: { kind: 'initialized' },
    },
    {
      name: 'restored',
      operation: 'restore',
      needs: PUBLISHED_RUN,
      expected: { kind: 'restored' },
    },
    { name: 'retired', operation: 'retire', needs: RETIRED_RUN, expected: { kind: 'retired' } },
  ] as const)(
    'CA-006-02: resultado $name sai 0 e grava o texto no resumo',
    async ({ operation, needs, expected }) => {
      const reply = run({ needs, argv: named(operation) });

      expect(reply.status, reply.stderr).toBe(0);
      const { renderReport } = await loadReport();
      expect(reply.summary).toContain(renderReport(TAG, expected));
      expect(reply.summary).toMatch(token(TAG));
      expect(reply.summary).not.toMatch(NOTHING_PUBLISHED);
      expect(reply.summary).not.toContain(DEPLOY_URL);
      expect(reply.summary).not.toContain(ROLLBACK_URL);
      expect(reply.output).toBe('');
    },
  );

  it.each([
    {
      ca: 'CA-006-27',
      name: 'refused',
      operation: 'publish',
      needs: { check: broke('check', 'name-not-prerelease') },
      expected: {
        kind: 'refused',
        stage: 'check',
        reason: 'name-not-prerelease',
        detail: DETAIL,
        live: 'unchanged',
      },
      phrases: [token('check'), token('name-not-prerelease'), NOTHING_PUBLISHED],
    },
    {
      ca: 'CA-006-09',
      name: 'failed na montagem',
      operation: 'publish',
      needs: { check: broke('tag-build', 'tag-job-failed') },
      expected: {
        kind: 'failed',
        stage: 'tag-build',
        reason: 'tag-job-failed',
        detail: DETAIL,
        live: 'unchanged',
      },
      phrases: [token('tag-build'), token('tag-job-failed'), NOTHING_PUBLISHED],
    },
    {
      ca: 'CA-006-11',
      name: 'failed sem estado confirmado',
      operation: 'publish',
      needs: { check: ok(), prepare: APPLY, deploy: DEPLOY_FAILED },
      expected: {
        kind: 'failed',
        stage: 'deploy',
        reason: 'url-check-failed',
        detail: DETAIL,
        live: 'unconfirmed',
      },
      phrases: [token('deploy'), token('url-check-failed'), UNCONFIRMED],
    },
    {
      ca: 'CA-006-24',
      name: 'retire-unfinished',
      operation: 'retire',
      needs: { ...PUBLISHED_RUN, settle: UNSETTLED },
      expected: { kind: 'retire-unfinished', reason: 'cache-window-incomplete' },
      phrases: [token('cache-window-incomplete'), NOT_CONCLUDED],
    },
  ] as const)(
    '$ca: resultado $name sai 1 e grava o texto no resumo',
    async ({ operation, needs, expected, phrases }) => {
      const reply = run({ needs, argv: named(operation) });

      expect(reply.status, reply.stderr).toBe(1);
      const { renderReport } = await loadReport();
      expect(reply.summary).toContain(renderReport(TAG, expected));
      expect(reply.summary).toMatch(token(TAG));
      for (const phrase of phrases) expect(reply.summary).toMatch(phrase);
      expect(reply.output).toBe('');
    },
  );

  it('CA-006-02: sem GITHUB_STEP_SUMMARY, o texto sai no stdout', async () => {
    const reply = run({ argv: named('publish'), summary: false });

    expect(reply.status, reply.stderr).toBe(0);
    expect(reply.stdout).toContain((await loadReport()).renderReport(TAG, published(false)));
  });

  it('CA-006-02: job ausente de NEEDS_JSON vale skipped, nunca sucesso', () => {
    const reply = run({ needs: {}, argv: named('publish') });

    expect(reply.status, reply.stderr).toBe(1);
    expect(reply.summary).toMatch(token('check'));
    expect(reply.summary).toMatch(token('unexpected'));
    expect(reply.summary).toMatch(NOTHING_PUBLISHED);
  });

  it('CA-006-02: sem a operação, a falha do check é informada com a tag do evento', () => {
    const reply = run({
      needs: { check: broke('tag-verify', 'tag-rejected') },
      ...WORKFLOW_RUN,
    });

    expect(reply.status, reply.stderr).toBe(1);
    expect(reply.summary).toMatch(token(TAG));
    expect(reply.summary).toMatch(token('tag-verify'));
    expect(reply.summary).toMatch(token('tag-rejected'));
    expect(reply.summary).toMatch(NOTHING_PUBLISHED);
  });

  it('CA-006-02: sem a operação, o evento workflow_run vale publish', async () => {
    // Com os mesmos jobs, só `publish` leva o endereço ao relatório.
    const reply = run({ needs: RETIRED_RUN, ...WORKFLOW_RUN });

    expect(reply.status, reply.stderr).toBe(0);
    expect(reply.summary).toContain((await loadReport()).renderReport(TAG, published(false)));
  });

  it.each([
    { operacao: 'retirar', version: TAG, expected: { kind: 'retired' } },
    { operacao: 'iniciar', version: undefined, expected: { kind: 'initialized' } },
    { operacao: 'restaurar', version: undefined, expected: { kind: 'restored' } },
  ] as const)(
    'CA-006-02: sem a operação, o evento manual $operacao é deduzido das entradas',
    async ({ operacao, version, expected }) => {
      const reply = run({ needs: RETIRED_RUN, ...dispatch(operacao, version) });

      expect(reply.status, reply.stderr).toBe(0);
      const { renderReport } = await loadReport();
      expect(reply.summary).toContain(renderReport(version ?? '', expected));
    },
  );

  it.each(['', '   '])(
    'CA-006-02: --operation e --version "%s" valem como ausentes na publicação',
    async (blank) => {
      const reply = run({
        argv: ['--operation', blank, '--version', blank],
        ...WORKFLOW_RUN,
      });

      expect(reply.status, reply.stderr).toBe(0);
      expect(reply.summary).toContain((await loadReport()).renderReport(TAG, published(false)));
    },
  );

  it.each(['', '   '])(
    'CA-006-02: --operation e --version "%s" valem como ausentes no disparo manual',
    async (blank) => {
      const reply = run({
        needs: RETIRED_RUN,
        argv: ['--operation', blank, '--version', blank],
        ...dispatch('retirar', TAG),
      });

      expect(reply.status, reply.stderr).toBe(0);
      expect(reply.summary).toContain((await loadReport()).renderReport(TAG, { kind: 'retired' }));
    },
  );

  it('CA-006-13: a medição do arquivo entra no resumo da tag', async () => {
    const file = join(tempDir(), 'measure.json');
    writeFileSync(file, JSON.stringify(measured(false)));

    const reply = run({ argv: [...named('publish'), '--measurement', file] });

    expect(reply.status, reply.stderr).toBe(0);
    const { renderReport } = await loadReport();
    expect(reply.summary).toContain(renderReport(TAG, published(false), measured(false)));
    for (const value of VALUES) expect(reply.summary).toMatch(value);
    expect(reply.summary).not.toMatch(/n\/d/);
  });

  it.each([
    { name: 'sem a opção', content: null, option: false },
    { name: 'com arquivo ausente', content: null, option: true },
    { name: 'com arquivo vazio', content: '', option: true },
    { name: 'com arquivo que não é JSON', content: '{"status":', option: true },
  ])('CA-006-13: publicação $name de medição mostra n/d e sai 0', ({ content, option }) => {
    const file = join(tempDir(), 'measure.json');
    if (content !== null) writeFileSync(file, content);

    const reply = run({
      argv: [...named('publish'), ...(option ? ['--measurement', file] : [])],
    });

    expect(reply.status, reply.stderr).toBe(0);
    expect(reply.summary).toMatch(token(TAG));
    expect(reply.summary).toContain(PREPARE_URL);
    expect(reply.summary).toMatch(/n\/d/);
  });

  it.each([
    { name: 'opção desconhecida', extra: ['--surpresa'], message: /--surpresa/ },
    { name: 'argumento solto', extra: ['sobrando'], message: /sobrando/ },
  ])('CA-006-02: $name sai 2', ({ extra, message }) => {
    const reply = run({ argv: [...named('publish'), ...extra] });

    expect(reply.status, reply.stderr).toBe(2);
    expect(reply.stderr).toMatch(message);
  });

  it.each([
    { name: 'ausente', needs: null },
    { name: 'vazio', needs: '' },
    { name: 'só com espaços', needs: '   ' },
    { name: 'cortado', needs: '{"check":' },
    { name: 'que não é JSON', needs: 'não é json' },
  ])('CA-006-02: NEEDS_JSON $name sai 2', ({ needs }) => {
    const reply = run({ needs, argv: named('publish') });

    expect(reply.status, reply.stderr).toBe(2);
    expect(reply.stderr).toMatch(/NEEDS_JSON/);
  });

  it.each([
    { name: 'sem evento', call: {} },
    { name: 'com outro evento', call: { eventName: 'push', event: {} } },
    { name: 'manual sem arquivo do evento', call: { eventName: 'workflow_dispatch' } },
    {
      name: 'manual com arquivo do evento ausente',
      call: { eventName: 'workflow_dispatch', eventPath: '/nao/existe/event.json' },
    },
    {
      name: 'manual com evento ilegível',
      call: { eventName: 'workflow_dispatch', event: '{"inputs":' },
    },
    { name: 'manual sem a operação', call: { eventName: 'workflow_dispatch', event: {} } },
    { name: 'manual com operação desconhecida', call: dispatch('apagar', TAG) },
  ])('CA-006-02: operação indeduzível ($name) sai 2', ({ call }) => {
    const reply = run(call);

    expect(reply.status, reply.stderr).toBe(2);
    expect(reply.stderr).toMatch(/opera(ção|tion)/i);
  });

  it('CA-006-02: resumo que não pode ser gravado sai 1, com resultado que sairia 0', () => {
    const blocked = tempDir();

    const writable = run({ argv: named('publish') });
    const reply = run({ argv: named('publish'), summaryPath: blocked });

    expect(writable.status, writable.stderr).toBe(0);
    expect(reply.status, reply.stderr).toBe(1);
    // O motivo cita o que não pôde ser gravado: sem o script, o Node também sai 1.
    expect(reply.stderr).toContain(blocked);
  });

  // Cada entrada difere de PUBLISHED_RUN, aceita, só pela forma.
  it.each([
    { name: 'nulo', needs: 'null' },
    { name: 'que é lista', needs: '[]' },
    { name: 'que é número', needs: '42' },
    { name: 'com job nulo', needs: { ...PUBLISHED_RUN, deploy: null } },
    { name: 'com job que é texto', needs: { ...PUBLISHED_RUN, deploy: 'success' } },
    { name: 'com job que é número', needs: { ...PUBLISHED_RUN, prepare: 1 } },
    { name: 'com job que é lista', needs: { ...PUBLISHED_RUN, check: [] } },
  ])('CA-006-02: NEEDS_JSON $name sai 2, sem resumo', ({ needs }) => {
    const text = typeof needs === 'string' ? needs : JSON.stringify(needs);

    const reply = run({ needs: text, argv: named('publish') });

    expect(reply.status, reply.stderr).toBe(2);
    expect(reply.stderr).toMatch(/NEEDS_JSON/);
    expect(reply.summary).toBe('');
  });

  // `status: 'met'` desafia a leitura: forma errada nunca vale como dentro do orçamento.
  it.each([
    { name: 'nula', content: 'null' },
    { name: 'sem campos', content: '{}' },
    { name: 'sem linhas', content: '{"status":"met"}' },
    { name: 'com linhas nulas', content: '{"status":"met","rows":null}' },
    { name: 'com linhas em texto', content: '{"status":"met","rows":"lcp-ms"}' },
    { name: 'com linhas em número', content: '{"status":"met","rows":5}' },
    { name: 'com linhas em objeto', content: '{"status":"met","rows":{}}' },
  ])(
    'CA-006-11: medição $name vale como ilegível: n/d na publicação, que segue saindo 0',
    ({ content }) => {
      const dir = tempDir();
      const wrong = join(dir, 'wrong.json');
      const unreadable = join(dir, 'unreadable.json');
      writeFileSync(wrong, content);
      writeFileSync(unreadable, '{"status":');

      const reply = run({ argv: [...named('publish'), '--measurement', wrong] });
      const baseline = run({ argv: [...named('publish'), '--measurement', unreadable] });

      expect(reply.status, reply.stderr).toBe(0);
      expect(reply.summary).toContain(PREPARE_URL);
      expect(reply.summary).toMatch(/n\/d/);
      expect(reply.summary).toBe(baseline.summary);
    },
  );

  // O mesmo evento, sem a opção, permite deduzir a operação.
  it.each([
    { operation: 'apagar', name: 'workflow_run', event: WORKFLOW_RUN },
    { operation: 'Publish', name: 'workflow_run', event: WORKFLOW_RUN },
    { operation: 'constructor', name: 'workflow_run', event: WORKFLOW_RUN },
    { operation: 'retirar', name: 'manual', event: dispatch('retirar', TAG) },
  ])(
    'CA-006-02: --operation $operation sai 2, mesmo com evento $name que permitiria deduzir',
    ({ operation, event }) => {
      const reply = run({ needs: RETIRED_RUN, argv: ['--operation', operation], ...event });

      expect(reply.status, reply.stderr).toBe(2);
      expect(reply.stderr).toMatch(/opera(ção|tion)/i);
      expect(reply.summary).toBe('');
    },
  );
});
