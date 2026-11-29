import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('../../scripts/ci/release-name.mjs', import.meta.url));
const REASON = 'não é de pré-versão';

const ACCEPTED = [
  'v0.1.0-rc.1',
  'v0.0.0-a',
  'v1.0.0-1',
  'v10.20.30-homolog',
  'v0.2.0-rc-1',
  'v1.2.3-alpha.0.x-Y.9',
];

const REJECTED = [
  // Versão final, o exemplo do CA.
  'v0.1.0',
  'v10.20.30',
  // Sem `v` ou com outro prefixo.
  '0.1.0-rc.1',
  'V0.1.0-rc.1',
  'refs/tags/v0.1.0-rc.1',
  // Zero à esquerda em cada um dos três números.
  'v01.1.0-rc.1',
  'v0.01.0-rc.1',
  'v0.1.00-rc.1',
  // Número de partes errado ou separador que não é ponto.
  'v0.1-rc.1',
  'v0.1.0.1-rc.1',
  'v0x1x0-rc.1',
  // Marca vazia ou com parte vazia.
  'v0.1.0-',
  'v0.1.0-.rc',
  'v0.1.0-rc.',
  'v0.1.0-rc..1',
  // Metadado, barra e caracteres fora do conjunto.
  'v0.1.0+build.1',
  'v0.1.0-rc.1+build.1',
  'v0.1.0-rc/1',
  'v0.1.0-rc_1',
  'v0.1.0-versão',
  'v0.1.0-rc.1<b>',
  // Espaço e quebra de linha.
  ' v0.1.0-rc.1',
  'v0.1.0-rc.1 ',
  'v0.1.0-rc.1\n',
  '\nv0.1.0-rc.1',
  'v0.1.0\nv0.1.0-rc.1',
  '',
];

async function isPrereleaseName(name: string): Promise<boolean> {
  // Importação dentro do caso: sem o módulo, cada linha da tabela falha sozinha.
  const releaseName = await import('../../scripts/ci/release-name.mjs');
  return releaseName.isPrereleaseName(name);
}

function runCommand(name: string) {
  return spawnSync(process.execPath, [script, name], { encoding: 'utf8', timeout: 10_000 });
}

describe('nome de pré-versão', () => {
  it.each(ACCEPTED)('CA-006-27: aceita %j', async (name) => {
    expect(await isPrereleaseName(name)).toBe(true);
  });

  it.each(REJECTED)('CA-006-27: recusa %j', async (name) => {
    expect(await isPrereleaseName(name)).toBe(false);
  });

  it.each(ACCEPTED)('CA-006-27: o comando sai 0 com %j', (name) => {
    const result = runCommand(name);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).not.toContain(REASON);
  });

  it.each([
    'v0.1.0',
    '0.1.0-rc.1',
    'v01.1.0-rc.1',
    'v0.1.0-',
    'v0.1.0-rc.1+build.1',
    'v0.1.0-rc/1',
  ])('CA-006-27: o comando sai 1 com %j, informando o nome e o motivo', (name) => {
    const result = runCommand(name);
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain(REASON);
    expect(result.stderr).toContain(name);
  });

  it('CA-006-27: o comando recusa nome aceito seguido de quebra de linha', () => {
    const result = runCommand('v0.1.0-rc.1\n');
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain(REASON);
    expect(result.stderr).toContain('v0.1.0-rc.1');
  });
});
