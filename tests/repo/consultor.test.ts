import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const agentPath = `${root}.claude/agents/consultor.md`;

function frontmatterField(field: string): string | undefined {
  expect(existsSync(agentPath), '.claude/agents/consultor.md ausente').toBe(true);
  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(readFileSync(agentPath, 'utf8'))?.[1] ?? '';
  const line = frontmatter.split('\n').find((l) => l.startsWith(`${field}:`));
  return line?.slice(field.length + 1).trim();
}

describe('agente consultor (M-028)', () => {
  it('INV: roda em opus, com o esforço declarado (campo omitido cai em medium)', () => {
    expect(frontmatterField('model')).toBe('opus');
    expect(frontmatterField('effort')).toBe('high');
  });

  it('INV: só leitura — ferramentas exatamente na lista branca, em linha (sem ela, herda todas)', () => {
    expect(frontmatterField('tools')).toBe('Read, Grep, Glob, WebFetch, WebSearch');
  });

  it('INV: sem campo que amplie ou contorne a lista de ferramentas', () => {
    for (const campo of ['disallowedTools', 'mcpServers', 'hooks', 'memory', 'permissionMode']) {
      expect(frontmatterField(campo), `campo proibido: ${campo}`).toBeUndefined();
    }
  });
});
