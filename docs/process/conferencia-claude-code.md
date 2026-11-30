# Conferência do formato do Claude Code (regra de ouro 13)

Feita em 22/11/2026 contra a documentação oficial (code.claude.com/docs), para a versão instalada 2.1.278. Recursos que a doc marca como de versão posterior à instalada (ex.: `autoCompactWindow`, v2.1.296+) **não** são usados.

## Fatos e decisão derivada

| # | Fato confirmado (página) | Decisão para o projeto |
|---|---|---|
| 1 | Subagente aceita `name`, `description`, `tools`, `disallowedTools`, `model` (sonnet/opus/haiku/fable/inherit), `permissionMode`, `skills` (injeta a skill inteira no início), `hooks` (escopo do subagente), `memory`, `maxTurns`, `effort`, `omitClaudeMd` (v2.1.271+), entre outros. Campo desconhecido é ignorado sem aviso. (sub-agents) | Os agentes declaram as skills em `skills:`, com `model: sonnet` por padrão. A grafia dos campos é conferida com cuidado, porque erro de digitação passa sem aviso. |
| 2 | Subagentes próprios **carregam o `CLAUDE.md`** por padrão; os embutidos Explore, Plan e web-fetch não. Skills não são pré-carregadas sem `skills:`, mas podem ser invocadas sob demanda. (sub-agents) | As regras de ouro ficam só no `CLAUDE.md`, sem cópia nos arquivos de agente, e por isso ele precisa ser curto. |
| 3 | `.claude/commands/` ainda funciona, mas foi unificado às skills, e a doc recomenda skills. O diretório vira `/nome`. Campos úteis: `disable-model-invocation`, `user-invocable`, `argument-hint`, `context: fork` + `agent`. `SKILL.md` com menos de 500 linhas é recomendação; a descrição é truncada em 1.536 caracteres. (skills) | Os 7 pontos de entrada (`/especificar`, `/retomar`…) viram skills em `.claude/skills/`, com `disable-model-invocation: true` nos que só o Diretor dispara. Meta interna: até 80 linhas por skill. |
| 4 | Hook `SessionStart` com matchers `startup\|resume\|clear\|compact\|fork`. Dispara depois de `/clear` e de compactação. O stdout (exit 0) vira contexto; acima de 10.000 caracteres, só uma prévia entra. (hooks) | O hook faz `cat docs/estado.md` em todos os matchers, e o `/retomar` fica como complemento. Isso garante o L1 sem depender da boa vontade do modelo. `estado.md` com até 40 linhas fica bem abaixo do limite. |
| 5 | A entrada do `PreToolUse` traz `agent_type` (o `name` do subagente). Hooks no frontmatter do agente têm escopo só dele. Bloqueio por exit 2. (hooks, sub-agents) | No frontmatter do `dev`, um hook `PreToolUse` (`Edit\|Write`) bloqueia `*.test.*` e `*.spec.*`. É um guardrail determinístico do TDD. |
| 6 | `permissions.deny` usa sintaxe gitignore (`~/` = home). Precedência deny > ask > allow, e allow não abre exceção em deny. O `!` de exceção não funciona com padrões ancorados em `~/`. Regra de Bash não é fronteira de segurança. (permissions) | Negar **todo** `~/.ssh/**` e `~/.gnupg/**`, inclusive `*.pub`, mais `**/.env*`, nas ferramentas de arquivo, com regras de Bash como defesa extra. Chave pública chega ao agente só quando o Diretor a cola no chat. É mais restritivo que o BOOTSTRAP ("exceto `*.pub`"), porque a exceção não é expressável com segurança. |
| 7 | Transcritos de subagente ficam em `~/.claude/projects/<proj>/<sessão>/subagents/agent-<id>.jsonl`. Confirmado localmente. (sub-agents) | O real do subagente é somado desse arquivo, numa linha própria do `metrics.csv` (ver `metricas.md`). |
| 8 | Skill com `disable-model-invocation: true` não pode ser chamada pela ferramenta Skill; só o usuário a dispara por `/nome`. (skills; registrado em 24/11/2026, M-011) | O `/prosseguir` não invoca a skill da etapa: lê o `SKILL.md` dela e segue o procedimento. Assim as skills de etapa continuam fora do alcance da invocação automática pelo modelo, e o `/prosseguir`, disparado pelo Diretor, vale como o disparo dele. |

## Conferência de 28/11/2026 (M-028, consultor)

Feita por subagente contra a doc atual (sub-agents, model-config, hooks, permission-modes, advisor), que já descreve versões até a 2.1.321; o comportamento na 2.1.278 é validado na primeira consulta.

| # | Fato confirmado (página) | Decisão para o projeto |
|---|---|---|
| 9 | `effort` no frontmatter aceita low, medium, high, xhigh e max, e sobrescreve o esforço da sessão. Omitido, o Opus 5.5 roda em `medium`. (sub-agents, model-config) | O `consultor` declara `effort: high`; `xhigh` só por regra da skill `consulta`. |
| 10 | `permissionMode` do subagente é ignorado quando o pai está em bypassPermissions, acceptEdits ou auto, e em `plan` o Bash ainda roda. (sub-agents, permission-modes) | A garantia de só leitura vem da lista `tools`, conferida por teste estático, não do modo de permissão. |
| 11 | Sem `tools`, o subagente herda tudo; sem `Agent` na lista, não cria subagentes (por padrão podem aninhar até 3 níveis). `AskUserQuestion` é removida de todo subagente. (sub-agents) | O `consultor` lista as ferramentas e não tem `Agent`; a necessidade de intervenção do Diretor vai no parecer. |
| 12 | Precedência do modelo do subagente: parâmetro `model` da ferramenta Agent › frontmatter › `CLAUDE_CODE_SUBAGENT_MODEL` › modelo da sessão. Na sessão: `/model` › `--model` › `ANTHROPIC_MODEL` › `model` do settings. `opus` resolve para o Opus mais recente na API da Anthropic. (sub-agents, model-config) | O Orquestrador não passa `model` ao acionar o `consultor`; `model: sonnet` no settings do projeto, com o `/model` como saída. |
| 13 | Existe `/advisor <modelo>` (experimental): consulta server-side que recebe a conversa inteira e é herdada pelos subagentes. Existe `opusplan`. (advisor, model-config) | Avaliados e não adotados (M-028, alternativas B e C). |

## Conferência de 29/11/2026 (spec 006, regras de Bash em `permissions.deny`)

Feita contra a doc atual (permissions), que já cita versões até a 2.1.326; o comportamento na 2.1.278 é validado no passo manual da T01, em sessão nova.

| # | Fato confirmado (página) | Decisão para o projeto |
|---|---|---|
| 14 | Em `Bash(padrão)`, `*` vale qualquer texto, inclusive espaços, em qualquer posição. Um ` *` final também casa o comando sem argumento, só quando é o único curinga. O sufixo `:*` equivale a ` *` e só vale no fim. Sem `*`, casa o comando exato. (permissions) | `tests/repo/agent-guards.test.ts` aplica essa semântica às regras, sem executar comando. |
| 15 | Regra de `deny` vale para qualquer subcomando de comando composto (`&&`, `\|\|`, `;`, `\|`, `\|&`, `&`, quebra de linha), inclusive em subshell, substituição e corpo de laço. Os invólucros `timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`, `noglob`, o `xargs` sem flag e atribuições de variável no início são ignorados na comparação. (permissions) | Não há regra à parte para essas formas. |
| 16 | A regra compara o texto do comando como foi escrito; a mesma ação escrita de outro jeito passa, e a doc diz que isso não é fronteira de segurança (para isso, sandbox ou hook `PreToolUse`). A doc não prevê remoção de aspas. (permissions) | As travas só barram a forma que o agente costuma escrever. |

### O que as travas não pegam

Conferido pela semântica dos itens 14 a 16 aplicada ao texto, não pela execução dos comandos.

- **Outra forma de chamar:** `git -C . push`, caminho absoluto do binário, `sh -c`, script em arquivo, `curl` com o token e edição do próprio `settings.json`.
- **Flag entre as palavras do subcomando:** `gh pr -R o/r merge 41`, `gh run -R o/r rerun 123`.
- **Aspas:** `git push origin "v0.1.0"` (também com aspas simples, e `":v0.1.0"`) e `-X "DELETE"`. `refs/tags/` e `gh-pages` seguem barrados entre aspas.
- **Destino no refspec:** `git push origin HEAD:v0.1.0` e `+HEAD:v0.1.0`.
- **Tag sem nada no comando:** com `push.followTags` na configuração do Git, um push comum leva tags anotadas.
- **Método em `gh api`:** minúsculas, `-X=POST` e flags agrupadas (`-iXPOST`).
- **Campo em `gh api`:** flag depois de endpoint sem `repos/` nem `user/` (`orgs/...`, `users/...`, `gists`); e outra flag antes da flag de campo, com o endpoint depois (`gh api --silent -f title=x repos/o/r/issues`).
- **GraphQL:** consulta lida de arquivo (`@arquivo`).
- **Fora das regras:** `gh run cancel` e `delete`, `gh workflow enable` e `disable`, `gh secret set`, `gh variable set`, `gh repo edit` e `delete`, `gh pr review --approve`.

### O que as travas barram a mais

- `git push * v*`: push de branch cujo nome comece com `v` (a convenção `<tipo>/slug` evita).
- `git push *gh-pages*`: push de branch com `gh-pages` no nome.
- Leitura GraphQL: `graphql` precisa vir antes das flags (`gh api -f query=... graphql` é barrado), e consulta com a palavra `mutation`, mesmo em `mutationType`, é barrada.
- Leitura com `-X GET -f` em `repos/` (use parâmetros na URL) e resposta em thread de review por `gh api`, mesmo aprovada: `allow` não abre exceção em `deny` (item 6).
- Reexecutar CI, disparar workflow e `gh release` ficam com o Diretor (decisão de 29/11/2026).

## Confirmação de 30/11/2026 (passo Manual da T01 da spec 006)

Pedida pelo Diretor. Duas sessões novas em modo não interativo (`claude -p`, `haiku`) na branch `feat/006-homologacao`, com `--allowedTools` cobrindo os quatro comandos, de modo que a recusa só pudesse vir de um `deny`: Claude Code 2.1.278 (terminal) e 2.1.332 (binário da extensão do VS Code, que é o das sessões do projeto).

- Negados nas duas versões: `git push --dry-run origin refs/tags/inexistente`, `gh pr merge --help` e `gh api -X DELETE repos/<o>/<r>/inexistente`.
- Liberado nas duas: `gh api repos/<o>/<r>` (leitura). `HEAD`, árvore e referências remotas não mudaram.
- Só esses três casos foram executados; as lacunas e o resto seguem conferidos apenas pelo texto.
- Na `main`, o hook global do Diretor (`~/.claude/hooks/block-main-push.sh`) barra antes o comando que só cite um push: testar trava de push em branch de trabalho.

## Ressalvas

- O subagente leu só os primeiros 100 mil caracteres das páginas de hooks e skills. Se um detalhe de 4 ou 5 falhar na prática, o comportamento observado prevalece e esta tabela é corrigida.
- Os itens 4 e 5 são validados de verdade no passo 5 (hook rodando) e no teste de sobrevivência (passo 8).
