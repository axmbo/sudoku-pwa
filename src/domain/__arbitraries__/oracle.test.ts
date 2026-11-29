import { describe, expect, it } from 'vitest';
import type { Digit } from '../digit';
import { countByOracle } from './oracle';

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

describe('countByOracle', () => {
  it('INV: o oráculo conta duas ou mais na grade com duas soluções (R5)', () => {
    expect(countByOracle(r5Grid)).toBe('two-or-more');
  });
});
