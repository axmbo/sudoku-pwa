// Teste estático do `pages.yml` (spec 006, T10 e T11): publicação a partir da main (`workflow_run`)
// e operações manuais (`workflow_dispatch`, job `settle`), sem dependência nova. A leitura do YAML
// está em `workflow-text.ts`; o ensaio dos passos sob cada evento, em `workflow-sim.ts`.
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  childrenOf,
  commands,
  entry,
  EXPRESSION_IN_RUN,
  expectNvmrcBeforeNode,
  inside,
  isAction,
  job,
  needsOf,
  nested,
  nodeScripts,
  PINNED_ACTION,
  rawRunBlocks,
  scalar,
  type Step,
  stepsOf,
  usedActions,
  workflow,
  writesOf,
} from './workflow-text';
import {
  type Context,
  GH_ANSWER,
  manual,
  publication,
  RUN_ID,
  runName,
  runSteps,
  runsOn,
  TAG,
} from './workflow-sim';

const pages = () => workflow('pages.yml');

/** Permissões de cada job do workflow (plano, tabela dos jobs). */
const PERMISSIONS = {
  check: ['actions: read', 'contents: read'],
  prepare: ['actions: read', 'attestations: read', 'contents: read'],
  deploy: ['contents: write', 'id-token: write', 'pages: write'],
  rollback: ['attestations: read', 'contents: read', 'id-token: write', 'pages: write'],
  settle: ['contents: read'],
  report: ['actions: read', 'contents: read'],
};
const CREATED = Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[];
const STATUS_FUNCTION = /\b(always|failure|cancelled)\s*\(/;
const TOKEN = /(?:"[^"]*"|[^\s"])+/g;

const bare = (expression: string) => expression.replace(/^\$\{\{\s*|\s*\}\}$/g, '');

/** Expressão do `if:` do job, sem `${{ }}`, com as linhas de um bloco `>-` juntas. */
function condition(jobLines: readonly string[]): string | undefined {
  const value = entry(jobLines, 'if', 4)?.filter((line) => !/^[|>][+-]?\d?$/.test(line));
  return value === undefined ? undefined : bare(value.join(' ').replace(/^"(.*)"$/, '$1'));
}

/** Avalia a expressão do GitHub (o subconjunto que também é JavaScript) sobre um estado. */
function holds(expression: string, needs: object): boolean {
  return Boolean(
    runInNewContext(expression, {
      needs,
      always: () => true,
      contains: (list: string | readonly string[], item: string) => list.includes(item),
      fromJSON: (json: string) => JSON.parse(json) as unknown,
    }),
  );
}

interface Command {
  readonly step: Step;
  /** Posição entre todos os comandos do job. */
  readonly order: number;
  readonly text: string;
}

/** Comandos do passo como o shell os recebe: bloco `>` e continuação com `\` viram uma linha. */
function shellLines(step: Step): string[] {
  const lines = commands(step);
  if (entry(step.lines, 'run', 8)?.[0]?.startsWith('>')) return [lines.join(' ')];
  const joined: string[] = [];
  for (const line of lines) {
    const last = joined.at(-1);
    if (last?.endsWith('\\')) joined[joined.length - 1] = `${last.slice(0, -1).trimEnd()} ${line}`;
    else joined.push(line);
  }
  return joined;
}

const commandsOf = (jobLines: readonly string[]): Command[] =>
  stepsOf(jobLines)
    .flatMap((step) => shellLines(step).map((text) => ({ step, text })))
    .map((command, order) => ({ ...command, order }));

type Guard = (step: Step, label: string) => void;

/** O passo roda nos dois eventos: sem `if:`. */
const unconditional: Guard = (step, label) => {
  expect(entry(step.lines, 'if', 8), `passo condicional: ${label}`).toBeUndefined();
};

/** O passo pode se restringir ao evento, desde que rode na publicação (`workflow_run`). */
const onPublication: Guard = (step, label) => {
  expect(runsOn(step, 'workflow_run'), `passo fora da publicação: ${label}`).toBe(true);
};

/** O único comando do job que casa o padrão, num passo sem `if:` (ou aceito pela guarda). */
function command(
  jobLines: readonly string[],
  pattern: RegExp,
  guard: Guard = unconditional,
): Command {
  const found = commandsOf(jobLines).filter(({ text }) => pattern.test(text));
  expect(
    found.map(({ text }) => text),
    `um comando ${String(pattern)}`,
  ).toHaveLength(1);
  const only = found[0] as Command;
  guard(only.step, only.text);
  return only;
}

/** Posição do passo entre os passos do job. */
const stepIndex = (jobLines: readonly string[], step: Step) =>
  stepsOf(jobLines).findIndex((other) => other.lines.join('\n') === step.lines.join('\n'));

/** O único passo do job que usa a action, sem `if:` (ou aceito pela guarda). */
function action(jobLines: readonly string[], name: string, guard: Guard = unconditional): Step {
  const found = stepsOf(jobLines).filter(isAction(name));
  expect(found, `um passo ${name}`).toHaveLength(1);
  const only = found[0] as Step;
  guard(only, name);
  return only;
}

/** Valor da variável que o passo recebe por `env`: do passo, do job ou do workflow. */
function envValue(jobLines: readonly string[], step: Step, name: string): string | undefined {
  return (
    inside(step, 'env', name) ??
    nested(jobLines, 'env', 4, name) ??
    nested(pages().lines, 'env', 0, name)
  );
}

/** Exige que a variável venha, por `env`, exatamente da expressão dada. */
function expectEnv(jobLines: readonly string[], step: Step, name: string, expression: string) {
  const value = envValue(jobLines, step, name);
  expect(bare(value ?? ''), `env ${name}`).toBe(expression);
}

/** Exige que o argumento seja `"$VAR"`, com `VAR` vinda da expressão. */
function expectFrom(jobLines: readonly string[], step: Step, raw: string, expression: string) {
  const name = /^"\$\{?(\w+)\}?"$/.exec(raw)?.[1];
  expect(name, `argumento deve ser uma variável entre aspas: ${raw}`).toBeDefined();
  expectEnv(jobLines, step, name ?? '', expression);
}

function expectToken(jobLines: readonly string[], step: Step, value: string | undefined) {
  expect(bare(value ?? ''), 'token do próprio GitHub').toMatch(
    /^(github\.token|secrets\.GITHUB_TOKEN)$/,
  );
}

const expectGhToken = (jobLines: readonly string[], step: Step) =>
  expectToken(
    jobLines,
    step,
    envValue(jobLines, step, 'GH_TOKEN') ?? envValue(jobLines, step, 'GITHUB_TOKEN'),
  );

/** Caminho comparável: sem aspas, com as variáveis de `env` expandidas. */
function path(jobLines: readonly string[], step: Step, raw: string | undefined): string {
  const expand = (value: string, depth: number): string =>
    value
      .replaceAll('"', '')
      .replace(/\$\{\{\s*runner\.temp\s*\}\}/g, '$RUNNER_TEMP')
      .replace(/\$\{\{\s*github\.workspace\s*\}\}/g, '$GITHUB_WORKSPACE')
      .replace(/\$\{?(\w+)\}?/g, (_, name: string) => {
        const known = depth > 0 ? envValue(jobLines, step, name) : undefined;
        return known === undefined ? `$${name}` : expand(known, depth - 1);
      });
  return expand(raw ?? '', 2)
    .replace(/^(\$GITHUB_WORKSPACE\/|\.\/)+/, '')
    .replace(/\/+$/, '');
}

/** Opções de `<head> --a v ...`; reprova argumento solto e operador de shell. */
function optionsOf(text: string, head: string): Map<string, string> {
  expect(text.startsWith(`${head} `), `comando esperado "${head} ...": ${text}`).toBe(true);
  const tokens: string[] = text.slice(head.length).match(TOKEN) ?? [];
  const found = new Map<string, string>();
  for (let at = 0; at < tokens.length; at += 1) {
    const [, name, joined] = /^(--[\w-]+)(?:=(.+))?$/.exec(tokens[at] ?? '') ?? [];
    expect(name, `argumento inesperado em: ${text}`).toBeDefined();
    const value = joined ?? tokens[(at += 1)] ?? '';
    expect(value, `opção ${name} sem valor em: ${text}`).not.toBe('');
    expect(value.replace(/"[^"]*"/g, ''), `operador de shell em: ${text}`).not.toMatch(
      /^--|[|&;<>]/,
    );
    found.set(name ?? '', value);
  }
  return found;
}

const APPLY = 'node scripts/ci/pages-apply.mjs';

function applyCall(jobLines: readonly string[], phase: 'prepare' | 'confirm' | 'settle') {
  const call = command(jobLines, new RegExp(`scripts/ci/pages-apply\\.mjs ${phase}\\b`));
  return { ...call, options: optionsOf(call.text, `${APPLY} ${phase}`) };
}

const mentions = (step: Step, script: string) =>
  commands(step).some((line) => line.includes(`scripts/ci/${script}`));

/** O único passo do job que chama o script, sem `if:`; a diferença entre os eventos fica no shell. */
function scriptStep(jobLines: readonly string[], script: string): Step {
  const found = stepsOf(jobLines).filter((step) => mentions(step, script));
  expect(found, `um passo que chama ${script}`).toHaveLength(1);
  const only = found[0] as Step;
  unconditional(only, script);
  return only;
}

/** Ensaia passos de um job do `pages.yml` sob o contexto. */
function simulate(
  id: string,
  context: Context,
  steps?: readonly Step[],
  exit?: Parameters<typeof runSteps>[0]['exit'],
) {
  const { lines, jobs } = pages();
  const jobLines = job(jobs, id);
  return runSteps({
    workflowLines: lines,
    jobLines,
    steps: steps ?? stepsOf(jobLines),
    context,
    ...(exit && { exit }),
  });
}

const callsTo = (calls: readonly (readonly string[])[], program: string) =>
  calls.filter(([name]) => name === program);

/** Opções `--nome valor` de uma chamada ensaiada; argumento vazio continua sendo argumento. */
function argsOf(call: readonly string[] | undefined, head: readonly string[]) {
  expect(call?.slice(0, head.length), 'chamada ensaiada').toEqual(head);
  const rest = call?.slice(head.length) ?? [];
  expect(rest.length % 2, `opções sem par: ${JSON.stringify(rest)}`).toBe(0);
  return Object.fromEntries(
    rest.flatMap((arg, at) => (at % 2 === 0 ? [[arg, rest[at + 1] ?? '']] : [])),
  );
}

/** Versão digitada no disparo manual, com o que o shell interpretaria se não viesse por `env`. */
const TYPED = 'v9 $(git push) ; "x" *';

interface JobResult {
  readonly result: string;
  readonly outputs: object;
}

/** `needs` como o job o recebe: só as dependências diretas. */
function needsFor(id: string, results: Record<string, JobResult>) {
  const needed = needsOf(job(pages().jobs, id));
  expect(needed, `dependências de ${id}`).toEqual(expect.arrayContaining(Object.keys(results)));
  return Object.fromEntries(
    needed.map((name) => [name, results[name] ?? { result: 'skipped', outputs: {} }]),
  );
}

/** Cada saída do job vem do passo que roda o script que a grava. */
function expectOutputs(jobLines: readonly string[], step: Step, names: readonly string[]) {
  const id = scalar(step.lines, 'id', 8);
  expect(id, 'passo sem `id`, cujas saídas o job expõe').toBeDefined();
  for (const name of names) {
    expect(bare(nested(jobLines, 'outputs', 4, name) ?? ''), `saída ${name} do job`).toBe(
      `steps.${id}.outputs.${name}`,
    );
  }
}

function expectFullHistory(jobLines: readonly string[]) {
  expect(inside(action(jobLines, 'actions/checkout'), 'with', 'fetch-depth')).toBe('0');
}

/** Artefato baixado da execução da tag que disparou o workflow. */
function expectFromOriginRun(jobLines: readonly string[], download: Step) {
  expect(bare(inside(download, 'with', 'run-id') ?? '')).toBe('github.event.workflow_run.id');
  expectToken(jobLines, download, inside(download, 'with', 'github-token'));
  expect(inside(download, 'with', 'path'), 'pasta do artefato baixado').toBeDefined();
}

/** Nome do artefato do Pages enviado e publicado pelo job; os dois têm de coincidir. */
function pagesArtifact(jobLines: readonly string[]) {
  const upload = action(jobLines, 'actions/upload-pages-artifact');
  return { upload, name: inside(upload, 'with', 'name') ?? 'github-pages' };
}

describe('pages.yml: publicação a partir da main (estático)', () => {
  it('CA-006-01, 02: o fim de toda execução da release dispara a publicação, com qualquer conclusão', () => {
    const { lines, jobs } = pages();
    expect(lines).toContain('name: homologação');
    expect(workflow('release.yml').lines).toContain('name: release');

    const triggers = childrenOf(lines, lines.indexOf('on:'), 0);
    expect(lines, 'bloco `on:`').toContain('on:');
    const at = triggers.indexOf('  workflow_run:');
    expect(at, 'gatilho workflow_run').toBeGreaterThanOrEqual(0);
    const run = childrenOf(triggers, at, 2);
    const keys = run.flatMap((line) => /^ {4}([\w-]+):/.exec(line)?.[1] ?? []);
    // Sem `branches`: a execução de origem é a de uma tag.
    expect(keys.sort()).toEqual(['types', 'workflows']);
    const list = (key: string) => scalar(run, key, 4)?.match(/[\w-]+/g);
    expect(list('workflows')).toEqual(['release']);
    expect(list('types')).toEqual(['completed']);

    // Recusa e falha da tag também chegam ao relatório.
    const check = job(jobs, 'check');
    expect(entry(check, 'if', 4)).toBeUndefined();
    expect(entry(check, 'needs', 4)).toBeUndefined();
    expect(lines.join('\n')).not.toMatch(/\bworkflow_run(\.|\[\s*['"])conclusion\b/);
  });

  it('CA-006-04: nada além do fim da release e do disparo manual (T11) dispara o pages.yml', () => {
    const { lines } = pages();
    expect(lines, 'bloco `on:`').toContain('on:');
    const triggers = childrenOf(lines, lines.indexOf('on:'), 0).flatMap(
      (line) => /^ {2}(?! )(.+?):?(?:\s.*)?$/.exec(line)?.[1]?.replace(/:$/, '') ?? [],
    );
    expect(triggers).toContain('workflow_run');
    for (const trigger of triggers) {
      expect(['workflow_run', 'workflow_dispatch']).toContain(trigger);
    }
  });

  it('CA-006-11, 21: uma só fila no workflow, sem cancelar nem descartar pedido, e sem reuso', () => {
    const { lines, jobs } = pages();
    expect([...jobs.keys()]).toEqual(expect.arrayContaining([...CREATED]));

    expect(entry(lines, 'concurrency', 0)?.sort()).toEqual([
      'cancel-in-progress: false',
      'group: pages',
      'queue: max',
    ]);
    for (const [id, body] of jobs) {
      expect(entry(body, 'concurrency', 4), `${id}: fila própria`).toBeUndefined();
      expect(entry(body, 'uses', 4), `${id}: chama workflow reutilizável`).toBeUndefined();
    }
    expect(lines.join('\n')).not.toContain('workflow_call');
  });

  it('CA-006-05, 09, 10, 11: check, prepare e deploy em cadeia, sem tolerar falha', () => {
    const { lines, jobs } = pages();
    const check = job(jobs, 'check');
    const prepare = job(jobs, 'prepare');
    const deploy = job(jobs, 'deploy');

    expect(needsOf(prepare)).toContain('check');
    expect(needsOf(deploy)).toContain('prepare');
    for (const [id, body] of Object.entries({ check, prepare, deploy })) {
      const yml = body.join('\n');
      expect(yml, id).not.toMatch(STATUS_FUNCTION);
      expect(yml, id).not.toContain('continue-on-error');
    }
    expect(lines.join('\n')).not.toMatch(/\bset \+[a-z]*e|^\s*shell\s*:/m);
    expect(entry(prepare, 'if', 4)).toBeUndefined();

    const when = condition(deploy);
    expect(when, 'deploy sem `if:`').toBeDefined();
    const decisions = ['apply', 'unchanged', 'refused', ''];
    const ran = decisions.filter((decision) =>
      holds(when ?? '', {
        check: { result: 'success', outputs: { operation: 'publish' } },
        prepare: { result: 'success', outputs: { decision } },
      }),
    );
    expect(ran).toEqual(['apply']);
  });

  it('CA-006-04, 29: cada job pede só o da tabela do plano; github-pages só em deploy e rollback', () => {
    const { lines, jobs } = pages();

    expect(entry(lines, 'permissions', 0)).toEqual(['contents: read']);
    for (const id of CREATED) {
      expect(entry(job(jobs, id), 'permissions', 4)?.sort(), id).toEqual(PERMISSIONS[id]);
    }
    expect(lines.join('\n')).not.toContain('write-all');
    expect(writesOf(lines)).toEqual(
      [...PERMISSIONS.deploy, ...PERMISSIONS.rollback].filter((p) => p.endsWith('write')).sort(),
    );

    for (const [id, body] of jobs) {
      const value = entry(body, 'environment', 4);
      const name = value?.find((line) => line.startsWith('name:'))?.slice(5) ?? value?.[0];
      const expected = id === 'deploy' || id === 'rollback' ? 'github-pages' : undefined;
      expect(name?.trim(), `environment de ${id}`).toBe(expected);
    }
  });

  it('CA-006-04, 06, 11: todo job usa o commit da própria execução, sem instalar nada nem usar cache', () => {
    const { lines, jobs } = pages();
    expect([...jobs.keys()]).toEqual(expect.arrayContaining([...CREATED]));

    for (const [id, body] of jobs) {
      const steps = stepsOf(body);
      const checkouts = steps.filter(isAction('actions/checkout'));
      expect(checkouts, `${id}: um checkout`).toHaveLength(1);
      const checkout = checkouts[0] as Step;
      expect(entry(checkout.lines, 'if', 8), id).toBeUndefined();
      expect(checkout.lines.join('\n'), id).not.toMatch(
        /\b(ref|repository|sparse-checkout)["']?\s*:/,
      );
      const firstRun = steps.findIndex((step) => commands(step).length > 0);
      expect(steps.indexOf(checkout), `${id}: checkout antes dos comandos`).toBeLessThan(firstRun);

      for (const { text } of commandsOf(body)) {
        expect(text, id).not.toMatch(/\b(npm|pnpm|yarn)\s+(ci|install|i|add|exec|dlx)\b|\bnpx\b/);
        expect(text, id).not.toMatch(
          /\bgit\s+(checkout|switch|reset|pull|merge|rebase|restore|worktree)\b/,
        );
      }
    }
    const yml = lines.join('\n');
    expect(yml).not.toContain('actions/cache');
    expect(yml).not.toMatch(/^\s*(- )?cache(-dependency-path)?\s*:/m);
    expect(yml).not.toMatch(/package-manager-cache["']?\s*:\s*["']?true/);
  });

  it('CA-006-04, 06: nada de evento ou de saída entra no texto de run:, e actions vão por SHA', () => {
    const { text, lines } = pages();
    const runs = rawRunBlocks(text);
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) expect(run).not.toMatch(EXPRESSION_IN_RUN);

    const used = usedActions(lines);
    expect(used.length).toBeGreaterThan(0);
    for (const value of used) expect(value).toMatch(PINNED_ACTION);
  });

  it('CA-006-04, 11: nenhum passo executa arquivo do artefato nem o grava sobre o checkout', () => {
    const { lines, jobs } = pages();
    const downloads = [...jobs].flatMap(([id, body]) =>
      stepsOf(body)
        .filter(isAction('actions/download-artifact'))
        .map((step) => ({ id, body, step })),
    );
    expect(downloads.length).toBeGreaterThan(0);
    for (const { id, body, step } of downloads) {
      expect(inside(step, 'with', 'name'), `${id}: download sem nome`).toBeDefined();
      const target = path(body, step, inside(step, 'with', 'path'));
      // Sem `path` próprio, um artefato poderia substituir os scripts do checkout.
      expect(target, `${id}: pasta do download`).not.toMatch(
        /^$|^\.$|^\$GITHUB_WORKSPACE$|^(scripts|\.github)(\/|$)|\.\./,
      );
    }
    expect(lines.join('\n')).not.toMatch(/\bworking-directory["']?\s*:/);

    const segments = [...jobs.values()]
      .flatMap(commandsOf)
      .flatMap(({ text }) => text.split(/&&|\|\||;|\||\$\(|`/));
    expect(segments.length).toBeGreaterThan(0);
    for (const segment of segments) {
      const program = segment
        .trim()
        .replace(
          /^(?:(?:(?:if|then|elif|else|do|while|until|time|!)(?=\s)|[({]|\w+\+?=(?:"[^"]*"|'[^']*'|[^\s"'$()][^\s"'()]*)?(?=\s|$))\s*)+/,
          '',
        );
      const [head = '', first = ''] = program.match(TOKEN) ?? [];
      expect(head, `programa vindo de caminho ou variável: ${segment}`).not.toMatch(
        /\/|^["']?[$~]|^(\.|source|eval|exec|xargs|chmod)$/,
      );
      if (/^(node|bash|sh|zsh|dash|python3?|perl|ruby|deno|bun)$/.test(head)) {
        expect(first, `interpretador fora de scripts/ci: ${segment}`).toMatch(
          /^"?(\$\{?GITHUB_WORKSPACE\}?\/)?scripts\/ci\/[\w.-]+"?$/,
        );
      }
    }
  });

  it('CA-006-06, 07, 08, 10: check busca a tag anotada original, tolerando que ela não exista', () => {
    const check = job(pages().jobs, 'check');
    expectFullHistory(check);

    const fetch = command(check, /\bgit fetch\b/, onPublication);
    const refspec = /\sorigin "(\+?)refs\/tags\/\$\{?(\w+)\}?:refs\/tags\/\$\{?\2\}?"/;
    const [, plus, name = ''] = refspec.exec(fetch.text) ?? [];
    expect(name, `refspec da tag em: ${fetch.text}`).not.toBe('');
    expect(plus === '+' || /\s(--force|-f)\s/.test(fetch.text), 'sobrescreve a tag local').toBe(
      true,
    );
    expectEnv(check, fetch.step, name, 'github.event.workflow_run.head_branch');
    // A tag inexistente é recusada pelo script, com motivo; o passo não pode derrubar o job.
    expect(fetch.text).toMatch(/^if |\|\|\s*(echo|true|printf|:)(\s|$)/);

    const verify = commandsOf(check).find(({ step }) => mentions(step, 'check-request.mjs'));
    expect(verify, 'chamada ao check-request.mjs').toBeDefined();
    expect(fetch.order).toBeLessThan(verify?.order ?? -1);

    // Na publicação a busca acontece de fato, e a falha dela não impede a conferência.
    const run = simulate('check', publication, undefined, { git: 1 });
    expect(run.status, run.stderr).toBe(0);
    const fetches = callsTo(run.calls, 'git');
    expect(fetches).toHaveLength(1);
    expect(fetches[0]).toContain(`refs/tags/${TAG}:refs/tags/${TAG}`);
    expect(callsTo(run.calls, 'node')).toHaveLength(1);
  });

  it('CA-006-06, 10: check entrega ao check-request.mjs os jobs da última tentativa, e nenhuma lista de chaves', () => {
    const { lines, jobs } = pages();
    const check = job(jobs, 'check');

    const list = command(check, /\bgh api\b/, onPublication);
    expect(list.text).toMatch(/^gh api /);
    expect(list.text).not.toMatch(/\|\||&&|;|\||\s(--jq|-q|--paginate)\b/);
    const url =
      /repos\/(?:\$\{?GITHUB_REPOSITORY\}?|\{owner\}\/\{repo\})\/actions\/runs\/\$\{?(\w+)\}?\/jobs\?([^"\s]*)/;
    const [, run = '', query = ''] = url.exec(list.text) ?? [];
    expect(run, `lista de jobs da execução de origem em: ${list.text}`).not.toBe('');
    // Explícito: com todas as tentativas, um sucesso antigo encobriria uma falha nova (nit 6; D-04).
    expect(query.split('&')).toContain('filter=latest');
    expect(query).not.toContain('filter=all');
    expectEnv(check, list.step, run, 'github.event.workflow_run.id');
    expectGhToken(check, list.step);

    const verify = scriptStep(check, 'check-request.mjs');
    const saved = /\s>\s*((?:"[^"]*"|[^\s"])+)$/.exec(list.text)?.[1];
    expect(saved, 'arquivo da lista de jobs').toBeDefined();

    // Na publicação: uma chamada, só com `--jobs`, apontando para a lista recém-pedida.
    const done = simulate('check', publication);
    expect(done.status, done.stderr).toBe(0);
    expect(callsTo(done.calls, 'gh')).toHaveLength(1);
    expect(callsTo(done.calls, 'gh')[0]?.join(' ')).toContain(`/actions/runs/${RUN_ID}/jobs?`);
    expect(callsTo(done.calls, 'node')).toEqual([
      ['node', 'scripts/ci/check-request.mjs', '--jobs', expect.any(String)],
    ]);
    expect(done.jobsFiles).toEqual([GH_ANSWER]);
    const programs = done.calls.map(([name]) => name);
    expect(programs.indexOf('gh')).toBeLessThan(programs.indexOf('node'));
    // A recusa do script e a falha da lista derrubam o job.
    expect(simulate('check', publication, undefined, { node: 3 }).status).toBe(3);
    const unlisted = simulate('check', publication, undefined, { gh: 1 });
    expect(unlisted.status).toBe(1);
    expect(callsTo(unlisted.calls, 'node')).toEqual([]);

    // O script lê a lista da origin/main; o YAML não passa nem prepara outra.
    expect(lines.join('\n')).not.toContain('allowed_signers');
    expectOutputs(check, verify, ['operation', 'version', 'commit', 'stage', 'reason', 'detail']);
  });

  it('CA-006-01, 06, 08, 10: prepare monta o artefato site da execução de origem, com histórico completo', () => {
    const prepare = job(pages().jobs, 'prepare');
    expectFullHistory(prepare);

    const download = action(prepare, 'actions/download-artifact', onPublication);
    expect(inside(download, 'with', 'name')).toBe('site');
    expectFromOriginRun(prepare, download);

    const { options, step } = applyCall(prepare, 'prepare');
    expect([...options.keys()]).toEqual(
      expect.arrayContaining(['--operation', '--work-dir', '--version', '--commit', '--build-dir']),
    );
    expect(options.has('--expect')).toBe(false);
    for (const output of ['operation', 'version', 'commit']) {
      const raw = options.get(`--${output}`) ?? '';
      expectFrom(prepare, step, raw, `needs.check.outputs.${output}`);
    }
    expect(path(prepare, step, options.get('--build-dir'))).toBe(
      path(prepare, download, inside(download, 'with', 'path')),
    );
    expectGhToken(prepare, step);
    expect(stepIndex(prepare, download)).toBeLessThan(stepIndex(prepare, step));
    expectOutputs(prepare, step, [
      'decision',
      'url',
      'previous_digest',
      'next_digest',
      'stage',
      'reason',
      'detail',
    ]);
  });

  it('CA-006-01, 09, 11: deploy publica o que o prepare montou e depois confirma no ar', () => {
    const { jobs } = pages();
    const prepare = job(jobs, 'prepare');
    const deploy = job(jobs, 'deploy');

    // Lado do prepare: o artefato do Pages e o de trabalho, depois da montagem.
    const built = applyCall(prepare, 'prepare');
    const workDir = path(prepare, built.step, built.options.get('--work-dir'));
    const site = pagesArtifact(prepare);
    const work = action(prepare, 'actions/upload-artifact');
    expect(path(prepare, site.upload, inside(site.upload, 'with', 'path'))).toBe(`${workDir}/site`);
    expect(path(prepare, work, inside(work, 'with', 'path'))).toBe(workDir);
    for (const upload of [site.upload, work]) {
      expect(stepIndex(prepare, upload)).toBeGreaterThan(stepIndex(prepare, built.step));
    }

    const download = action(deploy, 'actions/download-artifact');
    expect(inside(work, 'with', 'name'), 'nome do artefato de trabalho').toBeDefined();
    expect(inside(download, 'with', 'name')).toBe(inside(work, 'with', 'name'));
    const published = action(deploy, 'actions/deploy-pages');
    expect(inside(published, 'with', 'artifact_name') ?? 'github-pages').toBe(site.name);
    const confirm = applyCall(deploy, 'confirm');
    expect([...confirm.options.keys()]).toEqual(['--work-dir']);
    expect(path(deploy, confirm.step, confirm.options.get('--work-dir'))).toBe(
      path(deploy, download, inside(download, 'with', 'path')),
    );
    expect(stepIndex(deploy, confirm.step)).toBeGreaterThan(stepIndex(deploy, download));
    expect(stepIndex(deploy, confirm.step)).toBeGreaterThan(stepIndex(deploy, published));
    expectOutputs(deploy, confirm.step, ['confirmed', 'stage', 'reason', 'detail']);
  });

  it('CA-006-11, 26: rollback só quando uma publicação ou retirada aplicada ficou sem deploy bem-sucedido', () => {
    const rollback = job(pages().jobs, 'rollback');
    expect(needsOf(rollback)).toEqual(expect.arrayContaining(['check', 'prepare', 'deploy']));
    // Uma reversão tolerada sairia como sucesso no relatório.
    expect(rollback.join('\n')).not.toContain('continue-on-error');

    const when = condition(rollback) ?? '';
    expect(when).toMatch(/\balways\s*\(\s*\)/);
    const results = ['success', 'failure', 'cancelled', 'skipped'];
    const wrong: string[] = [];
    for (const prepare of results) {
      for (const decision of ['apply', 'unchanged', 'refused', '']) {
        for (const operation of ['publish', 'retire', 'init', 'restore', '']) {
          for (const deploy of results) {
            const expected =
              prepare === 'success' &&
              decision === 'apply' &&
              (operation === 'publish' || operation === 'retire') &&
              deploy !== 'success';
            const actual = holds(when, {
              check: { result: 'success', outputs: { operation } },
              prepare: { result: prepare, outputs: { decision } },
              deploy: { result: deploy, outputs: {} },
            });
            if (actual !== expected) {
              wrong.push(`${prepare}/${decision}/${operation}/${deploy}: ${String(actual)}`);
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('CA-006-11, 26: rollback restaura com --expect, publica artefato de outro nome e confirma', () => {
    const { jobs } = pages();
    const rollback = job(jobs, 'rollback');
    expectFullHistory(rollback);

    const restore = applyCall(rollback, 'prepare');
    expect(restore.options.get('--operation')?.replaceAll('"', '')).toBe('restore');
    const expected = restore.options.get('--expect') ?? '';
    const [, previous = '', next = ''] = /^"\$\{?(\w+)\}?,\$\{?(\w+)\}?"$/.exec(expected) ?? [];
    expect(previous, `--expect "$ANTERIOR,$PROXIMO", veio: ${expected}`).not.toBe('');
    expectEnv(rollback, restore.step, previous, 'needs.prepare.outputs.previous_digest');
    expectEnv(rollback, restore.step, next, 'needs.prepare.outputs.next_digest');
    expectGhToken(rollback, restore.step);
    const workDir = path(rollback, restore.step, restore.options.get('--work-dir'));
    expect(workDir).not.toBe('');

    const site = pagesArtifact(rollback);
    expect(path(rollback, site.upload, inside(site.upload, 'with', 'path'))).toBe(
      `${workDir}/site`,
    );
    expect(site.name).not.toBe(pagesArtifact(job(jobs, 'prepare')).name);
    const published = action(rollback, 'actions/deploy-pages');
    expect(inside(published, 'with', 'artifact_name') ?? 'github-pages').toBe(site.name);
    // Nomes de artefato não se repetem na mesma execução.
    const names = [...jobs.values()]
      .flatMap(stepsOf)
      .filter((step) =>
        /^actions\/upload-(pages-)?artifact@/.test(scalar(step.lines, 'uses', 8) ?? ''),
      )
      .map((step) => inside(step, 'with', 'name') ?? 'github-pages');
    expect(new Set(names).size).toBe(names.length);

    const confirm = applyCall(rollback, 'confirm');
    expect([...confirm.options.keys()]).toEqual(['--work-dir']);
    expect(path(rollback, confirm.step, confirm.options.get('--work-dir'))).toBe(workDir);
    const order = [restore.step, site.upload, published, confirm.step].map((step) =>
      stepIndex(rollback, step),
    );
    expect(order).toEqual([...new Set(order)].sort((a, b) => a - b));
    expect(order).toHaveLength(4);
    expectOutputs(rollback, restore.step, ['restored']);
  });

  it('CA-006-02, 13, 28: report sempre roda, depois de todos, com as saídas e a medição da origem', () => {
    const { jobs } = pages();
    const report = job(jobs, 'report');

    expect(condition(report)?.replaceAll(' ', '')).toBe('always()');
    const others = [...jobs.keys()].filter((id) => id !== 'report');
    expect(others).toEqual(
      expect.arrayContaining(['check', 'prepare', 'deploy', 'rollback', 'settle']),
    );
    expect(needsOf(report).sort()).toEqual(others.sort());

    const download = action(report, 'actions/download-artifact');
    expect(inside(download, 'with', 'name')).toBe('measure');
    expectFromOriginRun(report, download);
    // Sem medição, o relatório diz "n/d" e sai do mesmo jeito.
    expect(scalar(download.lines, 'continue-on-error', 8)).toBe('true');
    expect(report.filter((line) => line.includes('continue-on-error'))).toHaveLength(1);

    const call = command(report, /scripts\/ci\/report\.mjs/);
    const options = optionsOf(call.text, 'node scripts/ci/report.mjs');
    const folder = path(report, download, inside(download, 'with', 'path'));
    expect(path(report, call.step, options.get('--measurement'))).toBe(`${folder}/measure.json`);
    expectEnv(report, call.step, 'NEEDS_JSON', 'toJSON(needs)');
    expect(stepIndex(report, download)).toBeLessThan(stepIndex(report, call.step));
  });

  it('CA-006-02, 13: o nome de cada execução traz a tag', () => {
    const { lines } = pages();
    expect(entry(lines, 'run-name', 0), 'run-name').toBeDefined();
    expect(runName(lines, publication)).toBe(`homologação ${TAG}`);
  });

  it('CA-006-05, 06: todo job que roda Node instala antes a versão do .nvmrc', () => {
    const { jobs } = pages();
    const scripts = nodeScripts();
    expect(scripts).toEqual(
      expect.arrayContaining(['check-request.mjs', 'pages-apply.mjs', 'report.mjs']),
    );
    expect(expectNvmrcBeforeNode(jobs, scripts)).toEqual(expect.arrayContaining([...CREATED]));
  });
});

describe('pages.yml: operações manuais (estático)', () => {
  it('CA-006-04, 35: o disparo manual só oferece retirar, iniciar e restaurar, sem republicar', () => {
    const { lines } = pages();
    expect(lines, 'bloco `on:`').toContain('on:');
    const triggers = childrenOf(lines, lines.indexOf('on:'), 0);
    const at = triggers.findIndex((line) => /^ {2}workflow_dispatch:/.test(line));
    expect(at, 'gatilho workflow_dispatch').toBeGreaterThanOrEqual(0);
    const dispatch = childrenOf(triggers, at, 2);
    const head = dispatch.indexOf('    inputs:');
    expect(head, 'entradas do disparo manual').toBeGreaterThanOrEqual(0);
    const inputs = childrenOf(dispatch, head, 4);
    const names = inputs.flatMap((line) => /^ {6}([\w-]+):/.exec(line)?.[1] ?? []);
    // São os nomes que o check-request.mjs lê do evento.
    expect(names.sort()).toEqual(['operacao', 'version']);

    const input = (name: string) => childrenOf(inputs, inputs.indexOf(`      ${name}:`), 6);
    const operation = input('operacao');
    expect(scalar(operation, 'required', 8)).toBe('true');
    expect(scalar(operation, 'type', 8)).toBe('choice');
    const options = scalar(operation, 'options', 8)?.match(/\w[\w-]*/g);
    expect(options?.sort()).toEqual(['iniciar', 'restaurar', 'retirar']);

    // `iniciar` e `restaurar` recusam versão: nem obrigatória nem preenchida de antemão.
    const version = input('version');
    expect(scalar(version, 'type', 8) ?? 'string').toBe('string');
    expect(scalar(version, 'required', 8) ?? 'false').toBe('false');
    expect(entry(version, 'default', 8)).toBeUndefined();
  });

  it('CA-006-02: o nome de uma execução manual traz a operação e a versão', () => {
    const { lines } = pages();
    expect(runName(lines, manual('retirar', TAG))).toBe(`homologação: retirar ${TAG}`);
    expect(runName(lines, manual('iniciar', ''))).toBe('homologação: iniciar');
    expect(runName(lines, manual('restaurar', ''))).toBe('homologação: restaurar');
  });

  it('CA-006-04, 24: no manual, o check só confere o pedido, sem tag, lista de jobs nem --jobs', () => {
    const { lines, jobs } = pages();
    const check = job(jobs, 'check');
    expect(entry(check, 'if', 4)).toBeUndefined();
    scriptStep(check, 'check-request.mjs');

    for (const operation of ['retirar', 'iniciar', 'restaurar']) {
      const context = manual(operation, operation === 'retirar' ? TYPED : '');
      const run = simulate('check', context);
      expect(run.status, run.stderr).toBe(0);
      expect(run.calls, operation).toEqual([['node', 'scripts/ci/check-request.mjs']]);
      // Recusa (ref fora da main, entre outras) derruba o job, e nada segue.
      expect(simulate('check', context, undefined, { node: 3 }).status, operation).toBe(3);
    }
    // A conferência de ref e das entradas lê o evento verdadeiro.
    expect(lines.join('\n')).not.toMatch(/\bGITHUB_(REF|EVENT_NAME|EVENT_PATH|REPOSITORY)\s*:/);
  });

  it('CA-006-04, 23, 24: no manual, o prepare não baixa artefato e recebe a versão por env', () => {
    const prepare = job(pages().jobs, 'prepare');
    const download = action(prepare, 'actions/download-artifact', onPublication);
    expect(runsOn(download, 'workflow_dispatch'), 'download no disparo manual').toBe(false);
    for (const step of stepsOf(prepare).filter(
      (other) => !isAction('actions/download-artifact')(other),
    )) {
      expect(runsOn(step, 'workflow_dispatch'), step.lines[0]).toBe(true);
    }

    const needs = needsFor('prepare', {
      check: { result: 'success', outputs: { operation: 'retire', version: TYPED } },
    });
    const run = simulate('prepare', manual('retirar', TYPED, needs), [
      scriptStep(prepare, 'pages-apply.mjs'),
    ]);
    expect(run.status, run.stderr).toBe(0);
    // Uma chamada só: a versão não vira comando nem é partida em vários argumentos.
    expect(run.calls).toHaveLength(1);
    const options = argsOf(run.calls[0], ['node', 'scripts/ci/pages-apply.mjs', 'prepare']);
    expect(options).toMatchObject({ '--operation': 'retire', '--version': TYPED, '--commit': '' });
  });

  it('CA-006-11, 14, 22: o manual usa a mesma fila e os mesmos jobs, sem reversão em iniciar e restaurar', () => {
    const { lines, jobs } = pages();
    expect(lines.join('\n')).toMatch(/^ {2}workflow_dispatch:/m);
    expect([...jobs.keys()].sort()).toEqual([...CREATED].sort());
    expect(entry(lines, 'concurrency', 0)).toContain('group: pages');
    // Nenhum job é escolhido pelo evento: o caminho se decide pelo que o check informa.
    for (const [id, body] of jobs) {
      expect(condition(body) ?? '', id).not.toMatch(/\b(github|inputs)\b/);
    }

    const deploy = condition(job(jobs, 'deploy')) ?? '';
    const rollback = condition(job(jobs, 'rollback')) ?? '';
    for (const operation of ['init', 'restore']) {
      const needs = (result: string) => ({
        check: { result: 'success', outputs: { operation } },
        prepare: { result: 'success', outputs: { decision: 'apply' } },
        deploy: { result, outputs: {} },
      });
      expect(holds(deploy, needs('skipped')), `deploy em ${operation}`).toBe(true);
      for (const result of ['success', 'failure', 'cancelled', 'skipped']) {
        expect(holds(rollback, needs(result)), `rollback em ${operation}/${result}`).toBe(false);
      }
    }
  });

  it('CA-006-22: settle roda em toda retirada, qualquer que seja o desfecho, e só nela, sem escrita', () => {
    const { jobs } = pages();
    const settle = job(jobs, 'settle');
    expect(needsOf(settle)).toEqual(
      expect.arrayContaining(['check', 'prepare', 'deploy', 'rollback']),
    );
    expect(entry(settle, 'permissions', 4)).toEqual(PERMISSIONS.settle);
    expect(entry(settle, 'environment', 4)).toBeUndefined();
    expect(settle.join('\n')).not.toContain('continue-on-error');
    expect(needsOf(job(jobs, 'report'))).toContain('settle');

    const when = condition(settle) ?? '';
    expect(when).toMatch(/\balways\s*\(\s*\)/);
    const results = ['success', 'failure', 'cancelled', 'skipped'];
    const wrong: string[] = [];
    for (const operation of ['publish', 'retire', 'init', 'restore', '']) {
      for (const check of results) {
        for (const prepare of results) {
          for (const deploy of results) {
            for (const rollback of results) {
              const actual = holds(when, {
                check: { result: check, outputs: { operation } },
                prepare: { result: prepare, outputs: {} },
                deploy: { result: deploy, outputs: {} },
                rollback: { result: rollback, outputs: {} },
              });
              if (actual !== (operation === 'retire')) {
                wrong.push(`${operation}/${check}/${prepare}/${deploy}/${rollback}`);
              }
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('CA-006-22: settle recebe o que prepare, deploy e reversão informaram, com a URL nos dois casos', () => {
    const { jobs } = pages();
    const prepare = job(jobs, 'prepare');
    const deploy = job(jobs, 'deploy');
    const settle = job(jobs, 'settle');
    expectOutputs(prepare, applyCall(prepare, 'prepare').step, ['url', 'max_age']);
    expectOutputs(deploy, applyCall(deploy, 'confirm').step, ['confirmed', 'url', 'gone_since']);
    const { step } = applyCall(settle, 'settle');
    expectOutputs(settle, step, ['concluded', 'stage', 'reason', 'detail']);

    const url = `https://exemplo.invalid/hml/${TAG}/`;
    const prepared = { result: 'success', outputs: { decision: 'apply', url, max_age: '480' } };
    const received = (deployed: JobResult, rolledBack: JobResult) => {
      const needs = needsFor('settle', {
        check: { result: 'success', outputs: { operation: 'retire', version: TAG } },
        prepare: prepared,
        deploy: deployed,
        rollback: rolledBack,
      });
      const run = simulate('settle', manual('retirar', TAG, needs), [step]);
      expect(run.status, run.stderr).toBe(0);
      expect(run.calls).toHaveLength(1);
      return argsOf(run.calls[0], ['node', 'scripts/ci/pages-apply.mjs', 'settle']);
    };

    expect(
      received(
        { result: 'success', outputs: { confirmed: 'true', url, gone_since: '1700000000' } },
        { result: 'skipped', outputs: {} },
      ),
    ).toEqual({
      '--confirmed': 'true',
      '--restored': '',
      '--since': '1700000000',
      '--max-age': '480',
      '--url': url,
    });
    // O `confirm` que falha não informa URL nem `gone_since`; a retirada aplicada pela reversão
    // ainda precisa do endereço a conferir.
    expect(
      received(
        { result: 'failure', outputs: {} },
        { result: 'success', outputs: { restored: 'next' } },
      ),
    ).toEqual({
      '--confirmed': '',
      '--restored': 'next',
      '--since': '',
      '--max-age': '480',
      '--url': url,
    });

    // Retirada não concluída (código 7) derruba o job.
    const failed = simulate('settle', manual('retirar', TAG, needsFor('settle', {})), [step], {
      node: 7,
    });
    expect(failed.status).toBe(7);
  });

  it('CA-006-02, 24: o relatório de uma retirada recusada recebe operação, versão, motivo e settle', () => {
    const report = job(pages().jobs, 'report');
    const refusal = { stage: 'check', reason: 'not-main', detail: 'ref fora da main' };
    const needs = needsFor('report', {
      check: {
        result: 'failure',
        outputs: { operation: 'retire', version: TYPED, ...refusal },
      },
      settle: { result: 'success', outputs: { concluded: 'false' } },
    });
    const context = manual('retirar', TYPED, needs);
    const step = scriptStep(report, 'report.mjs');

    const run = simulate('report', context, [step]);
    expect(run.status, run.stderr).toBe(0);
    expect(run.calls).toHaveLength(1);
    const options = argsOf(run.calls[0], ['node', 'scripts/ci/report.mjs']);
    expect(options).toMatchObject({ '--operation': 'retire', '--version': TYPED });
    expect(run.needsJson).toHaveLength(1);
    expect(JSON.parse(run.needsJson[0] ?? '')).toMatchObject({
      check: { outputs: refusal },
      settle: { outputs: { concluded: 'false' } },
    });
    expect(simulate('report', context, [step], { node: 1 }).status).toBe(1);
  });
});
