// Oráculo dos testes do solver: não importa código de produção (só o tipo da grade) e não
// segue a representação dele. Vale só para grades 9x9 sem repetição em unidade.
import type { Grid } from '../board';
import type { Digit } from '../digit';

export type OracleCount = 'none' | 'one' | 'two-or-more';

type MutableGrid = (Digit | null)[][];

const DIGITS: readonly Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Dígitos que nenhuma vizinha (linha, coluna ou bloco) de `(row, col)` já usa. */
export function candidatesAt(grid: Grid, row: number, col: number): Digit[] {
  // Posições 1 a 9: o dígito já usado. A posição 0 recebe as vizinhas vazias.
  const used = [false, false, false, false, false, false, false, false, false, false];
  const boxRow = row - (row % 3);
  const boxCol = col - (col % 3);
  // Cada volta visita uma célula da linha, uma da coluna e uma do bloco, menos a própria. É o
  // trecho mais quente do oráculo: percorrer as 81 células estourava o tempo sob cobertura.
  for (let i = 0; i < 9; i++) {
    if (i !== col) used[grid[row]?.[i] ?? 0] = true;
    if (i !== row) used[grid[i]?.[col] ?? 0] = true;
    const r = boxRow + Math.floor(i / 3);
    const c = boxCol + (i % 3);
    if (r !== row || c !== col) used[grid[r]?.[c] ?? 0] = true;
  }
  const free: Digit[] = [];
  for (const digit of DIGITS) {
    if (!used[digit]) free.push(digit);
  }
  return free;
}

/** Soluções a partir de `grid`, até 2; retrocede pela vazia com menos candidatos. */
function countUpToTwo(grid: MutableGrid): number {
  let best: { row: number; col: number; options: Digit[] } | undefined;
  search: for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row]?.[col] !== null) continue;
      const options = candidatesAt(grid, row, col);
      if (best === undefined || options.length < best.options.length) {
        best = { row, col, options };
        // Nenhuma outra célula tem menos que zero: o ramo já não tem solução.
        if (options.length === 0) break search;
      }
    }
  }
  if (best === undefined) return 1;

  const line = grid[best.row] as (Digit | null)[];
  let found = 0;
  for (const digit of best.options) {
    line[best.col] = digit;
    found += countUpToTwo(grid);
    if (found >= 2) break;
  }
  line[best.col] = null;
  return Math.min(found, 2);
}

/** Quantas soluções a grade tem, com corte em 2; a entrada não é alterada. */
export function countByOracle(grid: Grid): OracleCount {
  const found = countUpToTwo(grid.map((row) => [...row]));
  return found === 0 ? 'none' : found === 1 ? 'one' : 'two-or-more';
}
