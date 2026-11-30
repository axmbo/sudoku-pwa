// Teste estático da execução da tag (spec 006, T09), sobre o texto dos workflows, sem dependência
// nova; a leitura do YAML está em `workflow-text.ts`.
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  commands,
  entry,
  EXPRESSION_IN_RUN,
  expectNvmrcBeforeNode,
  inside,
  isAction,
  job,
  needsOf,
  nodeScripts,
  PINNED_ACTION,
  rawRunBlocks,
  read,
  scalar,
  significant,
  type Step,
  stepsOf,
  usedActions,
  workflow,
  workflows,
  writesOf,
} from './workflow-text';

/** Workflows que podem pedir permissão de escrita de publicação. */
const WRITERS = ['release.yml', 'pages.yml'];

/** Escritas que o `pages.yml` pode pedir, job a job (spec 006, plano, tabela dos jobs). */
const PAGES_WRITES = new Map([
  ['deploy', ['contents: write', 'id-token: write', 'pages: write']],
  ['rollback', ['id-token: write', 'pages: write']],
]);

const PUBLISH_WRITE =
  /\bwrite-all\b|\b(contents|pages|id-token|attestations)["']?\s*:\s*["']?write\b/;

const release = () => workflow('release.yml');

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

describe('release.yml: execução da tag (estático)', () => {
  it('CA-006-04: só tag v* dispara o release; escrita, só a do attest e a da tabela do pages.yml', () => {
    const { lines, jobs } = release();

    expect(lines).toContain('name: release');
    const triggers = entry(lines, 'on', 0)?.map((line) => line.replaceAll('"', "'"));
    expect(triggers).toEqual(['push:', "tags: ['v*']"]);
    expect(entry(lines, 'permissions', 0)).toEqual(['contents: read']);

    const files = readdirSync(workflows).filter((file) => /\.ya?ml$/.test(file));
    expect(files).toEqual(
      expect.arrayContaining(['ci.yml', 'codeql.yml', 'pages.yml', 'release.yml']),
    );
    for (const file of files.filter((name) => !WRITERS.includes(name))) {
      const other = significant(read(`${workflows}${file}`)).join('\n');
      expect(other, file).not.toMatch(PUBLISH_WRITE);
    }
    // A exceção do pages.yml é só a da tabela do plano: nada a mais em job nem no workflow.
    const pages = workflow('pages.yml');
    for (const [id, body] of pages.jobs) {
      expect(writesOf(body), `pages.yml: ${id}`).toEqual(PAGES_WRITES.get(id) ?? []);
    }
    expect(writesOf(pages.lines)).toEqual([...PAGES_WRITES.values()].flat().sort());
    expect(pages.lines.join('\n')).not.toContain('write-all');

    const attest = job(jobs, 'attest');
    const granted = entry(attest, 'permissions', 4) ?? [];
    expect(granted.filter((line) => line !== 'contents: read').sort()).toEqual([
      'attestations: write',
      'id-token: write',
    ]);
    const yml = lines.join('\n');
    expect(yml).not.toContain('write-all');
    expect(writesOf(lines)).toEqual(['attestations: write', 'id-token: write']);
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
      expect(run).not.toMatch(EXPRESSION_IN_RUN);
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

    const used = usedActions(lines);
    expect(used.length).toBeGreaterThan(0);
    for (const action of used) expect(action).toMatch(PINNED_ACTION);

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
    const scripts = nodeScripts();
    expect(scripts).toContain('release-name.mjs');
    expect(expectNvmrcBeforeNode(jobs, scripts)).toEqual(
      expect.arrayContaining(['verify-tag', 'build', 'measure']),
    );
  });
});
