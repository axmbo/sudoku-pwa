import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  captureOutput,
  commitFiles,
  git,
  makeScene as makeGitScene,
  ORIGIN_MAIN_TRAPS,
  setOriginMain,
  trapOriginMain,
  type Scene,
} from './git-fixture';
import { removeTempDirs } from './site-contract';

// Contrato de `check-request.mjs` (plano 006, "check-request.mjs").
interface VerifyReply {
  readonly status: number | null;
  readonly stderr: string;
}

type TagVerifier = (tag: string, signersFile: string, mainRef: string) => VerifyReply;

interface CheckModule {
  runCheckRequest(
    argv: readonly string[],
    env: NodeJS.ProcessEnv,
    deps?: { readonly cwd: string; readonly verifyTag: TagVerifier },
  ): number;
}

async function loadCheckRequest(): Promise<CheckModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/check-request.mjs');
}

const root = fileURLToPath(new URL('../../', import.meta.url));
const script = `${root}scripts/ci/check-request.mjs`;
const GIT_TIMEOUT = 20_000;

const REPO = 'exemplo/sudoku';
const TAG = 'v0.1.0-rc.1';
const RELEASE = '.github/workflows/release.yml';
const SIGNERS = '.github/allowed_signers_tags';
/** Chaves de mentira: nenhuma assinatura deste teste é verdadeira. */
const MAIN_LIST = 'main@example.com namespaces="git" ssh-ed25519 AAAAFAKEMAIN\n';
const TAG_LIST = 'tag@example.com namespaces="git" ssh-ed25519 AAAAFAKETAG\n';

type Jobs = Readonly<Record<string, string | null>>;

const GREEN_JOBS: Jobs = {
  'verify-tag': 'success',
  build: 'success',
  attest: 'success',
  measure: 'success',
};

afterEach(() => {
  vi.unstubAllEnvs();
  removeTempDirs();
});

function makeScene(): Scene {
  return makeGitScene({ [SIGNERS]: MAIN_LIST });
}

function annotatedTag(scene: Scene, name: string, at = 'HEAD'): string {
  git(scene, 'tag', '-a', '-m', 'release', name, at);
  return git(scene, 'rev-parse', `refs/tags/${name}^{commit}`);
}

/** Objeto de tag com um bloco de assinatura inventado; `recorded` é o nome gravado nele. */
function fakeSignedTag(scene: Scene, name: string, recorded = name): string {
  const target = git(scene, 'rev-parse', 'HEAD');
  const body = [
    `object ${target}`,
    'type commit',
    `tag ${recorded}`,
    'tagger Teste <teste@example.com> 1700000000 +0000',
    '',
    'release',
    '-----BEGIN SSH SIGNATURE-----',
    'AAAA',
    '-----END SSH SIGNATURE-----',
    '',
  ].join('\n');
  const r = spawnSync('git', ['mktag'], {
    cwd: scene.repo,
    env: scene.env,
    input: body,
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(`git mktag falhou: ${r.stderr}`);
  git(scene, 'update-ref', `refs/tags/${name}`, r.stdout.trim());
  return target;
}

interface Origin {
  readonly tag?: string;
  readonly sha: string;
  readonly path?: string;
  readonly event?: string;
  readonly repository?: string;
  readonly conclusion?: string;
}

interface Request {
  readonly eventName: string;
  readonly event: unknown;
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
}

/** Pedido de publicação, como o fim da execução de `release.yml` o entrega. */
function publication(scene: Scene, origin: Origin, jobs: Jobs | null = GREEN_JOBS): Request {
  const jobsFile = join(scene.dir, 'jobs.json');
  const list = Object.entries(jobs ?? {}).map(([name, conclusion]) => ({ name, conclusion }));
  writeFileSync(jobsFile, JSON.stringify({ jobs: list }));
  return {
    eventName: 'workflow_run',
    event: {
      workflow_run: {
        path: origin.path ?? RELEASE,
        event: origin.event ?? 'push',
        head_repository: { full_name: origin.repository ?? REPO },
        head_branch: origin.tag ?? TAG,
        head_sha: origin.sha,
        conclusion: origin.conclusion ?? 'success',
      },
    },
    argv: jobs === null ? [] : ['--jobs', jobsFile],
    env: {},
  };
}

function manual(inputs: Readonly<Record<string, string>>): Request {
  return { eventName: 'workflow_dispatch', event: { inputs }, argv: [], env: {} };
}

/** Grava o evento e monta o ambiente do passo, com um `GITHUB_OUTPUT` vazio. */
function stage(scene: Scene, request: Request) {
  const eventFile = join(scene.dir, 'event.json');
  const outputFile = join(scene.dir, 'output.txt');
  writeFileSync(eventFile, JSON.stringify(request.event));
  writeFileSync(outputFile, '');
  const env: NodeJS.ProcessEnv = {
    ...scene.env,
    GITHUB_EVENT_NAME: request.eventName,
    GITHUB_EVENT_PATH: eventFile,
    GITHUB_REF: 'refs/heads/main',
    GITHUB_REPOSITORY: REPO,
    GITHUB_OUTPUT: outputFile,
    ...request.env,
  };
  return { env, outputs: () => parseOutputs(readFileSync(outputFile, 'utf8')) };
}

/** Uma linha `chave=valor` por saída, sem repetição; `version=` vazia vale como ausente. */
function parseOutputs(text: string): Record<string, string> {
  const outputs: Record<string, string> = {};
  for (const line of text.split(/\r\n|\r|\n/)) {
    if (line === '') continue;
    const match = /^([a-z_]+)=(.*)$/.exec(line);
    if (!match) throw new Error(`linha de saída sem chave: ${JSON.stringify(line)}`);
    const [, key = '', value = ''] = match;
    if (key in outputs) throw new Error(`saída repetida: ${key}`);
    if (key === 'version' && value === '') continue;
    outputs[key] = value;
  }
  return outputs;
}

/** Verificador injetado: guarda o que recebeu, com a lista lida no momento da chamada. */
function verifier(scene: Scene, reply: VerifyReply = { status: 0, stderr: '' }) {
  const calls: { tag: string; signers: string | null; mainCommit: string }[] = [];
  const verifyTag: TagVerifier = (tag, signersFile, mainRef) => {
    const file = resolve(scene.repo, signersFile);
    calls.push({
      tag,
      signers: existsSync(file) ? readFileSync(file, 'utf8') : null,
      mainCommit: git(scene, 'rev-parse', mainRef),
    });
    return reply;
  };
  return { verifyTag, calls };
}

async function check(scene: Scene, request: Request, verify = verifier(scene)) {
  const { runCheckRequest } = await loadCheckRequest();
  const { env, outputs } = stage(scene, request);
  const output = captureOutput();
  try {
    const code = runCheckRequest(request.argv, env, {
      cwd: scene.repo,
      verifyTag: verify.verifyTag,
    });
    return { code, outputs: outputs(), stderr: output.stderr(), calls: verify.calls };
  } finally {
    output.restore();
  }
}

/** O script como o workflow o chama: verificador padrão, sobre o `verify-tag.sh` de verdade. */
function runCli(scene: Scene, request: Request) {
  const { env, outputs } = stage(scene, request);
  const r = spawnSync(process.execPath, [script, ...request.argv], {
    cwd: scene.repo,
    env,
    encoding: 'utf8',
  });
  return { code: r.status, stderr: r.stderr, outputs: outputs() };
}

const reasonGiven = () => expect.stringMatching(/\S/);

function refusedPublication(stageName: string, reason: string, tag = TAG) {
  return { operation: 'publish', version: tag, stage: stageName, reason, detail: reasonGiven() };
}

describe('check-request.mjs: referência e origem', { timeout: GIT_TIMEOUT }, () => {
  it.each(['refs/heads/feat/x', 'refs/heads/main-2', `refs/tags/${TAG}`])(
    'CA-006-04: recusa a publicação pedida a partir de %s',
    async (ref) => {
      const scene = makeScene();
      const sha = annotatedTag(scene, TAG);

      const r = await check(scene, { ...publication(scene, { sha }), env: { GITHUB_REF: ref } });

      expect(r.code).toBe(3);
      expect(r.outputs).toEqual(refusedPublication('check', 'not-main'));
    },
  );

  it.each([
    ['retirar', 'retire', { version: TAG }],
    ['iniciar', 'init', {}],
    ['restaurar', 'restore', {}],
  ])(
    'CA-006-04: recusa o pedido manual de %s fora da main',
    async (operacao, operation, inputs: Record<string, string>) => {
      const scene = makeScene();
      const request = manual({ operacao, ...inputs });

      const r = await check(scene, { ...request, env: { GITHUB_REF: 'refs/heads/feat/x' } });

      expect(r.code).toBe(3);
      expect(r.outputs).toEqual({
        operation,
        ...inputs,
        stage: 'check',
        reason: 'not-main',
        detail: reasonGiven(),
      });
    },
  );

  it.each([
    ['outro workflow', { path: '.github/workflows/ci.yml' }],
    ['workflow de nome parecido', { path: '.github/workflows/pre-release.yml' }],
    ['disparo manual', { event: 'workflow_dispatch' }],
    ['pull request', { event: 'pull_request' }],
    ['fork', { repository: 'outro/sudoku' }],
    ['repositório de nome parecido', { repository: `${REPO}-copia` }],
  ])('CA-006-04: recusa a execução de origem imitada (%s)', async (_label, imitation) => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);

    const r = await check(scene, publication(scene, { sha, ...imitation }));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('check', 'origin-not-release'));
  });

  it('CA-006-04: com origem imitada e tag sem assinatura, o motivo é a origem', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);
    const rejecting = verifier(scene, { status: 1, stderr: 'Erro: sem assinatura.\n' });

    const r = await check(
      scene,
      publication(scene, { sha, repository: 'outro/sudoku' }),
      rejecting,
    );

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('check', 'origin-not-release'));
  });

  it('CA-006-04: com ref fora da main e origem imitada, o motivo é a ref', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);
    const request = publication(scene, { sha, repository: 'outro/sudoku' });

    const r = await check(scene, { ...request, env: { GITHUB_REF: 'refs/heads/feat/x' } });

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('check', 'not-main'));
  });
});

describe('check-request.mjs: tag recusada pelo verify-tag.sh', { timeout: GIT_TIMEOUT }, () => {
  function expectRejected(r: ReturnType<typeof runCli>, detail: unknown, tag = TAG) {
    expect(r.code, r.stderr).toBe(3);
    expect(r.outputs).toEqual({ ...refusedPublication('tag-verify', 'tag-rejected', tag), detail });
  }

  it('CA-006-05: recusa a tag leve', () => {
    const scene = makeScene();
    git(scene, 'tag', TAG);
    const sha = git(scene, 'rev-parse', 'HEAD');

    const r = runCli(scene, publication(scene, { sha }));

    expectRejected(
      r,
      `Erro: a tag '${TAG}' é leve ou não existe (tipo: 'commit'); release exige tag anotada e assinada.`,
    );
  });

  it('CA-006-05: recusa a tag anotada sem assinatura', () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);

    const r = runCli(scene, publication(scene, { sha }));

    expectRejected(r, `Erro: a tag '${TAG}' não tem assinatura SSH.`);
  });

  it('CA-006-06: recusa a assinatura falsa, com a linha de erro no detail', () => {
    const scene = makeScene();
    const sha = fakeSignedTag(scene, TAG);

    const r = runCli(scene, publication(scene, { sha }));

    expectRejected(
      r,
      `Erro: assinatura da tag '${TAG}' inválida ou de chave fora do allowed_signers.`,
    );
  });

  it.each(['ausente', 'vazia'])(
    'CA-006-06: recusa com a lista %s na main, mesmo havendo lista no commit da tag',
    (state) => {
      const scene = makeScene();
      const sha = fakeSignedTag(scene, TAG);
      if (state === 'ausente') git(scene, 'rm', '-q', SIGNERS);
      else writeFileSync(join(scene.repo, SIGNERS), '');
      setOriginMain(scene, commitFiles(scene, {}, `lista ${state}`));
      git(scene, 'checkout', '-q', '--detach', sha);
      git(scene, 'branch', '-f', 'main', sha);
      expect(readFileSync(join(scene.repo, SIGNERS), 'utf8')).toBe(MAIN_LIST);

      const r = runCli(scene, publication(scene, { sha }));

      expectRejected(
        r,
        expect.stringMatching(/^Erro: arquivo allowed_signers ausente ou vazio: \S.*$/),
      );
    },
  );

  it('CA-006-07: recusa a tag reapresentada com outro nome', () => {
    const scene = makeScene();
    const other = 'v0.2.0-rc.1';
    const sha = fakeSignedTag(scene, other, TAG);

    const r = runCli(scene, publication(scene, { tag: other, sha }));

    expectRejected(r, `Erro: o nome gravado na tag ('${TAG}') difere do ref '${other}'.`, other);
  });

  it('CA-006-08: recusa a tag de commit fora da origin/main, ainda que esteja na main local', () => {
    const scene = makeScene();
    git(scene, 'checkout', '-q', '--detach');
    const side = commitFiles(scene, { 'fora.txt': 'fora' }, 'fora da main');
    annotatedTag(scene, TAG, side);
    git(scene, 'branch', '-f', 'main', side);

    const r = runCli(scene, publication(scene, { sha: side }));

    expectRejected(
      r,
      expect.stringMatching(
        /^Erro: o commit da tag 'v0\.1\.0-rc\.1' não é alcançável de '(refs\/remotes\/)?origin\/main'/,
      ),
    );
  });

  it('CA-006-06: entrega ao verificador a lista da origin/main, não a do commit da tag', async () => {
    const scene = makeGitScene({ [SIGNERS]: TAG_LIST });
    const sha = annotatedTag(scene, TAG);
    const main = commitFiles(scene, { [SIGNERS]: MAIN_LIST }, 'lista vigente');
    setOriginMain(scene, main);
    git(scene, 'checkout', '-q', '--detach', sha);
    git(scene, 'branch', '-f', 'main', sha);
    expect(readFileSync(join(scene.repo, SIGNERS), 'utf8')).toBe(TAG_LIST);

    const r = await check(scene, publication(scene, { sha }));

    expect(r.code, r.stderr).toBe(0);
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0]?.tag).toBe(TAG);
    expect(r.calls[0]?.signers?.trim()).toBe(MAIN_LIST.trim());
    expect(r.calls[0]?.mainCommit).toBe(main);
  });

  /** Tag num commit fora da main, com outra lista, e `origin/main` local apontando para ele. */
  function trappedScene(kind: (typeof ORIGIN_MAIN_TRAPS)[number]) {
    const scene = makeScene();
    const main = git(scene, 'rev-parse', 'HEAD');
    git(scene, 'checkout', '-q', '--detach');
    const side = commitFiles(scene, { [SIGNERS]: TAG_LIST }, 'fora da main');
    annotatedTag(scene, TAG, side);
    trapOriginMain(scene, kind, side);
    // O nome curto cai na armadilha; só o nome completo chega à referência.
    expect(git(scene, 'rev-parse', 'origin/main')).toBe(side);
    return { scene, main, side };
  }

  it.each(ORIGIN_MAIN_TRAPS)(
    'CA-006-08: uma %s local chamada origin/main não faz aceitar o commit fora da main',
    (kind) => {
      const { scene, side } = trappedScene(kind);

      const r = runCli(scene, publication(scene, { sha: side }));

      expectRejected(
        r,
        expect.stringMatching(
          /^Erro: o commit da tag 'v0\.1\.0-rc\.1' não é alcançável de 'refs\/remotes\/origin\/main'/,
        ),
      );
    },
  );

  it.each(ORIGIN_MAIN_TRAPS)(
    'CA-006-06: com uma %s local chamada origin/main, a lista é a de refs/remotes/origin/main',
    async (kind) => {
      const { scene, main, side } = trappedScene(kind);

      const r = await check(scene, publication(scene, { sha: side }));

      expect(r.calls).toHaveLength(1);
      expect(r.calls[0]?.signers?.trim()).toBe(MAIN_LIST.trim());
      expect(r.calls[0]?.mainCommit).toBe(main);
    },
  );

  it('CA-006-05: com tag sem assinatura e job falho, o motivo é a tag', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);
    const rejecting = verifier(scene, { status: 1, stderr: 'Erro: sem assinatura.\n' });
    const jobs = { ...GREEN_JOBS, 'verify-tag': 'failure', build: 'skipped' };

    const r = await check(scene, publication(scene, { sha }, jobs), rejecting);

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual({
      ...refusedPublication('tag-verify', 'tag-rejected'),
      detail: 'Erro: sem assinatura.',
    });
  });

  it.each([2, 128, null])(
    'CA-006-05: trata o verificador com status %s como erro inesperado, sem aceitar',
    async (status) => {
      const scene = makeScene();
      const sha = annotatedTag(scene, TAG);
      const broken = verifier(scene, { status, stderr: 'fatal: quebrou\n' });

      const r = await check(scene, publication(scene, { sha }), broken);

      expect(r.code).toBe(1);
      expect(r.outputs).toEqual(refusedPublication('check', 'unexpected'));
      expect(r.calls).toHaveLength(1);
    },
  );
});

describe('check-request.mjs: nome da tag', { timeout: GIT_TIMEOUT }, () => {
  const FINAL = 'v0.1.0';

  it('CA-006-27: recusa o nome que não é de pré-versão, depois de verificar a tag', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, FINAL);

    const r = await check(scene, publication(scene, { tag: FINAL, sha }));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('tag-verify', 'name-not-prerelease', FINAL));
    expect(r.calls.map((call) => call.tag)).toEqual([FINAL]);
  });

  it('CA-006-27: verifica a tag antes do nome e guarda só a linha de erro', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, FINAL);
    const stderr = 'Could not verify signature.\nErro: chave fora da lista.\n';
    const rejecting = verifier(scene, { status: 1, stderr });

    const r = await check(scene, publication(scene, { tag: FINAL, sha }), rejecting);

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual({
      ...refusedPublication('tag-verify', 'tag-rejected', FINAL),
      detail: 'Erro: chave fora da lista.',
    });
  });

  it('CA-006-27: com nome sem marca e job verify-tag falho, o motivo é o nome', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, FINAL);
    const jobs = { ...GREEN_JOBS, 'verify-tag': 'failure', build: 'skipped', attest: 'skipped' };

    const r = await check(scene, publication(scene, { tag: FINAL, sha }, jobs));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('tag-verify', 'name-not-prerelease', FINAL));
  });

  it('CA-006-27: com nome sem marca e commit diferente do da execução, o motivo é o nome', async () => {
    const scene = makeScene();
    const ran = git(scene, 'rev-parse', 'HEAD');
    const moved = commitFiles(scene, { 'novo.txt': 'novo' }, 'outro conteúdo');
    setOriginMain(scene, moved);
    expect(annotatedTag(scene, FINAL, moved)).not.toBe(ran);

    const r = await check(scene, publication(scene, { tag: FINAL, sha: ran }));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('tag-verify', 'name-not-prerelease', FINAL));
  });
});

describe('check-request.mjs: commit e jobs da execução de origem', { timeout: GIT_TIMEOUT }, () => {
  it('CA-006-03: recusa quando a tag marca commit diferente do da execução', async () => {
    const scene = makeScene();
    const ran = git(scene, 'rev-parse', 'HEAD');
    const moved = commitFiles(scene, { 'novo.txt': 'novo' }, 'outro conteúdo');
    setOriginMain(scene, moved);
    annotatedTag(scene, TAG, moved);

    const r = await check(scene, publication(scene, { sha: ran }));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('check', 'tag-moved'));
  });

  it.each([
    ['apagada', false],
    ['trocada por uma branch de mesmo nome', true],
  ])('CA-006-11: recusa a tag %s, sem chamar o verificador', async (_label, withBranch) => {
    const scene = makeScene();
    const sha = git(scene, 'rev-parse', 'HEAD');
    if (withBranch) git(scene, 'branch', TAG);

    const r = await check(scene, publication(scene, { sha }));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication('check', 'tag-moved'));
    expect(r.calls).toEqual([]);
  });

  const without = (name: string): Jobs =>
    Object.fromEntries(Object.entries(GREEN_JOBS).filter(([job]) => job !== name));

  it.each<[string, string, Jobs]>([
    ['CA-006-09: verify-tag falho', 'tag-verify', { ...GREEN_JOBS, 'verify-tag': 'failure' }],
    ['CA-006-09: build falho', 'tag-build', { ...GREEN_JOBS, build: 'failure' }],
    ['CA-006-09: build cancelado', 'tag-build', { ...GREEN_JOBS, build: 'cancelled' }],
    ['CA-006-09: build sem conclusão', 'tag-build', { ...GREEN_JOBS, build: null }],
    ['CA-006-09: build fora da lista', 'tag-build', without('build')],
    ['CA-006-10: attest falho', 'tag-attest', { ...GREEN_JOBS, attest: 'failure' }],
    ['CA-006-10: attest pulado', 'tag-attest', { ...GREEN_JOBS, attest: 'skipped' }],
    ['CA-006-10: attest fora da lista', 'tag-attest', without('attest')],
    ['CA-006-09: lista de jobs vazia', 'tag-verify', {}],
    [
      'CA-006-09: verify-tag falho e os demais pulados',
      'tag-verify',
      { ...GREEN_JOBS, 'verify-tag': 'failure', build: 'skipped', attest: 'skipped' },
    ],
    [
      'CA-006-09: build e attest falhos, listados de trás para a frente',
      'tag-build',
      { attest: 'failure', build: 'failure', 'verify-tag': 'success' },
    ],
  ])('%s recusa com a etapa %s', async (_label, stageName, jobs) => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);

    const r = await check(scene, publication(scene, { sha }, jobs));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual(refusedPublication(stageName, 'tag-job-failed'));
  });

  it.each([
    ['success', 'success'],
    ['failure', 'failure'],
    ['cancelled', 'failure'],
    ['skipped', 'failure'],
  ])(
    'CA-006-28: aceita com measure %s e a execução de origem em %s',
    async (measure, conclusion) => {
      const scene = makeScene();
      const sha = annotatedTag(scene, TAG);
      expect(git(scene, 'rev-parse', `refs/tags/${TAG}`)).not.toBe(sha);

      const r = await check(
        scene,
        publication(scene, { sha, conclusion }, { ...GREEN_JOBS, measure }),
      );

      expect(r.code, r.stderr).toBe(0);
      expect(r.outputs).toEqual({ operation: 'publish', version: TAG, commit: sha });
    },
  );
});

describe('check-request.mjs: pedido manual', { timeout: GIT_TIMEOUT }, () => {
  const ABSENT: [string, Record<string, string>][] = [
    ['sem o campo', {}],
    ['vazia', { version: '' }],
    ['só com espaços', { version: '   ' }],
  ];

  it.each([TAG, 'v0.1.0'])('CA-006-24: aceita retirar a versão %s', async (version) => {
    const scene = makeScene();

    const r = await check(scene, manual({ operacao: 'retirar', version }));

    expect(r.code, r.stderr).toBe(0);
    expect(r.outputs).toEqual({ operation: 'retire', version });
    expect(r.calls).toEqual([]);
  });

  describe.each([
    ['iniciar', 'init'],
    ['restaurar', 'restore'],
  ])('%s', (operacao, operation) => {
    it.each(ABSENT)('CA-006-04: aceita com a versão %s', async (_label, inputs) => {
      const scene = makeScene();

      const r = await check(scene, manual({ operacao, ...inputs }));

      expect(r.code, r.stderr).toBe(0);
      expect(r.outputs).toEqual({ operation });
    });

    it('CA-006-04: recusa quando vem uma versão', async () => {
      const scene = makeScene();

      const r = await check(scene, manual({ operacao, version: TAG }));

      expect(r.code).toBe(3);
      expect(r.outputs).toEqual({
        operation,
        version: TAG,
        stage: 'check',
        reason: 'version-not-allowed',
        detail: reasonGiven(),
      });
    });
  });

  it.each(ABSENT)('CA-006-24: recusa retirar com a versão %s', async (_label, inputs) => {
    const scene = makeScene();

    const r = await check(scene, manual({ operacao: 'retirar', ...inputs }));

    expect(r.code).toBe(3);
    expect(r.outputs).toEqual({
      operation: 'retire',
      stage: 'check',
      reason: 'version-required',
      detail: reasonGiven(),
    });
  });

  it.each([
    ['LF', '\n'],
    ['CRLF', '\r\n'],
  ])(
    'CA-006-24: a versão com quebra de linha (%s) sai numa linha, sem criar chave',
    async (_label, lineBreak) => {
      const scene = makeScene();
      const version = `${TAG}${lineBreak}commit=abc`;

      const r = await check(scene, manual({ operacao: 'retirar', version }));

      expect(r.code, r.stderr).toBe(0);
      expect(r.outputs).toEqual({
        operation: 'retire',
        version: expect.stringMatching(/^v0\.1\.0-rc\.1 {1,2}commit=abc$/),
      });
    },
  );
});

describe('check-request.mjs: entrada ilegível', { timeout: GIT_TIMEOUT }, () => {
  /** Caminho de um arquivo com o conteúdo dado ou, com `null`, de um que não existe. */
  function inputFile(scene: Scene, content: string | null): string {
    const file = join(scene.dir, 'ilegivel.json');
    if (content !== null) writeFileSync(file, content);
    return file;
  }

  describe.each([
    ['na publicação', (scene: Scene) => publication(scene, { sha: annotatedTag(scene, TAG) })],
    ['no pedido manual', () => manual({ operacao: 'retirar', version: TAG })],
  ])('%s', (_when, requestOf) => {
    it.each([
      ['ausente', null],
      ['cortado no meio', '{"workflow_run": {'],
    ])('CA-006-04: com o evento %s, falha como erro inesperado', async (_label, content) => {
      const scene = makeScene();
      const request = requestOf(scene);
      const env = { GITHUB_EVENT_PATH: inputFile(scene, content) };

      const r = await check(scene, { ...request, env });

      expect(r.code, r.stderr).toBe(1);
      expect(r.outputs).toEqual({ stage: 'check', reason: 'unexpected', detail: reasonGiven() });
      expect(r.calls).toEqual([]);
    });
  });

  it.each([
    ['ausente', null],
    ['cortada no meio', '{"jobs": ['],
    ['sem o campo jobs', '{"message": "Not Found"}'],
  ])(
    'CA-006-09: com a lista de jobs %s, falha como erro inesperado, sem o commit',
    async (_label, content) => {
      const scene = makeScene();
      const sha = annotatedTag(scene, TAG);
      const argv = ['--jobs', inputFile(scene, content)];

      const r = await check(scene, { ...publication(scene, { sha }), argv });

      expect(r.code, r.stderr).toBe(1);
      expect(r.outputs).toEqual(refusedPublication('check', 'unexpected'));
      // Chegou à lista de jobs: a tag já tinha sido verificada.
      expect(r.calls).toHaveLength(1);
    },
  );
});

describe('check-request.mjs: uso incorreto', { timeout: GIT_TIMEOUT }, () => {
  async function expectUsageError(scene: Scene, request: Request) {
    const r = await check(scene, request);

    expect(r.code).toBe(2);
    expect(r.stderr).toMatch(/uso/i);
    expect(r.outputs).not.toHaveProperty('commit');
  }

  function valid(scene: Scene): Request {
    return publication(scene, { sha: annotatedTag(scene, TAG) });
  }

  it('CA-006-11: sai 2 com argumento desconhecido', async () => {
    const scene = makeScene();
    const request = valid(scene);

    await expectUsageError(scene, { ...request, argv: [...request.argv, '--forcar'] });
  });

  it.each(['GITHUB_EVENT_NAME', 'GITHUB_EVENT_PATH', 'GITHUB_REF', 'GITHUB_REPOSITORY'])(
    'CA-006-11: sai 2 sem a variável %s',
    async (variable) => {
      const scene = makeScene();

      await expectUsageError(scene, { ...valid(scene), env: { [variable]: undefined } });
    },
  );

  it('CA-006-11: sai 2 com outro evento', async () => {
    const scene = makeScene();

    await expectUsageError(scene, { ...valid(scene), eventName: 'push' });
  });

  it.each(['publicar', 'apagar'])('CA-006-11: sai 2 com a operação manual %s', async (operacao) => {
    const scene = makeScene();

    await expectUsageError(scene, manual({ operacao, version: TAG }));
  });

  it('CA-006-11: sai 2 na publicação sem --jobs', async () => {
    const scene = makeScene();
    const sha = annotatedTag(scene, TAG);

    await expectUsageError(scene, publication(scene, { sha }, null));
  });
});
