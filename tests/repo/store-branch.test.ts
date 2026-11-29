import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { readTree, removeTempDirs, tempDir, writeTree, type Tree } from './site-contract';

const root = fileURLToPath(new URL('../../', import.meta.url));
const script = `${root}scripts/ci/store-branch.sh`;
const identity = ['-c', 'user.name=Teste', '-c', 'user.email=teste@example.com'];
const SCRIPT_TIMEOUT = 20_000;

const STORE: Tree = {
  'ledger.json': '{"schema":1,"versions":[]}\n',
  'site/hml/state.sha256': 'a'.repeat(64),
  'site/hml/v0.1.0-rc.1/index.html': '<p>um</p>\n',
};
const CHANGED: Tree = {
  'ledger.json': '{"schema":1,"versions":[]}\n',
  'site/hml/state.sha256': 'b'.repeat(64),
  'site/hml/v0.2.0-rc.1/assets/app.js': 'dois\n',
};

interface Scene {
  readonly dir: string;
  /** Repositório vazio que faz as vezes do remoto. */
  readonly remote: string;
  /** Repositório de onde o script roda, com `origin` apontando para o remoto. */
  readonly work: string;
  readonly env: NodeJS.ProcessEnv;
}

afterEach(removeTempDirs);

/** Sem nenhuma variável `GIT_*` herdada (um hook define `GIT_DIR` e `GIT_INDEX_FILE`). */
function isolatedEnv(home: string): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(
    ([key]) => !key.startsWith('GIT_') && key !== 'EMAIL',
  );
  return {
    ...Object.fromEntries(inherited),
    HOME: home,
    XDG_CONFIG_HOME: join(home, '.config'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
}

function tryGit(scene: Scene, cwd: string, args: readonly string[]) {
  return spawnSync('git', ['-c', 'commit.gpgsign=false', ...args], {
    cwd,
    env: scene.env,
    encoding: 'utf8',
  });
}

function git(scene: Scene, cwd: string, ...args: string[]): string {
  const r = tryGit(scene, cwd, [...identity, ...args]);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falhou: ${r.stderr}`);
  return r.stdout;
}

/** Remoto local com a `main`; o repositório de trabalho não tem identidade nem pode adivinhá-la. */
function makeScene(): Scene {
  const dir = tempDir();
  const home = join(dir, 'home');
  mkdirSync(home);
  const scene = {
    dir,
    remote: join(dir, 'remote.git'),
    work: join(dir, 'work'),
    env: isolatedEnv(home),
  };
  git(scene, dir, 'init', '--bare', '-b', 'main', scene.remote);
  git(scene, dir, 'init', '-b', 'main', scene.work);
  git(scene, scene.work, 'config', 'user.useConfigOnly', 'true');
  git(scene, scene.work, 'remote', 'add', 'origin', scene.remote);
  writeFileSync(join(scene.work, 'jogo.txt'), 'jogo\n');
  git(scene, scene.work, 'add', 'jogo.txt');
  git(scene, scene.work, 'commit', '-m', 'inicial');
  git(scene, scene.work, 'push', 'origin', 'main');
  return scene;
}

/** Leva à `gh-pages` do remoto, por outro repositório, exatamente a árvore dada. */
function publishBranch(scene: Scene, tree: Tree): string {
  const seed = join(scene.dir, 'seed');
  if (!existsSync(seed)) git(scene, scene.dir, 'init', '-b', 'gh-pages', seed);
  else git(scene, seed, 'rm', '-r', '-q', '.');
  writeTree(seed, tree);
  git(scene, seed, 'add', '-A');
  git(scene, seed, 'commit', '-m', 'armazenamento');
  git(scene, seed, 'push', scene.remote, 'gh-pages');
  return git(scene, seed, 'rev-parse', 'HEAD').trim();
}

function remoteRefs(scene: Scene): Record<string, string> {
  const out = git(scene, scene.remote, 'for-each-ref', '--format=%(refname) %(objectname)');
  return Object.fromEntries(
    out
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split(' ') as [string, string]),
  );
}

function remoteTree(scene: Scene): Tree {
  const paths = git(scene, scene.remote, 'ls-tree', '-r', '--name-only', 'gh-pages')
    .split('\n')
    .filter(Boolean);
  return Object.fromEntries(
    paths.map((path) => [path, git(scene, scene.remote, 'show', `gh-pages:${path}`)]),
  );
}

function storeBranch(scene: Scene, ...args: string[]) {
  const r = spawnSync('bash', [script, ...args], {
    cwd: scene.work,
    env: scene.env,
    encoding: 'utf8',
    timeout: SCRIPT_TIMEOUT,
  });
  const errors = r.stderr.split('\n').filter((line) => line.startsWith('Erro:'));
  return { status: r.status, stdout: r.stdout, error: errors.join('\n') };
}

/** Nada foi copiado: o destino não existe ou não tem arquivo. */
function filesIn(dir: string): Tree {
  return existsSync(dir) ? readTree(dir) : {};
}

function sourceWith(scene: Scene, tree: Tree): string {
  const src = join(scene.dir, 'src');
  rmSync(src, { recursive: true, force: true });
  writeTree(src, tree);
  return src;
}

function rejectPushes(scene: Scene): string {
  const hook = join(scene.remote, 'hooks', 'pre-receive');
  writeFileSync(hook, '#!/bin/sh\necho "recusado pelo remoto" >&2\nexit 1\n');
  chmodSync(hook, 0o755);
  return hook;
}

describe('store-branch.sh: início', () => {
  it('CA-006-21: só o início cria a gh-pages, órfã e sem ancestral comum com a main', () => {
    const scene = makeScene();
    const before = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const fetched = storeBranch(scene, 'fetch', '--init', '--dest', dest);
    expect(fetched.status).toBe(0);
    expect(fetched.stdout.trim()).toBe('base=');
    expect(filesIn(dest)).toEqual({});
    expect(remoteRefs(scene)).toEqual(before);

    const pushed = storeBranch(scene, 'push', '--src', sourceWith(scene, STORE));
    expect(pushed.status).toBe(0);
    const after = remoteRefs(scene);
    expect(after).toEqual({ ...before, 'refs/heads/gh-pages': expect.any(String) });
    const parents = git(scene, scene.remote, 'rev-list', '--parents', '-n', '1', 'gh-pages');
    expect(parents.trim()).toBe(after['refs/heads/gh-pages']);
    expect(tryGit(scene, scene.remote, ['merge-base', 'main', 'gh-pages']).status).toBe(1);
    expect(remoteTree(scene)).toEqual(STORE);
  });

  it('CA-006-21: recusa o início se a gh-pages já existir', () => {
    const scene = makeScene();
    publishBranch(scene, STORE);
    const before = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const r = storeBranch(scene, 'fetch', '--init', '--dest', dest);

    expect(r.status).toBe(4);
    expect(r.error).toContain('gh-pages');
    expect(r.error).toContain('já existe');
    expect(filesIn(dest)).toEqual({});
    expect(remoteRefs(scene)).toEqual(before);
  });

  it('CA-006-21: fora do início, gh-pages ausente é erro próprio e nada é criado', () => {
    const scene = makeScene();
    const before = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const r = storeBranch(scene, 'fetch', '--dest', dest);

    expect(r.status).toBe(4);
    expect(r.error).toContain('gh-pages');
    expect(r.error).toContain('ausente');
    expect(filesIn(dest)).toEqual({});
    expect(remoteRefs(scene)).toEqual(before);
  });

  it('CA-006-21: fora do início, ledger.json ausente é erro próprio e nada é criado', () => {
    const scene = makeScene();
    publishBranch(scene, { 'site/hml/state.sha256': 'a'.repeat(64) });
    const before = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const r = storeBranch(scene, 'fetch', '--dest', dest);

    expect(r.status).toBe(4);
    expect(r.error).toContain('ledger.json');
    expect(r.error).toContain('ausente');
    expect(filesIn(dest)).toEqual({});
    expect(remoteRefs(scene)).toEqual(before);

    publishBranch(scene, STORE);
    expect(storeBranch(scene, 'fetch', '--dest', dest).status).toBe(0);
  });
});

describe('store-branch.sh: preparo e envio', () => {
  it('CA-006-11: preparar copia a gh-pages sem .git, informa o commit base e não muda o remoto', () => {
    const scene = makeScene();
    const base = publishBranch(scene, STORE);
    const before = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const r = storeBranch(scene, 'fetch', '--dest', dest);

    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe(`base=${base}`);
    expect(readTree(dest)).toEqual(STORE);
    expect(existsSync(join(dest, '.git'))).toBe(false);
    expect(remoteRefs(scene)).toEqual(before);
  });

  it('CA-006-11: só o envio muda o remoto, só na gh-pages e sobre o commit base', () => {
    const scene = makeScene();
    const base = publishBranch(scene, STORE);
    const before = remoteRefs(scene);
    expect(storeBranch(scene, 'fetch', '--dest', join(scene.dir, 'dest')).status).toBe(0);

    const r = storeBranch(scene, 'push', '--src', sourceWith(scene, CHANGED), '--base', base);

    expect(r.status).toBe(0);
    const after = remoteRefs(scene);
    expect(after).toEqual({ ...before, 'refs/heads/gh-pages': expect.any(String) });
    expect(after['refs/heads/gh-pages']).not.toBe(base);
    expect(git(scene, scene.remote, 'rev-parse', 'gh-pages^@').trim()).toBe(base);
    expect(remoteTree(scene)).toEqual(CHANGED);
  });

  it('CA-006-11: commita sem identidade configurada no ambiente', () => {
    const scene = makeScene();
    // Prova da fixture: aqui um commit sem identidade própria falha.
    expect(tryGit(scene, scene.work, ['commit', '--allow-empty', '-m', 'x']).status).not.toBe(0);
    const base = publishBranch(scene, STORE);

    const r = storeBranch(scene, 'push', '--src', sourceWith(scene, CHANGED), '--base', base);

    expect(r.status).toBe(0);
    expect(remoteTree(scene)).toEqual(CHANGED);
  });

  it.each([{ mode: 'sobre o commit base' }, { mode: 'no início' }])(
    'CA-006-11: envio $mode recusado por hook do remoto é erro próprio, remoto inalterado',
    ({ mode }) => {
      const scene = makeScene();
      const base = mode === 'no início' ? [] : ['--base', publishBranch(scene, STORE)];
      const args = ['push', '--src', sourceWith(scene, CHANGED), ...base];
      const before = remoteRefs(scene);
      const hook = rejectPushes(scene);

      const refused = storeBranch(scene, ...args);

      expect(refused.status).toBe(8);
      expect(refused.error).toContain('envio recusado');
      expect(remoteRefs(scene)).toEqual(before);

      rmSync(hook);
      expect(storeBranch(scene, ...args).status).toBe(0);
    },
  );

  it('CA-006-11: remoto adiantado em relação ao commit base recusa o envio, sem forçar', () => {
    const scene = makeScene();
    const base = publishBranch(scene, STORE);
    const ahead = publishBranch(scene, { ...STORE, 'site/hml/state.sha256': 'c'.repeat(64) });
    const before = remoteRefs(scene);
    const src = sourceWith(scene, CHANGED);

    const refused = storeBranch(scene, 'push', '--src', src, '--base', base);

    expect(refused.status).toBe(8);
    expect(refused.error).toContain('envio recusado');
    expect(remoteRefs(scene)).toEqual(before);
    expect(storeBranch(scene, 'push', '--src', src, '--base', ahead).status).toBe(0);
  });

  it('CA-006-11: envio sem commit base é recusado quando a gh-pages já foi criada', () => {
    const scene = makeScene();
    publishBranch(scene, STORE);
    const before = remoteRefs(scene);

    const r = storeBranch(scene, 'push', '--src', sourceWith(scene, CHANGED));

    expect(r.status).toBe(8);
    expect(r.error).toContain('envio recusado');
    expect(remoteRefs(scene)).toEqual(before);
  });
});
