// Repositório Git temporário, isolado da configuração desta máquina (que assina commit e tag), e
// captura da saída de um script chamado no próprio processo. Nada aqui gera chave nem assina.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { format } from 'node:util';
import { vi } from 'vitest';
import { tempDir, writeTree, type Tree } from './site-contract';

export interface Scene {
  /** Pasta temporária fora do repositório, para eventos, registros e saídas. */
  readonly dir: string;
  readonly repo: string;
  /** Ambiente sem nenhuma variável `GIT_*` ou `GITHUB_*` herdada. */
  readonly env: NodeJS.ProcessEnv;
}

const INHERITED = /^(GIT_|GITHUB_|EMAIL$)/;
const identity = ['-c', 'user.name=Teste', '-c', 'user.email=teste@example.com'];
const unsigned = ['-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false'];

function isolatedEnv(home: string): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([key]) => !INHERITED.test(key));
  return {
    ...Object.fromEntries(inherited),
    HOME: home,
    XDG_CONFIG_HOME: join(home, '.config'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
}

/**
 * Isola também o `process.env`, que o código chamado no próprio processo pode passar ao Git.
 * Quem usa desfaz com `vi.unstubAllEnvs()`.
 */
function stubIsolatedEnv(env: NodeJS.ProcessEnv): void {
  for (const key of Object.keys(process.env)) {
    if (INHERITED.test(key)) vi.stubEnv(key, undefined);
  }
  for (const key of ['HOME', 'XDG_CONFIG_HOME', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM']) {
    vi.stubEnv(key, env[key]);
  }
}

export function git(scene: Scene, ...args: string[]): string {
  const r = spawnSync('git', [...identity, ...unsigned, ...args], {
    cwd: scene.repo,
    env: scene.env,
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} falhou: ${r.stderr}`);
  return r.stdout.trim();
}

/** Grava os arquivos, faz o commit no HEAD atual e devolve o SHA dele. */
export function commitFiles(scene: Scene, files: Tree, message: string): string {
  writeTree(scene.repo, files);
  git(scene, 'add', '--all');
  git(scene, 'commit', '--allow-empty', '-m', message);
  return git(scene, 'rev-parse', 'HEAD');
}

/** `origin/main` é só a referência: não há remoto de verdade. */
export function setOriginMain(scene: Scene, commit: string): void {
  git(scene, 'update-ref', 'refs/remotes/origin/main', commit);
}

/** Armadilhas para o nome curto: o Git resolve a tag e a branch antes de `refs/remotes/`. */
export const ORIGIN_MAIN_TRAPS = ['tag', 'branch'] as const;

/** Cria uma tag leve ou uma branch local chamada `origin/main` apontando para o commit. */
export function trapOriginMain(
  scene: Scene,
  kind: (typeof ORIGIN_MAIN_TRAPS)[number],
  commit: string,
): void {
  git(scene, kind, 'origin/main', commit);
}

/** Repositório com um commit, em `main` e em `origin/main`. */
export function makeScene(files: Tree = {}): Scene {
  const dir = tempDir();
  const home = join(dir, 'home');
  mkdirSync(home);
  const scene: Scene = { dir, repo: join(dir, 'repo'), env: isolatedEnv(home) };
  mkdirSync(scene.repo);
  stubIsolatedEnv(scene.env);
  git(scene, 'init', '-b', 'main');
  setOriginMain(scene, commitFiles(scene, files, 'inicial'));
  return scene;
}

/** Guarda o que for escrito na saída padrão e na de erro até o `restore`. */
export function captureOutput() {
  const out: string[] = [];
  const err: string[] = [];
  const writer = (sink: string[]) =>
    ((...args: unknown[]) => {
      sink.push(String(args[0]));
      const done = args.at(-1);
      if (typeof done === 'function') done();
      return true;
    }) as typeof process.stdout.write;
  const logger =
    (sink: string[]) =>
    (...args: unknown[]) => {
      sink.push(`${format(...args)}\n`);
    };
  const spies = [
    vi.spyOn(process.stdout, 'write').mockImplementation(writer(out)),
    vi.spyOn(process.stderr, 'write').mockImplementation(writer(err)),
    vi.spyOn(console, 'log').mockImplementation(logger(out)),
    vi.spyOn(console, 'info').mockImplementation(logger(out)),
    vi.spyOn(console, 'warn').mockImplementation(logger(err)),
    vi.spyOn(console, 'error').mockImplementation(logger(err)),
  ];
  return {
    stdout: () => out.join(''),
    stderr: () => err.join(''),
    restore: () => spies.forEach((spy) => spy.mockRestore()),
  };
}
