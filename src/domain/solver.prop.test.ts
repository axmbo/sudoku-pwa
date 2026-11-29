import fc from 'fast-check';
import { assert, describe, expect, it } from 'vitest';
import { countByOracle } from './__arbitraries__/oracle';
import { acceptedGrid, isCompleteValidGrid, solvableGrid } from './__arbitraries__/solvable';
import type { Grid } from './board';
import { countSolutions, solve } from './solver';

const PROP_TIMEOUT = 30_000;

/** A resposta "resolvida" para a grade; qualquer outra resposta falha o teste. */
function solved(grid: Grid) {
  const result = solve(grid);
  assert(result.ok && result.value.status === 'solved', 'esperava a grade resolvida');
  return result.value;
}

/** O valor da contagem para a grade; recusa falha o teste. */
function counted(grid: Grid) {
  const result = countSolutions(grid);
  assert(result.ok, 'esperava a grade aceita');
  return result.value;
}

/** Um pedido qualquer, aceito ou recusado, a uma das duas operações. */
const anyRequest = fc.record({
  operation: fc.constantFrom(solve, countSolutions),
  input: fc.oneof(acceptedGrid, fc.anything()),
});

describe('solve: propriedades', () => {
  it(
    'CA-002-02, CA-002-06: grade solúvel é resolvida com uma grade válida completa',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid }) => {
          expect(isCompleteValidGrid(solved(grid).solution)).toBe(true);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-03, CA-002-06: toda célula preenchida mantém o valor na solução',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid }) => {
          const { solution } = solved(grid);

          expect(
            solution.map((row, r) => row.map((value, c) => (grid[r]?.[c] === null ? null : value))),
          ).toStrictEqual(grid);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-20: o esforço é um inteiro maior ou igual ao número de vazias',
    () => {
      fc.assert(
        fc.property(solvableGrid, ({ grid }) => {
          const empties = grid.flat().filter((value) => value === null).length;

          const { effort } = solved(grid);

          expect(Number.isInteger(effort)).toBe(true);
          expect(effort).toBeGreaterThanOrEqual(empties);
        }),
      );
    },
    PROP_TIMEOUT,
  );
});

describe('solve e countSolutions: propriedades', () => {
  it(
    'CA-002-13, CA-002-20: resolver e contar concordam, e contar não gasta menos que resolver',
    () => {
      fc.assert(
        fc.property(acceptedGrid, (grid) => {
          const solving = solve(grid);
          assert(solving.ok, 'esperava a grade aceita');
          const counting = counted(grid);

          expect(solving.value.status).toBe(counting.count === 'none' ? 'unsolvable' : 'solved');
          expect(counting.effort).toBeGreaterThanOrEqual(solving.value.effort);
          if (counting.count === 'none') {
            expect(counting.effort).toBe(solving.value.effort);
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-13: a contagem é a mesma do oráculo independente',
    () => {
      fc.assert(
        fc.property(acceptedGrid, (grid) => {
          expect(counted(grid).count).toBe(countByOracle(grid));
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-14, CA-002-17: entrada arbitrária é recusada como malformada e não muda',
    () => {
      fc.assert(
        fc.property(fc.anything(), (input) => {
          const before = fc.stringify(input);

          for (const operation of [solve, countSolutions]) {
            expect(operation(input)).toStrictEqual({ ok: false, reason: 'malformed-grid' });
          }
          expect(fc.stringify(input)).toBe(before);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-17: grade aceita continua idêntica depois das duas operações',
    () => {
      fc.assert(
        fc.property(acceptedGrid, (grid) => {
          const before = structuredClone(grid);

          solve(grid);
          countSolutions(grid);

          expect(grid).toStrictEqual(before);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-002-18, CA-002-20: mesmo conteúdo, mesma resposta e esforço após pedidos quaisquer',
    () => {
      fc.assert(
        fc.property(acceptedGrid, fc.array(anyRequest, { maxLength: 3 }), (grid, requests) => {
          const solving = solve(structuredClone(grid));
          const counting = countSolutions(structuredClone(grid));

          for (const { operation, input } of requests) {
            operation(input);
          }

          // Na ordem inversa: nenhuma operação pode depender do que a outra deixou.
          expect(countSolutions(structuredClone(grid))).toStrictEqual(counting);
          expect(solve(structuredClone(grid))).toStrictEqual(solving);
        }),
      );
    },
    PROP_TIMEOUT,
  );
});
