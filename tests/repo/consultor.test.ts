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

function tools(): string[] {
  return (frontmatterField('tools') ?? '').split(',').map((t) => t.trim());
}

describe('agente consultor (M-028)', () => {
  it('INV: roda em opus, com o esforço declarado (campo omitido cai em medium)', () => {
    expect(frontmatterField('model')).toBe('opus');
    expect(frontmatterField('effort')).toBe('high');
  });

  it('INV: declara a lista de ferramentas (sem ela, herda todas)', () => {
    expect(frontmatterField('tools')).toBeDefined();
  });

  it('INV: só leitura — sem ferramenta que escreve, executa ou cria subagente', () => {
    for (const proibida of ['Edit', 'Write', 'NotebookEdit', 'Bash', 'Agent', 'Task']) {
      expect(tools(), `ferramenta proibida: ${proibida}`).not.toContain(proibida);
    }
  });

  it('INV: sem memória própria nem modo de permissão (a garantia vem de tools)', () => {
    expect(frontmatterField('memory')).toBeUndefined();
    expect(frontmatterField('permissionMode')).toBeUndefined();
  });
});
