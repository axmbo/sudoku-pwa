import { describe, expect, it } from 'vitest';
import { solutionGrid } from './__arbitraries__/puzzle';
import { solve } from './solver';

describe('solve', () => {
  it('CA-002-04: grade completa e sem repetição é resolvida, idêntica à entrada e com esforço 0', () => {
    expect(solve(solutionGrid)).toStrictEqual({
      ok: true,
      value: { status: 'solved', solution: solutionGrid, effort: 0 },
    });
  });
});
