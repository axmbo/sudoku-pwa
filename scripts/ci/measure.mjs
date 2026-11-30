// @ts-check
// Medição de qualidade em celular de uma versão (spec 006): só informa, nunca bloqueia.
// Uso: node scripts/ci/measure.mjs --report <lhr.json> --out <measure.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

/**
 * @typedef {{
 *   readonly metric: string,
 *   readonly value: number | 'n/d',
 *   readonly met: boolean | 'n/d',
 * }} Row
 *
 * @typedef {{ readonly status: 'met' | 'not-met' | 'n/d', readonly rows: readonly Row[] }} Measurement
 */

/** @param {any} report @param {string} id */
const milliseconds = (report, id) => report?.audits?.[id]?.numericValue;

/**
 * A nota do Lighthouse vai de 0 a 1; o orçamento, de 0 a 100.
 *
 * @param {any} report
 * @param {string} id
 */
const score = (report, id) => {
  const raw = report?.categories?.[id]?.score;
  return typeof raw === 'number' ? Math.round(raw * 100) : undefined;
};

/**
 * Orçamento de performance do ADR 0001.
 *
 * @type {readonly {
 *   readonly metric: string,
 *   readonly read: (report: unknown) => unknown,
 *   readonly meets: (value: number) => boolean,
 * }[]}
 */
const BUDGET = [
  {
    metric: 'lcp-ms',
    read: (report) => milliseconds(report, 'largest-contentful-paint'),
    meets: (value) => value <= 2500,
  },
  {
    metric: 'tbt-ms',
    read: (report) => milliseconds(report, 'total-blocking-time'),
    meets: (value) => value <= 200,
  },
  {
    metric: 'performance',
    read: (report) => score(report, 'performance'),
    meets: (value) => value >= 90,
  },
  {
    metric: 'accessibility',
    read: (report) => score(report, 'accessibility'),
    meets: (value) => value >= 100,
  },
  {
    metric: 'best-practices',
    read: (report) => score(report, 'best-practices'),
    meets: (value) => value >= 95,
  },
];

/**
 * @param {unknown} report relatório do Lighthouse, de qualquer forma
 * @returns {Measurement}
 */
function measure(report) {
  const rows = BUDGET.map(({ metric, read, meets }) => {
    const value = read(report);
    return typeof value === 'number' && Number.isFinite(value)
      ? { metric, value, met: meets(value) }
      : { metric, value: /** @type {const} */ ('n/d'), met: /** @type {const} */ ('n/d') };
  });
  if (rows.some((row) => row.met === false)) return { status: 'not-met', rows };
  return { status: rows.some((row) => row.met === 'n/d') ? 'n/d' : 'met', rows };
}

/**
 * @param {string} file
 * @returns {unknown} `undefined` se o relatório estiver ausente ou ilegível
 */
function readReport(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

/**
 * @param {readonly string[]} argv
 * @returns {{ readonly report: string, readonly out: string }}
 */
function readOptions(argv) {
  const { values } = parseArgs({
    args: [...argv],
    options: { report: { type: 'string' }, out: { type: 'string' } },
  });
  const { report, out } = values;
  if (!report) throw new Error('opção obrigatória ausente: --report');
  if (!out) throw new Error('opção obrigatória ausente: --out');
  return { report, out };
}

/**
 * @param {readonly string[]} argv
 * @returns {number} código de saída: 0 resultado gravado, 1 erro inesperado, 2 uso
 */
function runMeasure(argv) {
  let options;
  try {
    options = readOptions(argv);
  } catch (error) {
    console.error(`${message(error)}\nUso: measure.mjs --report <lhr.json> --out <measure.json>`);
    return 2;
  }

  const result = measure(readReport(options.report));
  try {
    writeFileSync(options.out, `${JSON.stringify(result)}\n`);
  } catch (error) {
    console.error(`não foi possível gravar ${options.out}: ${message(error)}`);
    return 1;
  }
  return 0;
}

/** @param {unknown} error */
function message(error) {
  return error instanceof Error ? error.message : String(error);
}

if (import.meta.main) {
  process.exitCode = runMeasure(process.argv.slice(2));
}
