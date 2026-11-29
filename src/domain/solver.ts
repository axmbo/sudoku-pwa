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

const UNIT_CELLS = ALL_UNITS.map(unitCells);

/** Dígitos ausentes de todas as unidades da célula, em ordem crescente. */
function candidates(values: readonly (Digit | null)[], cell: number): Digit[] {
  const used = new Set(
    UNIT_CELLS.filter((cells) => cells.includes(cell)).flatMap((cells) =>
      cells.map((i) => values[i]),
    ),
  );
  return DIGITS.filter((digit) => !used.has(digit));
}

/** A vazia com menos candidatos (empate: a de menor índice); `undefined` na grade completa. */
function mostConstrainedCell(values: readonly (Digit | null)[]) {
  return values
    .flatMap((value, cell) => (value === null ? [{ cell, options: candidates(values, cell) }] : []))
    .sort((a, b) => a.options.length - b.options.length)
    .at(0);
}

/** Devolve uma solução da grade de entrada; por ora, sem retrocesso. */
export function solve(input: unknown): Result<SolveOutcome, SolverRefusal> {
  const grid = readGrid(input);
  if (!grid.ok) {
    return grid;
  }
  const values = [...grid.value];
  let effort = 0;
  let next = mostConstrainedCell(values);
  while (next?.options[0] !== undefined) {
    values[next.cell] = next.options[0];
    effort += 1;
    next = mostConstrainedCell(values);
  }
  // Sobrou vazia: ela não admite dígito.
  if (next !== undefined) {
    return { ok: true, value: Object.freeze({ status: 'unsolvable', effort }) };
  }
  const solution: Grid = Object.freeze(
    Array.from({ length: 9 }, (_, r) => Object.freeze(values.slice(r * 9, r * 9 + 9))),
  );
  return { ok: true, value: Object.freeze({ status: 'solved', solution, effort }) };
}

/** Conta as soluções da grade de entrada, com corte em 2; por ora, só trata a grade já completa. */
export function countSolutions(input: unknown): Result<CountOutcome, SolverRefusal> {
  const grid = readGrid(input);
  if (!grid.ok) {
    return grid;
  }
  return { ok: true, value: Object.freeze({ count: 'one', effort: 0 }) };
}
