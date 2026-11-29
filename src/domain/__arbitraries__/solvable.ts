import fc from 'fast-check';
import type { Grid } from '../board';
import type { Digit } from '../digit';
import { SOLUTION } from './grid';

/** Limite de células apagadas: evita busca patológica e teste instável. */
export const MAX_EMPTY = 40;

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Grade solúvel com uma solução conhecida: `SOLUTION` com os rótulos dos dígitos trocados e
 * até `MAX_EMPTY` células apagadas. A grade pode ter outras soluções além da conhecida.
 */
export const solvableGrid: fc.Arbitrary<{ grid: Grid; solution: Grid }> = fc
  .record({
    labels: fc.shuffledSubarray<Digit>([1, 2, 3, 4, 5, 6, 7, 8, 9], { minLength: 9 }),
    erased: fc.uniqueArray(fc.nat({ max: 80 }), { maxLength: MAX_EMPTY, size: 'max' }),
  })
  .map(({ labels, erased }) => {
    const solution = SOLUTION.map((line) => [...line].map((ch) => labels[Number(ch) - 1] as Digit));
    const grid = solution.map((row, r) =>
      row.map((digit, c) => (erased.includes(r * 9 + c) ? null : digit)),
    );
    return { grid, solution };
  });

/**
 * Validador independente do código de produção: 9x9, com 1 a 9 uma vez em cada linha, coluna
 * e bloco.
 */
export function isCompleteValidGrid(grid: Grid): boolean {
  const columns = NINE.map((c) => grid.map((row) => row[c]));
  const boxes = NINE.map((b) =>
    NINE.map((i) => grid[b - (b % 3) + Math.floor(i / 3)]?.[(b % 3) * 3 + (i % 3)]),
  );
  return (
    grid.length === 9 &&
    grid.every((row) => row.length === 9) &&
    [...grid, ...columns, ...boxes].every((unit) => [...unit].sort().join('') === '123456789')
  );
}
