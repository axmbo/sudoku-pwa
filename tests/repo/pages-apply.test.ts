import { spawn } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commitFiles, git, makeScene, type Scene } from './git-fixture';
import type { Ledger } from './ledger-contract';
import { expectedFlags, parseGhArgs } from './provenance-contract';
import {
  buildOf,
  hashesOf,
  loadSite,
  nextLedger,
  publication,
  readTree,
  removeTempDirs,
  sha256,
  tempDir,
  writeTree,
  type Tree,
} from './site-contract';

// Contrato do `pages-apply.mjs` (plano, "Contrato do pages-apply.mjs"). O que o plano não fixa e
// estes testes fixam:
// - `url` é `<base-url>hml/<tag>/`; a base chega com barra no fim;
// - `--work-dir` não precisa existir antes do `prepare`;
// - `stage`: `prepare`, `deploy` (no `confirm`) e `settle`; no `restore`, `prepare` ou `rollback`;
// - o terceiro resumo no `restore --expect` sai com `storage-corrupt`;
// - o uso incorreto escreve uma linha com `Uso:` na saída de erro.
// O comando roda copiado para uma pasta sem `node_modules`, sobre um remoto local, com um `gh`
// falso no PATH e o site no ar num servidor local. Só nos casos de URL base e margem padrão, o
// servidor dá lugar a um `fetch` em memória (`fake-fetch.mjs`).

const root = fileURLToPath(new URL('../../', import.meta.url));
const FAKE_FETCH = new URL('./fake-fetch.mjs', import.meta.url).href;
/** O endereço real do site; os testes só o veem pelo `fetch` em memória. */
const DEFAULT_BASE = 'https://sudoku.axmbo.dev/';

const TIMEOUT = 90_000;
/** Menor que a margem padrão (120 s) e que a janela padrão (600 s): quem esperar por elas morre. */
const RUN_TIMEOUT = 20_000;
const REPO = 'exemplo/sudoku';
const V1 = 'v0.1.0-rc.1';
const V2 = 'v0.2.0-rc.1';
const V3 = 'v0.3.0-rc.1';
const ROOT_PAGE = '<p>principal</p>';
const BUILD_1 = buildOf('um');
const BUILD_2 = buildOf('dois');
const BUILD_3 = buildOf('tres');
const EMPTY: Ledger = { schema: 1, versions: [] };

let toolDir = '';
const servers: Server[] = [];

beforeAll(() => {
  toolDir = mkdtempSync(join(tmpdir(), 'pages-apply-'));
  cpSync(join(root, 'scripts', 'ci'), join(toolDir, 'scripts', 'ci'), { recursive: true });
});

afterAll(() => rmSync(toolDir, { recursive: true, force: true }));

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(
    servers.splice(0).map((server) => {
      server.closeAllConnections();
      return new Promise((done) => server.close(done));
    }),
  );
  removeTempDirs();
});

/** O site no ar. Toda resposta, inclusive o 404, leva o `max-age`. */
async function serve(maxAge: number) {
  const files = new Map<string, string>([['index.html', ROOT_PAGE]]);
  /** Caminhos (a raiz é `''`) em que o servidor derruba a conexão sem responder. */
  const dropped = new Set<string>();
  const drops: string[] = [];
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://local').pathname.slice(1);
    if (dropped.has(path)) {
      drops.push(path);
      request.socket.destroy();
      return;
    }
    const content = files.get(path === '' || path.endsWith('/') ? `${path}index.html` : path);
    response.writeHead(content === undefined ? 404 : 200, {
      'cache-control': `max-age=${maxAge}`,
    });
    response.end(content ?? 'não encontrado');
  });
  servers.push(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('servidor sem porta');

  return {
    url: `http://127.0.0.1:${address.port}/`,
    files,
    dropped,
    /** Os caminhos das conexões de fato derrubadas. */
    drops,
    /** O deploy do Pages: o `hml/` passa a ser o do artefato; a raiz não muda. */
    deploy(site: Tree) {
      for (const path of [...files.keys()]) if (path.startsWith('hml/')) files.delete(path);
      for (const [path, content] of Object.entries(site)) files.set(path, content);
    },
  };
}

interface GhCall {
  readonly args: readonly string[];
  readonly hash: string | null;
}

/** `gh` falso: registra cada chamada e recusa o atestado das tags marcadas. */
function fakeGh(dir: string) {
  const bin = join(dir, 'bin');
  const log = join(dir, 'gh.log');
  const rules = join(dir, 'gh.json');
  mkdirSync(bin);
  writeFileSync(log, '');
  const set = (refused: readonly string[], stderr: string) =>
    writeFileSync(rules, JSON.stringify({ refused, stderr }));
  set([], '');
  const gh = join(bin, 'gh');
  writeFileSync(
    gh,
    `#!${process.execPath}
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const args = process.argv.slice(2);
const file = args.find((arg) => fs.existsSync(arg) && fs.statSync(arg).isFile());
const hash = file ? createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null;
fs.appendFileSync(${JSON.stringify(log)}, JSON.stringify({ args, hash }) + '\\n');
const { refused, stderr } = JSON.parse(fs.readFileSync(${JSON.stringify(rules)}, 'utf8'));
const ref = args[args.indexOf('--source-ref') + 1];
if (args[0] === 'attestation' && file && !refused.includes(ref)) process.exit(0);
process.stderr.write(stderr);
process.exitCode = 1;
`,
  );
  chmodSync(gh, 0o755);

  return {
    bin,
    calls: (): GhCall[] =>
      readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as GhCall),
    forget: () => writeFileSync(log, ''),
    refuse(versions: readonly string[], stderr = 'Error: no attestations found for subject') {
      set(
        versions.map((version) => `refs/tags/${version}`),
        stderr,
      );
    },
  };
}

interface World {
  readonly scene: Scene;
  /** Remoto `origin`, um repositório local vazio salvo pela `main`. */
  readonly remote: string;
  /** Commit alcançável da `origin/main`. */
  readonly commit: string;
  readonly live: Awaited<ReturnType<typeof serve>>;
  readonly gh: ReturnType<typeof fakeGh>;
  readonly env: NodeJS.ProcessEnv;
}

function addRemote(scene: Scene, name: string): string {
  const remote = join(scene.dir, `${name}.git`);
  git(scene, 'init', '--bare', '-b', 'main', remote);
  git(scene, 'remote', 'add', name, remote);
  git(scene, 'push', name, 'main');
  return remote;
}

async function makeWorld({ maxAge = 0 } = {}): Promise<World> {
  const scene = makeScene({ 'jogo.txt': 'jogo\n' });
  const remote = addRemote(scene, 'origin');
  const live = await serve(maxAge);
  const gh = fakeGh(scene.dir);
  const env: NodeJS.ProcessEnv = {
    ...scene.env,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GITHUB_REPOSITORY: REPO,
    PATH: `${gh.bin}${delimiter}${process.env.PATH ?? ''}`,
  };
  return { scene, remote, commit: git(scene, 'rev-parse', 'HEAD'), live, gh, env };
}

/** Outro commit, já na `main` do remoto. */
function commitOnMain({ scene }: World, mark: string): string {
  const commit = commitFiles(scene, { [`${mark}.txt`]: mark }, mark);
  git(scene, 'push', 'origin', 'main');
  return commit;
}

const remoteRefs = ({ scene, remote }: World, at = remote) =>
  git(scene, '--git-dir', at, 'for-each-ref', '--format=%(refname) %(objectname)');

/** A árvore da `gh-pages` no remoto. */
function remoteStore({ scene, remote }: World, at = remote): Tree {
  const paths = git(scene, '--git-dir', at, 'ls-tree', '-r', '--name-only', 'gh-pages');
  return Object.fromEntries(
    paths
      .split('\n')
      .map((path) => [path, git(scene, '--git-dir', at, 'show', `gh-pages:${path}`)]),
  );
}

const remoteLedger = (world: World, at = world.remote) =>
  JSON.parse(remoteStore(world, at)['ledger.json'] ?? '') as Ledger;

/** Os arquivos sob `site/`, sem o prefixo. */
const siteOf = (store: Tree): Tree =>
  Object.fromEntries(
    Object.entries(store)
      .filter(([path]) => path.startsWith('site/'))
      .map(([path, content]) => [path.slice('site/'.length), content]),
  );

interface Version {
  readonly name: string;
  readonly commit: string;
  readonly state: 'online' | 'retired';
  readonly build: Tree;
}

const online = (name: string, commit: string, build: Tree): Version => ({
  name,
  commit,
  state: 'online',
  build,
});

async function storageOf(versions: readonly Version[]) {
  const site = await loadSite();
  const ledger: Ledger = {
    schema: 1,
    versions: versions.map(({ name, commit, state, build }) => ({
      name,
      commit,
      state,
      files: hashesOf(build),
    })),
  };
  const digest = site.ledgerDigest(ledger);
  const tree: Record<string, string> = {
    'ledger.json': JSON.stringify(ledger),
    'site/hml/state.sha256': digest,
  };
  for (const { name, state, build } of versions) {
    if (state !== 'online') continue;
    for (const [path, content] of Object.entries(build)) {
      tree[`site/hml/${name}/${path}`] = content;
    }
  }
  return { ledger, digest, tree };
}

/** Deixa a `gh-pages` do remoto com exatamente esta árvore, num commit novo. */
function seed(world: World, tree: Tree, remote = world.remote): void {
  const { scene } = world;
  const dir = join(scene.dir, 'seed');
  if (!existsSync(dir)) git(scene, 'init', '-b', 'gh-pages', dir);
  else git(scene, '-C', dir, 'rm', '-r', '-q', '--ignore-unmatch', '.');
  writeTree(dir, tree);
  git(scene, '-C', dir, 'add', '--all');
  git(scene, '-C', dir, 'commit', '--allow-empty', '-m', 'armazenamento');
  git(scene, '-C', dir, 'push', remote, 'gh-pages');
}

/** Armazenamento no remoto e o mesmo site no ar. */
async function given(world: World, versions: readonly Version[]) {
  const storage = await storageOf(versions);
  seed(world, storage.tree);
  world.live.deploy(siteOf(storage.tree));
  return storage;
}

interface Run {
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
  /** O conteúdo de `GITHUB_OUTPUT`. */
  readonly raw: string;
  readonly outputs: Readonly<Record<string, string>>;
}

function parseOutputs(text: string): Record<string, string> {
  return Object.fromEntries(
    text
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const at = line.indexOf('=');
        return at < 0 ? [line, ''] : [line.slice(0, at), line.slice(at + 1)];
      }),
  );
}

/** Assíncrono: o servidor responde neste mesmo processo. */
function cli(
  world: World,
  args: readonly string[],
  env: NodeJS.ProcessEnv = {},
  nodeArgs: readonly string[] = [],
): Promise<Run> {
  const output = join(tempDir(), 'github-output');
  writeFileSync(output, '');
  return new Promise<Run>((done, fail) => {
    const child = spawn(
      process.execPath,
      [...nodeArgs, join(toolDir, 'scripts', 'ci', 'pages-apply.mjs'), ...args],
      {
        cwd: world.scene.repo,
        env: { ...world.env, GITHUB_OUTPUT: output, ...env },
        timeout: RUN_TIMEOUT,
      },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.stderr.on('data', (chunk) => (stderr += chunk));
    child.on('error', fail);
    child.on('close', (code) => {
      const raw = readFileSync(output, 'utf8');
      done({ code, stdout, stderr, raw, outputs: parseOutputs(raw) });
    });
  });
}

const newWorkDir = () => join(tempDir(), 'work');

function prepareArgs(world: World, operation: string, work: string): string[] {
  return [
    'prepare',
    '--operation',
    operation,
    '--work-dir',
    work,
    '--base-url',
    world.live.url,
    '--margin',
    '0',
  ];
}

async function prepare(
  world: World,
  operation: string,
  options: readonly string[] = [],
  env: NodeJS.ProcessEnv = {},
) {
  const work = newWorkDir();
  const run = await cli(world, [...prepareArgs(world, operation, work), ...options], env);
  return { ...run, work };
}

function buildDir(build: Tree): string {
  const dir = join(tempDir(), 'build');
  writeTree(dir, build);
  return dir;
}

const publishArgs = (version: string, commit: string, build: Tree) => [
  '--version',
  version,
  '--commit',
  commit,
  '--build-dir',
  buildDir(build),
];

const publish = (world: World, version: string, commit: string, build: Tree) =>
  prepare(world, 'publish', publishArgs(version, commit, build));

const retire = (world: World, version: string) => prepare(world, 'retire', ['--version', version]);

const confirm = (world: World, work: string) => cli(world, ['confirm', '--work-dir', work]);

const deploy = (world: World, work: string) => world.live.deploy(readTree(join(work, 'site')));

/** O caminho feliz: preparo com `apply`, deploy e confirmação. */
async function apply(world: World, prepared: Run & { work: string }) {
  expect(prepared.code, prepared.stderr).toBe(0);
  expect(prepared.outputs.decision).toBe('apply');
  deploy(world, prepared.work);
  const confirmed = await confirm(world, prepared.work);
  expect(confirmed.code, confirmed.stderr).toBe(0);
  expect(confirmed.outputs.confirmed).toBe('true');
  return confirmed;
}

const urlOf = (world: World, version: string) => `${world.live.url}hml/${version}/`;

function expectFailure(run: Run, code: number, stage: string | RegExp, reason: string): void {
  expect(run.code, run.stderr).toBe(code);
  expect(run.outputs.reason, run.raw).toBe(reason);
  if (typeof stage === 'string') expect(run.outputs.stage).toBe(stage);
  else expect(run.outputs.stage).toMatch(stage);
  expect(run.outputs.detail?.trim()).toBeTruthy();
}

/** No `restore`, o estágio pode ser o da fase ou o do job de reversão. */
const RESTORE_STAGE = /^(prepare|rollback)$/;

function expectNoSite(work: string): void {
  expect(existsSync(join(work, 'site'))).toBe(false);
}

function expectUsage(run: Run): void {
  expect(run.code, run.stderr).toBe(2);
  expect(run.stderr).toMatch(/Uso:/);
}

/** `<ref> <hash>` de cada conteúdo das versões, como o `gh` deve recebê-los. */
const attested = (...versions: readonly [string, Tree][]) =>
  versions
    .flatMap(([name, build]) =>
      Object.values(build).map((content) => `refs/tags/${name} ${sha256(content)}`),
    )
    .sort();

const asked = (calls: readonly GhCall[]) =>
  [
    ...new Set(calls.map(({ args, hash }) => `${parseGhArgs(args).flags['--source-ref']} ${hash}`)),
  ].sort();

describe('pages-apply.mjs: o que não muda numa recusa ou falha', { timeout: TIMEOUT }, () => {
  it.each([
    ['CA-006-25', 'o nome no ar com outro conteúdo', 'publish', V1, 'name-bound-to-other-content'],
    [
      'CA-006-25',
      'o nome retirado com outro conteúdo',
      'publish',
      V2,
      'name-bound-to-other-content',
    ],
    ['CA-006-11', 'o nome que não é de pré-versão', 'publish', 'v1.0.0', 'name-not-prerelease'],
    ['CA-006-24', 'a retirada de versão já retirada', 'retire', V2, 'not-online'],
    ['CA-006-24', 'a retirada de versão nunca publicada', 'retire', V3, 'not-online'],
  ])(
    '%s: recusa %s, com o motivo, sem montar o site nem mudar o remoto',
    async (_ca, _case, operation, version, reason) => {
      const world = await makeWorld();
      await given(world, [
        online(V1, world.commit, BUILD_1),
        { ...online(V2, world.commit, BUILD_2), state: 'retired' },
      ]);
      const other = commitOnMain(world, 'outro');
      const before = remoteRefs(world);

      const r =
        operation === 'publish'
          ? await publish(world, version, other, BUILD_3)
          : await retire(world, version);

      expectFailure(r, 3, 'prepare', reason);
      expect(r.outputs.decision).toBe('refused');
      expectNoSite(r.work);
      expect(remoteRefs(world)).toBe(before);
    },
  );

  it('CA-006-21: a mesma tag processada de novo responde unchanged, informa a URL e não grava', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    const before = remoteRefs(world);

    const r = await publish(world, V1, world.commit, BUILD_1);

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs.decision).toBe('unchanged');
    expect(r.outputs.url).toBe(urlOf(world, V1));
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-26: o preparo não confirmado deixa o remoto igual, e a repetição publica', async () => {
    const world = await makeWorld();
    await given(world, []);
    const before = remoteRefs(world);

    const first = await publish(world, V1, world.commit, BUILD_1);
    expect(first.code, first.stderr).toBe(0);
    expect(first.outputs.decision).toBe('apply');
    expect(remoteRefs(world)).toBe(before);

    await apply(world, await publish(world, V1, world.commit, BUILD_1));

    expect(remoteLedger(world).versions).toEqual([
      { name: V1, commit: world.commit, state: 'online', files: hashesOf(BUILD_1) },
    ]);
  });

  it('CA-006-36: o nome que falhou sem nunca publicar aceita outro conteúdo', async () => {
    const world = await makeWorld();
    await given(world, []);
    const before = remoteRefs(world);
    const failed = await publish(world, V1, world.commit, BUILD_1);
    expect(failed.code, failed.stderr).toBe(0);
    // Sem o deploy, a conferência no ar falha.
    expectFailure(await confirm(world, failed.work), 7, 'deploy', 'url-check-failed');
    expect(remoteRefs(world)).toBe(before);
    const other = commitOnMain(world, 'outro');

    await apply(world, await publish(world, V1, other, BUILD_2));

    expect(remoteLedger(world).versions).toEqual([
      { name: V1, commit: other, state: 'online', files: hashesOf(BUILD_2) },
    ]);
  });

  it('CA-006-11: depois de recusa ou falha, a versão retirada segue retirada', async () => {
    const world = await makeWorld();
    const retired: Version = { ...online(V1, world.commit, BUILD_1), state: 'retired' };
    await given(world, [retired, online(V2, world.commit, BUILD_2)]);
    const other = commitOnMain(world, 'outro');
    const before = remoteRefs(world);

    expectFailure(
      await publish(world, V1, other, BUILD_3),
      3,
      'prepare',
      'name-bound-to-other-content',
    );
    world.gh.refuse([V1]);
    expectFailure(await publish(world, V1, world.commit, BUILD_1), 5, 'prepare', 'provenance');
    world.gh.refuse([]);
    const undeployed = await publish(world, V1, world.commit, BUILD_1);
    expect(undeployed.code, undeployed.stderr).toBe(0);
    expectFailure(await confirm(world, undeployed.work), 7, 'deploy', 'url-check-failed');
    expect(remoteRefs(world)).toBe(before);

    await apply(world, await publish(world, V3, world.commit, BUILD_3));

    expect(remoteLedger(world).versions.find(({ name }) => name === V1)?.state).toBe('retired');
    expect(Object.keys(remoteStore(world)).filter((path) => path.includes(`/${V1}/`))).toEqual([]);
  });

  it('CA-006-35: a versão retirada e publicada de novo volta na mesma pasta', async () => {
    const world = await makeWorld();
    await given(world, []);
    const first = await apply(world, await publish(world, V1, world.commit, BUILD_1));
    await apply(world, await retire(world, V1));
    expect(world.live.files.has(`hml/${V1}/index.html`)).toBe(false);

    const again = await apply(world, await publish(world, V1, world.commit, BUILD_1));

    expect(first.outputs.url).toBe(urlOf(world, V1));
    expect(again.outputs.url).toBe(first.outputs.url);
    expect(remoteStore(world)[`site/hml/${V1}/index.html`]).toBe(BUILD_1['index.html']);
    expect(remoteLedger(world).versions.map(({ name, state }) => [name, state])).toEqual([
      [V1, 'online'],
    ]);
  });
});

describe('pages-apply.mjs: publicação aceita', { timeout: TIMEOUT }, () => {
  it('CA-006-11: o preparo não muda o remoto, e a confirmação envia o próximo registro', async () => {
    const world = await makeWorld({ maxAge: 1 });
    const previous = await given(world, [online(V1, world.commit, BUILD_1)]);
    const commit = commitOnMain(world, 'dois');
    const next = await nextLedger(previous.ledger, publication(V2, commit, BUILD_2));
    const nextDigest = (await loadSite()).ledgerDigest(next);
    const before = remoteRefs(world);

    const prepared = await publish(world, V2, commit, BUILD_2);

    expect(prepared.code, prepared.stderr).toBe(0);
    expect(prepared.outputs).toMatchObject({
      decision: 'apply',
      url: urlOf(world, V2),
      previous_digest: previous.digest,
      next_digest: nextDigest,
      max_age: '1',
    });
    expect(prepared.outputs).not.toHaveProperty('restored');
    expect(remoteRefs(world)).toBe(before);
    expect(existsSync(join(prepared.work, 'plan.json'))).toBe(true);
    expect(JSON.parse(readFileSync(join(prepared.work, 'store', 'ledger.json'), 'utf8'))).toEqual(
      next,
    );

    // Os arquivos novos e os que continuam no ar, cada um com a tag e o commit da versão dele.
    const calls = world.gh.calls();
    expect(asked(calls)).toEqual(attested([V1, BUILD_1], [V2, BUILD_2]));
    for (const { args } of calls) {
      const { flags } = parseGhArgs(args);
      const [name, of] =
        flags['--source-ref'] === `refs/tags/${V1}` ? [V1, world.commit] : [V2, commit];
      expect(args.slice(0, 2)).toEqual(['attestation', 'verify']);
      expect(flags).toEqual(expectedFlags(REPO, name, of, flags['--limit']));
    }

    const confirmed = await apply(world, prepared);

    expect(confirmed.outputs.url).toBe(urlOf(world, V2));
    expect(remoteLedger(world)).toEqual(next);
    const store = remoteStore(world);
    expect(siteOf(store)).toEqual(readTree(join(prepared.work, 'site')));
    expect(store['site/hml/state.sha256']).toBe(nextDigest);
  });

  it.each([
    ['o estado em 404', false],
    ['o resumo do registro vazio no ar', true],
  ])('CA-006-21: init com %s cria a branch só na confirmação', async (_case, served) => {
    const world = await makeWorld();
    const digest = (await loadSite()).ledgerDigest(EMPTY);
    if (served) world.live.deploy({ 'hml/state.sha256': digest });
    const before = remoteRefs(world);

    const prepared = await prepare(world, 'init');

    expect(prepared.code, prepared.stderr).toBe(0);
    expect(prepared.outputs).toMatchObject({ decision: 'apply', next_digest: digest });
    expect(remoteRefs(world)).toBe(before);
    await apply(world, prepared);
    expect(remoteLedger(world)).toEqual(EMPTY);
    const store = remoteStore(world);
    expect(store['site/hml/state.sha256']).toBe(digest);
    expect(siteOf(store)).toEqual(readTree(join(prepared.work, 'site')));
    expect(git(world.scene, '--git-dir', world.remote, 'rev-list', '--count', 'gh-pages')).toBe(
      '1',
    );
    expect(world.gh.calls()).toEqual([]);
  });

  it('CA-006-22: a confirmação da retirada grava confirmed e gone_since', async () => {
    const world = await makeWorld();
    const previous = await given(world, [
      online(V1, world.commit, BUILD_1),
      online(V2, world.commit, BUILD_2),
    ]);
    const next = await nextLedger(previous.ledger, { kind: 'retire', name: V1 });
    const prepared = await retire(world, V1);
    expect(prepared.code, prepared.stderr).toBe(0);
    expect(prepared.outputs).toMatchObject({
      decision: 'apply',
      url: urlOf(world, V1),
      previous_digest: previous.digest,
      next_digest: (await loadSite()).ledgerDigest(next),
    });
    const start = Date.now() / 1000;

    const confirmed = await apply(world, prepared);

    const end = Date.now() / 1000;
    expect(confirmed.outputs.url).toBe(urlOf(world, V1));
    expect(Number(confirmed.outputs.gone_since)).toBeGreaterThanOrEqual(Math.floor(start) - 1);
    expect(Number(confirmed.outputs.gone_since)).toBeLessThanOrEqual(Math.ceil(end) + 1);
    expect(remoteLedger(world)).toEqual(next);
  });

  it('CA-006-22: retirar a única versão no ar passa, sem arquivo a conferir', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);

    await apply(world, await retire(world, V1));

    expect(remoteLedger(world).versions.map(({ state }) => state)).toEqual(['retired']);
    expect(Object.keys(remoteStore(world)).sort()).toEqual([
      'ledger.json',
      'site/hml/state.sha256',
    ]);
  });

  it('CA-006-14: a raiz sem conteúdo é aceita, e a raiz que muda reprova a confirmação', async () => {
    const world = await makeWorld();
    await given(world, []);
    world.live.files.delete('index.html');
    await apply(world, await publish(world, V1, world.commit, BUILD_1));
    const before = remoteRefs(world);

    const appeared = await publish(world, V2, world.commit, BUILD_2);
    expect(appeared.code, appeared.stderr).toBe(0);
    deploy(world, appeared.work);
    world.live.files.set('index.html', ROOT_PAGE);
    expectFailure(await confirm(world, appeared.work), 7, 'deploy', 'url-check-failed');

    // De volta ao estado anterior no ar, com a raiz que agora existe.
    world.live.deploy(siteOf(remoteStore(world)));
    const changed = await publish(world, V2, world.commit, BUILD_2);
    expect(changed.code, changed.stderr).toBe(0);
    deploy(world, changed.work);
    world.live.files.set('index.html', '<p>outra</p>');
    expectFailure(await confirm(world, changed.work), 7, 'deploy', 'url-check-failed');

    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-11: o confirm usa o remoto e a margem gravados pelo prepare', async () => {
    const world = await makeWorld();
    const other = addRemote(world.scene, 'loja');
    // Só a `main` do remoto escolhido tem este commit.
    const commit = commitFiles(world.scene, { 'loja.txt': 'loja' }, 'loja');
    git(world.scene, 'push', 'loja', 'main');
    const storage = await storageOf([]);
    seed(world, storage.tree, other);
    world.live.deploy(siteOf(storage.tree));
    const origin = remoteRefs(world);
    const before = remoteRefs(world, other);
    const options = [...publishArgs(V1, commit, BUILD_1), '--remote', 'loja'];

    const undeployed = await prepare(world, 'publish', options);
    expect(undeployed.code, undeployed.stderr).toBe(0);
    // Com a margem padrão, o processo passaria do limite do teste e sairia sem código.
    expectFailure(await confirm(world, undeployed.work), 7, 'deploy', 'url-check-failed');
    expect(remoteRefs(world, other)).toBe(before);

    await apply(world, await prepare(world, 'publish', options));

    expect(remoteLedger(world, other).versions.map(({ name }) => name)).toEqual([V1]);
    expect(remoteRefs(world)).toBe(origin);
  });
});

describe('pages-apply.mjs: armazenamento, estado no ar e erro', { timeout: TIMEOUT }, () => {
  it.each(['publish', 'retire', 'restore'])(
    'CA-006-21: %s sem a branch ou sem o registro sai 4',
    async (operation) => {
      const world = await makeWorld();
      const options = {
        publish: publishArgs(V1, world.commit, BUILD_1),
        retire: ['--version', V1],
        restore: [],
      }[operation as 'publish' | 'retire' | 'restore'];
      const stage = operation === 'restore' ? RESTORE_STAGE : 'prepare';

      for (const tree of [null, { 'site/hml/state.sha256': 'sem registro' }]) {
        if (tree) seed(world, tree);
        const before = remoteRefs(world);

        const r = await prepare(world, operation, options);

        expectFailure(r, 4, stage, 'storage-missing');
        expectNoSite(r.work);
        expect(remoteRefs(world)).toBe(before);
      }
    },
  );

  it('CA-006-21: init com a branch já existente sai 4', async () => {
    const world = await makeWorld();
    await given(world, []);
    const before = remoteRefs(world);

    const r = await prepare(world, 'init');

    expectFailure(r, 4, 'prepare', 'storage-exists');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-21: init com o estado no ar de um registro não vazio sai 6', async () => {
    const world = await makeWorld();
    const storage = await storageOf([online(V1, world.commit, BUILD_1)]);
    world.live.deploy(siteOf(storage.tree));
    const before = remoteRefs(world);

    const r = await prepare(world, 'init');

    expectFailure(r, 6, 'prepare', 'live-state-diverged');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  it.each([
    ['um arquivo difere do registro', { [`site/hml/${V1}/assets/app.js`]: 'adulterado' }],
    ['o registro é ilegível', { 'ledger.json': '{' }],
    ['há arquivo fora do registro', { 'site/index.html': 'intruso' }],
  ])('CA-006-11: armazenamento em que %s sai 4 sem montar', async (_case, change) => {
    const world = await makeWorld();
    const storage = await given(world, [online(V1, world.commit, BUILD_1)]);
    seed(world, { ...storage.tree, ...change });
    const before = remoteRefs(world);

    const r = await publish(world, V2, world.commit, BUILD_2);

    expectFailure(r, 4, 'prepare', 'storage-corrupt');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  it.each([
    ['outro resumo', 'f'.repeat(64)],
    ['404', undefined],
  ])('CA-006-11: estado no ar com %s sai 6 sem montar', async (_case, served) => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    if (served === undefined) world.live.files.delete('hml/state.sha256');
    else world.live.files.set('hml/state.sha256', served);
    const before = remoteRefs(world);

    const r = await publish(world, V2, world.commit, BUILD_2);

    expectFailure(r, 6, 'prepare', 'live-state-diverged');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  // O `index.html` é conferido de novo pelo `waitOnline`; os demais, só arquivo a arquivo.
  it.each(['assets/app.js', 'assets/app.css'])(
    'CA-006-11: confirm sai 7 sem enviar quando só o %s da versão publicada mudou',
    async (path) => {
      const world = await makeWorld();
      await given(world, [online(V1, world.commit, BUILD_1)]);
      const prepared = await publish(world, V2, world.commit, BUILD_2);
      expect(prepared.code, prepared.stderr).toBe(0);
      deploy(world, prepared.work);
      const served = `hml/${V2}/${path}`;
      expect(world.live.files.get(served)).toBe(BUILD_2[path]);
      world.live.files.set(served, 'antigo');
      const before = remoteRefs(world);

      const r = await confirm(world, prepared.work);

      expectFailure(r, 7, 'deploy', 'url-check-failed');
      expect(r.outputs.detail).toContain(`${urlOf(world, V2)}${path}`);
      expect(r.outputs).not.toHaveProperty('confirmed');
      expect(remoteRefs(world)).toBe(before);
    },
  );

  it('CA-006-11: erro inesperado, o remoto inacessível, sai 1', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    const before = remoteRefs(world);
    git(world.scene, 'remote', 'set-url', 'origin', join(world.scene.dir, 'nao-existe.git'));

    const r = await publish(world, V2, world.commit, BUILD_2);

    expectFailure(r, 1, 'prepare', 'unexpected');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  it.each([
    [
      'CA-006-11',
      'a versão publicada não responde',
      (world: World) => world.live.files.delete(`hml/${V2}/index.html`),
    ],
    [
      'CA-006-11',
      'a versão publicada responde com outro conteúdo',
      (world: World) => world.live.files.set(`hml/${V2}/index.html`, 'antigo'),
    ],
    [
      'CA-006-11',
      'o estado no ar é outro',
      (world: World) => world.live.files.set('hml/state.sha256', 'f'.repeat(64)),
    ],
    [
      'CA-006-11',
      'outra versão no ar mudou',
      (world: World) => world.live.files.set(`hml/${V1}/index.html`, 'trocado'),
    ],
  ])('%s: confirm sai 7 sem enviar quando %s', async (_ca, _case, sabotage) => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    const prepared = await publish(world, V2, world.commit, BUILD_2);
    expect(prepared.code, prepared.stderr).toBe(0);
    deploy(world, prepared.work);
    sabotage(world);
    const before = remoteRefs(world);

    const r = await confirm(world, prepared.work);

    expectFailure(r, 7, 'deploy', 'url-check-failed');
    expect(r.outputs).not.toHaveProperty('confirmed');
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-22: confirm sai 7 sem enviar quando a versão retirada ainda responde', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1), online(V2, world.commit, BUILD_2)]);
    const prepared = await retire(world, V1);
    expect(prepared.code, prepared.stderr).toBe(0);
    deploy(world, prepared.work);
    world.live.files.set(`hml/${V1}/index.html`, BUILD_1['index.html'] ?? '');
    const before = remoteRefs(world);

    const r = await confirm(world, prepared.work);

    expectFailure(r, 7, 'deploy', 'url-check-failed');
    expect(r.outputs).not.toHaveProperty('confirmed');
    expect(r.outputs).not.toHaveProperty('gone_since');
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-11: envio recusado, com o armazenamento adiantado, sai 8', async () => {
    const world = await makeWorld();
    const storage = await given(world, [online(V1, world.commit, BUILD_1)]);
    const prepared = await publish(world, V2, world.commit, BUILD_2);
    expect(prepared.code, prepared.stderr).toBe(0);
    deploy(world, prepared.work);
    seed(world, storage.tree);
    const advanced = remoteRefs(world);

    const r = await confirm(world, prepared.work);

    expectFailure(r, 8, 'deploy', 'store-push-rejected');
    expect(r.outputs).not.toHaveProperty('confirmed');
    expect(remoteRefs(world)).toBe(advanced);
  });
});

describe('pages-apply.mjs: proveniência', { timeout: TIMEOUT }, () => {
  it('CA-006-10: atestado recusado de arquivo novo sai 5 sem montar', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    world.gh.refuse([V2]);
    const before = remoteRefs(world);

    const r = await publish(world, V2, world.commit, BUILD_2);

    expectFailure(r, 5, 'prepare', 'provenance');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-10: o motivo com várias linhas sai numa linha só, sem criar chave', async () => {
    const world = await makeWorld();
    await given(world, []);
    world.gh.refuse([V1], 'Error: no attestations found for subject\nconfirmed=true\nfim\n');

    const r = await publish(world, V1, world.commit, BUILD_1);

    expectFailure(r, 5, 'prepare', 'provenance');
    expect(r.outputs.detail).toContain('for subject confirmed=true fim');
    expect(r.outputs).not.toHaveProperty('confirmed');
    expect(r.raw.split('\n').filter((line) => line && !/^[a-z_]+=/.test(line))).toEqual([]);
  });

  it.each([
    ['com a tag homônima origin/main', true],
    ['sem referência homônima', false],
  ])('CA-006-08: commit fora da origin/main sai 5, %s', async (_case, trap) => {
    const world = await makeWorld();
    await given(world, []);
    git(world.scene, 'checkout', '-b', 'lado');
    const outside = commitFiles(world.scene, { 'lado.txt': 'lado' }, 'fora da main');
    git(world.scene, 'push', 'origin', 'lado');
    // O nome curto `origin/main` passaria a apontar para o commit de fora.
    if (trap) git(world.scene, 'update-ref', 'refs/tags/origin/main', outside);
    const before = remoteRefs(world);

    const r = await publish(world, V1, outside, BUILD_1);

    expectFailure(r, 5, 'prepare', 'provenance');
    expect(r.outputs.detail).toContain(outside);
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-24: versão antiga recusada barra publicar e retirar outra; retirar essa passa', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1), online(V2, world.commit, BUILD_2)]);
    world.gh.refuse([V1]);
    const before = remoteRefs(world);

    for (const r of [await publish(world, V3, world.commit, BUILD_3), await retire(world, V2)]) {
      expectFailure(r, 5, 'prepare', 'provenance');
      expectNoSite(r.work);
    }
    expect(remoteRefs(world)).toBe(before);
    world.gh.forget();

    const prepared = await retire(world, V1);
    expect(prepared.code, prepared.stderr).toBe(0);
    // Só os arquivos que continuam no ar.
    expect(asked(world.gh.calls())).toEqual(attested([V2, BUILD_2]));
    await apply(world, prepared);

    // A ordem das versões no registro não conta aqui.
    expect(
      remoteLedger(world)
        .versions.map(({ name, state }) => [name, state])
        .sort(),
    ).toEqual([
      [V1, 'retired'],
      [V2, 'online'],
    ]);
    const store = remoteStore(world);
    for (const [path, content] of Object.entries(BUILD_2)) {
      expect(store[`site/hml/${V2}/${path}`]).toBe(content);
    }
  });

  it('CA-006-10: restore com arquivo recusado sai 5', async () => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    world.gh.refuse([V1]);
    const before = remoteRefs(world);

    const r = await prepare(world, 'restore');

    expectFailure(r, 5, RESTORE_STAGE, 'provenance');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });
});

describe('pages-apply.mjs: restauração', { timeout: TIMEOUT }, () => {
  it('CA-006-11: restore --expect diz qual resumo achou, não compara com o ar e não envia', async () => {
    const world = await makeWorld();
    const { digest } = await given(world, [online(V1, world.commit, BUILD_1)]);
    const [other, third] = ['a'.repeat(64), 'b'.repeat(64)];
    // O que está no ar não é o do armazenamento.
    world.live.deploy({ 'hml/state.sha256': other });
    const before = remoteRefs(world);

    const next = await prepare(world, 'restore', ['--expect', `${other},${digest}`]);
    expect(next.code, next.stderr).toBe(0);
    expect(next.outputs).toMatchObject({ decision: 'apply', restored: 'next' });

    const neither = await prepare(world, 'restore', ['--expect', `${other},${third}`]);
    expectFailure(neither, 4, RESTORE_STAGE, 'storage-corrupt');
    expectNoSite(neither.work);

    const previous = await prepare(world, 'restore', ['--expect', `${digest},${other}`]);
    expect(previous.code, previous.stderr).toBe(0);
    expect(previous.outputs.restored).toBe('previous');
    await apply(world, previous);

    expect(remoteRefs(world)).toBe(before);
  });

  // Resposta sem `max-age` não é falha (vale 600 s) e fica fora daqui.
  it.each([
    ['CA-006-11', 'o hml/state.sha256 (leitura do max-age)', 'hml/state.sha256'],
    ['CA-006-14', 'a raiz', ''],
  ])('%s: restore sai 6 sem montar quando %s não responde', async (_ca, _case, path) => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    world.live.dropped.add(path);
    const before = remoteRefs(world);

    const r = await prepare(world, 'restore');

    expect(world.live.drops).toContain(path);
    expectFailure(r, 6, RESTORE_STAGE, 'live-state-diverged');
    expectNoSite(r.work);
    expect(remoteRefs(world)).toBe(before);
  });
});

/** O site em memória, sem rede, para o comando que roda sobre a base padrão. */
function inMemorySite(world: World, files: Tree) {
  const dir = tempDir();
  const config = join(dir, 'site.json');
  const log = join(dir, 'requests.log');
  writeFileSync(log, '');
  writeFileSync(config, JSON.stringify({ base: DEFAULT_BASE, files, log }));
  return {
    run: (args: readonly string[]) =>
      cli(world, args, { FAKE_SITE: config }, ['--import', FAKE_FETCH]),
    requests: (): { url: string; at: number }[] =>
      readFileSync(log, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as { url: string; at: number }),
  };
}

describe('pages-apply.mjs: padrões', { timeout: TIMEOUT }, () => {
  /** `prepare` de publicação da `V2` sobre um armazenamento com a `V1`, sem base nem margem. */
  async function publishingV2(served: Tree = {}) {
    const world = await makeWorld();
    const { tree } = await storageOf([online(V1, world.commit, BUILD_1)]);
    seed(world, tree);
    const site = inMemorySite(world, { 'index.html': ROOT_PAGE, ...siteOf(tree), ...served });
    const work = newWorkDir();
    const args = [
      'prepare',
      '--operation',
      'publish',
      '--work-dir',
      work,
      ...publishArgs(V2, world.commit, BUILD_2),
    ];
    return { world, site, work, args };
  }

  it('CA-006-21: sem --base-url, o prepare só consulta a base padrão e informa a url sob ela', async () => {
    const { site, args } = await publishingV2();

    const r = await site.run([...args, '--margin', '0']);

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs.decision).toBe('apply');
    expect(r.outputs.url).toBe(`${DEFAULT_BASE}hml/${V2}/`);
    const urls = site.requests().map(({ url }) => url);
    expect(urls).toContain(`${DEFAULT_BASE}hml/state.sha256`);
    expect(urls).toContain(DEFAULT_BASE);
    expect(urls.filter((url) => !url.startsWith(DEFAULT_BASE))).toEqual([]);
  });

  it('CA-006-11: sem --margin, o estado divergente só sai 6 depois de 120 s além da janela', async () => {
    const { world, site, work, args } = await publishingV2({ 'hml/state.sha256': 'f'.repeat(64) });
    const before = remoteRefs(world);

    const r = await site.run([...args, '--base-url', DEFAULT_BASE]);

    expectFailure(r, 6, 'prepare', 'live-state-diverged');
    // Segundos simulados até o último pedido; a espera real mataria o processo (`RUN_TIMEOUT`).
    const waited = site.requests().at(-1)?.at;
    expect(waited).toBeGreaterThan(110);
    expect(waited).toBeLessThanOrEqual(120);
    expectNoSite(work);
    expect(remoteRefs(world)).toBe(before);
  });
});

describe('pages-apply.mjs: opções e ambiente', { timeout: TIMEOUT }, () => {
  it('CA-006-10: o repositório da proveniência vem de GITHUB_REPOSITORY, obrigatória', async () => {
    const world = await makeWorld();
    await given(world, []);
    const options = publishArgs(V1, world.commit, BUILD_1);
    const before = remoteRefs(world);

    const missing = await prepare(world, 'publish', options, { GITHUB_REPOSITORY: undefined });

    expectUsage(missing);
    expect(world.gh.calls()).toEqual([]);
    expect(remoteRefs(world)).toBe(before);

    const r = await prepare(world, 'publish', options, { GITHUB_REPOSITORY: 'outra/loja' });

    expect(r.code, r.stderr).toBe(0);
    const repos = world.gh.calls().map(({ args }) => parseGhArgs(args).flags['--repo']);
    expect(new Set(repos)).toEqual(new Set(['outra/loja']));
  });

  const emptyOptions = (value: string) =>
    ['--version', '--commit', '--build-dir', '--expect'].flatMap((option) => [option, value]);

  it.each(['', '   '])(
    'CA-006-21: init e restore com as opções "%s" valem como sem elas',
    async (value) => {
      const world = await makeWorld();

      const init = await prepare(world, 'init', emptyOptions(value));
      await apply(world, init);
      const restore = await prepare(world, 'restore', emptyOptions(value));

      expect(restore.code, restore.stderr).toBe(0);
      expect(restore.outputs.decision).toBe('apply');
      expect(restore.outputs).not.toHaveProperty('restored');
    },
  );

  it.each([
    ['publish', '--version'],
    ['publish', '--commit'],
    ['publish', '--build-dir'],
    ['retire', '--version'],
  ])('CA-006-11: %s sem %s sai 2 sem mudar o remoto', async (operation, required) => {
    const world = await makeWorld();
    await given(world, [online(V1, world.commit, BUILD_1)]);
    const all =
      operation === 'publish' ? publishArgs(V2, world.commit, BUILD_2) : ['--version', V1];
    const at = all.indexOf(required);
    const without = all.toSpliced(at, 2);
    const before = remoteRefs(world);

    for (const options of [without, [...without, required, ''], [...without, required, '  ']]) {
      expectUsage(await prepare(world, operation, options));
    }

    expect(remoteRefs(world)).toBe(before);
  });

  it.each<[string, (world: World, work: string) => string[]]>([
    ['sem argumentos', () => []],
    ['fase desconhecida', (_world, work) => ['publicar', '--work-dir', work]],
    ['prepare sem --operation', (_world, work) => ['prepare', '--work-dir', work]],
    ['operação desconhecida', (world, work) => prepareArgs(world, 'apagar', work)],
    ['prepare sem --work-dir', () => ['prepare', '--operation', 'init']],
    ['opção desconhecida', (world, work) => [...prepareArgs(world, 'init', work), '--forcar']],
    ['confirm sem --work-dir', () => ['confirm']],
    [
      'confirm com opção do prepare',
      (_world, work) => ['confirm', '--work-dir', work, '--remote', 'origin'],
    ],
  ])('CA-006-11: uso incorreto (%s) sai 2 sem mudar o remoto', async (_case, args) => {
    const world = await makeWorld();
    const before = remoteRefs(world);

    expectUsage(await cli(world, args(world, newWorkDir())));

    expect(remoteRefs(world)).toBe(before);
  });

  // `--margin=-1`: em dois argumentos, o `parseArgs` recusaria o `-1` antes da guarda.
  it.each(['abc', '-1'])(
    'CA-006-11: prepare com --margin=%s sai 2 sem mudar o remoto nem gravar saída',
    async (value) => {
      const world = await makeWorld();
      await given(world, [online(V1, world.commit, BUILD_1)]);
      const before = remoteRefs(world);

      const r = await prepare(world, 'publish', [
        ...publishArgs(V2, world.commit, BUILD_2),
        `--margin=${value}`,
      ]);

      expectUsage(r);
      expect(r.stderr).toContain('--margin não é um número de segundos');
      expect(r.raw).toBe('');
      expect(remoteRefs(world)).toBe(before);
    },
  );
});

describe('pages-apply.mjs settle', { timeout: TIMEOUT }, () => {
  interface Settle {
    readonly confirmed?: string;
    readonly restored?: string;
    readonly since?: string;
    readonly maxAge?: string;
    readonly url?: string;
  }

  /** Como o YAML chama: todas as opções, vazias quando não há valor. */
  const settleArgs = ({
    confirmed = '',
    restored = '',
    since = '',
    maxAge = '',
    url = '',
  }: Settle) => [
    'settle',
    '--confirmed',
    confirmed,
    '--restored',
    restored,
    '--since',
    since,
    '--max-age',
    maxAge,
    '--url',
    url,
  ];

  const seconds = () => String(Math.floor(Date.now() / 1000));

  const APPLIED: [string, Settle][] = [
    ['confirmed', { confirmed: 'true' }],
    ['restored=next', { restored: 'next' }],
  ];

  it.each<[string, Settle]>([
    ['tudo vazio', {}],
    ['restored=previous', { restored: 'previous', maxAge: '600' }],
  ])('CA-006-22: sem retirada aplicada (%s), não conclui nem espera', async (_case, values) => {
    const world = await makeWorld();

    const r = await cli(world, settleArgs(values));

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs).toEqual({ concluded: 'false' });
  });

  it('CA-006-22: sem GITHUB_OUTPUT, a saída vai para o stdout', async () => {
    const world = await makeWorld();

    const r = await cli(world, settleArgs({}), { GITHUB_OUTPUT: undefined });

    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout.split('\n')).toContain('concluded=false');
  });

  it.each(APPLIED)('CA-006-22: com %s e o endereço em 404, conclui', async (_case, applied) => {
    const world = await makeWorld();
    const values = { ...applied, since: seconds(), maxAge: '1', url: urlOf(world, V1) };

    const r = await cli(world, settleArgs(values));

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs).toEqual({ concluded: 'true' });
  });

  it.each(APPLIED)(
    'CA-006-22: com %s e o endereço ainda em 200, nunca conclui',
    async (_case, applied) => {
      const world = await makeWorld();
      world.live.files.set(`hml/${V1}/index.html`, 'ainda no ar');
      const values = { ...applied, since: seconds(), maxAge: '1', url: urlOf(world, V1) };

      const r = await cli(world, settleArgs(values));

      expectFailure(r, 7, 'settle', 'cache-window-incomplete');
      expect(r.outputs.concluded).toBe('false');
      expect(r.outputs.detail).toContain('200');
    },
  );

  it.each([
    ['since', 'abc'],
    ['since', '-1'],
    ['max-age', 'abc'],
    ['max-age', '-1'],
  ])('CA-006-22: com --%s=%s, sai 2 sem mudar o remoto nem gravar saída', async (name, value) => {
    const world = await makeWorld();
    const before = remoteRefs(world);
    // A outra opção vale, e a janela é curta: sem a guarda, o comando seguiria.
    const values = { since: seconds(), 'max-age': '1', [name]: value };

    const r = await cli(world, [
      'settle',
      '--confirmed=true',
      `--url=${urlOf(world, V1)}`,
      `--since=${values.since}`,
      `--max-age=${values['max-age']}`,
    ]);

    expectUsage(r);
    expect(r.stderr).toContain(`--${name} não é um número de segundos`);
    expect(r.raw).toBe('');
    expect(remoteRefs(world)).toBe(before);
  });

  it('CA-006-22: com --since vazio, espera a janela inteira a partir de agora', async () => {
    const world = await makeWorld();
    const start = Date.now();

    const r = await cli(
      world,
      settleArgs({ confirmed: 'true', maxAge: '2', url: urlOf(world, V1) }),
    );

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs.concluded).toBe('true');
    // Folga só para a granularidade do relógio; não há limite superior.
    expect(Date.now() - start).toBeGreaterThanOrEqual(1_990);
  });

  it('CA-006-22: com --max-age vazio, a janela é de 600 s', async () => {
    const world = await makeWorld();
    const start = Date.now();
    // Faltam de 2 a 3 s para completar os 600.
    const since = String(Math.floor(start / 1000) - 597);

    const r = await cli(world, settleArgs({ confirmed: 'true', since, url: urlOf(world, V1) }));

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs.concluded).toBe('true');
    expect(Date.now() - start).toBeGreaterThanOrEqual(1_990);
  });
});
