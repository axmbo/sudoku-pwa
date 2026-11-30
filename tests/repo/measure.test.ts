import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, assert, describe, expect, it } from 'vitest';
import type { Measurement } from './report-contract';
import { removeTempDirs, tempDir } from './site-contract';

const script = fileURLToPath(new URL('../../scripts/ci/measure.mjs', import.meta.url));
const SPAWN_TIMEOUT = 20_000;

type Metric = 'lcp-ms' | 'tbt-ms' | 'performance' | 'accessibility' | 'best-practices';

const METRICS: readonly Metric[] = [
  'lcp-ms',
  'tbt-ms',
  'performance',
  'accessibility',
  'best-practices',
];

const AUDITS: Partial<Record<Metric, string>> = {
  'lcp-ms': 'largest-contentful-paint',
  'tbt-ms': 'total-blocking-time',
};

/** Valores como o relatório do Lighthouse os guarda: tempos em ms, notas de 0 a 1. */
type Raw = Record<Metric, number>;

const COMFORTABLE: Raw = {
  'lcp-ms': 1200,
  'tbt-ms': 50,
  performance: 0.97,
  accessibility: 1,
  'best-practices': 1,
};

/** Recorte de um relatório do Lighthouse (LHR) com o que a medição lê e um pouco do entorno. */
function lighthouseReport(raw: Raw = COMFORTABLE) {
  const audit = (id: string, numericValue: number) => ({
    id,
    score: 0.5,
    scoreDisplayMode: 'numeric',
    numericValue,
    numericUnit: 'millisecond',
  });
  const category = (id: string, score: number) => ({ id, title: id, score });
  return {
    lighthouseVersion: '12.0.0',
    requestedUrl: 'http://127.0.0.1:4173/',
    audits: {
      'first-contentful-paint': audit('first-contentful-paint', 900),
      'largest-contentful-paint': audit('largest-contentful-paint', raw['lcp-ms']),
      'total-blocking-time': audit('total-blocking-time', raw['tbt-ms']),
    } as Record<string, unknown>,
    categories: {
      performance: category('performance', raw.performance),
      accessibility: category('accessibility', raw.accessibility),
      'best-practices': category('best-practices', raw['best-practices']),
    } as Record<string, unknown>,
  };
}

type Report = ReturnType<typeof lighthouseReport>;

/** Tira a métrica do relatório, ou a deixa como o Lighthouse a deixa quando a auditoria falha. */
const HOLES = {
  ausente: (report: Report, metric: Metric) => {
    const id = AUDITS[metric];
    if (id) Reflect.deleteProperty(report.audits, id);
    else Reflect.deleteProperty(report.categories, metric);
  },
  nula: (report: Report, metric: Metric) => {
    const id = AUDITS[metric];
    if (id) report.audits[id] = { id, score: null, numericValue: null };
    else report.categories[metric] = { id: metric, score: null };
  },
  'com erro': (report: Report, metric: Metric) => {
    const id = AUDITS[metric];
    if (id) {
      report.audits[id] = {
        id,
        score: null,
        scoreDisplayMode: 'error',
        errorMessage: 'NO_LCP',
      };
    } else report.categories[metric] = { id: metric };
  },
};

function runMeasure(dir: string, args: readonly string[]) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: dir,
    env: { PATH: process.env.PATH ?? '' },
    encoding: 'utf8',
    timeout: SPAWN_TIMEOUT,
  });
}

/** Diretório com um relatório válido e o caminho, ainda livre, do resultado. */
function validRun() {
  const dir = tempDir();
  const report = join(dir, 'lhr.json');
  writeFileSync(report, JSON.stringify(lighthouseReport()));
  return { dir, report, out: join(dir, 'measure.json') };
}

/** Roda o comando sobre o texto do relatório (`null`: arquivo ausente) e lê o resultado. */
function measure(content: string | null): Measurement {
  const dir = tempDir();
  const report = join(dir, 'lhr.json');
  const out = join(dir, 'measure.json');
  if (content !== null) writeFileSync(report, content);

  const reply = runMeasure(dir, ['--report', report, '--out', out]);

  expect(reply.status, reply.stderr).toBe(0);
  assert(existsSync(out), 'o resultado não foi gravado em --out');
  return JSON.parse(readFileSync(out, 'utf8')) as Measurement;
}

const measureReport = (report: Report) => measure(JSON.stringify(report));

function rowOf(measurement: Measurement, metric: Metric) {
  const rows = measurement.rows.filter((row) => row.metric === metric);
  expect(rows, `linhas de ${metric}`).toHaveLength(1);
  return rows[0];
}

describe('measure.mjs', () => {
  afterEach(removeTempDirs);

  it.each([
    { metric: 'lcp-ms', raw: 2500, value: 2500, beyondRaw: 2501, beyond: 2501 },
    { metric: 'tbt-ms', raw: 200, value: 200, beyondRaw: 201, beyond: 201 },
    { metric: 'performance', raw: 0.9, value: 90, beyondRaw: 0.89, beyond: 89 },
    { metric: 'accessibility', raw: 1, value: 100, beyondRaw: 0.99, beyond: 99 },
    { metric: 'best-practices', raw: 0.95, value: 95, beyondRaw: 0.94, beyond: 94 },
  ] as const)(
    'CA-006-13: $metric atende o orçamento em $value e não atende em $beyond',
    ({ metric, raw, value, beyondRaw, beyond }) => {
      const atLimit = measureReport(lighthouseReport({ ...COMFORTABLE, [metric]: raw }));
      const past = measureReport(lighthouseReport({ ...COMFORTABLE, [metric]: beyondRaw }));

      expect(atLimit.status).toBe('met');
      expect(rowOf(atLimit, metric)).toEqual({ metric, value, met: true });
      expect(atLimit.rows).toHaveLength(METRICS.length);
      expect(atLimit.rows.map((row) => row.met)).toEqual(METRICS.map(() => true));

      expect(past.status).toBe('not-met');
      expect(rowOf(past, metric)).toEqual({ metric, value: beyond, met: false });
      for (const other of METRICS.filter((name) => name !== metric)) {
        expect(rowOf(past, other)?.met).toBe(true);
      }
    },
  );

  describe.each(METRICS)('sem %s', (metric) => {
    it.each(['ausente', 'nula', 'com erro'] as const)(
      `CA-006-13: com ${metric} %s, ela e o resultado são n/d`,
      (hole) => {
        const report = lighthouseReport();
        HOLES[hole](report, metric);

        const measurement = measureReport(report);

        expect(measurement.status).toBe('n/d');
        expect(rowOf(measurement, metric)).toEqual({ metric, value: 'n/d', met: 'n/d' });
        for (const other of METRICS.filter((name) => name !== metric)) {
          expect(rowOf(measurement, other)?.met).toBe(true);
        }
      },
    );
  });

  it.each([
    { name: 'ausente', content: null },
    { name: 'vazio', content: '' },
    { name: 'cortado', content: '{"audits":' },
    { name: 'que não é JSON', content: '<html>erro</html>' },
    { name: 'nulo', content: 'null' },
    { name: 'sem auditorias nem categorias', content: '{}' },
    { name: 'que é lista', content: '[]' },
    { name: 'que é número', content: '42' },
  ])('CA-006-13: relatório $name dá n/d, nunca atendido', ({ content }) => {
    const measurement = measure(content);

    expect(measurement.status).toBe('n/d');
    for (const row of measurement.rows) {
      expect(row).toEqual({ metric: row.metric, value: 'n/d', met: 'n/d' });
    }
  });

  it.each([
    { failing: 'lcp-ms', missing: 'best-practices' },
    { failing: 'best-practices', missing: 'lcp-ms' },
  ] as const)(
    'CA-006-13: $failing fora do orçamento com $missing ausente dá não atendido',
    ({ failing, missing }) => {
      const report = lighthouseReport({ ...COMFORTABLE, 'lcp-ms': 9000, 'best-practices': 0.5 });
      HOLES.ausente(report, missing);

      const measurement = measureReport(report);

      expect(measurement.status).toBe('not-met');
      expect(rowOf(measurement, failing)?.met).toBe(false);
      expect(rowOf(measurement, missing)?.met).toBe('n/d');
    },
  );

  it('CA-006-28: abaixo do orçamento em tudo, o comando sai 0 e grava o resultado', () => {
    const measurement = measureReport(
      lighthouseReport({
        'lcp-ms': 12_000,
        'tbt-ms': 3000,
        performance: 0,
        accessibility: 0.4,
        'best-practices': 0.5,
      }),
    );

    expect(measurement.status).toBe('not-met');
    expect(measurement.rows).toHaveLength(METRICS.length);
    expect(METRICS.map((metric) => rowOf(measurement, metric))).toEqual([
      { metric: 'lcp-ms', value: 12_000, met: false },
      { metric: 'tbt-ms', value: 3000, met: false },
      { metric: 'performance', value: 0, met: false },
      { metric: 'accessibility', value: 40, met: false },
      { metric: 'best-practices', value: 50, met: false },
    ]);
  });

  it('CA-006-28: sem poder medir, o comando sai 0 e grava n/d', () => {
    expect(measure(null).status).toBe('n/d');
  });

  it.each([
    {
      name: 'opção desconhecida',
      args: (report: string, out: string) => ['--report', report, '--out', out, '--surpresa'],
      message: /--surpresa/,
    },
    {
      name: 'argumento solto',
      args: (report: string, out: string) => ['--report', report, '--out', out, 'sobrando'],
      message: /sobrando/,
    },
    {
      name: '--report ausente',
      args: (_report: string, out: string) => ['--out', out],
      message: /--report/,
    },
    {
      name: '--out ausente',
      args: (report: string) => ['--report', report],
      message: /--out/,
    },
  ])('CA-006-13: $name sai 2, sem gravar resultado', ({ args, message }) => {
    const { dir, report, out } = validRun();

    const reply = runMeasure(dir, args(report, out));

    expect(reply.status, reply.stderr).toBe(2);
    expect(reply.stderr).toMatch(message);
    expect(existsSync(out)).toBe(false);
  });

  it('CA-006-28: sem conseguir gravar o resultado em --out, o comando sai 1', () => {
    const { dir, report, out } = validRun();
    const blocked = join(dir, 'ocupado');
    mkdirSync(blocked);

    const writable = runMeasure(dir, ['--report', report, '--out', out]);
    const reply = runMeasure(dir, ['--report', report, '--out', blocked]);

    expect(writable.status, writable.stderr).toBe(0);
    expect(reply.status, reply.stderr).toBe(1);
    // O motivo cita o que não pôde ser gravado: sem o script, o Node também sai 1.
    expect(reply.stderr).toContain(blocked);
  });
});
