import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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

/** Como `publishBranch`, e o repositório de trabalho já tem o commit: pode enviar sobre ele. */
function publishKnownBranch(scene: Scene, tree: Tree): string {
  const sha = publishBranch(scene, tree);
  git(scene, scene.work, 'fetch', '--no-tags', 'origin', 'gh-pages');
  return sha;
}

/** Segundo remoto do repositório de trabalho, vazio; a cena devolvida olha para ele. */
function addRemote(scene: Scene, name: string): Scene {
  const remote = join(scene.dir, `${name}.git`);
  git(scene, scene.dir, 'init', '--bare', '-b', 'main', remote);
  git(scene, scene.work, 'remote', 'add', name, remote);
  return { ...scene, remote };
}

/** Tira o remoto do lugar, e o endereço configurado deixa de responder; devolve quem o repõe. */
function takeOffline(scene: Scene): () => void {
  const away = `${scene.remote}.fora`;
  renameSync(scene.remote, away);
  return () => renameSync(away, scene.remote);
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

/**
 * Põe no `PATH` um `git` falso que repassa tudo ao real. No `push`, depois da conferência e antes do
 * envio, ele roda no remoto o `update-ref` dado. `log` devolve, em ordem, o commit que cada
 * conferência viu e a posição da `gh-pages` logo depois da alteração.
 */
function changeRemoteBeforePush(scene: Scene, updateRef: readonly string[]) {
  const realGit = spawnSync('sh', ['-c', 'command -v git'], { env: scene.env, encoding: 'utf8' });
  const bin = join(scene.dir, 'bin');
  const logFile = join(scene.dir, 'git-falso.log');
  mkdirSync(bin);
  writeFileSync(
    join(bin, 'git'),
    `#!/bin/sh
sub= skip=
for arg in "$@"; do
  if [ -n "$skip" ]; then skip=; continue; fi
  case "$arg" in
    -c | -C) skip=1 ;;
    -*) ;;
    *) sub="$arg"; break ;;
  esac
done
case "$sub" in
  ls-remote)
    status=0
    out="$("$FAKE_REAL_GIT" "$@")" || status=$?
    echo "conferido \${out%%[[:space:]]*}" >>"$FAKE_LOG"
    printf '%s\\n' "$out"
    exit "$status"
    ;;
  push)
    "$FAKE_REAL_GIT" --git-dir="$FAKE_REMOTE" update-ref ${updateRef.join(' ')} || exit 99
    now="$("$FAKE_REAL_GIT" --git-dir="$FAKE_REMOTE" for-each-ref --format='%(objectname)' refs/heads/gh-pages)"
    echo "alterado \${now:-ausente}" >>"$FAKE_LOG"
    ;;
esac
exec "$FAKE_REAL_GIT" "$@"
`,
  );
  chmodSync(join(bin, 'git'), 0o755);
  const env = {
    ...scene.env,
    PATH: `${bin}:${scene.env.PATH}`,
    FAKE_REAL_GIT: realGit.stdout.trim(),
    FAKE_REMOTE: scene.remote,
    FAKE_LOG: logFile,
  };
  return {
    scene: { ...scene, env },
    log: () => (existsSync(logFile) ? readFileSync(logFile, 'utf8').trim().split('\n') : []),
  };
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

describe('store-branch.sh: remoto inacessível', () => {
  it.each([
    { mode: 'no preparo', init: [] },
    { mode: 'no início', init: ['--init'] },
  ])('CA-006-21: remoto inacessível $mode é erro próprio, nunca branch ausente', ({ init }) => {
    const scene = makeScene();
    // Cada modo parte do estado que ele aceita com o remoto no ar.
    if (init.length === 0) publishBranch(scene, STORE);
    const before = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');
    const args = ['fetch', ...init, '--dest', dest];
    const restore = takeOffline(scene);

    const r = storeBranch(scene, ...args);

    expect(r.status).toBe(1);
    expect(r.error).toContain('origin');
    expect(r.error).toContain('inacessível');
    expect(r.error).not.toContain('ausente');
    expect(r.stdout).not.toContain('base=');
    expect(filesIn(dest)).toEqual({});

    restore();
    expect(remoteRefs(scene)).toEqual(before);
    expect(storeBranch(scene, ...args).status).toBe(0);
  });

  it.each([{ mode: 'sobre o commit base' }, { mode: 'no início' }])(
    'CA-006-11: remoto inacessível no envio $mode é erro próprio, não envio recusado',
    ({ mode }) => {
      const scene = makeScene();
      const base = mode === 'no início' ? [] : ['--base', publishKnownBranch(scene, STORE)];
      const args = ['push', '--src', sourceWith(scene, CHANGED), ...base];
      const before = remoteRefs(scene);
      const restore = takeOffline(scene);

      const r = storeBranch(scene, ...args);

      expect(r.status).toBe(1);
      expect(r.error).toContain('origin');
      expect(r.error).toContain('inacessível');
      expect(r.error).not.toContain('envio recusado');

      restore();
      expect(remoteRefs(scene)).toEqual(before);
      expect(storeBranch(scene, ...args).status).toBe(0);
    },
  );
});

describe('store-branch.sh: uso incorreto', () => {
  interface Values {
    readonly dest: string;
    readonly src: string;
    readonly base: string;
  }

  it.each<{ misuse: string; args: (values: Values) => string[] }>([
    { misuse: 'chamada sem comando', args: () => [] },
    {
      misuse: 'comando desconhecido',
      args: ({ src, base }) => ['enviar', '--src', src, '--base', base],
    },
    {
      misuse: 'opção desconhecida no fetch',
      args: ({ dest }) => ['fetch', '--dest', dest, '--force'],
    },
    {
      misuse: 'opção desconhecida no push',
      args: ({ src, base }) => ['push', '--src', src, '--base', base, '--force'],
    },
    { misuse: '--dest sem valor', args: () => ['fetch', '--dest'] },
    {
      misuse: '--remote sem valor no fetch',
      args: ({ dest }) => ['fetch', '--dest', dest, '--remote'],
    },
    { misuse: '--src sem valor', args: () => ['push', '--src'] },
    { misuse: '--base sem valor', args: ({ src }) => ['push', '--src', src, '--base'] },
    {
      misuse: '--remote sem valor no push',
      args: ({ src, base }) => ['push', '--src', src, '--base', base, '--remote'],
    },
    { misuse: 'fetch sem --dest', args: () => ['fetch'] },
    { misuse: 'fetch --init sem --dest', args: () => ['fetch', '--init'] },
    { misuse: 'push sem --src', args: ({ base }) => ['push', '--base', base] },
  ])('CA-006-11: $misuse sai 2, remoto inalterado', ({ args }) => {
    const scene = makeScene();
    const values = {
      dest: join(scene.dir, 'dest'),
      src: sourceWith(scene, CHANGED),
      base: publishKnownBranch(scene, STORE),
    };
    const before = remoteRefs(scene);

    const r = storeBranch(scene, ...args(values));

    expect(r.status).toBe(2);
    expect(r.error).toContain('uso incorreto');
    expect(r.stdout).not.toContain('base=');
    expect(filesIn(values.dest)).toEqual({});
    expect(remoteRefs(scene)).toEqual(before);

    // Prova da fixture: com os mesmos valores, o uso correto é aceito.
    expect(storeBranch(scene, 'fetch', '--dest', values.dest).status).toBe(0);
    const pushed = storeBranch(scene, 'push', '--src', values.src, '--base', values.base);
    expect(pushed.status).toBe(0);
  });
});

describe('store-branch.sh: outro remoto', () => {
  it('CA-006-21: --remote escolhe o remoto do fetch e do push, sem tocar o origin', () => {
    const scene = makeScene();
    const other = addRemote(scene, 'espelho');
    publishBranch(scene, STORE);
    const otherStore: Tree = { ...STORE, 'site/hml/state.sha256': 'd'.repeat(64) };
    // Descende do commit do origin: um envio ao remoto errado passaria sem forçar.
    const base = publishBranch(other, otherStore);
    const originBefore = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const fetched = storeBranch(scene, 'fetch', '--remote', 'espelho', '--dest', dest);

    expect(fetched.status).toBe(0);
    expect(fetched.stdout.trim()).toBe(`base=${base}`);
    expect(readTree(dest)).toEqual(otherStore);

    const src = sourceWith(scene, CHANGED);
    const pushed = storeBranch(scene, 'push', '--remote', 'espelho', '--src', src, '--base', base);

    expect(pushed.status).toBe(0);
    expect(git(scene, other.remote, 'rev-parse', 'gh-pages^@').trim()).toBe(base);
    expect(remoteTree(other)).toEqual(CHANGED);
    expect(remoteRefs(scene)).toEqual(originBefore);
  });

  it('CA-006-11: no início, --remote confere e cria a gh-pages só no remoto informado', () => {
    const scene = makeScene();
    const other = addRemote(scene, 'espelho');
    // A branch no origin não impede o início em outro remoto.
    publishBranch(scene, CHANGED);
    const originBefore = remoteRefs(scene);
    const dest = join(scene.dir, 'dest');

    const fetched = storeBranch(scene, 'fetch', '--init', '--remote', 'espelho', '--dest', dest);

    expect(fetched.status).toBe(0);
    expect(fetched.stdout.trim()).toBe('base=');

    const src = sourceWith(scene, STORE);
    const pushed = storeBranch(scene, 'push', '--remote', 'espelho', '--src', src);

    expect(pushed.status).toBe(0);
    expect(remoteTree(other)).toEqual(STORE);
    expect(remoteRefs(scene)).toEqual(originBefore);
  });
});

describe('store-branch.sh: gh-pages apagada no remoto', () => {
  it('CA-006-11: recusa o envio sobre o commit base, sem recriar a branch', () => {
    const scene = makeScene();
    const base = publishKnownBranch(scene, STORE);
    git(scene, scene.remote, 'update-ref', '-d', 'refs/heads/gh-pages');
    const before = remoteRefs(scene);
    expect(Object.keys(before)).toEqual(['refs/heads/main']);
    const args = ['push', '--src', sourceWith(scene, CHANGED), '--base', base];

    const refused = storeBranch(scene, ...args);

    expect(refused.status).toBe(8);
    expect(refused.error).toContain('envio recusado');
    expect(refused.error).toContain('gh-pages');
    expect(remoteRefs(scene)).toEqual(before);

    // Prova da fixture: com a branch de volta no commit base, o mesmo envio é aceito.
    git(scene, scene.remote, 'update-ref', 'refs/heads/gh-pages', base);
    expect(storeBranch(scene, ...args).status).toBe(0);
  });
});

describe('store-branch.sh: gh-pages alterada durante o envio', () => {
  it.each([{ change: 'apagada' }, { change: 'recuada' }])(
    'CA-006-11: gh-pages $change entre a conferência e o envio recusa o envio',
    ({ change }) => {
      const scene = makeScene();
      const earlier = publishBranch(scene, { ...STORE, 'site/hml/state.sha256': 'c'.repeat(64) });
      const base = publishKnownBranch(scene, STORE);
      // Prova da fixture: recuar é voltar a um ancestral, que um envio comum avançaria sem forçar.
      const ancestry = ['merge-base', '--is-ancestor', earlier, base];
      expect(tryGit(scene, scene.remote, ancestry).status).toBe(0);
      const ref = 'refs/heads/gh-pages';
      const before = remoteRefs(scene);
      const others = Object.entries(before).filter(([name]) => name !== ref);
      const changed =
        change === 'apagada'
          ? { updateRef: ['-d', ref], now: 'ausente', refs: Object.fromEntries(others) }
          : { updateRef: [ref, earlier], now: earlier, refs: { ...before, [ref]: earlier } };
      const args = ['push', '--src', sourceWith(scene, CHANGED), '--base', base];
      const interfered = changeRemoteBeforePush(scene, changed.updateRef);

      const refused = storeBranch(interfered.scene, ...args);

      // A conferência ainda viu o commit base; a alteração veio depois dela.
      expect(interfered.log()).toEqual([`conferido ${base}`, `alterado ${changed.now}`]);
      expect(refused.status).toBe(8);
      // A mensagem é a da recusa do próprio envio, não a da conferência anterior.
      expect(refused.error).toContain('envio recusado pelo remoto');
      expect(remoteRefs(scene)).toEqual(changed.refs);

      // Prova da fixture: sem a interferência e com a branch no commit base, o envio é aceito.
      git(scene, scene.remote, 'update-ref', ref, base);
      expect(storeBranch(scene, ...args).status).toBe(0);
    },
  );
});
