import { describe, expect, it } from 'vitest';
import type { Grid } from '../board';
import type { Digit } from '../digit';
import { candidatesAt, countByOracle } from './oracle';
import {
  gridFromText,
  R1,
  R10,
  R2,
  R3,
  R4,
  R5,
  R6,
  R7,
  R8,
  R9,
  REFERENCE_GRIDS,
  type ReferenceGrid,
} from './reference-grids';
import { isCompleteValidGrid } from './solvable';

// O oráculo não tem a poda do solver: folga para a R3 e a R4 com a suíte em paralelo.
const REFERENCE_TIMEOUT = 30_000;

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const CELLS = NINE.flatMap((row) => NINE.map((col) => ({ row, col })));

const emptyCells = (grid: Grid) => CELLS.filter(({ row, col }) => grid[row]?.[col] === null);

const clueCount = (grid: Grid) => CELLS.length - emptyCells(grid).length;

/** Nenhum valor preenchido se repete na linha, na coluna ou no bloco. */
const hasNoConflict = (grid: Grid) =>
  CELLS.every(({ row, col }) => {
    const value = grid[row]?.[col] as Digit | null;
    return value === null || candidatesAt(grid, row, col).includes(value);
  });

const everyEmptyHasCandidate = (grid: Grid) =>
  emptyCells(grid).every(({ row, col }) => candidatesAt(grid, row, col).length > 0);

/** Quantas atribuições de 1 a 9 às vazias completam a grade; só serve para poucas vazias. */
function countByExhaustion(grid: Grid): number {
  const filled = emptyCells(grid).reduce<Grid[]>(
    (grids, { row, col }) =>
      grids.flatMap((partial) =>
        NINE.map((i) =>
          partial.map((line, r) =>
            line.map((value, c) => (r === row && c === col ? ((i + 1) as Digit) : value)),
          ),
        ),
      ),
    [grid],
  );
  return filled.filter(isCompleteValidGrid).length;
}

const solvedReferences = REFERENCE_GRIDS.flatMap(({ id, text, solve }) =>
  solve.response.status === 'solved' ? [{ id, text, solution: solve.response.solution }] : [],
);

const gridOf = (reference: ReferenceGrid) => gridFromText(reference.text);

describe('grades de referência: propriedades declaradas', { timeout: REFERENCE_TIMEOUT }, () => {
  it('CA-002-21: o conjunto vai da R1 à R10, cada grade em 81 caracteres e com fonte', () => {
    expect(REFERENCE_GRIDS.map(({ id }) => id)).toEqual([
      'R1',
      'R2',
      'R3',
      'R4',
      'R5',
      'R6',
      'R7',
      'R8',
      'R9',
      'R10',
    ]);
    for (const { id, text, source } of REFERENCE_GRIDS) {
      expect(text, id).toMatch(/^[.1-9]{81}$/);
      expect(source, id).not.toBe('');
    }
  });

  it('CA-002-21: a R1 é vazia', () => {
    expect(emptyCells(gridOf(R1))).toHaveLength(81);
  });

  it('CA-002-21: a R2 é completa e válida', () => {
    expect(isCompleteValidGrid(gridOf(R2))).toBe(true);
  });

  it('CA-002-21: a R3 tem 17 pistas e solução única pelo oráculo', () => {
    expect(clueCount(gridOf(R3))).toBe(17);
    expect(countByOracle(gridOf(R3))).toBe('one');
  });

  it('CA-002-21: a R4 tem solução única pelo oráculo, com 987654321 na linha 0', () => {
    expect(countByOracle(gridOf(R4))).toBe('one');
    const solution = solvedReferences.find(({ id }) => id === 'R4')?.solution;
    expect(solution?.slice(0, 9)).toBe('987654321');
  });

  it('CA-002-21: a R5 tem exatamente duas soluções', () => {
    expect(emptyCells(gridOf(R5))).toHaveLength(4);
    expect(countByExhaustion(gridOf(R5))).toBe(2);
    expect(countByOracle(gridOf(R5))).toBe('two-or-more');
  });

  it('CA-002-21: a R6 não tem conflito e alguma vazia não admite dígito', () => {
    expect(hasNoConflict(gridOf(R6))).toBe(true);
    expect(everyEmptyHasCandidate(gridOf(R6))).toBe(false);
  });

  it('CA-002-21: a R7 não tem solução, e só a busca revela', () => {
    const grid = gridOf(R7);
    expect(hasNoConflict(grid)).toBe(true);
    expect(everyEmptyHasCandidate(grid)).toBe(true);
    // O 1 não está na linha 0 nem cabe em nenhuma vazia dela.
    expect(grid[0]).not.toContain(1);
    expect(
      NINE.filter((col) => grid[0]?.[col] === null).flatMap((col) => candidatesAt(grid, 0, col)),
    ).not.toContain(1);
    expect(countByOracle(grid)).toBe('none');
  });

  it('CA-002-21: a R8 não tem conflito e toda vazia admite algum dígito', () => {
    expect(hasNoConflict(gridOf(R8))).toBe(true);
    expect(everyEmptyHasCandidate(gridOf(R8))).toBe(true);
  });

  it('CA-002-21: a R9 tem solução única pelo oráculo', () => {
    expect(countByOracle(gridOf(R9))).toBe('one');
  });

  it('CA-002-21: a R10 tem várias soluções: trocar 1 e 7 na registrada dá outra', () => {
    // Nenhuma pista é 1 ou 7, então a troca mantém as pistas.
    expect(R10.text).not.toMatch(/[17]/);
    const registered = solvedReferences.find(({ id }) => id === 'R10')?.solution ?? '';
    const swapped = registered.replace(/[17]/g, (ch) => (ch === '1' ? '7' : '1'));
    expect(swapped).not.toBe(registered);
    expect(isCompleteValidGrid(gridFromText(swapped))).toBe(true);
    expect([...R10.text].every((ch, cell) => ch === '.' || ch === swapped[cell])).toBe(true);
  });

  it.each(solvedReferences)(
    'CA-002-21: a solução registrada da $id é completa, válida e mantém os valores da grade',
    ({ text, solution }) => {
      expect(isCompleteValidGrid(gridFromText(solution))).toBe(true);
      expect([...text].every((ch, cell) => ch === '.' || ch === solution[cell])).toBe(true);
    },
  );
});
