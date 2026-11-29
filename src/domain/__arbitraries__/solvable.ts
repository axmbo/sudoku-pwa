import fc from 'fast-check';
import type { Grid } from '../board';
import type { Digit } from '../digit';
import { SOLUTION } from './grid';

/** Limite de células apagadas: evita busca patológica e teste instável. */
export const MAX_EMPTY = 40;

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];

/** Rótulos dos dígitos: a posição `i` recebe o dígito que substitui `i + 1`. */
const labels = fc.shuffledSubarray<Digit>([1, 2, 3, 4, 5, 6, 7, 8, 9], { minLength: 9 });

/** Índices (0 a 80) de até `maxLength` células a apagar. */
function erasedCells(maxLength: number) {
  return fc.uniqueArray(fc.nat({ max: 80 }), { maxLength, size: 'max' });
}

/** `SOLUTION` com os rótulos dos dígitos trocados. */
function relabel(names: readonly Digit[]): Digit[][] {
  return SOLUTION.map((line) => [...line].map((ch) => names[Number(ch) - 1] as Digit));
}

/** Indica se os índices `a` e `b` estão na mesma linha, coluna ou bloco. */
function sharesUnit(a: number, b: number): boolean {
  const [rowA, colA, rowB, colB] = [Math.floor(a / 9), a % 9, Math.floor(b / 9), b % 9];
  const sameBox =
    Math.floor(rowA / 3) === Math.floor(rowB / 3) && Math.floor(colA / 3) === Math.floor(colB / 3);
  return rowA === rowB || colA === colB || sameBox;
}

/** `SOLUTION` com os rótulos trocados e as células sorteadas por `erased` apagadas. */
function erasing(erased: fc.Arbitrary<number[]>): fc.Arbitrary<{ grid: Grid; solution: Grid }> {
  return fc.record({ names: labels, erased }).map(({ names, erased: cells }) => {
    const solution = relabel(names);
    const grid = solution.map((row, r) =>
      row.map((digit, c) => (cells.includes(r * 9 + c) ? null : digit)),
    );
    return { grid, solution };
  });
}

/**
 * Grade solúvel com uma solução conhecida: `SOLUTION` com os rótulos dos dígitos trocados e
 * até `MAX_EMPTY` células apagadas. A grade pode ter outras soluções além da conhecida.
 */
export const solvableGrid: fc.Arbitrary<{ grid: Grid; solution: Grid }> = erasing(
  erasedCells(MAX_EMPTY),
);

/**
 * Como `solvableGrid`, mas com uma célula preenchida trocada por outro dígito, sem criar
 * conflito: as células da mesma linha, coluna ou bloco que tinham o dígito novo (até 3) também
 * são apagadas. A grade diverge de `solution` nessa célula e, em geral, fica sem solução.
 */
export const alteredGrid: fc.Arbitrary<{ grid: Grid; solution: Grid }> = fc
  .record({
    names: labels,
    erased: erasedCells(MAX_EMPTY - 3),
    target: fc.nat({ max: 80 }),
    shift: fc.integer({ min: 1, max: 8 }),
  })
  .map(({ names, erased, target, shift }) => {
    const solution = relabel(names);
    const flat = solution.flat();
    const wrong = ((((flat[target] as Digit) - 1 + shift) % 9) + 1) as Digit;
    const grid = solution.map((row, r) =>
      row.map((digit, c) => {
        const cell = r * 9 + c;
        if (cell === target) return wrong;
        const clashes = digit === wrong && sharesUnit(cell, target);
        return clashes || erased.includes(cell) ? null : digit;
      }),
    );
    return { grid, solution };
  });

/** Solúvel com exatamente `MAX_EMPTY` vazias: onde as várias soluções são mais frequentes. */
const sparsestGrid = erasing(
  fc.uniqueArray(fc.nat({ max: 80 }), { minLength: MAX_EMPTY, maxLength: MAX_EMPTY }),
);

/** Grade bem formada e sem conflito: sem solução, com uma ou com várias. */
export const acceptedGrid: fc.Arbitrary<Grid> = fc
  .oneof(solvableGrid, sparsestGrid, alteredGrid)
  .map(({ grid }) => grid);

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
