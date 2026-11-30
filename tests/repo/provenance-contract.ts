// Contrato da conferência de proveniência (plano 006, "Proveniência" e "Tipos públicos"), comum
// aos testes de `provenance.mjs` e `verify-published.mjs`.

export interface GhReply {
  readonly status: number | null;
  readonly stderr: string;
}

/** Recebe os argumentos do `gh`, sem o nome do programa. */
export type GhRunner = (args: readonly string[]) => GhReply;

export interface ProvenanceTarget {
  /** Caminhos dos arquivos em disco. */
  readonly files: readonly string[];
  readonly name: string;
  readonly commit: string;
}

export type ProvenanceResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason:
        'no-files' | 'commit-not-on-main' | 'attestation-rejected' | 'gh-unavailable';
      readonly file: string | null;
      readonly detail: string;
    };

export interface ProvenanceModule {
  verifyProvenance(
    target: ProvenanceTarget,
    deps: {
      readonly repo: string;
      readonly gh: GhRunner;
      readonly isOnMain: (commit: string) => boolean;
    },
  ): ProvenanceResult;
}

export async function loadProvenance(): Promise<ProvenanceModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/provenance.mjs');
}

const VALUE_FLAGS = ['--repo', '--signer-workflow', '--source-ref', '--source-digest', '--limit'];

export interface GhCall {
  /** O que não é opção nem valor de opção, na ordem. */
  readonly positionals: readonly string[];
  /** Opção -> valor; `true` na opção sem valor. A ordem entre opções não importa. */
  readonly flags: Readonly<Record<string, string | true>>;
}

export function parseGhArgs(args: readonly string[]): GhCall {
  const positionals: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i] ?? '';
    if (!arg.startsWith('-')) {
      positionals.push(arg);
      continue;
    }
    if (arg in flags) throw new Error(`opção repetida no gh: ${arg}`);
    flags[arg] = VALUE_FLAGS.includes(arg) ? (args[(i += 1)] ?? '') : true;
  }
  return { positionals, flags };
}

/** As opções que toda chamada de conferência leva; o valor de `--limit` se confere à parte. */
export function expectedFlags(
  repo: string,
  name: string,
  commit: string,
  limit: string | true | undefined,
) {
  return {
    '--repo': repo,
    '--signer-workflow': `${repo}/.github/workflows/release.yml`,
    '--source-ref': `refs/tags/${name}`,
    '--source-digest': commit,
    '--deny-self-hosted-runners': true,
    '--limit': limit,
  };
}
