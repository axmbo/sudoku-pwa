import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Os comandos abaixo são só texto: o teste os compara com as regras e nunca os executa.

const root = fileURLToPath(new URL('../../', import.meta.url));
const settingsPath = `${root}.claude/settings.json`;

function denyRules(): string[] {
  expect(existsSync(settingsPath), '.claude/settings.json ausente').toBe(true);
  const settings = JSON.parse(readFileSync(settingsPath, 'utf8')) as {
    permissions?: { deny?: string[] };
  };
  return settings.permissions?.deny ?? [];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Semântica documentada do curinga: `*` vale qualquer texto; um ` *` final, quando é o único
// curinga, também casa o comando sem argumento. O resto é literal, com caixa e aspas.
function ruleToRegExp(pattern: string): RegExp {
  const parts = pattern.split('*');
  if (parts.length === 2 && pattern.endsWith(' *')) {
    return new RegExp(`^${escapeRegExp(pattern.slice(0, -2))}(?: [\\s\\S]*)?$`);
  }
  return new RegExp(`^${parts.map(escapeRegExp).join('[\\s\\S]*')}$`);
}

function bashDenyMatchers(): RegExp[] {
  return denyRules().flatMap((rule) => {
    if (rule === 'Bash') return [ruleToRegExp('*')];
    const pattern = /^Bash\(([\s\S]*)\)$/.exec(rule)?.[1];
    return pattern === undefined ? [] : [ruleToRegExp(pattern)];
  });
}

function denied(commands: string[]): string[] {
  const matchers = bashDenyMatchers();
  return commands.filter((command) => matchers.some((matcher) => matcher.test(command)));
}

function notDenied(commands: string[]): string[] {
  const blocked = new Set(denied(commands));
  return commands.filter((command) => !blocked.has(command));
}

const EXISTING_RULES = [
  'Read(~/.ssh/**)',
  'Edit(~/.ssh/**)',
  'Write(~/.ssh/**)',
  'Read(~/.gnupg/**)',
  'Edit(~/.gnupg/**)',
  'Write(~/.gnupg/**)',
  'Read(**/.env*)',
  'Edit(**/.env*)',
  'Write(**/.env*)',
  'Read(**/*.pem)',
  'Read(**/*.key)',
  'Bash(cat ~/.ssh/*)',
  'Bash(cp ~/.ssh/*)',
  'Bash(mv ~/.ssh/*)',
  'Bash(ssh-keygen *)',
  'Bash(gpg --export-secret-keys *)',
  'Bash(git push --force *)',
  'Bash(git push -f *)',
  'Bash(git commit *--no-verify*)',
  'Bash(git commit -n *)',
  'Bash(git commit * -n *)',
  'Bash(git commit * -n)',
];

// Já negados hoje: provam que a semântica do curinga aplicada aqui casa as regras existentes.
const ALREADY_DENIED = [
  'ssh-keygen',
  'ssh-keygen -l -f chave.pub',
  'git push --force origin docs/x',
  'git commit -n',
  'git commit -m x -n',
];

const ALLOWED_GIT = [
  'git push -u origin feat/006-homologacao',
  'git push origin docs/x',
  'git push -u origin docs/x',
  'git fetch --prune',
  'git tag -l',
];

const TAG_PUSH = [
  // por nome
  'git push origin v0.1.0-hml.1',
  'git push -u origin v0.1.0-hml.1',
  // `tag <nome>`
  'git push origin tag v0.1.0-hml.1',
  'git push origin tag inexistente',
  // refs/tags/
  'git push origin refs/tags/inexistente',
  'git push --dry-run origin refs/tags/inexistente',
  'git push origin HEAD:refs/tags/inexistente',
  // exclusão e envio forçado
  'git push origin :v0.1.0-hml.1',
  'git push origin +v0.1.0-hml.1',
  'git push --delete origin v0.1.0-hml.1',
  // todas as tags de uma vez
  'git push --tags',
  'git push origin --tags',
  'git push --follow-tags',
  'git push --follow-tags origin docs/x',
  'git push origin docs/x --follow-tags',
  'git push --mirror',
  'git push --mirror origin',
];

const STORAGE_BRANCH_PUSH = [
  'git push origin gh-pages',
  'git push -u origin gh-pages',
  'git push origin HEAD:gh-pages',
  'git push origin +HEAD:gh-pages',
  'git push origin HEAD:refs/heads/gh-pages',
  'git push origin --delete gh-pages',
  'git push --delete origin gh-pages',
  'git push origin :gh-pages',
];

const ALLOWED_GH = [
  'gh pr view',
  'gh pr view 41 --json closingIssuesReferences',
  'gh pr create --title "docs: x" --body-file corpo.md',
  'gh pr edit 41 --add-label full-ci',
  'gh run list',
  'gh run view 123 --log-failed',
  'gh workflow list',
];

const MERGE_RUN_RELEASE = [
  'gh pr merge',
  'gh pr merge --help',
  'gh pr merge 41 --rebase',
  'gh workflow run',
  'gh workflow run pages.yml',
  'gh workflow run pages.yml -f operacao=retirar',
  'gh run rerun',
  'gh run rerun 123 --failed',
  'gh release',
  'gh release create v0.1.0-hml.1',
  'gh release delete v0.1.0-hml.1 --yes',
];

const ALLOWED_API = [
  'gh api repos/o/r/pulls --paginate',
  'gh api repos/o/r/commits/main --jq .sha',
  'gh api -X GET search/issues',
];

const WRITE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];
const METHOD_FLAGS = ['-X ', '-X', '--method ', '--method='];
const API_WRITE_METHOD = WRITE_METHODS.flatMap((method) =>
  METHOD_FLAGS.flatMap((flag) => [
    `gh api repos/o/r/inexistente ${flag}${method}`,
    `gh api ${flag}${method} repos/o/r/inexistente`,
  ]),
);

const FIELD_FLAGS = ['-f', '-F', '--field', '--raw-field', '--input'];
const FIELD_ENDPOINTS = ['repos/o/r/issues', 'user/keys'].flatMap((path) => [
  path,
  `/${path}`,
  `"${path}"`,
  `"/${path}"`,
  `'${path}'`,
  `'/${path}'`,
]);
const API_FIELD = FIELD_FLAGS.flatMap((flag) => {
  const value = flag === '--input' ? 'corpo.json' : 'title=x';
  return FIELD_ENDPOINTS.flatMap((endpoint) => [
    `gh api ${endpoint} ${flag} ${value}`,
    `gh api ${flag} ${value} ${endpoint}`,
  ]);
});

const ALLOWED_GRAPHQL = [
  "gh api graphql -f query='query { viewer { login } }'",
  "gh api graphql -f query='{ viewer { login } }'",
  `gh api graphql -f query='query($owner: String!) { repository(owner: $owner, name: "r") { pullRequest(number: 41) { reviewThreads(first: 50) { nodes { isResolved } } } } }' -F owner=o`,
];

const GRAPHQL_MUTATION = [
  `gh api graphql -f query='mutation { resolveReviewThread(input: {threadId: "x"}) { thread { id } } }'`,
  `gh api graphql -F query='mutation($id: ID!) { markPullRequestReadyForReview(input: {pullRequestId: $id}) { clientMutationId } }' -f id=x`,
  `gh api graphql --raw-field query="mutation Merge { mergePullRequest(input: {pullRequestId: 1}) { clientMutationId } }"`,
  `gh api graphql --field query='mutation { deleteRef(input: {refId: "x"}) { clientMutationId } }'`,
];

describe('travas dos agentes (.claude/settings.json)', () => {
  it('CA-006-04: nega o push de tag em todas as formas, sem perder regra existente nem barrar branch', () => {
    expect(denyRules()).toEqual(expect.arrayContaining(EXISTING_RULES));
    expect(notDenied(ALREADY_DENIED), 'regra existente que deixou de casar').toEqual([]);
    expect(denied(ALLOWED_GIT), 'comando liberado que foi barrado').toEqual([]);
    expect(notDenied(TAG_PUSH), 'comando que deveria ser negado').toEqual([]);
  });

  it('CA-006-04: nega o push e a exclusão da gh-pages, sem barrar o push de branch', () => {
    expect(denied(ALLOWED_GIT), 'comando liberado que foi barrado').toEqual([]);
    expect(notDenied(STORAGE_BRANCH_PUSH), 'comando que deveria ser negado').toEqual([]);
  });

  it('CA-006-04: nega merge, disparo, reexecução e release, mantendo leitura, criação e label de PR', () => {
    expect(denied(ALLOWED_GH), 'comando liberado que foi barrado').toEqual([]);
    expect(notDenied(MERGE_RUN_RELEASE), 'comando que deveria ser negado').toEqual([]);
  });

  it('CA-006-04: nega gh api com método de escrita, mantendo a leitura', () => {
    expect(denied(ALLOWED_API), 'comando liberado que foi barrado').toEqual([]);
    expect(notDenied(API_WRITE_METHOD), 'comando que deveria ser negado').toEqual([]);
  });

  it('CA-006-04: nega gh api com flag de campo em repos/ e user/, mantendo a leitura', () => {
    expect(denied(ALLOWED_API), 'comando liberado que foi barrado').toEqual([]);
    expect(notDenied(API_FIELD), 'comando que deveria ser negado').toEqual([]);
  });

  it('CA-006-04: nega mutation no graphql, mantendo a query de leitura', () => {
    expect(denied(ALLOWED_GRAPHQL), 'comando liberado que foi barrado').toEqual([]);
    expect(notDenied(GRAPHQL_MUTATION), 'comando que deveria ser negado').toEqual([]);
  });
});
