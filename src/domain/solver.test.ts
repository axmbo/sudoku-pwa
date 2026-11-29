import { describe, expect, it } from 'vitest';
import { givensGrid, solutionGrid } from './__arbitraries__/puzzle';
import { isCompleteValidGrid } from './__arbitraries__/solvable';
import { countSolutions, solve } from './solver';

// Solução com (0,0) trocado de 1 para 2: o 2 se repete na linha 0 e no bloco 0, com (0,1),
// e na coluna 0, com (3,0). Nenhuma célula vazia.
const repeatedValueGrid = solutionGrid.map((row, r) =>
  row.map((value, c) => (r === 0 && c === 0 ? 2 : value)),
);

const operations: [string, typeof solve | typeof countSolutions][] = [
  ['solve', solve],
  ['countSolutions', countSolutions],
];

/** Cópia da solução com o conteúdo das posições `[linha, coluna, conteúdo]` trocado. */
function withCells(...changes: [row: number, col: number, content: unknown][]): unknown[][] {
  return solutionGrid.map((row, r) =>
    row.map((value, c) => {
      const change = changes.find(([i, j]) => i === r && j === c);
      return change ? change[2] : value;
    }),
  );
}

/** Cópia do array com um buraco (índice sem propriedade própria) na posição `index`. */
function withHole(items: readonly unknown[], index: number): unknown[] {
  const holed = new Array<unknown>(items.length);
  items.forEach((item, i) => {
    if (i !== index) holed[i] = item;
  });
  return holed;
}

/** Grade escrita como 9 linhas de 9 caracteres; `.` é a célula vazia. */
function gridFromLines(...lines: string[]): (number | null)[][] {
  return lines.map((line) => [...line].map((ch) => (ch === '.' ? null : Number(ch))));
}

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

/**
 * R6: sem solução evidente. Preenchidas: (0,1) a (0,8), com 1 a 8, e (4,0), com 9; todas as
 * outras são vazias. (0,0) não admite dígito: 1 a 8 estão na linha 0 e o 9 está na coluna 0.
 */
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
 * R5: R2 sem (3,5), (3,8), (4,5) e (4,8). Nas linhas 3 e 4 e nas colunas 5 e 8 só faltam 1 e 3:
 * há exatamente duas soluções.
 */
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

/**
 * Beco que só a busca revela: variante da R2 com o 2 errado em (0,3). Vazias: (0,6), (0,8),
 * (2,5), (2,7), (2,8), (7,5), (7,6), (8,3), (8,5), (8,7) e (8,8); na entrada, todas admitem
 * algum dígito. Sem solução: (8,3) só admite o 6 e (0,8) o 9, logo (8,8) vira 7; (8,7), 6 ou
 * 7, fica sem.
 */
const searchUnsolvableGrid = gridFromLines(
  '534278.1.',
  '672195348',
  '19834.5..',
  '859761423',
  '426853791',
  '713924856',
  '961537284',
  '28741..35',
  '345.8.1..',
);

const malformedGrids: [string, unknown][] = [
  ['grade sem linhas', []],
  ['grade com 10 linhas', [...solutionGrid, solutionGrid[0]]],
  ['linha com 8 células', solutionGrid.map((row, r) => (r === 8 ? row.slice(0, 8) : row))],
  ['linha com 10 células', solutionGrid.map((row, r) => (r === 8 ? [...row, null] : row))],
  ['buraco no lugar de uma linha', withHole(solutionGrid, 4)],
  [
    'buraco no lugar de uma célula',
    solutionGrid.map((row, r) => (r === 4 ? withHole(row, 4) : row)),
  ],
  ['célula undefined', withCells([8, 8, undefined])],
  ['célula 0', withCells([8, 8, 0])],
  ['célula 10', withCells([8, 8, 10])],
  ['célula 1.5', withCells([8, 8, 1.5])],
  ['célula NaN', withCells([8, 8, Number.NaN])],
  ['célula com o texto "8"', withCells([8, 8, '8'])],
  ['linha em texto', solutionGrid.map((row, r) => (r === 0 ? row.join('') : row))],
  ['texto no lugar da grade', solutionGrid.flat().join('')],
  ['objeto com length 9 no lugar da grade', { ...solutionGrid, length: 9 }],
  ['número no lugar da grade', 9],
  ['null no lugar da grade', null],
  ['undefined no lugar da grade', undefined],
];

// O valor repetido fica numa só espécie de unidade. As grades completas trocam células ou
// linhas da solução; nas parciais, as vazias estão listadas em cada caso.
const conflictingGrids: [string, unknown][] = [
  // (0,0) e (1,0) trocadas: coluna e bloco intactos.
  ['completa, repetição só em linha', withCells([0, 0, 4], [1, 0, 1])],
  // (0,0) e (0,1) trocadas: linha e bloco intactos.
  ['completa, repetição só em coluna', withCells([0, 0, 2], [0, 1, 1])],
  // Linhas 2 e 3 trocadas: linhas e colunas intactas.
  ['completa, repetição só em bloco', [0, 1, 3, 2, 4, 5, 6, 7, 8].map((r) => solutionGrid[r])],
  // 9 em (0,0) e (0,8). Vazias: (2,2) e (8,0).
  ['parcial, repetição só em linha', withCells([0, 0, 9], [2, 2, null], [8, 0, null])],
  // 2 em (0,0) e (3,0). Vazia: (0,1).
  ['parcial, repetição só em coluna', withCells([0, 0, 2], [0, 1, null])],
  // 5 em (0,0) e (1,1). Vazias: (0,4) e (4,0).
  ['parcial, repetição só em bloco', withCells([0, 0, 5], [0, 4, null], [4, 0, null])],
];

// Malformadas que também repetem valor: o 2 em (0,0) e (0,1) vem antes do defeito na leitura.
const malformedAndRepeatedGrids: [string, unknown][] = [
  ['grade com 8 linhas', repeatedValueGrid.slice(0, 8)],
  ['grade com célula 0', withCells([0, 0, 2], [8, 8, 0])],
  [
    'grade com linha de 8 células',
    repeatedValueGrid.map((row, r) => (r === 8 ? row.slice(0, 8) : row)),
  ],
];

const acceptedGrids: [string, unknown][] = [
  ['completa', solutionGrid],
  // Vazias: (0,0), (1,1), (2,2), (2,7), (3,3), (4,4), (5,5), (6,6), (7,7) e (8,8).
  ['parcial', givensGrid],
];

const refusedGrids: [string, unknown][] = [
  ['malformada', withCells([8, 8, 0])],
  ['com buraco', withHole(solutionGrid, 4)],
  ['em conflito', repeatedValueGrid],
];

/** Indica se o valor, ou algo dentro dele, está congelado. */
function hasFrozenPart(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  return Object.isFrozen(value) || Object.values(value).some(hasFrozenPart);
}

/** Congela o valor e tudo o que houver dentro dele. */
function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe('solve', () => {
  it('CA-002-04: grade completa e sem repetição é resolvida, idêntica à entrada e com esforço 0', () => {
    expect(solve(solutionGrid)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: solutionGrid, effort: 0 },
    });
  });

  it('CA-002-01: grade com uma célula vazia é resolvida pela solução conhecida, com esforço 1', () => {
    // Vazia: (4,4), único nu (só admite o 9): uma colocação.
    const input = withCells([4, 4, null]);

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: solutionGrid, effort: 1 },
    });
  });

  it('CA-002-01: cadeia de únicos nus é resolvida pela solução conhecida, um passo por vazia', () => {
    // Vazias: (5,1), que admite 1 e 9 (vale 9); (5,2) e (8,1), que só admitem o 1.
    // Preenchido um dos únicos nus, (5,1) passa a só admitir o 9: k = 3, sem retrocesso.
    // Começar por (5,1), a vazia de menor índice, com o 1 gastaria um passo a mais.
    const input = withCells([5, 1, null], [5, 2, null], [8, 1, null]);

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: solutionGrid, effort: 3 },
    });
  });

  it('CA-002-01: escolha errada é desfeita e a solução conhecida sai com esforço maior que k', () => {
    // R2 com k = 12 vazias. Candidatos: (0,3) 26; (0,6) 69; (0,8) 29; (2,5) 26; (2,7) 67;
    // (2,8) 27; (7,5) 69; (7,6) 69; (8,3) 26; (8,5) 269; (8,7) 67; (8,8) 79.
    // Retrocede também com a poda: na raiz, todo dígito ausente de uma linha, coluna ou bloco
    // tem 2 ou mais posições; logo a escolha é (0,3), a primeira com 2 candidatos, e vem o 2.
    // O 2 é errado: (8,3) vira 6 e (0,8) vira 9, logo (8,8) vira 7; (8,7) fica sem candidato.
    // Solução única: com o 6 em (0,3), únicos nus completam a R2.
    const input = gridFromLines(
      '534.78.1.',
      '672195348',
      '19834.5..',
      '859761423',
      '426853791',
      '713924856',
      '961537284',
      '28741..35',
      '345.8.1..',
    );

    const result = solve(input);

    expect(result).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: r2Grid, effort: expect.any(Number) },
    });
    expect(result.ok ? result.value.effort : 0).toBeGreaterThan(12);
  });

  it('CA-002-07: grade com vazia que não admite dígito é sem solução, com esforço 0', () => {
    expect(solve(r6Grid)).toStrictEqual({
      ok: true,
      value: { status: 'unsolvable', effort: 0 },
    });
  });

  it('CA-002-08: grade que só a busca revela incompletável é sem solução, sem grade parcial', () => {
    expect(solve(searchUnsolvableGrid)).toStrictEqual({
      ok: true,
      value: { status: 'unsolvable', effort: expect.any(Number) },
    });
  });

  it('CA-002-06: grade com duas soluções devolve uma delas, a R2, com esforço 4', () => {
    // O menor dígito em (3,5), o 1, leva à R2, sem retrocesso.
    expect(solve(r5Grid)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: r2Grid, effort: 4 },
    });
  });

  it('CA-002-20: dígito com um só lugar na unidade vem antes da célula com dois candidatos', () => {
    // R2 com 14 vazias e mais de uma solução. Candidatos: (0,1) 379; (0,3) 367; (0,4) 679;
    // (0,6) 369; (1,1) 379; (1,4) 79; (1,6) 39; (2,1) 39; (2,3) 36; (2,7) 36; (3,3) 67;
    // (3,4) 67; (7,6) 36; (7,7) 36.
    // Na raiz, o mínimo por célula é 2 e só o 9 da linha 2 tem um único lugar, (2,1): vem
    // primeiro. A escolha seguinte é (0,1), com 37: o 3 força (1,1)=7, (1,4)=9, (1,6)=3,
    // (2,7)=6, (0,6)=9, (2,3)=3, (7,6)=6 e (7,7)=3. Depois, em (0,3), com 67, o 6 força
    // (0,4), (3,3) e (3,4). É a R2, sem retrocesso: 14 passos.
    // A busca só por célula começa em (1,4), com o 7, e acaba noutra solução, com 15 passos.
    const input = gridFromLines(
      '5.4..8.12',
      '6.21.5.48',
      '1.8.425.7',
      '859..1423',
      '426853791',
      '713924856',
      '961537284',
      '287419..5',
      '345286179',
    );

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: r2Grid, effort: 14 },
    });
  });

  it('CA-002-20: dígito com dois lugares na unidade vem antes da célula com três candidatos', () => {
    // R2 sem os 27 valores 1, 2 e 8 e sem os 9 de (0,6) e (8,8); mais de uma solução. Vazias:
    // (0,5), (0,6), (0,7), (0,8), (1,2), (1,3), (1,8), (2,0), (2,2), (2,5), (3,0), (3,5),
    // (3,7), (4,1), (4,3), (4,8), (5,1), (5,4), (5,6), (6,2), (6,6), (6,7), (7,0), (7,1),
    // (7,4), (8,3), (8,4), (8,6) e (8,8). Todas admitem 128; (0,6), (0,8), (8,6) e (8,8),
    // também o 9.
    // Na raiz, o mínimo por célula é 3. Só o 9 tem 2 lugares numa unidade (linhas 0 e 8,
    // colunas 6 e 8, blocos 2 e 8); 1, 2 e 8 têm 3 ou 4. Vem a linha 0, a primeira: o 9 em
    // (0,6), antes de (0,8). Depois, sem retrocesso: (8,8)=9, o 1 em (0,5), o 2 em (0,7), o 2
    // em (1,2) e o resto forçado: 29 passos, um por vazia.
    // Começar por (0,8) acaba noutra solução. Sem os 2 lugares, a busca começa em (0,5) e
    // também acaba noutra, com 36 passos.
    const input = gridFromLines(
      '53467....',
      '67..9534.',
      '.9.34.567',
      '.5976.4.3',
      '4.6.5379.',
      '7.39.4.56',
      '96.537..4',
      '..74.9635',
      '345..6.7.',
    );
    const solution = gridFromLines(
      '534671928',
      '672895341',
      '198342567',
      '259768413',
      '486153792',
      '713924856',
      '961537284',
      '827419635',
      '345286179',
    );

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution, effort: 29 },
    });
  });

  it('CA-002-20: no empate com um dígito de dois lugares, vale a célula com dois candidatos', () => {
    // R2 sem as colunas 3 a 5 das linhas 0, 3 e 8; mais de uma solução. Candidatos: (0,3) 67;
    // (0,4) 678; (0,5) 68; (3,3) 67; (3,4) 67; (3,5) 16; (8,3) 26; (8,4) 68; (8,5) 68.
    // Com um só lugar: o 1 em (3,5) e o 2 em (8,3). Depois deles, o mínimo é 2, tanto por
    // célula quanto por unidade (o 7 na linha 0, por exemplo): vale a célula (0,3), com o 6, e o
    // resto é forçado. É a R2: 9 passos. A unidade primeiro poria o 7 em (0,3).
    const input = gridFromLines(
      '534...912',
      '672195348',
      '198342567',
      '859...423',
      '426853791',
      '713924856',
      '961537284',
      '287419635',
      '345...179',
    );

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: r2Grid, effort: 9 },
    });
  });

  it('CA-002-20: entre unidades empatadas, vêm as linhas, depois as colunas e os blocos', () => {
    // Variante da R2 com mais de uma solução e 36 vazias (linha: colunas): 0: 245; 1: 1678;
    // 2: 2348; 3: 3468; 4: 056; 5: 02568; 6: 4578; 7: 1237; 8: 01457.
    // Na raiz, o mínimo por célula é 3, e há linhas, colunas e blocos com um dígito de 2
    // lugares. Vêm as linhas: o 6 da linha 3, em (3,4). No 5º passo nenhuma linha tem menos de
    // 3, e a coluna 2 (o 3, em (5,2)) vem antes do bloco 1. Seguem, com 2 candidatos, o 4 em
    // (4,0), o 7 em (0,5), o 4 em (0,2), o 7 em (1,1), o 3 em (1,6) e o 3 em (2,3); o resto é
    // forçado: 36 passos, sem retrocesso. Outra ordem das unidades acaba noutra solução.
    const input = gridFromLines(
      '53.6..912',
      '6.2195...',
      '19...256.',
      '859..1.2.',
      '.2685..91',
      '.1.92..5.',
      '9615..2..',
      '2...196.5',
      '..52..1.9',
    );
    const solution = gridFromLines(
      '534687912',
      '672195348',
      '198342567',
      '859761423',
      '426853791',
      '713924856',
      '961538274',
      '287419635',
      '345276189',
    );

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution, effort: 36 },
    });
  });

  it('CA-002-20: na mesma unidade, entre dígitos empatados, vale o menor', () => {
    // Variante da R2 com mais de uma solução e 34 vazias (linha: colunas): 0: 12345; 1: 167;
    // 2: 478; 3: 3468; 4: 056; 5: 0258; 6: 158; 7: 2367; 8: 01457.
    // Na raiz, o mínimo por célula é 3 e a linha 0 tem dois dígitos com 2 lugares: o 3, em
    // (0,1) e (0,2), e o 8, em (0,4) e (0,5). Vem o 3, em (0,1). Seguem, com 2 candidatos, o 4
    // em (0,2), o 6 em (0,3), o 7 em (0,4) e o 3 em (4,0); o resto é forçado: 34 passos, sem
    // retrocesso. Começar pelo 8 acaba noutra solução.
    const input = gridFromLines(
      '5.....912',
      '6.2195..8',
      '1983.25..',
      '859..1.2.',
      '.2685..91',
      '.1.92.85.',
      '9.153.28.',
      '28..19..5',
      '..52..1.9',
    );
    const solution = gridFromLines(
      '534678912',
      '672195348',
      '198342567',
      '859761423',
      '326854791',
      '417923856',
      '961537284',
      '283419675',
      '745286139',
    );

    expect(solve(input)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution, effort: 34 },
    });
  });

  it('CA-002-14: grade com 8 linhas é recusada como malformada, sem solução', () => {
    expect(solve(solutionGrid.slice(0, 8))).toStrictEqual({
      ok: false,
      reason: 'malformed-grid',
    });
  });

  it('CA-002-15: grade completa com valor repetido é recusada como em conflito, sem solução', () => {
    expect(solve(repeatedValueGrid)).toStrictEqual({
      ok: false,
      reason: 'conflicting-grid',
    });
  });

  it('CA-002-17: resposta e solution saem congeladas (INV: ADR 0007), sem congelar a entrada', () => {
    const input = solutionGrid.map((row) => [...row]);

    const result = solve(input);

    if (!result.ok || result.value.status !== 'solved') {
      throw new Error('esperava a grade resolvida');
    }
    const { solution } = result.value;
    expect({
      answer: Object.isFrozen(result.value),
      solution: Object.isFrozen(solution),
      solutionRows: solution.every((row) => Object.isFrozen(row)),
      input: Object.isFrozen(input),
      someInputRow: input.some((row) => Object.isFrozen(row)),
    }).toStrictEqual({
      answer: true,
      solution: true,
      solutionRows: true,
      input: false,
      someInputRow: false,
    });
  });
});

describe('countSolutions', () => {
  it('CA-002-10: grade completa e sem repetição tem uma solução, com esforço 0', () => {
    expect(countSolutions(solutionGrid)).toStrictEqual({
      ok: true,
      value: { count: 'one', effort: 0 },
    });
  });

  it('CA-002-09: grade com vazia que não admite dígito não tem solução, com esforço 0', () => {
    expect(countSolutions(r6Grid)).toStrictEqual({
      ok: true,
      value: { count: 'none', effort: 0 },
    });
  });

  it('CA-002-12: grade com quatro soluções tem duas ou mais e para na segunda, com esforço 12', () => {
    // R2 sem dois retângulos independentes: (3,5), (3,8), (4,5) e (4,8), que trocam 1 e 3, e
    // (6,3), (6,8), (7,3) e (7,8), que trocam 4 e 5. São 2 x 2 = 4 soluções.
    // Cada retângulo custa 1 escolha e 3 forçadas por ramo. Até a 2ª solução: 4 do primeiro e
    // 4 + 4 dos dois ramos do segundo, 12 passos; sem o corte, o dobro, 24.
    // Igual com a poda: todo (unidade, dígito) ausente tem 2 posições enquanto o mínimo por
    // célula é 2, e ao menos 1 quando o mínimo é 1; nunca estritamente menos que o mínimo.
    const input = gridFromLines(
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

    expect(countSolutions(input)).toStrictEqual({
      ok: true,
      value: { count: 'two-or-more', effort: 12 },
    });
  });

  it('CA-002-12: o corte vale no ramo que ainda teria outra solução, com esforço 14', () => {
    // Três soluções. Vazias: (5,3), (5,5), (6,3), (6,8), (7,3), (7,5) e (7,8).
    // Com o 4 em (5,3), 6 forçadas e 1 solução: 7 passos. Com o 9: (5,5), (7,5), o 4 em (6,3)
    // e 3 forçadas dão a 2ª solução, mais 7 passos; o 5 em (6,3), que daria a 3ª, não é
    // tentado. Se o ramo buscasse mais de uma solução, seriam 18.
    // Igual com a poda: nos dois nós de escolha, (5,3) e (6,3), todo (unidade, dígito) ausente
    // tem 2 ou mais posições; nos demais o mínimo por célula é 1 e há ao menos 1.
    const input = gridFromLines(
      '534678912',
      '672195348',
      '198342567',
      '859761423',
      '426853791',
      '713.2.856',
      '961.3728.',
      '287.1.63.',
      '345286179',
    );

    expect(countSolutions(input)).toStrictEqual({
      ok: true,
      value: { count: 'two-or-more', effort: 14 },
    });
  });

  it('CA-002-11: grade com exatamente duas soluções tem duas ou mais, com esforço 8', () => {
    // R5: cada uma das 2 soluções custa 1 escolha e 3 forçadas. A poda não muda o valor.
    expect(countSolutions(r5Grid)).toStrictEqual({
      ok: true,
      value: { count: 'two-or-more', effort: 8 },
    });
  });

  it('CA-002-09: grade que só a busca revela incompletável não tem solução', () => {
    expect(countSolutions(searchUnsolvableGrid)).toStrictEqual({
      ok: true,
      value: { count: 'none', effort: expect.any(Number) },
    });
  });

  it('CA-002-10: grade parcial com uma só solução tem uma, com esforço igual às vazias', () => {
    // Vazias: (5,1), (5,2) e (8,1), a cadeia de únicos nus: 3 passos e nenhuma alternativa.
    const input = withCells([5, 1, null], [5, 2, null], [8, 1, null]);

    expect(countSolutions(input)).toStrictEqual({
      ok: true,
      value: { count: 'one', effort: 3 },
    });
  });

  it('CA-002-14: grade com 8 linhas é recusada como malformada, sem contagem', () => {
    expect(countSolutions(solutionGrid.slice(0, 8))).toStrictEqual({
      ok: false,
      reason: 'malformed-grid',
    });
  });

  it('CA-002-15: grade completa com valor repetido é recusada como em conflito, sem contagem', () => {
    expect(countSolutions(repeatedValueGrid)).toStrictEqual({
      ok: false,
      reason: 'conflicting-grid',
    });
  });

  it('CA-002-17: resposta da contagem sai congelada (INV: ADR 0007)', () => {
    const result = countSolutions(solutionGrid);

    if (!result.ok) {
      throw new Error('esperava a grade aceita');
    }
    expect(Object.isFrozen(result.value)).toBe(true);
  });
});

describe.each(operations)('%s: recusas', (_name, operation) => {
  it.each(malformedGrids)('CA-002-14: %s é recusada como malformada', (_case, input) => {
    expect(operation(input)).toStrictEqual({ ok: false, reason: 'malformed-grid' });
  });

  it.each(conflictingGrids)('CA-002-15: grade %s, é recusada como em conflito', (_case, input) => {
    expect(operation(input)).toStrictEqual({ ok: false, reason: 'conflicting-grid' });
  });

  it.each(malformedAndRepeatedGrids)(
    'CA-002-16: %s e valor repetido é recusada só como malformada',
    (_case, input) => {
      expect(operation(input)).toStrictEqual({ ok: false, reason: 'malformed-grid' });
    },
  );
});

describe.each(operations)('%s: grade de entrada', (_name, operation) => {
  it.each([...acceptedGrids, ...refusedGrids])(
    'CA-002-17: grade %s continua idêntica e sem congelamento depois do pedido',
    (_case, grid) => {
      const input = structuredClone(grid);

      operation(input);

      expect(input).toStrictEqual(grid);
      expect(hasFrozenPart(input)).toBe(false);
    },
  );

  it.each(acceptedGrids)(
    'CA-002-17: grade %s congelada é aceita, com a mesma resposta da não congelada',
    (_case, grid) => {
      const result = operation(deepFreeze(structuredClone(grid)));

      expect(result.ok).toBe(true);
      expect(result).toStrictEqual(operation(structuredClone(grid)));
    },
  );
});

/**
 * R7: sem solução, o que a busca só por célula não vê na entrada. Preenchidas: o 2 em (0,8) e o
 * 1 em (1,0), (2,3), (3,6) e (6,7); todas as outras são vazias e admitem algum dígito. O 1 não
 * tem lugar na linha 0: os blocos 0 e 1 e as colunas 6 e 7 já o têm, e (0,8) está ocupada.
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

describe('dígito sem lugar na unidade', () => {
  it.each([
    ['CA-002-08', 'solve', solve, { status: 'unsolvable', effort: 0 }],
    ['CA-002-09', 'countSolutions', countSolutions, { count: 'none', effort: 0 }],
  ])(
    '%s: %s vê na entrada que não há solução, com esforço 0',
    (_ca, _name, operation, expected) => {
      expect(operation(r7Grid)).toStrictEqual({ ok: true, value: expected });
    },
  );
});

/** R1: as 81 células vazias. */
function emptyGrid(): null[][] {
  return Array.from({ length: 9 }, () => Array<null>(9).fill(null));
}

// Ficam no fim do arquivo: é a grade com mais vazias, a mais cara sob um mutante da busca.
describe('solve: grade vazia', () => {
  it('CA-002-05: grade com as 81 células vazias é resolvida com uma grade válida completa', () => {
    const result = solve(emptyGrid());

    expect(result).toMatchObject({ ok: true, value: { status: 'solved' } });
    expect(
      result.ok && result.value.status === 'solved' && isCompleteValidGrid(result.value.solution),
    ).toBe(true);
  });
});

describe('countSolutions: grade vazia', () => {
  it('CA-002-12: grade com as 81 células vazias tem duas ou mais, nunca um número maior', () => {
    expect(countSolutions(emptyGrid())).toStrictEqual({
      ok: true,
      value: { count: 'two-or-more', effort: expect.any(Number) },
    });
  });
});
