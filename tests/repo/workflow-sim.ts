// Ensaio dos passos de um workflow sob um evento (spec 006, T11): avalia os `if:`, `env:` e
// `run-name` (o subconjunto de expressões que também é JavaScript) e roda os `run:` no bash, com
// `git`, `gh` e `node` falsos, que só anotam a chamada. Nada fala com o GitHub nem com o site.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { childrenOf, commands, entry, scalar, type Step } from './workflow-text';

export type EventName = 'workflow_run' | 'workflow_dispatch';

/** O que o GitHub entrega às expressões numa execução. */
export interface Context {
  readonly github: { readonly event_name: EventName; readonly event: object };
  readonly inputs?: object;
  readonly needs?: object;
}

export const TAG = 'v0.1.0-rc.1';
export const RUN_ID = 4242;
/** Resposta do `gh` falso: o que um redirecionamento do passo grava. */
export const GH_ANSWER = '{"jobs":[]}';

export const publication: Context = {
  github: {
    event_name: 'workflow_run',
    event: { workflow_run: { id: RUN_ID, head_branch: TAG, head_sha: 'a'.repeat(40) } },
  },
};

export function manual(operacao: string, version: string, needs: object = {}): Context {
  const inputs = { operacao, version };
  return { github: { event_name: 'workflow_dispatch', event: { inputs } }, inputs, needs };
}

const asText = (value: unknown) =>
  value === undefined || value === null ? '' : String(value as string | number | boolean);

const FUNCTIONS = {
  contains: (list: string | readonly string[], item: string) => list.includes(item),
  format: (template: string, ...values: unknown[]) =>
    template.replace(/\{(\d+)\}/g, (_, at: string) => asText(values[Number(at)])),
  toJSON: (value: unknown) => JSON.stringify(value),
};

/** Como no GitHub, propriedade de algo ausente vale vazio em vez de erro. */
function evaluate(expression: string, scope: object): unknown {
  const safe = expression.replace(
    /('[^']*')|\.(?=[A-Za-z_])/g,
    (_, literal: string | undefined) => literal ?? '?.',
  );
  return runInNewContext(safe, { ...scope }) as unknown;
}

const render = (template: string, context: object) =>
  template.replace(/\$\{\{(.*?)\}\}/g, (_, expression: string) =>
    asText(evaluate(expression, { ...FUNCTIONS, ...context })),
  );

/** Valor escalar do YAML numa linha, sem o marcador de bloco nem as aspas externas. */
function plain(value: readonly string[]): string {
  const joined = value.filter((line) => !/^[|>][+-]?\d?$/.test(line)).join(' ');
  const [, quote, body] = /^(['"])(.*)\1$/.exec(joined) ?? [];
  if (quote === undefined || body === undefined) return joined;
  return quote === "'" ? body.replaceAll("''", "'") : body;
}

/** Título da execução sob o contexto, aparado. */
export function runName(workflowLines: readonly string[], context: Context): string {
  return render(plain(entry(workflowLines, 'run-name', 0) ?? []), context).trim();
}

/**
 * Se o passo roda nesse evento, supondo os anteriores bem-sucedidos. O `if:` de passo só pode
 * depender de `github.event_name`: outra referência ou função de estado é erro.
 */
export function runsOn(step: Step, event: EventName): boolean {
  const value = entry(step.lines, 'if', 8);
  if (value === undefined) return true;
  const expression = plain(value).replace(/^\$\{\{\s*|\s*\}\}$/g, '');
  return Boolean(evaluate(expression, { github: { event_name: event } }));
}

function envOf(lines: readonly string[], indent: number): [string, string][] {
  const at = lines.indexOf(`${' '.repeat(indent)}env:`);
  if (at === -1) return [];
  const block = childrenOf(lines, at, indent);
  const head = new RegExp(`^ {${indent + 2}}([\\w-]+):`);
  return block.flatMap((line) => {
    const key = head.exec(line)?.[1];
    return key === undefined ? [] : [[key, scalar(block, key, indent + 2) ?? '']];
  });
}

const RECORD = `{
  printf '%s' "\${0##*/}"
  for arg in "$@"; do printf '\\037%s' "$arg"; done
  printf '\\n'
} >> "$CALL_LOG"
`;

const STUBS = {
  git: `${RECORD}exit "\${GIT_EXIT:-0}"\n`,
  gh: `${RECORD}printf '%s\\n' '${GH_ANSWER}'\nexit "\${GH_EXIT:-0}"\n`,
  node: `${RECORD}previous=
for arg in "$@"; do
  if [ "$previous" = --jobs ]; then
    content=
    if [ -f "$arg" ]; then IFS= read -r content < "$arg"; fi
    printf 'jobs-file\\037%s\\n' "$content" >> "$CALL_LOG"
  fi
  previous=$arg
done
if [ -n "\${NEEDS_JSON:-}" ]; then printf 'needs-json\\037%s\\n' "$NEEDS_JSON" >> "$CALL_LOG"; fi
exit "\${NODE_EXIT:-0}"
`,
};

export interface Run {
  /** Código do primeiro passo que falhou, ou 0. */
  readonly status: number | null;
  readonly stderr: string;
  /** Chamadas a `git`, `gh` e `node`, na ordem: o programa e os argumentos. */
  readonly calls: readonly (readonly string[])[];
  /** Conteúdo do arquivo que cada `--jobs` apontava. */
  readonly jobsFiles: readonly string[];
  /** `NEEDS_JSON` que cada chamada ao `node` recebeu. */
  readonly needsJson: readonly string[];
}

interface Request {
  readonly workflowLines: readonly string[];
  readonly jobLines: readonly string[];
  /** Passos a rodar; os sem `run:` e os que o `if:` pula ficam de fora. */
  readonly steps: readonly Step[];
  readonly context: Context;
  /** Código de saída de cada programa falso. */
  readonly exit?: { readonly git?: number; readonly gh?: number; readonly node?: number };
}

/** Roda os passos em sequência como o runner (`bash -e`) e para no primeiro que falha. */
export function runSteps({ workflowLines, jobLines, steps, context, exit = {} }: Request): Run {
  const dir = mkdtempSync(join(tmpdir(), 'workflow-sim-'));
  try {
    const bin = join(dir, 'bin');
    const workspace = join(dir, 'workspace');
    const temp = join(dir, 'temp');
    const log = join(dir, 'calls');
    for (const folder of [bin, workspace, temp]) mkdirSync(folder);
    for (const [name, body] of Object.entries(STUBS)) {
      writeFileSync(join(bin, name), `#!/bin/sh\n${body}`);
      chmodSync(join(bin, name), 0o755);
    }

    const scope = {
      ...context,
      github: {
        repository: 'axmbo/sudoku-pwa',
        token: 'token-de-teste',
        run_attempt: 1,
        ...context.github,
      },
      runner: { temp },
    };

    let status: number | null = 0;
    let stderr = '';
    for (const step of steps) {
      const script = commands(step);
      if (script.length === 0 || !runsOn(step, context.github.event_name)) continue;
      const declared = [...envOf(workflowLines, 0), ...envOf(jobLines, 4), ...envOf(step.lines, 8)];
      // Ambiente fechado: nada do processo de teste chega ao passo.
      const env = {
        ...Object.fromEntries(declared.map(([key, value]) => [key, render(value, scope)])),
        PATH: bin,
        CALL_LOG: log,
        RUNNER_TEMP: temp,
        GITHUB_WORKSPACE: workspace,
        GITHUB_OUTPUT: join(dir, 'output'),
        GITHUB_REPOSITORY: 'axmbo/sudoku-pwa',
        GITHUB_EVENT_NAME: context.github.event_name,
        GITHUB_REF: 'refs/heads/main',
        GIT_CONFIG_GLOBAL: '/dev/null',
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_EXIT: String(exit.git ?? 0),
        GH_EXIT: String(exit.gh ?? 0),
        NODE_EXIT: String(exit.node ?? 0),
      };
      const folded = entry(step.lines, 'run', 8)?.[0]?.startsWith('>');
      const result = spawnSync('/bin/bash', ['-e', '-c', script.join(folded ? ' ' : '\n')], {
        cwd: workspace,
        env,
        encoding: 'utf8',
        timeout: 10_000,
      });
      status = result.status;
      stderr += result.stderr;
      if (status !== 0) break;
    }

    const records = (existsSync(log) ? readFileSync(log, 'utf8') : '')
      .split('\n')
      .filter((line) => line !== '')
      .map((line) => line.split('\u001f').map((arg) => arg.replace(`${workspace}/`, '')));
    const values = (kind: string) =>
      records.filter(([name]) => name === kind).map(([, value = '']) => value);
    return {
      status,
      stderr,
      calls: records.filter(([name = '']) => name in STUBS),
      jobsFiles: values('jobs-file'),
      needsJson: values('needs-json'),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
