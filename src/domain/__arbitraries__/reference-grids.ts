// Grades de referência do solver (spec 002, CA-002-19 e 21; plano, "Grades de referência").
// Cada grade traz a resposta registrada e, por operação, o esforço medido e o teto:
// `ceiling = Math.ceil(measured * 5 / 4)`. Aumentar um teto exige justificativa no corpo do
// commit e em `specs/002-solver/notas.md`. Grade sem a propriedade declarada se troca por outra
// com fonte; a propriedade não se ajusta.
import type { Grid } from '../board';
import type { Digit } from '../digit';
import type { SolutionCount } from '../solver';

/** A resposta de "resolver" sem o esforço; a solução vai em 81 caracteres, linha a linha. */
export type RegisteredSolve =
  { readonly status: 'solved'; readonly solution: string } | { readonly status: 'unsolvable' };

export interface ReferenceGrid {
  readonly id: string;
  readonly kind: string;
  /** 81 caracteres, linha a linha; `.` é a célula vazia. */
  readonly text: string;
  readonly source: string;
  readonly solve: {
    readonly response: RegisteredSolve;
    readonly measured: number;
    readonly ceiling: number;
  };
  readonly count: {
    readonly response: SolutionCount;
    readonly measured: number;
    readonly ceiling: number;
  };
}

/** A grade escrita em 81 caracteres, como 9 linhas; `.` vira célula vazia. */
export function gridFromText(text: string): Grid {
  return Array.from({ length: 9 }, (_, r) =>
    [...text.slice(r * 9, r * 9 + 9)].map((ch) => (ch === '.' ? null : (Number(ch) as Digit))),
  );
}

const R2_TEXT = [
  '534678912',
  '672195348',
  '198342567',
  '859761423',
  '426853791',
  '713924856',
  '961537284',
  '287419635',
  '345286179',
].join('');

export const R1: ReferenceGrid = {
  id: 'R1',
  kind: 'empty',
  text: '.'.repeat(81),
  source: 'construção',
  solve: {
    response: {
      status: 'solved',
      solution: '123456789789123456456789123312845967697312845845697312231574698968231574574968231',
    },
    measured: 81,
    ceiling: 102,
  },
  count: { response: 'two-or-more', measured: 85, ceiling: 107 },
};

export const R2: ReferenceGrid = {
  id: 'R2',
  kind: 'complete',
  text: R2_TEXT,
  source: 'construída; vale por ser completa e válida',
  solve: { response: { status: 'solved', solution: R2_TEXT }, measured: 0, ceiling: 0 },
  count: { response: 'one', measured: 0, ceiling: 0 },
};

export const R3: ReferenceGrid = {
  id: 'R3',
  kind: 'seventeen-clues',
  text: '.......1.4.........2...........5.4.7..8...3....1.9....3..4..2...5.1........8.6...',
  source:
    'coleção de G. Royle (UWA), CC BY 2.5: linha 1 de sudoku17.sdk, cópia em repositório de terceiro (github.com/grkuntzmd/sudoku, test_puzzles)',
  solve: {
    response: {
      status: 'solved',
      solution: '693784512487512936125963874932651487568247391741398625319475268856129743274836159',
    },
    measured: 64,
    ceiling: 80,
  },
  count: { response: 'one', measured: 64, ceiling: 80 },
};

export const R4: ReferenceGrid = {
  id: 'R4',
  kind: 'brute-force-hard',
  text: '..............3.85..1.2.......5.7.....4...1...9.......5......73..2.1........4...9',
  source: 'Wikimedia Commons, File:Sudoku_puzzle_hard_for_brute_force.svg',
  solve: {
    response: {
      status: 'solved',
      solution: '987654321246173985351928746128537694634892157795461832519286473472319568863745219',
    },
    measured: 64,
    ceiling: 80,
  },
  count: { response: 'one', measured: 64, ceiling: 80 },
};

/** R2 sem (3,5), (3,8), (4,5) e (4,8): nas linhas 3 e 4 e nas colunas 5 e 8 só faltam 1 e 3. */
export const R5: ReferenceGrid = {
  id: 'R5',
  kind: 'two-solutions',
  text: [
    '534678912',
    '672195348',
    '198342567',
    '85976.42.',
    '42685.79.',
    '713924856',
    '961537284',
    '287419635',
    '345286179',
  ].join(''),
  source: 'construída a partir da R2',
  solve: { response: { status: 'solved', solution: R2_TEXT }, measured: 4, ceiling: 5 },
  count: { response: 'two-or-more', measured: 8, ceiling: 10 },
};

/**
 * Preenchidas: (0,1) a (0,8), com 1 a 8, e (4,0), com 9; todas as outras são vazias. (0,0) não
 * admite dígito.
 */
export const R6: ReferenceGrid = {
  id: 'R6',
  kind: 'evident-unsolvable',
  text: [
    '.12345678',
    '.........',
    '.........',
    '.........',
    '9........',
    '.........',
    '.........',
    '.........',
    '.........',
  ].join(''),
  source: 'construída',
  solve: { response: { status: 'unsolvable' }, measured: 0, ceiling: 0 },
  count: { response: 'none', measured: 0, ceiling: 0 },
};

/**
 * Preenchidas: 2 em (0,8); 1 em (1,0), (2,3), (3,6) e (6,7); todas as outras são vazias. O 1 não
 * tem lugar na linha 0.
 */
export const R7: ReferenceGrid = {
  id: 'R7',
  kind: 'search-unsolvable-small',
  text: [
    '........2',
    '1........',
    '...1.....',
    '......1..',
    '.........',
    '.........',
    '.......1.',
    '.........',
    '.........',
  ].join(''),
  source: 'construída',
  solve: { response: { status: 'unsolvable' }, measured: 0, ceiling: 0 },
  count: { response: 'none', measured: 0, ceiling: 0 },
};

/** A ausência de solução vem da fonte: o oráculo não roda nesta grade. */
export const R8: ReferenceGrid = {
  id: 'R8',
  kind: 'search-unsolvable-hard',
  text: '.....5.8....6.1.43..........1.5........1.6...3.......553.....61........4.........',
  source: 'Norvig, norvig.com/sudoku.html, "impossible puzzle" (conferida em 29/11/2026)',
  solve: { response: { status: 'unsolvable' }, measured: 8341, ceiling: 10427 },
  count: { response: 'none', measured: 8341, ceiling: 10427 },
};

export const R9: ReferenceGrid = {
  id: 'R9',
  kind: 'classic',
  text: '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79',
  source: 'exemplo usual do artigo "Sudoku" da Wikipedia (não confirmado na fonte)',
  solve: { response: { status: 'solved', solution: R2_TEXT }, measured: 51, ceiling: 64 },
  count: { response: 'one', measured: 51, ceiling: 64 },
};

/**
 * Nenhum 1 nem 7 entre as pistas: trocar os dois numa solução dá outra. O oráculo não roda nesta
 * grade (custo).
 */
export const R10: ReferenceGrid = {
  id: 'R10',
  kind: 'sparse-hard',
  text: '.....6....59.....82....8....45........3........6..3.54...325..6..................',
  source: 'Norvig, norvig.com/sudoku.html, hard1',
  solve: {
    response: {
      status: 'solved',
      solution: '378956241659214378214738965145682739983547612726193854497325186561879423832461597',
    },
    measured: 64,
    ceiling: 80,
  },
  count: { response: 'two-or-more', measured: 70, ceiling: 88 },
};

export const REFERENCE_GRIDS: readonly ReferenceGrid[] = [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10];
