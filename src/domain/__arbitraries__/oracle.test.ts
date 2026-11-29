import { describe, expect, it } from 'vitest';
import type { Digit } from '../digit';
import { candidatesAt, countByOracle } from './oracle';
import { isCompleteValidGrid } from './solvable';

// Sem a poda por dígito, o oráculo percorre a R7 inteira: folga para a suíte em paralelo.
const SEARCH_TIMEOUT = 30_000;

/** Grade escrita como 9 linhas de 9 caracteres; `.` é a célula vazia. */
function gridFromLines(...lines: string[]) {
  return lines.map((line) => [...line].map((ch) => (ch === '.' ? null : (Number(ch) as Digit))));
}

/** R5: a R2 sem (3,5), (3,8), (4,5) e (4,8); nelas só cabem 1 e 3, de dois modos. */
const r5Grid = gridFromLines(
  '534678912',
  '672195348',
  '198342567',
  '85976.42.',
  '42685.79.',
  '713924856',
  '961537284',
  '287419635',
  '345286179',
);

/** R6: (0,0) não admite dígito, com 1 a 8 na linha 0 e o 9 na coluna 0. */
const r6Grid = gridFromLines(
  '.12345678',
  '.........',
  '.........',
  '.........',
  '9........',
  '.........',
  '.........',
  '.........',
  '.........',
);

/**
 * R7: o 1 não tem lugar na linha 0: o 1 em (1,0), (2,3), (3,6) e (6,7) exclui as colunas 0 a 7,
 * e (0,8) tem o 2. Toda vazia ainda admite algum dígito.
 */
const r7Grid = gridFromLines(
  '........2',
  '1........',
  '...1.....',
  '......1..',
  '.........',
  '.........',
  '.......1.',
  '.........',
  '.........',
);

/** R2 sem dois retângulos independentes, o da R5 e o de (6,3), (6,8), (7,3), (7,8): 4 soluções. */
const fourSolutionsGrid = gridFromLines(
  '534678912',
  '672195348',
  '198342567',
  '85976.42.',
  '42685.79.',
  '713924856',
  '961.3728.',
  '287.1963.',
  '345286179',
);

/** R2: grade completa válida. */
const r2Grid = gridFromLines(
  '534678912',
  '672195348',
  '198342567',
  '859761423',
  '426853791',
  '713924856',
  '961537284',
  '287419635',
  '345286179',
);

describe('countByOracle', () => {
  it('INV: o oráculo conta duas ou mais na grade com duas soluções (R5)', () => {
    expect(countByOracle(r5Grid)).toBe('two-or-more');
  });

  it('INV: o oráculo conta nenhuma na grade sem solução evidente (R6)', () => {
    expect(countByOracle(r6Grid)).toBe('none');
  });

  it(
    'INV: o oráculo conta nenhuma na grade sem solução que só a busca revela (R7)',
    () => {
      expect(countByOracle(r7Grid)).toBe('none');
    },
    SEARCH_TIMEOUT,
  );

  it('INV: o oráculo corta em duas ou mais na grade com quatro soluções', () => {
    expect(countByOracle(fourSolutionsGrid)).toBe('two-or-more');
  });

  it('INV: o oráculo conta uma na grade completa válida (R2)', () => {
    expect(countByOracle(r2Grid)).toBe('one');
  });

  it('INV: o oráculo conta uma na grade parcial de solução única', () => {
    // R2 sem (3,5) e (4,8): cada uma é a única vazia da sua linha.
    const input = gridFromLines(
      '534678912',
      '672195348',
      '198342567',
      '85976.423',
      '42685379.',
      '713924856',
      '961537284',
      '287419635',
      '345286179',
    );

    expect(countByOracle(input)).toBe('one');
  });
});

/** Candidatos de cada célula vazia, com a posição. */
function emptyCells(grid: ReturnType<typeof gridFromLines>) {
  return grid.flatMap((line, row) =>
    line.flatMap((value, col) =>
      value === null ? [{ row, col, options: candidatesAt(grid, row, col) }] : [],
    ),
  );
}

describe('validadores', () => {
  it('INV: o validador de candidatos acha só 1 e 3 nas 4 vazias da R5', () => {
    expect(emptyCells(r5Grid)).toStrictEqual([
      { row: 3, col: 5, options: [1, 3] },
      { row: 3, col: 8, options: [1, 3] },
      { row: 4, col: 5, options: [1, 3] },
      { row: 4, col: 8, options: [1, 3] },
    ]);
  });

  it('INV: o validador de candidatos acha 2 candidatos em cada vazia da grade de 4 soluções', () => {
    expect(emptyCells(fourSolutionsGrid).map(({ options }) => options.join(''))).toStrictEqual([
      '13',
      '13',
      '13',
      '13',
      '45',
      '45',
      '45',
      '45',
    ]);
  });

  it('INV: o validador de candidatos não acha dígito para (0,0) na R6', () => {
    expect(candidatesAt(r6Grid, 0, 0)).toStrictEqual([]);
  });

  it('INV: o validador de candidatos acha dígito em toda vazia da R7, sem o 1 na linha 0', () => {
    const cells = emptyCells(r7Grid);

    expect(cells.filter(({ options }) => options.length === 0)).toStrictEqual([]);
    expect(cells.filter(({ row, options }) => row === 0 && options.includes(1))).toStrictEqual([]);
  });

  it('INV: o validador de grade completa aceita a R2, sem vazia nem repetição', () => {
    expect(emptyCells(r2Grid)).toStrictEqual([]);
    expect(isCompleteValidGrid(r2Grid)).toBe(true);
  });
});
