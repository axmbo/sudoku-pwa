import { describe, expect, it } from 'vitest';
import { solutionGrid } from './__arbitraries__/puzzle';
import { countSolutions, solve } from './solver';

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
});
