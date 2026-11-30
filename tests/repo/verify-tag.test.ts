import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { git, makeScene, type Scene } from './git-fixture';
import { removeTempDirs } from './site-contract';

const root = fileURLToPath(new URL('../../', import.meta.url));
const script = `${root}scripts/ci/verify-tag.sh`;

/** allowed_signers não vazio: a recusa testada tem de vir antes da checagem de assinatura. */
function makeSigners(scene: Scene): string {
  const file = join(scene.repo, 'allowed_signers_teste');
  writeFileSync(file, 'teste@example.com namespaces="git" ssh-ed25519 AAAAFAKE\n');
  return file;
}

/** `scene.env` não tem as variáveis `GIT_*` que um hook define, e que levariam ao repositório real. */
function runScript(scene: Scene, tag: string, signers: string, mainRef: string) {
  const r = spawnSync('bash', [script, tag, signers, mainRef], {
    cwd: scene.repo,
    env: scene.env,
    encoding: 'utf8',
  });
  return { status: r.status, stderr: r.stderr };
}

afterEach(() => {
  vi.unstubAllEnvs();
  removeTempDirs();
});

describe('scripts/ci/verify-tag.sh', () => {
  it('CA-006-07 (REL-01): recusa tag cujo nome gravado no objeto difere do ref e cita o nome', () => {
    const scene = makeScene();
    git(scene, 'tag', '-a', 'v1.0.0', '-m', 'release antiga');
    // Reaproveita o objeto da tag v1.0.0 sob outro nome v* (ataque de replay).
    const objeto = git(scene, 'rev-parse', 'refs/tags/v1.0.0');
    git(scene, 'update-ref', 'refs/tags/v9.9.9', objeto);

    const r = runScript(scene, 'v9.9.9', makeSigners(scene), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain("o nome gravado na tag ('v1.0.0') difere do ref 'v9.9.9'");
  });

  it('CA-006-08 (REL-02): recusa tag cujo commit alvo não é alcançável da main e cita a main', () => {
    const scene = makeScene();
    git(scene, 'switch', '-c', 'feature');
    git(scene, 'commit', '--allow-empty', '-m', 'fora da main');
    git(scene, 'tag', '-a', 'v1.0.0', '-m', 'release de branch');
    git(scene, 'switch', 'main');

    const r = runScript(scene, 'v1.0.0', makeSigners(scene), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain("não é alcançável de 'main'; release só sai da main");
  });
});

describe('gate de tag no pipeline de release (estático)', () => {
  it('REL-03: release.yml lê allowed_signers_tags e passa 3 argumentos ao script', () => {
    const yml = readFileSync(`${root}.github/workflows/release.yml`, 'utf8');
    // O merge-base do REL-02 precisa do histórico: o checkout do job verify-tag exige fetch-depth: 0.
    expect(yml).toMatch(
      /actions\/checkout@.*\n {8}with:\n(?: {10}(?!fetch-depth).*\n)* {10}fetch-depth: 0\n/,
    );
    expect(yml).toMatch(/origin\/main:\.github\/allowed_signers_tags/);
    expect(yml).not.toMatch(/origin\/main:\.github\/allowed_signers(?!_tags)/);
    expect(yml).toMatch(
      /verify-tag\.sh\s+"\$GITHUB_REF_NAME"\s+"\$RUNNER_TEMP\/allowed_signers[^"]*"\s+\S+/,
    );
  });

  it('REL-03: .github/allowed_signers_tags existe, não é vazio e só tem chaves sk-', () => {
    const file = `${root}.github/allowed_signers_tags`;
    expect(existsSync(file), 'arquivo ausente').toBe(true);
    const linhas = readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => l.trim() !== '');
    expect(linhas.length).toBeGreaterThan(0);
    for (const linha of linhas) {
      expect(linha, linha.slice(0, 60)).toMatch(
        /\ssk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com\s/,
      );
    }
  });
});

// Critérios REL-01 a REL-04: docs/runbooks/assinatura.md, etapa 7.
describe('scripts/ci/verify-tag.sh: comportamento já existente', () => {
  function gravaTagComAssinaturaFalsa(scene: Scene, nome: string): void {
    const alvo = git(scene, 'rev-parse', 'HEAD');
    const corpo = [
      `object ${alvo}`,
      'type commit',
      `tag ${nome}`,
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
      input: corpo,
      encoding: 'utf8',
    });
    if (r.status !== 0) throw new Error(`git mktag falhou: ${r.stderr}`);
    git(scene, 'update-ref', `refs/tags/${nome}`, r.stdout.trim());
  }

  it('REL-04: recusa tag leve', () => {
    const scene = makeScene();
    git(scene, 'tag', 'v1.0.0');

    const r = runScript(scene, 'v1.0.0', makeSigners(scene), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/leve|anotada/);
  });

  it('CA-006-05 (REL-04): recusa tag anotada sem assinatura', () => {
    const scene = makeScene();
    git(scene, 'tag', '-a', 'v1.0.0', '-m', 'sem assinatura');

    const r = runScript(scene, 'v1.0.0', makeSigners(scene), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain('não tem assinatura SSH');
  });

  it('REL-05: tag anotada sem assinatura com anotação de ~200 KB chega à mensagem própria, sem SIGPIPE', () => {
    const scene = makeScene();
    // Bem acima do buffer de pipe (64 KB): o leitor (sed/grep -q) fecha o pipe antes de o git terminar.
    const anotacao = `${'linha de anotação longa para encher o pipe\n'.repeat(5000)}`;
    const arquivo = join(scene.repo, 'anotacao.txt');
    writeFileSync(arquivo, anotacao);
    expect(anotacao.length).toBeGreaterThan(200_000);
    git(scene, 'tag', '-a', 'v1.0.0', '-F', arquivo);

    const r = runScript(scene, 'v1.0.0', makeSigners(scene), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain('não tem assinatura SSH');
  });

  it('CA-006-06 (REL-04): recusa quando o allowed_signers está ausente', () => {
    const scene = makeScene();
    gravaTagComAssinaturaFalsa(scene, 'v1.0.0');

    const r = runScript(scene, 'v1.0.0', join(scene.repo, 'nao-existe'), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain('allowed_signers ausente ou vazio');
  });

  it('CA-006-06 (REL-04): recusa quando o allowed_signers está vazio', () => {
    const scene = makeScene();
    gravaTagComAssinaturaFalsa(scene, 'v1.0.0');
    const vazio = join(scene.repo, 'vazio');
    writeFileSync(vazio, '');

    const r = runScript(scene, 'v1.0.0', vazio, 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain('allowed_signers ausente ou vazio');
  });

  it('CA-006-06: recusa assinatura que não confere, mesmo com o allowed_signers preenchido', () => {
    const scene = makeScene();
    gravaTagComAssinaturaFalsa(scene, 'v1.0.0');

    const r = runScript(scene, 'v1.0.0', makeSigners(scene), 'main');

    expect(r.status).toBe(1);
    expect(r.stderr).toContain(
      "assinatura da tag 'v1.0.0' inválida ou de chave fora do allowed_signers",
    );
  });
});
