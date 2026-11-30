import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  loadReport,
  NOTHING_PUBLISHED,
  UNCONFIRMED,
  type JobFact,
  type Measurement,
  type Outcome,
  type ReasonCode,
  type RunFacts,
  type Stage,
} from './report-contract';

const PROP_TIMEOUT = 30_000;
const NUM_RUNS = 500;

const SUCCESS: readonly Outcome['kind'][] = [
  'published',
  'unchanged',
  'retired',
  'initialized',
  'restored',
];
const KINDS: readonly Outcome['kind'][] = [...SUCCESS, 'retire-unfinished', 'refused', 'failed'];

const REASONS: readonly ReasonCode[] = [
  'not-main',
  'name-not-prerelease',
  'name-bound-to-other-content',
  'not-online',
  'tag-job-failed',
  'provenance',
  'storage-corrupt',
  'live-state-diverged',
  'url-check-failed',
  'cache-window-incomplete',
  'unexpected',
];

// O sucesso pesa mais: sem isso, quase nenhuma execução passa do `check` e do `prepare`.
const result = fc.oneof(
  { weight: 5, arbitrary: fc.constant<JobFact['result']>('success') },
  { weight: 1, arbitrary: fc.constant<JobFact['result']>('failure') },
  { weight: 1, arbitrary: fc.constant<JobFact['result']>('cancelled') },
  { weight: 1, arbitrary: fc.constant<JobFact['result']>('skipped') },
);

/** `undefined`: a saída não existe. */
const output = (...values: (string | undefined)[]) => fc.constantFrom(...values);

function job(outputs: Record<string, fc.Arbitrary<string | undefined>>): fc.Arbitrary<JobFact> {
  return fc.record({ result, outputs: fc.record(outputs) }).map((fact) => ({
    result: fact.result,
    outputs: Object.fromEntries(
      Object.entries(fact.outputs).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    ),
  }));
}

const problem = (stage: Stage) => ({
  stage: output(undefined, stage),
  reason: output(undefined, ...REASONS),
  detail: output(undefined, 'saída do comando'),
});

const runFacts: fc.Arbitrary<RunFacts> = fc.record({
  operation: fc.constantFrom('publish', 'retire', 'init', 'restore'),
  jobs: fc.record({
    check: job(problem('check')),
    prepare: job({
      ...problem('prepare'),
      decision: output('apply', 'apply', 'apply', 'unchanged', 'refused', undefined),
      url: output('https://sudoku.example/hml/v0.1.0-rc.1/'),
      // Saídas de outro job: aqui não provam nada.
      confirmed: output(undefined, 'true'),
      restored: output(undefined, 'next'),
    }),
    deploy: job({
      ...problem('deploy'),
      confirmed: output(undefined, undefined, 'true', ''),
      restored: output(undefined, 'next'),
    }),
    rollback: job({
      ...problem('rollback'),
      restored: output(undefined, '', 'previous', 'next', 'next'),
      confirmed: output(undefined, 'true'),
    }),
    settle: job({ ...problem('settle'), concluded: output(undefined, 'true', 'false') }),
  }),
});

const measurement = fc.constantFrom<Measurement | undefined>(
  undefined,
  { status: 'n/d', rows: [] },
  { status: 'not-met', rows: [{ metric: 'lcp-ms', value: 2600, met: false }] },
);

function evidence({ jobs }: RunFacts) {
  const passed = jobs.check.result === 'success' && jobs.prepare.result === 'success';
  const reverted = jobs.rollback.result === 'success' ? jobs.rollback.outputs.restored : undefined;
  return {
    passed,
    unchanged: jobs.prepare.outputs.decision === 'unchanged',
    apply: jobs.prepare.outputs.decision === 'apply',
    confirmed: jobs.deploy.outputs.confirmed === 'true',
    reverted,
  };
}

const liveOf = (outcome: Outcome) =>
  outcome.kind === 'refused' || outcome.kind === 'failed' ? outcome.live : undefined;

describe('report.mjs: propriedades', () => {
  it(
    'CA-006-02: há resultado aplicado ou sem mudança se e somente se há prova disso',
    async () => {
      const { toOutcome } = await loadReport();

      fc.assert(
        fc.property(runFacts, (facts) => {
          const { kind } = toOutcome(facts);
          const { passed, unchanged, confirmed, reverted } = evidence(facts);
          const proven = passed && (unchanged || confirmed || reverted === 'next');

          expect(kind !== 'refused' && kind !== 'failed').toBe(proven);
          if (kind === 'unchanged') expect(unchanged).toBe(true);
          const own: Partial<Record<Outcome['kind'], RunFacts['operation']>> = {
            published: 'publish',
            retired: 'retire',
            'retire-unfinished': 'retire',
            initialized: 'init',
            restored: 'restore',
          };
          if (own[kind] !== undefined) expect(facts.operation).toBe(own[kind]);
          if (kind === 'retired') {
            expect(facts.jobs.settle.outputs.concluded).toBe('true');
          }
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-02: sem sucesso no check, o resultado nunca altera o estado',
    async () => {
      const { toOutcome } = await loadReport();
      const broken = runFacts.filter((facts) => facts.jobs.check.result !== 'success');

      fc.assert(
        fc.property(broken, (facts) => {
          const outcome = toOutcome(facts);

          expect(['refused', 'failed']).toContain(outcome.kind);
          expect(liveOf(outcome)).toBe('unchanged');
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-11: cada frase sobre o estado no ar aparece se e somente se o resultado é o dela',
    async () => {
      const { toOutcome, renderReport } = await loadReport();
      const version = fc.constantFrom('', 'v0.1.0-rc.1');

      fc.assert(
        fc.property(runFacts, version, measurement, (facts, name, measured) => {
          const outcome = toOutcome(facts);
          const text = renderReport(name, outcome, measured);

          expect(NOTHING_PUBLISHED.test(text)).toBe(liveOf(outcome) === 'unchanged');
          expect(UNCONFIRMED.test(text)).toBe(liveOf(outcome) === 'unconfirmed');
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-11: decidido o apply, sem confirmed nem reversão que prove, o estado não é confirmado',
    async () => {
      const { toOutcome } = await loadReport();
      const unproven = runFacts.filter((facts) => {
        const { passed, apply, confirmed, reverted } = evidence(facts);
        return passed && apply && !confirmed && reverted !== 'previous' && reverted !== 'next';
      });

      fc.assert(
        fc.property(unproven, (facts) => {
          const outcome = toOutcome(facts);

          expect(outcome.kind).toBe('failed');
          expect(liveOf(outcome)).toBe('unconfirmed');
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-02: o gerador alcança todo resultado e os dois estados no ar',
    async () => {
      const { toOutcome } = await loadReport();
      const outcomes = fc.sample(runFacts, { numRuns: NUM_RUNS * 4, seed: 6 }).map(toOutcome);

      expect(new Set(outcomes.map((outcome) => outcome.kind))).toEqual(new Set(KINDS));
      expect(new Set(outcomes.map(liveOf))).toEqual(
        new Set([undefined, 'unchanged', 'unconfirmed']),
      );
    },
    PROP_TIMEOUT,
  );
});
