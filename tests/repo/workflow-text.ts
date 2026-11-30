// Leitura dos workflows como texto, sem dependência nova (spec 006, T09 e T10). Supõe a indentação
// de 2 espaços que o prettier impõe ao YAML.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const workflows = `${root}.github/workflows/`;

export interface Step {
  /** Linhas do passo, com o `- ` trocado por espaços: as chaves ficam na coluna 8. */
  readonly lines: readonly string[];
}

export type Jobs = ReadonlyMap<string, string[]>;

export function read(path: string): string {
  expect(existsSync(path), `arquivo ausente: ${path}`).toBe(true);
  return readFileSync(path, 'utf8');
}

/** Sem linhas vazias, linhas de comentário e comentários no fim da linha (os sem aspas). */
export function significant(text: string): string[] {
  return text
    .split('\n')
    .filter((line) => !/^\s*(#|$)/.test(line))
    .map((line) => line.replace(/\s+#[^'"]*$/, '').trimEnd());
}

const indentOf = (line: string) => line.length - line.trimStart().length;

/** Linhas seguintes à de índice `at` com indentação maior que `indent`. */
export function childrenOf(lines: readonly string[], at: number, indent: number): string[] {
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => indentOf(line) <= indent);
  return end === -1 ? rest : rest.slice(0, end);
}

/** Valor da chave na coluna `indent`: o texto na própria linha e as linhas filhas, aparadas. */
export function entry(lines: readonly string[], key: string, indent: number): string[] | undefined {
  const head = new RegExp(`^ {${indent}}${key}:(?:\\s+(.*))?$`);
  const at = lines.findIndex((line) => head.test(line));
  if (at === -1) return undefined;
  const inline = head.exec(lines[at] ?? '')?.[1];
  const children = childrenOf(lines, at, indent).map((line) => line.trim());
  return inline === undefined ? children : [inline, ...children];
}

const unquote = (value: string) => value.replace(/^(['"])(.*)\1$/, '$2');

export function scalar(lines: readonly string[], key: string, indent: number): string | undefined {
  const value = entry(lines, key, indent);
  return value === undefined ? undefined : unquote(value.join(' '));
}

/** Valor de `key` no bloco `block:` que está na coluna `indent`. */
export function nested(
  lines: readonly string[],
  block: string,
  indent: number,
  key: string,
): string | undefined {
  const at = lines.indexOf(`${' '.repeat(indent)}${block}:`);
  return at === -1 ? undefined : scalar(childrenOf(lines, at, indent), key, indent + 2);
}

export function workflow(file: string) {
  const text = read(`${workflows}${file}`);
  const lines = significant(text);
  const at = lines.indexOf('jobs:');
  expect(at, `${file} sem \`jobs:\``).toBeGreaterThanOrEqual(0);
  const body = childrenOf(lines, at, 0);
  const jobs = new Map<string, string[]>();
  body.forEach((line, i) => {
    const id = /^ {2}([\w-]+):$/.exec(line)?.[1];
    if (id !== undefined) jobs.set(id, childrenOf(body, i, 2));
  });
  return { text, lines, jobs };
}

export function job(jobs: Jobs, id: string): string[] {
  const lines = jobs.get(id);
  expect(lines, `job ausente no workflow: ${id}`).toBeDefined();
  return lines ?? [];
}

export function stepsOf(jobLines: readonly string[]): Step[] {
  const at = jobLines.indexOf('    steps:');
  if (at === -1) return [];
  const steps: string[][] = [];
  for (const line of childrenOf(jobLines, at, 4)) {
    if (line.startsWith('      - ')) steps.push([`        ${line.slice(8)}`]);
    else steps.at(-1)?.push(line);
  }
  return steps.map((lines) => ({ lines }));
}

/** Comandos do `run:` do passo, um por linha; vazio se o passo não tem `run:`. */
export function commands(step: Step): string[] {
  const value = entry(step.lines, 'run', 8) ?? [];
  return value.filter((line) => !/^[|>][+-]?\d?$/.test(line));
}

export const uses = (step: Step) => scalar(step.lines, 'uses', 8) ?? '';
export const isAction = (name: string) => (step: Step) => uses(step).startsWith(`${name}@`);

/** Chave de um bloco do passo (`with` ou `env`). */
export const inside = (step: Step, block: 'with' | 'env', key: string) =>
  nested(step.lines, block, 8, key);

/** Dependências do job, em qualquer das três formas de `needs:`. */
export function needsOf(jobLines: readonly string[]): string[] {
  const value = entry(jobLines, 'needs', 4) ?? [];
  return value.join(' ').match(/[\w][\w-]*/g) ?? [];
}

/** Permissões de escrita pedidas nas linhas, ordenadas. */
export function writesOf(lines: readonly string[]): string[] {
  return (
    lines
      .join('\n')
      .match(/[\w-]+["']?\s*:\s*["']?write\b/g)
      ?.sort() ?? []
  );
}

/** Conteúdo bruto de cada `run:`, com os comentários: o GitHub expande expressões neles também. */
export function rawRunBlocks(text: string): string[] {
  const lines = text.split('\n');
  return lines.flatMap((line, at) => {
    const head = /^(\s*(?:- )?)run:(.*)$/.exec(line);
    if (!head) return [];
    const column = head[1]?.length ?? 0;
    const rest = lines.slice(at + 1);
    const end = rest.findIndex((next) => next.trim() !== '' && indentOf(next) <= column);
    return [[head[2] ?? '', ...(end === -1 ? rest : rest.slice(0, end))].join('\n')];
  });
}

/** Valores de todos os `uses:`, de passo ou de job. */
export const usedActions = (lines: readonly string[]) =>
  lines.flatMap((line) => /^\s*(?:- )?uses:\s*(.+)$/.exec(line)?.[1] ?? []);

export const PINNED_ACTION = /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/;

/** Expressão de contexto controlável por quem envia a tag, proibida dentro de `run:`. */
export const EXPRESSION_IN_RUN = /\$\{\{[^}]*\b(github|inputs|env|needs|steps)\b/;

/** Scripts de `scripts/ci/` que são Node ou o chamam. */
export function nodeScripts(): string[] {
  return readdirSync(`${root}scripts/ci/`).filter(
    (file) => /\.[cm]?[jt]s$/.test(file) || /\bnode\b/.test(read(`${root}scripts/ci/${file}`)),
  );
}

/**
 * Exige, em cada job que roda Node, o `setup-node` do `.nvmrc` antes do primeiro comando. Em Node
 * antigo, o comando guardado por `import.meta.main` sairia 0 sem conferir nada. Devolve os ids dos
 * jobs que rodam Node.
 */
export function expectNvmrcBeforeNode(jobs: Jobs, scripts: readonly string[]): string[] {
  expect(existsSync(`${root}.nvmrc`)).toBe(true);
  const runsNode = (step: Step) =>
    commands(step).some(
      (command) =>
        /(^|[\s;&|(])(node|npm|npx)(\s|$)/.test(command) ||
        scripts.some((file) => command.includes(`scripts/ci/${file}`)),
    );

  const withNode = [...jobs].filter(([, lines]) => stepsOf(lines).some(runsNode));
  for (const [id, lines] of withNode) {
    const steps = stepsOf(lines);
    const installed = steps.findIndex(isAction('actions/setup-node'));
    expect(installed, `${id}: sem actions/setup-node`).toBeGreaterThanOrEqual(0);
    expect(installed, `${id}: setup-node depois de comando Node`).toBeLessThan(
      steps.findIndex(runsNode),
    );
    for (const setup of steps.filter(isAction('actions/setup-node'))) {
      expect(uses(setup), id).toMatch(/@[0-9a-f]{40}$/);
      expect(inside(setup, 'with', 'node-version-file'), id).toBe('.nvmrc');
      expect(setup.lines.join('\n'), id).not.toMatch(/\bnode-version["']?\s*:/);
      expect(entry(setup.lines, 'if', 8), id).toBeUndefined();
    }
  }
  return withNode.map(([id]) => id);
}
