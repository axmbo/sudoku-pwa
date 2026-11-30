// @ts-check
// Conferência de proveniência (spec 006, CA-006-12): dono único do que se exige do `gh`.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/**
 * @typedef {(args: readonly string[]) => {
 *   readonly status: number | null,
 *   readonly stderr: string,
 * }} GhRunner recebe os argumentos do `gh`, sem o nome do programa
 *
 * @typedef {{
 *   readonly files: readonly string[],
 *   readonly name: string,
 *   readonly commit: string,
 * }} ProvenanceTarget `files` são caminhos em disco
 *
 * @typedef {'no-files' | 'commit-not-on-main' | 'attestation-rejected' | 'gh-unavailable'}
 *   ProvenanceFailure
 *
 * @typedef {{ readonly ok: true } | {
 *   readonly ok: false,
 *   readonly reason: ProvenanceFailure,
 *   readonly file: string | null,
 *   readonly detail: string,
 * }} ProvenanceResult
 */

/** O padrão do `gh` (30) pode esconder o atestado certo de um arquivo repetido entre versões. */
const ATTESTATION_LIMIT = '1000';

/**
 * Chama o `gh` uma vez por conteúdo distinto e para na primeira reprovação.
 *
 * @param {ProvenanceTarget} target
 * @param {{
 *   readonly repo: string,
 *   readonly gh: GhRunner,
 *   readonly isOnMain: (commit: string) => boolean,
 * }} deps
 * @returns {ProvenanceResult}
 */
export function verifyProvenance({ files, name, commit }, { repo, gh, isOnMain }) {
  if (files.length === 0) return failed('no-files', null, 'nenhum arquivo a conferir');
  if (!isOnMain(commit)) {
    return failed('commit-not-on-main', null, `o commit ${commit} não é alcançável da main`);
  }

  const distinct = new Map(files.map((file) => [sha256(readFileSync(file)), file]));
  for (const file of distinct.values()) {
    const { status, stderr } = gh([
      'attestation',
      'verify',
      file,
      '--repo',
      repo,
      '--signer-workflow',
      `${repo}/.github/workflows/release.yml`,
      '--source-ref',
      `refs/tags/${name}`,
      '--source-digest',
      commit,
      '--deny-self-hosted-runners',
      '--limit',
      ATTESTATION_LIMIT,
    ]);
    if (status === 0) continue;
    const reason = status === null ? 'gh-unavailable' : 'attestation-rejected';
    return failed(reason, file, stderr || `gh sem saída de erro (status ${status ?? 'n/d'})`);
  }
  return { ok: true };
}

/** @param {Uint8Array} content */
export function sha256(content) {
  return createHash('sha256').update(content).digest('hex');
}

/**
 * @param {ProvenanceFailure} reason
 * @param {string | null} file
 * @param {string} detail
 * @returns {ProvenanceResult}
 */
function failed(reason, file, detail) {
  return { ok: false, reason, file, detail };
}
