import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Digit } from '../digit';
import { SOLUTION } from './grid';
import { candidatesAt, countByOracle } from './oracle';
import {
  acceptedGrid,
  alteredGrid,
  isCompleteValidGrid,
  MAX_EMPTY,
  solvableGrid,
} from './solvable';

const PROP_TIMEOUT = 30_000;

const solution = SOLUTION.map((line) => [...line].map((ch) => Number(ch) as Digit));

describe('solvableGrid', () => {
  it(
    'INV: gerador solúvel apaga até 40 células e preserva uma solução válida conhecida',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid, solution: known }) => {
          // Manter as preenchidas de uma grade válida completa implica não haver conflito.
          expect(isCompleteValidGrid(known)).toBe(true);
          expect(
            known.map((row, r) => row.map((digit, c) => (grid[r]?.[c] === null ? null : digit))),
          ).toStrictEqual(grid);
          expect(grid.flat().filter((value) => value === null).length).toBeLessThanOrEqual(
            MAX_EMPTY,
          );
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it('INV: o gerador solúvel alcança grades com muitas vazias e rótulos trocados', () => {
    const samples = fc.sample(solvableGrid, { seed: 2002, numRuns: 100 });
    const empties = samples.map(({ grid }) => grid.flat().filter((v) => v === null).length);
    const firstRows = new Set(samples.map((sample) => sample.solution[0]?.join('')));

    expect(Math.max(...empties)).toBeGreaterThanOrEqual(35);
    expect(firstRows.size).toBeGreaterThan(50);
  });
});

describe('alteredGrid', () => {
  it(
    'INV: gerador alterado diverge da solução conhecida em uma preenchida, sem criar conflito',
    () => {
      fc.assert(
        fc.property(alteredGrid, ({ grid, solution: known }) => {
          const filled = grid.flatMap((line, r) =>
            line.flatMap((value, c) => (value === null ? [] : [{ r, c, value }])),
          );

          expect(isCompleteValidGrid(known)).toBe(true);
          expect(filled.filter(({ r, c, value }) => known[r]?.[c] !== value)).toHaveLength(1);
          expect(
            filled.filter(({ r, c, value }) => !candidatesAt(grid, r, c).includes(value)),
          ).toStrictEqual([]);
          expect(81 - filled.length).toBeLessThanOrEqual(MAX_EMPTY);
        }),
      );
    },
    PROP_TIMEOUT,
  );
});

describe('acceptedGrid', () => {
  it(
    'INV: os geradores de grades alcançam nenhuma, uma e duas ou mais soluções, pelo oráculo',
    () => {
      const counts = fc.sample(acceptedGrid, { seed: 2002, numRuns: 100 }).map(countByOracle);
      const share = (count: string) => counts.filter((found) => found === count).length;

      expect(share('none')).toBeGreaterThanOrEqual(10);
      expect(share('one')).toBeGreaterThanOrEqual(10);
      expect(share('two-or-more')).toBeGreaterThanOrEqual(10);
    },
    PROP_TIMEOUT,
  );
});

describe('isCompleteValidGrid', () => {
  it('INV: o validador aceita a solução fixa', () => {
    expect(isCompleteValidGrid(solution)).toBe(true);
  });

  /** Cópia da solução com as posições `[linha, coluna, valor]` trocadas. */
  function withValues(...changes: [row: number, col: number, value: Digit | null][]) {
    return solution.map((row, r) =>
      row.map((digit, c) => {
        const change = changes.find(([i, j]) => i === r && j === c);
        return change ? change[2] : digit;
      }),
    );
  }

  it.each([
    // (0,0) e (1,0) trocadas: coluna e bloco intactos.
    ['repetição só em linha', withValues([0, 0, 4], [1, 0, 1])],
    // (0,0) e (0,1) trocadas: linha e bloco intactos.
    ['repetição só em coluna', withValues([0, 0, 2], [0, 1, 1])],
    // Linhas 2 e 3 trocadas: linhas e colunas intactas.
    ['repetição só em bloco', [0, 1, 3, 2, 4, 5, 6, 7, 8].map((r) => solution[r] as Digit[])],
    // Vazia: (8,8).
    ['uma célula vazia', withValues([8, 8, null])],
    ['8 linhas', solution.slice(0, 8)],
    ['linha com 10 células', solution.map((row, r) => (r === 8 ? [...row, null] : row))],
  ])('INV: o validador recusa grade com %s', (_case, grid) => {
    expect(isCompleteValidGrid(grid)).toBe(false);
  });
});
