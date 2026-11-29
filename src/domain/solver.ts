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

interface Tables {
  /** Os índices das células de cada uma das 27 unidades. */
  readonly units: readonly (readonly number[])[];
  /** Por célula, os 27 índices (com repetição, e ela mesma) da sua linha, coluna e bloco. */
  readonly cellUnits: readonly (readonly number[])[];
}

/** Montadas a cada pedido, sem tabela calculada no nível do módulo (plano 002). */
function buildTables(): Tables {
  const units = ALL_UNITS.map(unitCells);
  const cellUnits = Array.from({ length: 81 }, (_, cell) =>
    units.filter((cells) => cells.includes(cell)).flat(),
  );
  return { units, cellUnits };
}

/** Dígitos ausentes das células em `indexes`, em ordem crescente. */
function candidates(values: readonly (Digit | null)[], indexes: readonly number[]): Digit[] {
  const used = new Set(indexes.map((i) => values[i]));
  return DIGITS.filter((digit) => !used.has(digit));
}

interface EmptyCell {
  readonly cell: number;
  readonly options: readonly Digit[];
}

/** As vazias, em ordem de índice, cada uma com os seus candidatos. */
function emptyCells(values: readonly (Digit | null)[], { cellUnits }: Tables): EmptyCell[] {
  return cellUnits.flatMap((indexes, cell) =>
    values[cell] === null ? [{ cell, options: candidates(values, indexes) }] : [],
  );
}

/** Há um dígito ausente da unidade que nenhuma das vazias dela admite? */
function hasDigitWithoutPlace(
  values: readonly (Digit | null)[],
  unit: readonly number[],
  empties: readonly EmptyCell[],
): boolean {
  const admitted = new Set(
    empties.filter(({ cell }) => unit.includes(cell)).flatMap(({ options }) => options),
  );
  return candidates(values, unit).some((digit) => !admitted.has(digit));
}

/**
 * Procura até `limit` soluções, tentando os candidatos em ordem crescente e retrocedendo. Ao
 * atingir o limite, para e deixa em `values` a última solução achada; antes disso, `values` volta
 * ao que era. `effort` conta as colocações, inclusive as desfeitas.
 */
function search(
  values: (Digit | null)[],
  tables: Tables,
  limit: number,
): { found: number; effort: number } {
  const empties = emptyCells(values, tables);
  if (tables.units.some((unit) => hasDigitWithoutPlace(values, unit, empties))) {
    return { found: 0, effort: 0 };
  }
  // A vazia com menos candidatos (empate: a de menor índice); nenhuma na grade completa.
  const next = empties.sort((a, b) => a.options.length - b.options.length).at(0);
  if (next === undefined) {
    return { found: 1, effort: 0 };
  }
  let found = 0;
  let effort = 0;
  for (const digit of next.options) {
    values[next.cell] = digit;
    const branch = search(values, tables, limit - found);
    found += branch.found;
    effort += 1 + branch.effort;
    if (found === limit) {
      return { found, effort };
    }
  }
  values[next.cell] = null;
  return { found, effort };
}

/** Devolve uma solução da grade de entrada; com várias, sempre a mesma. */
export function solve(input: unknown): Result<SolveOutcome, SolverRefusal> {
  const grid = readGrid(input);
  if (!grid.ok) {
    return grid;
  }
  const values = [...grid.value];
  const { found, effort } = search(values, buildTables(), 1);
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
  const { found, effort } = search([...grid.value], buildTables(), 2);
  const count = found === 0 ? 'none' : found === 1 ? 'one' : 'two-or-more';
  return { ok: true, value: Object.freeze({ count, effort }) };
}
