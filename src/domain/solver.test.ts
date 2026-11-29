import { describe, expect, it } from 'vitest';
import { solutionGrid } from './__arbitraries__/puzzle';
import { countSolutions, solve } from './solver';

// Solução com (0,0) trocado de 1 para 2: o 2 se repete na linha 0 e no bloco 0, com (0,1),
// e na coluna 0, com (3,0). Nenhuma célula vazia.
const repeatedValueGrid = solutionGrid.map((row, r) =>
  row.map((value, c) => (r === 0 && c === 0 ? 2 : value)),
);

describe('solve', () => {
  it('CA-002-04: grade completa e sem repetição é resolvida, idêntica à entrada e com esforço 0', () => {
    expect(solve(solutionGrid)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: solutionGrid, effort: 0 },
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
