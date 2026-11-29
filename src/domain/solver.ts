import { flattenGrid, type Grid } from './board';
import { findConflicts } from './conflicts';
import type { Digit } from './digit';
import type { Result } from './result';
import { ALL_UNITS, unitCells } from './units';

export type SolverRefusal = 'malformed-grid' | 'conflicting-grid';

export type SolveOutcome =
  | { readonly status: 'solved'; readonly solution: Grid; readonly effort: number }
  | { readonly status: 'unsolvable'; readonly effort: number };

export type SolutionCount = 'none' | 'one' | 'two-or-more';
export interface CountOutcome {
  readonly count: SolutionCount;
  readonly effort: number; // passos de busca, inteiro >= 0
}

/** Lê a entrada em 81 valores; a recusa por forma precede a por conflito. */
function readGrid(input: unknown): Result<readonly (Digit | null)[], SolverRefusal> {
  const values = flattenGrid(input);
  if (values === null) {
    return { ok: false, reason: 'malformed-grid' };
  }
  if (findConflicts(values).length > 0) {
    return { ok: false, reason: 'conflicting-grid' };
  }
  return { ok: true, value: values };
}

const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Os índices das células de cada uma das 27 unidades, montados a cada pedido (plano 002). */
type Units = readonly (readonly number[])[];

/**
 * Máscara dos dígitos presentes nas células em `indexes`: o bit `d` representa o dígito `d`. A
 * célula vazia marca o bit 0, que nenhum dígito usa.
 */
function usedMask(values: readonly (Digit | null)[], indexes: readonly number[]): number {
  return indexes.reduce((mask, i) => mask | (1 << (values[i] ?? 0)), 0);
}

/** Os dígitos cujo bit está em `mask`, em ordem crescente. */
function digitsIn(mask: number): Digit[] {
  return DIGITS.filter((digit) => mask & (1 << digit));
}

/** Uma tentativa da busca: um dígito numa célula vazia. */
interface Placement {
  readonly cell: number;
  readonly digit: Digit;
}

/**
 * As opções da restrição que tem menos delas: ou os candidatos de uma célula vazia, ou os lugares
 * de um dígito ausente de uma unidade. Examina as células por índice e depois as unidades na ordem
 * de `ALL_UNITS`; no empate, vale a primeira examinada. `undefined` na grade completa.
 */
function tightestConstraint(
  values: readonly (Digit | null)[],
  units: Units,
): Placement[] | undefined {
  const usedByUnit = units.map((cells) => ({ cells, used: usedMask(values, cells) }));
  /** Por célula, a máscara dos dígitos que ela admite; zero na preenchida. */
  const open = values.map((value) => (value === null ? ~0 : 0));
  for (const { cells, used } of usedByUnit) {
    for (const cell of cells) {
      // `Number` só satisfaz o tipo do índice: `cell` está sempre em `open`.
      open[cell] = Number(open[cell]) & ~used;
    }
  }
  let tightest: Placement[] | undefined;
  const examine = (options: Placement[]): void => {
    // Só troca por contagem estritamente menor: no empate, fica a primeira examinada.
    if (tightest === undefined || options.length < tightest.length) {
      tightest = options;
    }
  };
  open.forEach((mask, cell) => {
    if (values[cell] === null) {
      examine(digitsIn(mask).map((digit) => ({ cell, digit })));
    }
  });
  usedByUnit.forEach(({ cells, used }) => {
    digitsIn(~used).forEach((digit) => {
      const places = cells.filter((cell) => Number(open[cell]) & (1 << digit));
      examine(places.map((cell) => ({ cell, digit })));
    });
  });
  return tightest;
}

/**
 * Procura até `limit` soluções, tentando as opções em ordem crescente e retrocedendo. Ao
 * atingir o limite, para e deixa em `values` a última solução achada; antes disso, `values` volta
 * ao que era. `effort` conta as colocações, inclusive as desfeitas.
 */
function search(
  values: (Digit | null)[],
  units: Units,
  limit: number,
): { found: number; effort: number } {
  const next = tightestConstraint(values, units);
  if (next === undefined) {
    return { found: 1, effort: 0 };
  }
  let found = 0;
  let effort = 0;
  for (const { cell, digit } of next) {
    values[cell] = digit;
    const branch = search(values, units, limit - found);
    found += branch.found;
    effort += 1 + branch.effort;
    if (found === limit) {
      return { found, effort };
    }
    values[cell] = null;
  }
  return { found, effort };
}

/** Devolve uma solução da grade de entrada; com várias, sempre a mesma. */
export function solve(input: unknown): Result<SolveOutcome, SolverRefusal> {
  const grid = readGrid(input);
  if (!grid.ok) {
    return grid;
  }
  const values = [...grid.value];
  const { found, effort } = search(values, ALL_UNITS.map(unitCells), 1);
  if (found === 0) {
    return { ok: true, value: Object.freeze({ status: 'unsolvable', effort }) };
  }
  const solution: Grid = Object.freeze(
    Array.from({ length: 9 }, (_, r) => Object.freeze(values.slice(r * 9, r * 9 + 9))),
  );
  return { ok: true, value: Object.freeze({ status: 'solved', solution, effort }) };
}

/** Conta as soluções da grade de entrada, parando na segunda. */
export function countSolutions(input: unknown): Result<CountOutcome, SolverRefusal> {
  const grid = readGrid(input);
  if (!grid.ok) {
    return grid;
  }
  const { found, effort } = search([...grid.value], ALL_UNITS.map(unitCells), 2);
  const count = found === 0 ? 'none' : found === 1 ? 'one' : 'two-or-more';
  return { ok: true, value: Object.freeze({ count, effort }) };
}
