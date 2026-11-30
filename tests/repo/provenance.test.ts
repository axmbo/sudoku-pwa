import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  expectedFlags,
  loadProvenance,
  parseGhArgs,
  type GhReply,
  type GhRunner,
  type ProvenanceTarget,
} from './provenance-contract';
import { removeTempDirs, tempDir, writeTree, type Tree } from './site-contract';

const REPO = 'exemplo/sudoku';
const NAME = 'v0.1.0-rc.1';
const COMMIT = 'a'.repeat(40);

const APPROVED: GhReply = { status: 0, stderr: '' };
const REFUSED: GhReply = { status: 1, stderr: 'Error: no attestations found for subject' };

const THREE: Tree = {
  'index.html': '<p>um</p>',
  'assets/app.js': 'console.log(1);',
  'assets/app.css': 'p { margin: 0; }',
};

afterEach(removeTempDirs);

/** Grava a árvore em disco e devolve os caminhos, na ordem das chaves. */
function filesOf(tree: Tree): string[] {
  const dir = tempDir();
  writeTree(dir, tree);
  return Object.keys(tree).map((path) => join(dir, path));
}

function targetOf(files: readonly string[]): ProvenanceTarget {
  return { files, name: NAME, commit: COMMIT };
}

/** `gh` falso que guarda os argumentos; a resposta depende do arquivo citado. */
function fakeGh(answer: (file: string) => GhReply = () => APPROVED) {
  const calls: (readonly string[])[] = [];
  const gh: GhRunner = (args) => {
    calls.push([...args]);
    return answer(parseGhArgs(args).positionals[2] ?? '');
  };
  return {
    gh,
    calls,
    checkedFiles: () => calls.map((args) => parseGhArgs(args).positionals[2] ?? ''),
  };
}

async function verify(target: ProvenanceTarget, gh: GhRunner, onMain = true) {
  const { verifyProvenance } = await loadProvenance();
  const asked: string[] = [];
  const result = verifyProvenance(target, {
    repo: REPO,
    gh,
    isOnMain: (commit) => {
      asked.push(commit);
      return onMain;
    },
  });
  return { result, asked };
}

describe('provenance.mjs: verifyProvenance', () => {
  it('CA-006-12: aprova o conjunto com o commit na main e o gh aprovando cada arquivo', async () => {
    const { gh } = fakeGh();

    const { result, asked } = await verify(targetOf(filesOf(THREE)), gh);

    expect(result).toEqual({ ok: true });
    expect(asked).toContain(COMMIT);
    expect(new Set(asked)).toEqual(new Set([COMMIT]));
  });

  it('CA-006-12: confere no gh o repositório, a tag, o commit, o workflow de release e o runner', async () => {
    const files = filesOf({ 'index.html': '<p>um</p>' });
    const { gh, calls } = fakeGh();

    await verify(targetOf(files), gh);

    expect(calls).toHaveLength(1);
    const call = parseGhArgs(calls[0] ?? []);
    expect(call.positionals).toEqual(['attestation', 'verify', files[0]]);
    expect(calls[0]?.slice(0, 2)).toEqual(['attestation', 'verify']);
    expect(call.flags).toEqual(expectedFlags(REPO, NAME, COMMIT, call.flags['--limit']));
    const limit = Number(call.flags['--limit']);
    expect(Number.isInteger(limit)).toBe(true);
    expect(limit).toBeGreaterThan(30);
  });

  it('CA-006-10: chama o gh uma só vez para dois arquivos de bytes iguais', async () => {
    const files = filesOf({ 'index.html': 'igual', 'hml/copia.html': 'igual' });
    const { gh, checkedFiles } = fakeGh();

    const { result } = await verify(targetOf(files), gh);

    expect(result).toEqual({ ok: true });
    expect(checkedFiles()).toHaveLength(1);
    expect(files).toContain(checkedFiles()[0]);
  });

  it('CA-006-10: chama o gh uma vez por conteúdo distinto, mesmo com o mesmo nome de arquivo', async () => {
    const files = filesOf({
      'a/index.html': 'primeiro',
      'b/index.html': 'segundo',
      'c/index.html': 'primeiro',
    });
    const { gh, checkedFiles } = fakeGh();

    const { result } = await verify(targetOf(files), gh);

    expect(result).toEqual({ ok: true });
    const checked = checkedFiles();
    expect(checked).toHaveLength(2);
    expect(checked).toContain(files[1]);
    expect(checked.filter((file) => file === files[0] || file === files[2])).toHaveLength(1);
  });

  it('CA-006-12: confere de novo o mesmo arquivo quando a versão é outra', async () => {
    const files = filesOf({ 'index.html': 'repetido entre versões' });
    const { gh, calls } = fakeGh();
    const other = { files, name: 'v0.2.0-rc.1', commit: 'b'.repeat(40) };

    await verify(targetOf(files), gh);
    await verify(other, gh);

    expect(calls.map((args) => parseGhArgs(args).flags['--source-ref'])).toEqual([
      `refs/tags/${NAME}`,
      `refs/tags/${other.name}`,
    ]);
    expect(calls.map((args) => parseGhArgs(args).flags['--source-digest'])).toEqual([
      COMMIT,
      other.commit,
    ]);
  });

  it('CA-006-08: reprova o commit fora da main, mesmo com o gh aprovando', async () => {
    const { gh } = fakeGh();

    const { result, asked } = await verify(targetOf(filesOf(THREE)), gh, false);

    expect(result).toMatchObject({ ok: false, reason: 'commit-not-on-main' });
    expect(asked).toContain(COMMIT);
  });

  it('CA-006-10: reprova com attestation-rejected quando o gh recusa, com o stderr no detail', async () => {
    const files = filesOf({ 'index.html': '<p>um</p>' });
    const stderr = 'Error: verifying with issuer "outra origem" falhou';
    const { gh } = fakeGh(() => ({ status: 1, stderr }));

    const { result } = await verify(targetOf(files), gh);

    expect(result).toEqual({
      ok: false,
      reason: 'attestation-rejected',
      file: files[0],
      detail: expect.stringContaining(stderr),
    });
  });

  it.each([
    ['sem saída de erro', ''],
    ['sem o programa', 'spawn gh ENOENT'],
  ])('CA-006-10: reprova com gh-unavailable quando não há status (%s)', async (_label, stderr) => {
    const { gh } = fakeGh(() => ({ status: null, stderr }));

    const { result } = await verify(targetOf(filesOf(THREE)), gh);

    expect(result).toMatchObject({ ok: false, reason: 'gh-unavailable' });
  });

  it.each([2, 4, 128])('CA-006-10: não aprova o gh que sai com status %i', async (status) => {
    const { gh } = fakeGh(() => ({ status, stderr: 'falhou' }));

    const { result } = await verify(targetOf(filesOf(THREE)), gh);

    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/^(attestation-rejected|gh-unavailable)$/),
    });
  });

  it('CA-006-10: reprova a lista vazia com no-files, sem arquivo e sem chamar o gh', async () => {
    const { gh, calls } = fakeGh();

    const { result } = await verify(targetOf([]), gh);

    expect(result).toMatchObject({ ok: false, reason: 'no-files', file: null });
    expect(calls).toEqual([]);
  });

  it('CA-006-10: uma recusa no meio das aprovações reprova o conjunto e cita o arquivo', async () => {
    const files = filesOf(THREE);
    const refused = files[1];
    const { gh } = fakeGh((file) => (file === refused ? REFUSED : APPROVED));

    const { result } = await verify(targetOf(files), gh);

    expect(result).toEqual({
      ok: false,
      reason: 'attestation-rejected',
      file: refused,
      detail: expect.stringContaining(REFUSED.stderr),
    });
  });
});
