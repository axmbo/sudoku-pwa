import type { Grid } from './board';
import type { Result } from './result';

export type SolverRefusal = 'malformed-grid' | 'conflicting-grid';

export type SolveOutcome =
  | { readonly status: 'solved'; readonly solution: Grid; readonly effort: number }
  | { readonly status: 'unsolvable'; readonly effort: number };

/** Devolve uma solução da grade de entrada; por ora, só trata a grade já completa. */
export function solve(input: unknown): Result<SolveOutcome, SolverRefusal> {
  return { ok: true, value: { status: 'solved', solution: input as Grid, effort: 0 } };
}
