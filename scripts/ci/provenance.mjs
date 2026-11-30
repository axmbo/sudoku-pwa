// @ts-check
// Conferência de proveniência (spec 006, CA-006-12): dono único do que se exige do `gh`.

import { spawnSync } from 'node:child_process';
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

/**
 * O `gh` instalado.
 *
 * @param {{ cwd: string, env: NodeJS.ProcessEnv }} options
 * @returns {GhRunner}
 */
export function ghRunner({ cwd, env }) {
  return (args) => {
    const r = spawnSync('gh', args, { cwd, env, encoding: 'utf8' });
    return { status: r.status, stderr: r.error ? r.error.message : r.stderr };
  };
}

/**
 * Commit alcançável da referência no repositório de `cwd`. Passe o nome completo da referência:
 * tag ou branch homônima captura o nome curto.
 *
 * @param {string} ref
 * @param {{ cwd: string, env: NodeJS.ProcessEnv }} options
 * @returns {(commit: string) => boolean}
 */
export function onMain(ref, { cwd, env }) {
  return (commit) =>
    spawnSync('git', ['merge-base', '--is-ancestor', commit, ref], { cwd, env }).status === 0;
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
