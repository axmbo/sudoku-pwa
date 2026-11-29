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
});
