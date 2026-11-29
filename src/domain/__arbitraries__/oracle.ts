// Oráculo dos testes do solver: não importa código de produção (só o tipo da grade) e não
// segue a representação dele. Vale só para grades 9x9 sem repetição em unidade.
import type { Grid } from '../board';
import type { Digit } from '../digit';

export type OracleCount = 'none' | 'one' | 'two-or-more';

type MutableGrid = (Digit | null)[][];

/** Dígitos que nenhuma vizinha (linha, coluna ou bloco) de `(row, col)` já usa. */
export function candidatesAt(grid: Grid, row: number, col: number): Digit[] {
  const used = new Set<Digit | null | undefined>();
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const sameBox =
        Math.floor(r / 3) === Math.floor(row / 3) && Math.floor(c / 3) === Math.floor(col / 3);
      if ((r === row || c === col || sameBox) && (r !== row || c !== col)) {
        used.add(grid[r]?.[c]);
      }
    }
  }
  const digits: Digit[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  return digits.filter((digit) => !used.has(digit));
}

/** Soluções a partir de `grid`, até 2; retrocede pela vazia com menos candidatos. */
function countUpToTwo(grid: MutableGrid): number {
  let best: { row: number; col: number; options: Digit[] } | undefined;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row]?.[col] !== null) continue;
      const options = candidatesAt(grid, row, col);
      if (best === undefined || options.length < best.options.length) {
        best = { row, col, options };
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
