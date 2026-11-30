import { spawn, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  captureOutput,
  commitFiles,
  git,
  makeScene,
  ORIGIN_MAIN_TRAPS,
  trapOriginMain,
  type Scene,
} from './git-fixture';
import { expectedFlags, parseGhArgs, type GhReply, type GhRunner } from './provenance-contract';
import { buildOf, hashesOf, removeTempDirs, sha256, type Tree } from './site-contract';

// Contrato de `verify-published.mjs` (plano 006, "verify-published.mjs").
type Download = (url: string) => Promise<Uint8Array | null>;

interface VerifyModule {
  runVerifyPublished(
    argv: readonly string[],
    env: NodeJS.ProcessEnv,
    deps?: { readonly cwd: string; readonly gh: GhRunner; readonly download: Download },
  ): Promise<number>;
}

async function loadVerifyPublished(): Promise<VerifyModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/verify-published.mjs');
}

const root = fileURLToPath(new URL('../../', import.meta.url));
const script = `${root}scripts/ci/verify-published.mjs`;
const GIT_TIMEOUT = 20_000;

const REPO = 'exemplo/sudoku';
const TAG = 'v0.1.0-rc.1';
const OTHER_TAG = 'v0.2.0-rc.1';
const BASE = 'https://exemplo.invalid';
const FILES: Tree = buildOf('um');
const PATHS = Object.keys(FILES).sort();
const TARGET = 'assets/app.js';

const APPROVED: GhReply = { status: 0, stderr: '' };
const REFUSED: GhReply = { status: 1, stderr: 'Error: no attestations found for subject' };

const servers: Server[] = [];

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(servers.splice(0).map((server) => new Promise((done) => server.close(done))));
  removeTempDirs();
});

interface Published {
  readonly scene: Scene;
  readonly commit: string;
  readonly ledger: string;
}

interface Version {
  readonly name: string;
  readonly commit: string;
  readonly state: 'online' | 'retired';
  readonly files: Tree;
}

function writeLedger(file: string, versions: readonly Version[]): void {
  writeFileSync(file, JSON.stringify({ schema: 1, versions }));
}

/** Uma versão no ar, com o commit na `origin/main`, e outra que não é a pedida. */
function publish(change: Partial<Version> = {}): Published {
  const scene = makeScene();
  const commit = git(scene, 'rev-parse', 'HEAD');
  const ledger = join(scene.dir, 'ledger.json');
  writeLedger(ledger, [
    { name: TAG, commit, state: 'online', files: hashesOf(FILES), ...change },
    { name: OTHER_TAG, commit, state: 'online', files: hashesOf({ 'outra.html': 'outra' }) },
  ]);
  return { scene, commit, ledger };
}

function argvOf({ ledger }: Published, version = TAG, baseUrl = BASE): string[] {
  return ['--version', version, '--ledger', ledger, '--repo', REPO, '--base-url', baseUrl];
}

const urlOf = (path: string) => `${BASE}/hml/${TAG}/${path}`;

/** O site no ar: o que não está em `files` não existe. */
function site(files: Tree = FILES) {
  const asked: string[] = [];
  const served = new Map(Object.entries(files).map(([path, content]) => [urlOf(path), content]));
  const download: Download = async (url) => {
    asked.push(url);
    const content = served.get(url);
    return content === undefined ? null : new Uint8Array(Buffer.from(content));
  };
  return { download, asked };
}

const TRUSTED = new Set(Object.values(hashesOf(FILES)));

/** `gh` falso: julga pelo hash do arquivo recebido, lido na hora da chamada. */
function fakeGh(
  answer: (hash: string) => GhReply = (hash) => (TRUSTED.has(hash) ? APPROVED : REFUSED),
) {
  const calls: { args: readonly string[]; hash: string }[] = [];
  const gh: GhRunner = (args) => {
    const file = parseGhArgs(args).positionals[2] ?? '';
    const hash = existsSync(file) ? sha256(readFileSync(file, 'utf8')) : '<arquivo inexistente>';
    calls.push({ args: [...args], hash });
    return answer(hash);
  };
  return { gh, calls };
}

async function verify(
  published: Published,
  options: { argv?: readonly string[]; gh?: GhRunner; download?: Download } = {},
) {
  const { runVerifyPublished } = await loadVerifyPublished();
  const output = captureOutput();
  try {
    const code = await runVerifyPublished(options.argv ?? argvOf(published), published.scene.env, {
      cwd: published.scene.repo,
      gh: options.gh ?? fakeGh().gh,
      download: options.download ?? site().download,
    });
    return { code, stdout: output.stdout(), stderr: output.stderr() };
  } finally {
    output.restore();
  }
}

const lines = (text: string) => text.split('\n').filter((line) => line !== '');
const OK_LINES = PATHS.map((path) => `OK: ${path}`);

/** O texto como literal dentro de uma expressão regular. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Uma linha `Erro: <reason>: <arquivo ou -> <detalhe>` na saída de erro. */
function errorLine(reason: string, file: string): RegExp {
  return new RegExp(`^Erro: ${reason}: ${escapeRegExp(file)} .*\\S.*$`, 'm');
}

const ANY_FILE = `(${PATHS.map(escapeRegExp).join('|')}|-)`;

describe('verify-published.mjs: conferência aprovada', { timeout: GIT_TIMEOUT }, () => {
  it('CA-006-12: baixa os arquivos da versão listados no registro e aprova um a um', async () => {
    const published = publish();
    const { download, asked } = site();

    const r = await verify(published, { download });

    expect(r.code, r.stderr).toBe(0);
    expect([...new Set(asked)].sort()).toEqual(PATHS.map(urlOf).sort());
    expect(lines(r.stdout).sort()).toEqual(OK_LINES);
    expect(r.stderr).not.toContain('Erro:');
  });

  it('CA-006-12: confere a proveniência como o provenance.mjs, inclusive a cópia alterada', async () => {
    const published = publish();
    const { gh, calls } = fakeGh();

    const r = await verify(published, { gh });

    expect(r.code, r.stderr).toBe(0);
    for (const { args } of calls) {
      const call = parseGhArgs(args);
      expect(args.slice(0, 2)).toEqual(['attestation', 'verify']);
      expect(call.positionals).toHaveLength(3);
      expect(call.flags).toEqual(expectedFlags(REPO, TAG, published.commit, call.flags['--limit']));
      expect(Number(call.flags['--limit'])).toBeGreaterThan(30);
    }
    const hashes = calls.map(({ hash }) => hash);
    expect(new Set(hashes.filter((hash) => TRUSTED.has(hash)))).toEqual(TRUSTED);
    expect(hashes.filter((hash) => !TRUSTED.has(hash))).not.toEqual([]);
    expect(hashes).not.toContain('<arquivo inexistente>');
  });
});

describe('verify-published.mjs: reprovações', { timeout: GIT_TIMEOUT }, () => {
  it('CA-006-12: reprova tudo quando o gh aprova a cópia alterada', async () => {
    const published = publish();
    const { gh } = fakeGh(() => APPROVED);

    const r = await verify(published, { gh });

    expect(r.code).toBe(5);
    expect(r.stderr).toMatch(new RegExp(`^Erro: provenance: ${ANY_FILE} .*\\S`, 'm'));
  });

  it('CA-006-12: gh indisponível na cópia alterada não conta como reprovação dela', async () => {
    const published = publish();
    const { gh } = fakeGh((hash) =>
      TRUSTED.has(hash) ? APPROVED : { status: null, stderr: 'spawn gh ENOENT' },
    );

    const r = await verify(published, { gh });

    expect(r.code).toBe(5);
    expect(r.stderr).toMatch(new RegExp(`^Erro: provenance: ${ANY_FILE} .*\\S`, 'm'));
  });

  it.each([
    [
      'rede',
      1,
      'error connecting to api.github.com: dial tcp: lookup api.github.com: no such host',
    ],
    ['limite de requisições', 1, 'HTTP 403: API rate limit exceeded for user ID 1.'],
    ['autenticação', 4, 'HTTP 401: Bad credentials (https://api.github.com/)'],
  ])(
    'CA-006-12: falha de %s na cópia alterada não conta como reprovação dela',
    async (_cause, status, stderr) => {
      const published = publish();
      let down = false;
      // A falha começa na cópia alterada e persiste: reconferir um original também falharia.
      const { gh, calls } = fakeGh((hash) => {
        down ||= !TRUSTED.has(hash);
        return down ? { status, stderr } : APPROVED;
      });

      const r = await verify(published, { gh });

      expect(calls.filter(({ hash }) => !TRUSTED.has(hash))).not.toEqual([]);
      expect(r.code).toBe(5);
      expect(r.stderr).toMatch(new RegExp(`^Erro: provenance: ${ANY_FILE} .*\\S`, 'm'));
    },
  );

  it('CA-006-12: reprova bytes diferentes do hash do registro, citando o arquivo', async () => {
    const published = publish();
    const tampered = 'console.log("trocado");';
    const { download } = site({ ...FILES, [TARGET]: tampered });
    // O gh aprova também o conteúdo trocado: só o hash do registro pode reprovar.
    const { gh } = fakeGh((hash) =>
      TRUSTED.has(hash) || hash === sha256(tampered) ? APPROVED : REFUSED,
    );

    const r = await verify(published, { download, gh });

    expect(r.code).toBe(6);
    expect(r.stderr).toMatch(errorLine('live-state-diverged', TARGET));
    expect(lines(r.stdout)).not.toContain(`OK: ${TARGET}`);
  });

  it('CA-006-12: reprova o arquivo que não está no ar, citando-o', async () => {
    const published = publish();
    const { download } = site(
      Object.fromEntries(Object.entries(FILES).filter(([path]) => path !== TARGET)),
    );

    const r = await verify(published, { download });

    expect(r.code).toBe(6);
    expect(r.stderr).toMatch(errorLine('live-state-diverged', TARGET));
    expect(lines(r.stdout)).not.toContain(`OK: ${TARGET}`);
  });

  it('CA-006-12: reprova o arquivo que o gh recusa (outra origem), com o motivo', async () => {
    const published = publish();
    const refused = sha256(FILES[TARGET] ?? '');
    const { gh } = fakeGh((hash) => (TRUSTED.has(hash) && hash !== refused ? APPROVED : REFUSED));

    const r = await verify(published, { gh });

    expect(r.code).toBe(5);
    expect(r.stderr).toMatch(errorLine('provenance', TARGET));
    expect(r.stderr).toContain('attestation-rejected');
    expect(lines(r.stdout)).not.toContain(`OK: ${TARGET}`);
  });

  it('CA-006-12: reprova com o gh indisponível, com o motivo', async () => {
    const published = publish();
    const { gh } = fakeGh(() => ({ status: null, stderr: 'spawn gh ENOENT' }));

    const r = await verify(published, { gh });

    expect(r.code).toBe(5);
    expect(r.stderr).toMatch(new RegExp(`^Erro: provenance: ${ANY_FILE} .*\\S`, 'm'));
    expect(r.stderr).toContain('gh-unavailable');
    expect(lines(r.stdout).filter((line) => line.startsWith('OK:'))).toEqual([]);
  });

  it('CA-006-12: reprova o commit fora da origin/main, ainda que esteja na main local', async () => {
    const scene = makeScene();
    git(scene, 'checkout', '-q', '--detach');
    const side = commitFiles(scene, { 'fora.txt': 'fora' }, 'fora da main');
    git(scene, 'branch', '-f', 'main', side);
    const ledger = join(scene.dir, 'ledger.json');
    writeLedger(ledger, [{ name: TAG, commit: side, state: 'online', files: hashesOf(FILES) }]);

    const r = await verify({ scene, commit: side, ledger });

    expect(r.code).toBe(5);
    expect(r.stderr).toMatch(new RegExp(`^Erro: provenance: ${ANY_FILE} .*\\S`, 'm'));
    expect(r.stderr).toContain('commit-not-on-main');
    expect(lines(r.stdout).filter((line) => line.startsWith('OK:'))).toEqual([]);
  });

  it.each(ORIGIN_MAIN_TRAPS)(
    'CA-006-12: sem --main-ref, uma %s local chamada origin/main não aprova o commit fora da main',
    async (kind) => {
      const scene = makeScene();
      git(scene, 'checkout', '-q', '--detach');
      const side = commitFiles(scene, { 'fora.txt': 'fora' }, 'fora da main');
      trapOriginMain(scene, kind, side);
      // O nome curto cai na armadilha; só o nome completo chega à referência.
      expect(git(scene, 'rev-parse', 'origin/main')).toBe(side);
      const ledger = join(scene.dir, 'ledger.json');
      writeLedger(ledger, [{ name: TAG, commit: side, state: 'online', files: hashesOf(FILES) }]);
      const published = { scene, commit: side, ledger };
      expect(argvOf(published)).not.toContain('--main-ref');

      const r = await verify(published);

      expect(r.code, r.stderr).toBe(5);
      expect(r.stderr).toMatch(new RegExp(`^Erro: provenance: ${ANY_FILE} .*\\S`, 'm'));
      expect(r.stderr).toContain('commit-not-on-main');
      expect(lines(r.stdout).filter((line) => line.startsWith('OK:'))).toEqual([]);
    },
  );

  it('CA-006-12: reprova a versão sem nenhum arquivo no registro', async () => {
    const published = publish({ files: {} });

    const r = await verify(published);

    expect(r.code).toBe(5);
    expect(r.stderr).toMatch(errorLine('provenance', '-'));
    expect(r.stderr).toContain('no-files');
    expect(r.stdout).not.toContain('OK:');
  });

  it.each([
    ['fora do registro', publish, 'v0.9.0-rc.1'],
    ['retirada', () => publish({ state: 'retired' }), TAG],
  ])('CA-006-12: recusa a versão %s', async (_label, make, version) => {
    const published = make();
    const { download, asked } = site();

    const r = await verify(published, { argv: argvOf(published, version), download });

    expect(r.code).toBe(3);
    expect(r.stderr).toMatch(errorLine('not-online', '-'));
    expect(asked).toEqual([]);
  });

  it.each([
    ['ausente', null],
    ['que não é JSON', '{"schema":'],
    ['de outro esquema', '{"schema":2,"versions":[]}'],
  ])('CA-006-12: recusa o registro %s', async (_label, content) => {
    const published = publish();
    const ledger = join(published.scene.dir, 'outro.json');
    if (content !== null) writeFileSync(ledger, content);

    const r = await verify(published, { argv: argvOf({ ...published, ledger }) });

    expect(r.code).toBe(4);
    expect(r.stderr).toMatch(errorLine('storage-corrupt', '-'));
  });

  it('CA-006-12: trata o download que lança como erro inesperado', async () => {
    const published = publish();
    const download: Download = () => Promise.reject(new TypeError('fetch failed'));

    const r = await verify(published, { download });

    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(new RegExp(`^Erro: unexpected: ${ANY_FILE} .*\\S`, 'm'));
    expect(r.stdout).not.toContain('OK:');
  });
});

describe('verify-published.mjs: uso incorreto', { timeout: GIT_TIMEOUT }, () => {
  it('CA-006-12: sai 2 com argumento desconhecido', async () => {
    const published = publish();

    const r = await verify(published, { argv: [...argvOf(published), '--forcar'] });

    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/uso/i);
  });

  it.each(['--version', '--ledger', '--repo', '--base-url'])(
    'CA-006-12: sai 2 sem o argumento %s',
    async (option) => {
      const published = publish();
      const argv = argvOf(published);
      argv.splice(argv.indexOf(option), 2);

      const r = await verify(published, { argv });

      expect(r.code).toBe(2);
      expect(r.stderr).toMatch(/uso/i);
    },
  );
});

describe('verify-published.mjs: linha de comando', { timeout: GIT_TIMEOUT }, () => {
  /** Servidor local no lugar do site no ar. */
  async function serve(files: Tree, notFound?: string): Promise<string> {
    const server = createServer((request, response) => {
      const prefix = `/hml/${TAG}/`;
      const path = request.url?.startsWith(prefix) ? request.url.slice(prefix.length) : '';
      const content = files[path];
      response.statusCode = content === undefined || path === notFound ? 404 : 200;
      response.end(content ?? 'não encontrado');
    });
    servers.push(server);
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const address = server.address();
    if (address === null || typeof address === 'string') throw new Error('servidor sem porta');
    return `http://127.0.0.1:${address.port}`;
  }

  /** `PATH` só com o Git e, se pedido, um `gh` falso: o `gh` de verdade fica fora do alcance. */
  function pathWith(scene: Scene, withGh: boolean): string {
    const bin = join(scene.dir, 'bin');
    mkdirSync(bin);
    const found = (process.env.PATH ?? '')
      .split(delimiter)
      .map((dir) => join(dir, 'git'))
      .find((file) => existsSync(file));
    if (!found) throw new Error('git não encontrado no PATH');
    symlinkSync(found, join(bin, 'git'));
    if (withGh) {
      const gh = join(bin, 'gh');
      writeFileSync(
        gh,
        `#!${process.execPath}
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const args = process.argv.slice(2);
const file = args.find((arg) => fs.existsSync(arg) && fs.statSync(arg).isFile());
const hash = file && createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if (args[0] === 'attestation' && ${JSON.stringify([...TRUSTED])}.includes(hash)) process.exit(0);
process.stderr.write('Error: no attestations found for subject\\n');
process.exit(1);
`,
      );
      chmodSync(gh, 0o755);
    }
    return bin;
  }

  /** Assíncrono: o servidor responde neste mesmo processo. */
  function runCli(published: Published, baseUrl: string, path: string) {
    return new Promise<{ code: number | null; stdout: string; stderr: string }>((done, fail) => {
      const child = spawn(process.execPath, [script, ...argvOf(published, TAG, baseUrl)], {
        cwd: published.scene.repo,
        env: { ...published.scene.env, PATH: path },
        timeout: GIT_TIMEOUT / 2,
      });
      let stdout = '';
      let stderr = '';
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => (stderr += chunk));
      child.on('error', fail);
      child.on('close', (code) => done({ code, stdout, stderr }));
    });
  }

  it('CA-006-12: aprova com o download e o gh padrão', async () => {
    const published = publish();
    const path = pathWith(published.scene, true);
    expect(spawnSync('gh', [], { env: { PATH: path } }).status).toBe(1);

    const r = await runCli(published, await serve(FILES), path);

    expect(r.code, r.stderr).toBe(0);
    expect(lines(r.stdout).sort()).toEqual(OK_LINES);
  });

  it('CA-006-12: o download padrão reprova o arquivo que responde 404', async () => {
    const published = publish();
    const path = pathWith(published.scene, true);

    // O corpo do 404 é o próprio arquivo: o que reprova é o status, não o hash.
    const r = await runCli(published, await serve(FILES, TARGET), path);

    expect(r.code, r.stderr).toBe(6);
    expect(r.stderr).toMatch(errorLine('live-state-diverged', TARGET));
  });

  it('CA-006-12: o gh padrão ausente reprova como indisponível', async () => {
    const published = publish();
    const path = pathWith(published.scene, false);

    const r = await runCli(published, await serve(FILES), path);

    expect(r.code, r.stderr).toBe(5);
    expect(r.stderr).toContain('gh-unavailable');
  });
});
