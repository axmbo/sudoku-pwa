import fc from 'fast-check';
import { assert, describe, expect, it } from 'vitest';
import { isCompleteValidGrid, solvableGrid } from './__arbitraries__/solvable';
import type { Grid } from './board';
import { solve } from './solver';

const PROP_TIMEOUT = 30_000;

/** A resposta "resolvida" para a grade; qualquer outra resposta falha o teste. */
function solved(grid: Grid) {
  const result = solve(grid);
  assert(result.ok && result.value.status === 'solved', 'esperava a grade resolvida');
  return result.value;
}

describe('solve: propriedades', () => {
  it(
    'CA-002-02, CA-002-06: grade solúvel é resolvida com uma grade válida completa',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid }) => {
          expect(isCompleteValidGrid(solved(grid).solution)).toBe(true);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-03, CA-002-06: toda célula preenchida mantém o valor na solução',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid }) => {
          const { solution } = solved(grid);

          expect(
            solution.map((row, r) => row.map((value, c) => (grid[r]?.[c] === null ? null : value))),
          ).toStrictEqual(grid);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-20: o esforço é um inteiro maior ou igual ao número de vazias',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid }) => {
          const empties = grid.flat().filter((value) => value === null).length;

          const { effort } = solved(grid);

          expect(Number.isInteger(effort)).toBe(true);
          expect(effort).toBeGreaterThanOrEqual(empties);
        }),
      );
    },
    PROP_TIMEOUT,
  );
});
