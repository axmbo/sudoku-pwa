// Contrato do registro de publicações (plano 006, "Tipos públicos"), comum aos testes.

export type State = 'online' | 'retired';
export type FileHashes = Readonly<Record<string, string>>;

export interface PublishedVersion {
  readonly name: string;
  readonly commit: string;
  readonly state: State;
  readonly files: FileHashes;
}

export interface Ledger {
  readonly schema: 1;
  readonly versions: readonly PublishedVersion[];
}

export type Operation =
  | {
      readonly kind: 'publish';
      readonly name: string;
      readonly commit: string;
      readonly files: FileHashes;
    }
  | { readonly kind: 'retire'; readonly name: string };

export type Refusal = 'name-not-prerelease' | 'name-bound-to-other-content' | 'not-online';

export type Decision =
  | { readonly kind: 'apply'; readonly next: Ledger }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: Refusal };

export interface LedgerModule {
  emptyLedger(): Ledger;
  parseLedger(text: string): Ledger;
  decide(ledger: Ledger, operation: Operation): Decision;
}

export async function loadLedger(): Promise<LedgerModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/ledger.mjs');
}

/** As versões indexadas pelo nome, para comparar sem depender da ordem. */
export function byName(ledger: Ledger): Map<string, PublishedVersion> {
  return new Map(ledger.versions.map((version) => [version.name, version]));
}

/** Congela o valor e tudo dentro dele: qualquer escrita passa a lançar. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}
