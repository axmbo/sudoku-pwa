// Teste estático da execução da tag (spec 006, T09), sobre o texto dos workflows, sem dependência
// nova. A leitura supõe a indentação de 2 espaços que o prettier impõe ao YAML.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const workflows = `${root}.github/workflows/`;

/** Workflows que podem pedir permissão de escrita de publicação. */
const WRITERS = ['release.yml'];

const PUBLISH_WRITE =
  /\bwrite-all\b|\b(contents|pages|id-token|attestations)["']?\s*:\s*["']?write\b/;

interface Step {
  /** Linhas do passo, com o `- ` trocado por espaços: as chaves ficam na coluna 8. */
  readonly lines: readonly string[];
}

function read(path: string): string {
  expect(existsSync(path), `arquivo ausente: ${path}`).toBe(true);
  return readFileSync(path, 'utf8');
}

/** Sem linhas vazias, linhas de comentário e comentários no fim da linha (os sem aspas). */
function significant(text: string): string[] {
  return text
    .split('\n')
    .filter((line) => !/^\s*(#|$)/.test(line))
    .map((line) => line.replace(/\s+#[^'"]*$/, '').trimEnd());
}

const indentOf = (line: string) => line.length - line.trimStart().length;

/** Linhas seguintes à de índice `at` com indentação maior que `indent`. */
function childrenOf(lines: readonly string[], at: number, indent: number): string[] {
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => indentOf(line) <= indent);
  return end === -1 ? rest : rest.slice(0, end);
}

/** Valor da chave na coluna `indent`: o texto na própria linha e as linhas filhas, aparadas. */
function entry(lines: readonly string[], key: string, indent: number): string[] | undefined {
  const head = new RegExp(`^ {${indent}}${key}:(?:\\s+(.*))?$`);
  const at = lines.findIndex((line) => head.test(line));
  if (at === -1) return undefined;
  const inline = head.exec(lines[at] ?? '')?.[1];
  const children = childrenOf(lines, at, indent).map((line) => line.trim());
  return inline === undefined ? children : [inline, ...children];
}

const unquote = (value: string) => value.replace(/^(['"])(.*)\1$/, '$2');

function scalar(lines: readonly string[], key: string, indent: number): string | undefined {
  const value = entry(lines, key, indent);
  return value === undefined ? undefined : unquote(value.join(' '));
}

function release() {
  const text = read(`${workflows}release.yml`);
  const lines = significant(text);
  const at = lines.indexOf('jobs:');
  expect(at, 'release.yml sem `jobs:`').toBeGreaterThanOrEqual(0);
  const body = childrenOf(lines, at, 0);
  const jobs = new Map<string, string[]>();
  body.forEach((line, i) => {
    const id = /^ {2}([\w-]+):$/.exec(line)?.[1];
    if (id !== undefined) jobs.set(id, childrenOf(body, i, 2));
  });
  return { text, lines, jobs };
}

function job(jobs: ReadonlyMap<string, string[]>, id: string): string[] {
  const lines = jobs.get(id);
  expect(lines, `job ausente em release.yml: ${id}`).toBeDefined();
  return lines ?? [];
}

function stepsOf(jobLines: readonly string[]): Step[] {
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
function commands(step: Step): string[] {
  const value = entry(step.lines, 'run', 8) ?? [];
  return value.filter((line) => !/^[|>][+-]?\d?$/.test(line));
}

const uses = (step: Step) => scalar(step.lines, 'uses', 8) ?? '';
const isAction = (name: string) => (step: Step) => uses(step).startsWith(`${name}@`);

/** Chave de um bloco do passo (`with` ou `env`). */
function inside(step: Step, block: 'with' | 'env', key: string): string | undefined {
  const at = step.lines.indexOf(`        ${block}:`);
  return at === -1 ? undefined : scalar(childrenOf(step.lines, at, 8), key, 10);
}

/** Dependências do job, em qualquer das três formas de `needs:`. */
function needsOf(jobLines: readonly string[]): string[] {
  const value = entry(jobLines, 'needs', 4) ?? [];
  return value.join(' ').match(/[\w][\w-]*/g) ?? [];
}

function allNeedsOf(jobs: ReadonlyMap<string, string[]>, id: string): Set<string> {
  const seen = new Set<string>();
  const pending = needsOf(job(jobs, id));
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    if (seen.has(next)) continue;
    seen.add(next);
    pending.push(...needsOf(job(jobs, next)));
  }
  return seen;
}

/** Conteúdo bruto de cada `run:`, com os comentários: o GitHub expande expressões neles também. */
function rawRunBlocks(text: string): string[] {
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

describe('release.yml: execução da tag (estático)', () => {
  it('CA-006-04: só tag v* dispara o release, e só o job attest pede escrita, de id-token e attestations', () => {
    const { lines, jobs } = release();

    expect(lines).toContain('name: release');
    const triggers = entry(lines, 'on', 0)?.map((line) => line.replaceAll('"', "'"));
    expect(triggers).toEqual(['push:', "tags: ['v*']"]);
    expect(entry(lines, 'permissions', 0)).toEqual(['contents: read']);

    const files = readdirSync(workflows).filter((file) => /\.ya?ml$/.test(file));
    expect(files).toEqual(expect.arrayContaining(['ci.yml', 'codeql.yml', 'release.yml']));
    for (const file of files.filter((name) => !WRITERS.includes(name))) {
      const other = significant(read(`${workflows}${file}`)).join('\n');
      expect(other, file).not.toMatch(PUBLISH_WRITE);
    }

    const attest = job(jobs, 'attest');
    const granted = entry(attest, 'permissions', 4) ?? [];
    expect(granted.filter((line) => line !== 'contents: read').sort()).toEqual([
      'attestations: write',
      'id-token: write',
    ]);
    const yml = lines.join('\n');
    expect(yml).not.toContain('write-all');
    expect(yml.match(/[\w-]+["']?\s*:\s*["']?write\b/g)?.sort()).toEqual([
      'attestations: write',
      'id-token: write',
    ]);
    expect(yml).not.toMatch(/\bpages["']?\s*:/);
    expect(yml).not.toMatch(/\benvironment["']?\s*:/);
  });

  it('CA-006-01, 05, 09, 10: attest só roda depois de verify-tag e build com sucesso, sem tolerar falha', () => {
    const { jobs } = release();
    const chain = ['verify-tag', 'build', 'attest'].map((id) => [id, job(jobs, id)] as const);

    expect(needsOf(job(jobs, 'build'))).toContain('verify-tag');
    expect(needsOf(job(jobs, 'attest'))).toContain('build');
    for (const [id, lines] of chain) {
      const yml = lines.join('\n');
      expect(yml, id).not.toMatch(/\b(always|failure|cancelled)\s*\(/);
      expect(yml, id).not.toContain('continue-on-error');
    }
    // O check-request.mjs casa os jobs da execução pelo id (plano, "check-request.mjs"; D-01).
    for (const [id, lines] of jobs) {
      expect(entry(lines, 'name', 4), `job ${id} declara name`).toBeUndefined();
    }
  });

  it('CA-006-06, 27: verify-tag usa a lista da main e confere o nome num passo depois da assinatura', () => {
    const { text, lines, jobs } = release();
    const steps = stepsOf(job(jobs, 'verify-tag'));
    const runs = steps.map((step) => commands(step).join('\n'));

    // Nome completo da referência (D-03): uma tag ou branch chamada `origin/main` seria resolvida
    // antes dela.
    const list = runs.findIndex((run) =>
      /git show refs\/remotes\/origin\/main:\.github\/allowed_signers_tags\s*>\s*"\$RUNNER_TEMP\/allowed_signers_tags"/.test(
        run,
      ),
    );
    const signature = runs.findIndex((run) =>
      /^bash scripts\/ci\/verify-tag\.sh "\$GITHUB_REF_NAME" "\$RUNNER_TEMP\/allowed_signers_tags" refs\/remotes\/origin\/main$/.test(
        run,
      ),
    );
    expect(list, 'passo que obtém a lista da main').toBeGreaterThanOrEqual(0);
    expect(signature, 'passo que verifica a assinatura').toBeGreaterThan(list);
    // Nenhuma outra origem para a lista: a cópia local só é citada ao ser gravada e ao ser usada.
    expect(lines.filter((line) => /RUNNER_TEMP\}?\/allowed_signers/.test(line))).toHaveLength(2);

    for (const run of rawRunBlocks(text)) {
      expect(run).not.toMatch(/\$\{\{[^}]*\b(github|inputs|env|needs|steps)\b/);
    }

    const name = runs.findIndex((run) =>
      /^node scripts\/ci\/release-name\.mjs "\$(GITHUB_REF_NAME|\{GITHUB_REF_NAME\})"$/.test(run),
    );
    expect(name, 'passo que confere o nome, depois da assinatura').toBeGreaterThan(signature);
    for (const at of [signature, name]) {
      expect(entry(steps[at]?.lines ?? [], 'if', 8)).toBeUndefined();
    }
  });

  it('CA-006-03: build monta o commit da tag, identificado por HOMOLOG_VERSION, e envia o artefato site', () => {
    const { lines, jobs } = release();
    const build = job(jobs, 'build');
    const steps = stepsOf(build);
    const checkouts = steps.filter(isAction('actions/checkout'));

    expect(checkouts).toHaveLength(1);
    for (const checkout of checkouts) {
      expect(checkout.lines.join('\n')).not.toMatch(/\b(ref|repository)\s*:/);
    }
    const runs = steps.flatMap(commands);
    expect(runs.join('\n')).not.toMatch(/\bgit\s+(checkout|switch|reset|pull|merge|fetch)\b/);
    expect(runs).toContain('npm ci');
    expect(runs.indexOf('npm run build')).toBeGreaterThan(runs.indexOf('npm ci'));

    const at = steps.findIndex((step) => commands(step).includes('npm run build'));
    const jobEnv = entry(build, 'env', 4) ?? [];
    const version =
      (steps[at] && inside(steps[at], 'env', 'HOMOLOG_VERSION')) ??
      scalar(jobEnv, 'HOMOLOG_VERSION', 0);
    expect(version).toMatch(/^\$\{\{\s*github\.ref_name\s*\}\}$/);
    // Um só valor, e por `env`: nada o redefine no shell nem pelo GITHUB_ENV.
    expect(runs.join('\n')).not.toContain('HOMOLOG_VERSION');
    expect(lines.join('\n').match(/\bHOMOLOG_VERSION["']?\s*:/g)).toHaveLength(1);

    const upload = steps.findIndex(isAction('actions/upload-artifact'));
    expect(upload, 'envio do artefato depois do build').toBeGreaterThan(at);
    expect(steps.filter(isAction('actions/upload-artifact'))).toHaveLength(1);
    const sent = steps[upload] as Step;
    expect(inside(sent, 'with', 'name')).toBe('site');
    expect(inside(sent, 'with', 'path')).toMatch(/^(\.\/)?dist\/?$/);
  });

  it('CA-006-13, 28: measure mede o artefato, envia o resultado e não bloqueia o attest', () => {
    const { jobs } = release();
    const measure = job(jobs, 'measure');
    const steps = stepsOf(measure);

    expect(needsOf(measure)).toContain('build');
    expect([...allNeedsOf(jobs, 'attest')]).not.toContain('measure');

    expect(scalar(measure, 'continue-on-error', 4)).toBe('true');
    const jobTimeout = Number(scalar(measure, 'timeout-minutes', 4));
    expect(jobTimeout, 'timeout-minutes do job').toBeGreaterThan(0);
    expect(steps.length).toBeGreaterThan(0);
    for (const step of steps) {
      const label = step.lines.join('\n');
      expect(scalar(step.lines, 'continue-on-error', 8), label).toBe('true');
      const timeout = Number(scalar(step.lines, 'timeout-minutes', 8));
      expect(timeout, label).toBeGreaterThan(0);
      expect(timeout, label).toBeLessThan(jobTimeout);
    }

    const download = steps.findIndex(
      (step) =>
        isAction('actions/download-artifact')(step) && inside(step, 'with', 'name') === 'site',
    );
    const run = steps.findIndex((step) => {
      const command = commands(step).join(' ');
      return (
        /\bnode scripts\/ci\/measure\.mjs\b/.test(command) &&
        /--report\b/.test(command) &&
        /--out[ =]\S*measure\.json/.test(command)
      );
    });
    const upload = steps.findIndex(isAction('actions/upload-artifact'));
    expect(download, 'baixa o artefato site').toBeGreaterThanOrEqual(0);
    expect(run, 'roda measure.mjs depois de baixar').toBeGreaterThan(download);
    expect(upload, 'envia o resultado depois de medir').toBeGreaterThan(run);
    const sent = steps[upload] as Step;
    expect(inside(sent, 'with', 'name')).toBeDefined();
    expect(inside(sent, 'with', 'name')).not.toBe('site');
    expect(inside(sent, 'with', 'path')).toMatch(/measure\.json\b/);
  });

  it('CA-006-10: attest atesta todos os arquivos do artefato site, e toda action é fixada por SHA', () => {
    const { lines, jobs } = release();

    const used = lines.flatMap((line) => /^\s*(?:- )?uses:\s*(.+)$/.exec(line)?.[1] ?? []);
    expect(used.length).toBeGreaterThan(0);
    for (const action of used) expect(action).toMatch(/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/);

    const steps = stepsOf(job(jobs, 'attest'));
    const downloads = steps.filter(isAction('actions/download-artifact'));
    const attests = steps.filter(isAction('actions/attest'));
    expect(downloads).toHaveLength(1);
    expect(attests).toHaveLength(1);
    const [download, attest] = [downloads[0] as Step, attests[0] as Step];
    expect(steps.indexOf(attest)).toBeGreaterThan(steps.indexOf(download));
    expect(inside(download, 'with', 'name')).toBe('site');

    // Sem `path`, o artefato se misturaria ao resto da pasta de trabalho.
    const path = inside(download, 'with', 'path')?.replace(/^\.\/|\/$/g, '');
    expect(path, 'pasta do artefato baixado').toMatch(/\w/);
    const subject = inside(attest, 'with', 'subject-path')?.replace(/^\.\//, '');
    expect([`${path}/**`, `${path}/**/*`]).toContain(subject);
  });

  it('CA-006-27: todo job que roda Node instala antes a versão do .nvmrc', () => {
    const { jobs } = release();
    // Em Node antigo, o comando guardado por `import.meta.main` sairia 0 sem conferir nada.
    expect(existsSync(`${root}.nvmrc`)).toBe(true);
    const scripts = readdirSync(`${root}scripts/ci/`).filter(
      (file) => /\.[cm]?[jt]s$/.test(file) || /\bnode\b/.test(read(`${root}scripts/ci/${file}`)),
    );
    expect(scripts).toContain('release-name.mjs');
    const runsNode = (step: Step) =>
      commands(step).some(
        (command) =>
          /(^|[\s;&|(])(node|npm|npx)(\s|$)/.test(command) ||
          scripts.some((file) => command.includes(`scripts/ci/${file}`)),
      );

    const withNode = [...jobs].filter(([, lines]) => stepsOf(lines).some(runsNode));
    expect(withNode.map(([id]) => id)).toEqual(
      expect.arrayContaining(['verify-tag', 'build', 'measure']),
    );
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
  });
});
