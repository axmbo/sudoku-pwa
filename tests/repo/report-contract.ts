// Contrato do relatório e da medição (plano 006, "Resultado ao Diretor", "Medição" e "Tipos
// públicos"), comum aos testes de `report.mjs` e `measure.mjs`.
import type { Refusal } from './ledger-contract';

export type RunOperation = 'publish' | 'retire' | 'init' | 'restore';

export type Stage =
  | 'tag-verify'
  | 'tag-build'
  | 'tag-attest'
  | 'check'
  | 'prepare'
  | 'deploy'
  | 'rollback'
  | 'settle';

export type ReasonCode =
  | Refusal
  | 'not-main'
  | 'origin-not-release'
  | 'tag-rejected'
  | 'tag-moved'
  | 'tag-job-failed'
  | 'version-required'
  | 'version-not-allowed'
  | 'storage-missing'
  | 'storage-exists'
  | 'storage-corrupt'
  | 'provenance'
  | 'live-state-diverged'
  | 'url-check-failed'
  | 'store-push-rejected'
  | 'cache-window-incomplete'
  | 'cancelled'
  | 'unexpected';

export interface Measurement {
  readonly status: 'met' | 'not-met' | 'n/d';
  readonly rows: readonly {
    readonly metric: string;
    readonly value: number | 'n/d';
    readonly met: boolean | 'n/d';
  }[];
}

export type JobName = 'check' | 'prepare' | 'deploy' | 'rollback' | 'settle';

export interface JobFact {
  readonly result: 'success' | 'failure' | 'cancelled' | 'skipped';
  readonly outputs: Readonly<Record<string, string>>;
}

export interface RunFacts {
  readonly operation: RunOperation;
  readonly jobs: Readonly<Record<JobName, JobFact>>;
}

export type Outcome =
  | { readonly kind: 'published'; readonly url: string; readonly confirmedByRollback: boolean }
  | { readonly kind: 'unchanged'; readonly url: string }
  | { readonly kind: 'retired' }
  | { readonly kind: 'retire-unfinished'; readonly reason: ReasonCode }
  | { readonly kind: 'initialized' | 'restored' }
  | {
      readonly kind: 'refused' | 'failed';
      readonly stage: Stage;
      readonly reason: ReasonCode;
      readonly detail: string;
      readonly live: 'unchanged' | 'unconfirmed';
    };

export interface ReportModule {
  toOutcome(facts: RunFacts): Outcome;
  renderReport(version: string, outcome: Outcome, measurement?: Measurement): string;
}

export async function loadReport(): Promise<ReportModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/report.mjs');
}

/** As duas frases que o plano fixa sobre o estado no ar. */
export const NOTHING_PUBLISHED = /nada novo foi publicado/i;
export const UNCONFIRMED = /estado no ar não confirmado/i;
