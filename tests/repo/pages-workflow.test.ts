// Teste estático da publicação a partir da main (spec 006, T10), sobre o texto do `pages.yml`, sem
// dependência nova; a leitura do YAML está em `workflow-text.ts`. Cobre o gatilho `workflow_run`; o
// disparo manual e o job `settle` são da T11.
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

const pages = () => workflow('pages.yml');

/** Permissões de cada job criado na T10 (plano, tabela dos jobs). */
const PERMISSIONS = {
  check: ['actions: read', 'contents: read'],
  prepare: ['actions: read', 'attestations: read', 'contents: read'],
  deploy: ['contents: write', 'id-token: write', 'pages: write'],
  rollback: ['attestations: read', 'contents: read', 'id-token: write', 'pages: write'],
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

/** O único comando do job que casa o padrão, num passo sem `if:`. */
function command(jobLines: readonly string[], pattern: RegExp): Command {
  const found = commandsOf(jobLines).filter(({ text }) => pattern.test(text));
  expect(
    found.map(({ text }) => text),
    `um comando ${String(pattern)}`,
  ).toHaveLength(1);
  const only = found[0] as Command;
  expect(entry(only.step.lines, 'if', 8), `passo condicional: ${only.text}`).toBeUndefined();
  return only;
}

/** Posição do passo entre os passos do job. */
const stepIndex = (jobLines: readonly string[], step: Step) =>
  stepsOf(jobLines).findIndex((other) => other.lines.join('\n') === step.lines.join('\n'));

/** O único passo do job que usa a action, sem `if:`. */
function action(jobLines: readonly string[], name: string): Step {
  const found = stepsOf(jobLines).filter(isAction(name));
  expect(found, `um passo ${name}`).toHaveLength(1);
  const only = found[0] as Step;
  expect(entry(only.lines, 'if', 8), `passo ${name} condicional`).toBeUndefined();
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

function applyCall(jobLines: readonly string[], phase: 'prepare' | 'confirm') {
  const call = command(jobLines, new RegExp(`scripts/ci/pages-apply\\.mjs ${phase}\\b`));
  return { ...call, options: optionsOf(call.text, `${APPLY} ${phase}`) };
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

    const fetch = command(check, /\bgit fetch\b/);
    const refspec = /\sorigin "(\+?)refs\/tags\/\$\{?(\w+)\}?:refs\/tags\/\$\{?\2\}?"/;
    const [, plus, name = ''] = refspec.exec(fetch.text) ?? [];
    expect(name, `refspec da tag em: ${fetch.text}`).not.toBe('');
    expect(plus === '+' || /\s(--force|-f)\s/.test(fetch.text), 'sobrescreve a tag local').toBe(
      true,
    );
    expectEnv(check, fetch.step, name, 'github.event.workflow_run.head_branch');
    // A tag inexistente é recusada pelo script, com motivo; o passo não pode derrubar o job.
    expect(fetch.text).toMatch(/^if |\|\|\s*(echo|true|printf|:)(\s|$)/);

    const verify = command(check, /scripts\/ci\/check-request\.mjs/);
    expect(fetch.order).toBeLessThan(verify.order);
  });

  it('CA-006-06, 10: check entrega ao check-request.mjs os jobs da última tentativa, e nenhuma lista de chaves', () => {
    const { lines, jobs } = pages();
    const check = job(jobs, 'check');

    const list = command(check, /\bgh api\b/);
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

    const verify = command(check, /scripts\/ci\/check-request\.mjs/);
    const options = optionsOf(verify.text, 'node scripts/ci/check-request.mjs');
    expect([...options.keys()]).toEqual(['--jobs']);
    const saved = /\s>\s*((?:"[^"]*"|[^\s"])+)$/.exec(list.text)?.[1];
    expect(saved, 'arquivo da lista de jobs').toBeDefined();
    expect(path(check, verify.step, options.get('--jobs'))).toBe(path(check, list.step, saved));
    expect(list.order).toBeLessThan(verify.order);
    // O script lê a lista da origin/main; o YAML não passa nem prepara outra.
    expect(lines.join('\n')).not.toContain('allowed_signers');
    expectOutputs(check, verify.step, [
      'operation',
      'version',
      'commit',
      'stage',
      'reason',
      'detail',
    ]);
  });

  it('CA-006-01, 06, 08, 10: prepare monta o artefato site da execução de origem, com histórico completo', () => {
    const prepare = job(pages().jobs, 'prepare');
    expectFullHistory(prepare);

    const download = action(prepare, 'actions/download-artifact');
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
    expect(others).toEqual(expect.arrayContaining(['check', 'prepare', 'deploy', 'rollback']));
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
    const name = scalar(pages().lines, 'run-name', 0);
    expect(name, 'run-name').toBeDefined();
    expect(name).toContain('homologação');
    expect(name).toMatch(/\$\{\{[^}]*\bgithub\.event\.workflow_run\.head_branch\b[^}]*\}\}/);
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
