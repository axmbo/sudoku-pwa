# CHANGELOG do processo

Toda mudança aprovada em regra (`PROCESSO.md`, `CLAUDE.md`, constituição, skills, agentes) entra aqui com versão. Mudanças vêm de candidatas aprovadas em [melhorias.md](melhorias.md).

## v0.21 — 01/12/2026

Aprovado pelo Diretor em 01/12/2026, na retro do ciclo 07 (M-043 a M-046, todas na alternativa A, [melhorias.md](melhorias.md)):

- M-043: skill `implementar`, passo 1: manifestos preparados uma vez por parte, sem preparo por tarefa.
- M-044: skill `pdca`: uma linha de estimativa por spawn de revisão, com âncoras de `revisar`, delta e correção.
- M-045: agente `revisor`: Bash só para leitura (`git` e `gh` sem escrita, utilitários sem redirecionamento) e `npm run check`.
- M-046 ([#52](https://github.com/axmbo/sudoku-pwa/issues/52)): `PROCESSO.md` §5: só rodada reprovada soma no teto de 3, loop e PR juntos (skills `revisao`, `revisar` e `consulta` apontam); toda mudança enviada depois de aberto o PR é revisada; só o Diretor ignora achado, sem mudar o critério de saída. Das exceções da v0.20, duas vieram da redação, não do pedido do Diretor, que as manteve em 30/11/2026: correção anterior ao PR é revisada com ele; registrar a revisão não é correção.
- Revisão do [PR #53](https://github.com/axmbo/sudoku-pwa/pull/53) (corrigir aprovado pelo Diretor em 01/12/2026): lista reservada do `PROCESSO.md` §1 alinhada ao §5 (ignorar achado de qualquer severidade é do Diretor); descrição do `curador-pdca` ajustada à M-043; `rodadas_revisao` conta todas as rodadas (`metricas.md`).

## v0.20 — 30/11/2026

Determinado pelo Diretor em 30/11/2026, depois da revisão do [PR #51](https://github.com/axmbo/sudoku-pwa/pull/51) (M-042, [melhorias.md](melhorias.md)):

- `PROCESSO.md` §5: toda correção que atende a um achado é revisada no PR antes do merge, também quando a revisão é atendida em parte; revisão ignorada por inteiro não pede nova revisão. A skill `git-fluxo` aponta para a regra.

## v0.19 — 30/11/2026

Aprovado pelo Diretor em 29/11/2026 (M-006; texto proposto no [plano da spec 006](../../specs/006-homologacao/plan.md), aplicado na T10):

- `PROCESSO.md` §7, pipelines: a linha `tag`, que publicava no Pages qualquer tag na própria execução, vira três: tag de pré-versão (sem escrita no repositório nem no Pages), fim da execução da tag (publicação em homologação, [ADR 0009](../adr/0009-homologacao-no-github-pages.md)) e operações manuais na `main`.
- `PROCESSO.md` §7, SemVer: a publicação no endereço principal e o destino das tags sem marca de pré-versão dependem de spec própria.

## v0.18 — 30/11/2026

Aprovado pelo Diretor na retro do ciclo 06 (M-036 a M-041, [melhorias.md](melhorias.md); [revisão estrutural](revisoes/estrutural-ciclo-06.md)):

- M-036: o `pre-commit` roda também o projeto `repo` inteiro quando o commit toca script de produção em `scripts/`, inclusive `.sh`, e roda os testes sem as variáveis de repositório do git ([revisão do PR #46](https://github.com/axmbo/sudoku-pwa/pull/46#issuecomment-7277999995)); `verify-tag.test.ts` passa a isolar o ambiente; `PROCESSO.md` §7. Isenção de TDD no hook: configuração.
- M-037: skill `planejar`, passo 1: spec com consulta grava ADR e decisões em aberto antes do plano completo.
- M-038: skill `pdca`: minutos pela mediana do real; âncora de scripts e CI; fechamento em 92k.
- M-039: `metricas.md`: `obs` nova até 300 caracteres; script de coleta do real em issue própria ([#45](https://github.com/axmbo/sudoku-pwa/issues/45)).
- M-040: os 15k passam a contar só o manifesto (`PROCESSO.md` §4, `CLAUDE.md` regra 10, `metricas.md`); skill `gestao-contexto`, passo 2c, para tarefa de script.
- M-041: `PROCESSO.md` §6 sem a isenção "mudança só de contrato de tipo" (M-005).

## v0.17 — 29/11/2026

Pedido pelo Diretor (M-035, [melhorias.md](melhorias.md)):

- Skill nova `andamento` (`/andamento`): quadro no chat com os itens do MVP por fase e o estágio do ciclo atual, só leitura. Skill `retro`, passo 7: mostra o quadro no relatório final.
- Travas dos agentes (fora da M-035): spec 006, T01, commit `ceecb2c` (29/11/2026), que entrou na spec por decisão do Diretor no `/planejar`; registrado em 30/11/2026 pela [revisão do PR #41](../../specs/006-homologacao/revisao-pr41.md). São 45 regras `deny` novas em `.claude/settings.json`: envio de tag por várias formas (8) e da `gh-pages` (1); `gh pr merge`, `gh workflow run`, `gh run rerun` e `gh release` (4); `gh api` com método de escrita (16) ou campo (15); `graphql` com `mutation` (1). São contornáveis; as lacunas e o passo manual, ainda pendente, estão nas [notas da 006](../../specs/006-homologacao/notas.md) (T01).

## v0.16 — 29/11/2026

Aprovado pelo Diretor depois do merge do #39 (M-034, [melhorias.md](melhorias.md)):

- `PROCESSO.md` §1: autorizações permanentes P2 (push sem `--force` e PR nos passos em que a skill manda) e P3 (label `full-ci`), com a mesma vigência da P1; redação do critério 4. Skill `prosseguir`: exemplo de ação reservada ajustado.
- P2 estendida à retro (Diretor, 29/11/2026): skill `retro`, passo 6, faz push e PR depois das decisões, com revisão do `revisor`.

## v0.15 — 29/11/2026

Aprovado pelo Diretor (M-034, alternativa B, [melhorias.md](melhorias.md); [consulta 01](consultas/2026-11-29-faixas-de-decisao.md)). Piloto na spec 003:

- `PROCESSO.md` §1: bloco "Faixas de decisão" (faixas 1 e 3, faixa 2 só marcada, lista reservada, autorização permanente P1, critérios, registro e conferência); §3: `docs/process/decisoes.md`.
- `CLAUDE.md` regra 8 aponta para as faixas. Skills `prosseguir`, `retomar`, `revisao`, `pdca` e `retro` e agente `revisor`: ponteiros, conferência e medidas.
- Sem gatilho G5: skill `consulta`, template e agente `consultor` inalterados. P2 e P3 não aprovadas até aqui.
- Correções da revisão do PR #39 (aprovadas pelo Diretor): na faixa 2 o Orquestrador decide e registra; campo `marca`; o que não casar com os critérios vai para a faixa 3; P1 independe do piloto; skill `implementar` repassa a regra de comando longo e cita a exceção da M-031; a conferência do `revisor` excetua mudança decidida pelo Diretor; no `prosseguir`, a etapa roda até a ação reservada e para.

## v0.14 — 29/11/2026

Aprovado pelo Diretor na retro do ciclo 05 (M-029, M-031 e M-032, [melhorias.md](melhorias.md)):

- Skill `implementar`, passo 4: comando longo em `run_in_background`, sem laço `while pgrep -f` (M-029); parada de tarefa com escopo novo reabre estimativa e agentes, e medição acima de 5 min roda com o Orquestrador (M-031).
- Skill `pdca`, "Estimar": base pela mediana do real da mesma camada, âncoras de domínio e de fechamento, vazão de 0,6M tokens/h (M-032).
- Piloto M-024 descartado: sai da skill `implementar` 2.3; volta a valer um contexto por agente por tarefa (M-004).
- M-028 mantida, com nova medição na spec 003; M-030 mantida; M-033 decidida (TTL de 5 min mantido). Sem mudança de regra.

## v0.13 — 28/11/2026

Aprovado pelo Diretor (M-030, [melhorias.md](melhorias.md)):

- Skill `implementar`, passo 5, e agente `curador-pdca`: fechamento de tarefa em `haiku`, com conferência do diff pelo Orquestrador.
- Piloto M-024, só na spec 002 (Diretor, 28/11/2026): skill `implementar` 2.3 sem `/clear` de T01 a T04 enquanto os agentes ficarem abertos.

## v0.12 — 28/11/2026

Aprovado pelo Diretor (M-028, [melhorias.md](melhorias.md); M-021 alternativa B):

- Papel novo `consultor` (`.claude/agents/consultor.md`): `opus`, `effort: high`, só leitura, contexto próprio, só consultivo. Teste estático `tests/repo/consultor.test.ts` garante modelo, esforço e ferramentas.
- `PROCESSO.md` §1: escalonamento ao consultor (gatilhos G1 a G4, autoridade, fronteiras com `arquiteto` e `revisor`, uma rodada de esclarecimento); modelos com o orquestrador em `sonnet`. §3: `consulta-NN.md`. §5: G1 na 3ª rodada da revisão.
- Skill nova `consulta` e template `specs/_templates/consulta.md` (dossiê, parecer, decisão). Consulta nova sobre o mesmo tema ou spec, na mesma sessão, reaproveita o consultor aberto por `SendMessage` enquanto o contexto dele estiver abaixo de ~60k (Diretor, 28/11/2026).
- Gatilhos nas skills `revisar` (G1), `implementar` (G2, G3), `analisar` (G3) e `planejar` (G4); skills `pdca` e `retro` medem e avaliam as consultas.
- `CLAUDE.md` regra 5 e `.claude/settings.json` (`model: sonnet` para a sessão principal).

## v0.11 — 28/11/2026

Aprovado pelo Diretor na retro do ciclo 04 ([ciclo-04](retro/ciclo-04.md), [melhorias.md](melhorias.md)):

- M-024 (alternativa B), skill `implementar`: piloto de agentes vivos entre tarefas só na spec 002, com `spawns` e `cache_write` em `obs`; a regra M-004 só muda depois da medição.
- M-025, `.claude/settings.json` e skill `git-fluxo`: `git commit --no-verify`/`-n` negado por permissão; hook que barra, o agente relata e para.
- M-026 (a) e (b), skill `pdca`: reancorar só com 2 ou mais tarefas consecutivas acima de 1,5× do provável, pela mediana; reducer com propriedade tem pessimista 4×.
- M-027: issue `débito` [#33](https://github.com/axmbo/sudoku-pwa/issues/33) (duplicatas em `theme.contrast.test.ts` e rodada `disableBail`).
- `metrics.csv`: linhas 29 e 82 corrigidas (vírgula solta no `obs` gerava colunas a mais).

## v0.10 — 27/11/2026

Aprovado em bloco pelo Diretor na retro do ciclo 03 e na revisão estrutural ([estrutural-ciclo-03](revisoes/estrutural-ciclo-03.md), [melhorias.md](melhorias.md)):

- M-022, `metricas.md`: `min_real` = minutos de trabalho do subagente, sem a espera do Diretor (definição única).
- M-009(b), skill `pdca`: `min_est` provável = tokens prováveis ÷ 0,7M tokens/h, revista a cada retro.
- M-019 (alternativa B), skill `qualidade-web`: tarefa de CSS só fecha com capturas a 320, 390, 1280 px e 390 px a 200% de texto.
- M-020, skill `gestao-contexto`: manifesto de tarefa de UI traz exports de `game.ts`, projeto `ui` e seed, CA de texto fixo e ganchos da tarefa anterior.
- M-021, skills `pdca` e `retro`: toda retro mede o orquestrador pelas sessões de topo; trocar seu modelo só depois de 2 ciclos medidos, por decisão do Diretor.
- Skill `revisar`: o orquestrador não passa `model` ao acionar agente; vale o do frontmatter (o `qa-auditor` rodou sonnet por herança, apesar de declarar haiku).
- M-001 e M-018 descartadas. M-023 (teste de tamanho e links em `tests/repo/`) aprovada, implementação pendente em item próprio.

## v0.9 — 26/11/2026

Aprovado pelo Diretor depois da T04 da 005a ([melhorias.md](melhorias.md)):

- M-017, skill `tdd-dominio`: toda propriedade fast-check nasce no RED com timeout próprio (`PROP_TIMEOUT = 30_000`).

## v0.8 — 25/11/2026

Aprovado pelo Diretor na `/retro 004` ([ciclo-02](retro/ciclo-02.md); candidatas em [melhorias.md](melhorias.md)):

- M-012 e M-010 (ampliada), `PROCESSO.md` §6: define as vias 7a e 7b do commit `test`; 7b exige declaração em `tasks.md`; defeito achado no REFACTOR ou na revisão pede vermelho antes; o GREEN não implementa o ciclo seguinte. Template `specs/_templates/tasks.md`: campo "via 7b para mutantes" e "refazer por tipo" em "Testes esperados". A skill `tdd-dominio` só aponta.
- M-013, skills `revisar` (mutação completa antes do PR) e `tdd-dominio` (propriedade sob a config do Stryker).
- M-014 e M-002 (só a nota), agente `eng-testes`: fixture/gerador alcançam o estado coberto; TS7006 em cascata se tipa à mão. O `tsc-red-filter` não muda.
- M-015, skill `git-fluxo`: `Closes #N` no corpo do PR.
- Mantidas: M-001 (descartar na revisão do ciclo 03 sem ocorrência) e M-009(b).

## v0.7 — 24/11/2026

Pedido direto do Diretor depois da T05 da spec 004 ([M-011](melhorias.md)):

- `PROCESSO.md` §1, "Interação com o Diretor": pergunta só com os subagentes parados; só sobe decisão de Diretor (o detalhe com padrão sensato o Orquestrador decide e registra em `notas.md`); relatório gerencial com contexto, opções, recomendação e custo de desfazer; pergunta complexa uma por vez.
- Skill nova `/prosseguir`: depois do `/clear`, retoma e executa a etapa da linha **Próximo** do `estado.md`; para sem executar se houver divergência ou decisão do Diretor. `/retomar` continua para só ver o estado.
- Skill `gestao-contexto`: a linha **Próximo** traz um único comando de etapa. Skills `implementar` e `analisar` sugerem `/clear` + `/prosseguir`. `CLAUDE.md` e `PROCESSO.md` §4 e §5 apontam para o novo fluxo.
- Skills `especificar`, `planejar`, `revisar` e `retro` gravam a etapa seguinte na linha **Próximo** do `estado.md` e sugerem `/clear` + `/prosseguir`; `conferencia-claude-code.md` registra por que o `/prosseguir` lê o `SKILL.md` da etapa em vez de invocá-la (correções da revisão r1 do PR #15).

## v0.6 — 24/11/2026

Aprovado pelo Diretor na `/retro 001` ([ciclo-01](retro/ciclo-01.md); candidatas em [melhorias.md](melhorias.md)):

- M-003 (ampliada), agente `eng-testes`: retorno e corpo do commit de teste com `total N / falham F / passam P` e a falha do vermelho colada (3 de 7 tarefas ficaram sem).
- M-005, `PROCESSO.md` §6: a lista fechada ganha "mudança só de contrato de tipo, com comportamento já coberto"; a regra do v0.3 (isenção só por tarefa) ganha essa única exceção pontual. O `tsc-red-filter` não muda.
- M-006, skill `implementar`: antes de propor exceção a regra, buscar em `PROCESSO.md` e no CHANGELOG e citar a regra conflitante.
- M-007, skill `revisar` (passo 6, hoje passo 7): `estado.md` atualizado antes de abrir o PR.
- M-008, `metricas.md`: `testes_novos` = delta de testes do projeto na tarefa; o agente `eng-testes` aponta para lá.
- M-009 (a), skill `gestao-contexto`: o manifesto lista os contratos importados com linhas.

## v0.5 — 23/11/2026

Aprovado pelo Diretor ao fechar a T06 da spec 001 ([M-004](melhorias.md)):

- Skill `implementar`, passo 2.3: um contexto por agente por tarefa. A `eng-testes` e o `dev` abrem uma vez cada e recebem os vermelhos e GREENs seguintes da mesma tarefa por `SendMessage`. Três amostras com a regra (T03–T05) fecharam entre 0,54× e 0,76× do provável; a T06, em que o orquestrador não a seguiu, fechou em 1,05×.

## v0.4 — 23/11/2026

Aprovado pelo Diretor no vermelho (1) da T01 da spec 001, quando o pre-commit barrou o primeiro commit `test` de símbolo novo (TS2307 no import de `./units`):

- `PROCESSO.md` §6, "Motivo do vermelho", e §7, tabela de pipelines: num commit só de testes, o pre-commit roda o `tsc` e tolera apenas erro de símbolo inexistente (TS2305, TS2307, TS2339, TS2724); qualquer outro erro falha. O Diretor descartou duas alternativas: pular o `tsc` no RED, que deixaria passar erro de tipo real no teste, e `--no-verify` caso a caso.

## v0.3 — 23/11/2026

Aprovado pelo Diretor na análise de consistência da spec 001 (minor M2 da rodada 3):

- `PROCESSO.md` §6, "Motivo do vermelho": o teste falha por asserção. Única exceção: o primeiro teste de um símbolo novo pode falhar porque o símbolo não existe, e o corpo do commit declara isso e cola a falha. Não há stub antes do teste. O Diretor considerou e descartou duas alternativas: stub do `dev` num commit `chore` e stub da `eng-testes` no commit `test`. A skill `tdd-dominio`, o agente `eng-testes` e a skill `implementar` só apontam para o `PROCESSO.md`; o agente `dev` não precisa da regra e ficou como estava.
- Isenção de TDD só por tarefa, nunca pontual dentro de tarefa `tdd: sim`. Já é o que o `PROCESSO.md` §6 diz; o Diretor confirmou em 23/11/2026, e o `tasks.md` da 001 segue essa regra.

## v0.2 — 22/11/2026

Aprovado pelo Diretor após a revisão r1 do passo 5 da Fase 0 ([parecer](revisoes/passo-5-r1.md), minors 3 e 4):

- `PROCESSO.md` §6: a lista fechada de isenções de TDD ganha "teste de invariante sobre estado existente, sem código de produção novo", com o vermelho provado uma vez e descrito no corpo do commit.
- `PROCESSO.md` §6, guardrail 2: o hook do `dev` bloqueia também `*.snap`, `tests/`, `__arbitraries__/` e `__snapshots__/`, e falha fechado também se o `node` ou o script faltarem. Mudança em agente só vale em sessão nova.

## v0.1 — 22/11/2026

Versão inicial, derivada do `BOOTSTRAP.md` (agora em `docs/historico/`) com a contestação aprovada pelo Diretor ([plano-fase-0.md](plano-fase-0.md)):

- `curador-contexto` + `analista-pdca` fundidos em `curador-pdca`; 8 agentes.
- Todos os agentes em `sonnet` por padrão (`qa-auditor` em `haiku`); `opus` por tarefa com justificativa.
- `CLAUDE.md` ≤ 80 linhas; orçamento de contexto inicial de 15k tokens por subagente.
- 8 skills de atividade (`estimativa` + `pdca-retro` → `pdca`) e 7 pontos de entrada como skills (`/especificar`, `/planejar`, `/analisar`, `/implementar`, `/revisar`, `/retro`, `/retomar`), no lugar de `.claude/commands/`.
- Hook `SessionStart` injeta `docs/estado.md`; hook `PreToolUse` do `dev` bloqueia edição de testes.
- Lighthouse sem categoria PWA (checagens PWA próprias); 0 aprovações obrigatórias na `main`; rebase merge.
- Gerador determinístico por seed e versionado; avaliação de dificuldade por técnicas no MVP.
- `.claude/settings.json` nega toda a pasta `~/.ssh/**` (inclusive `*.pub`), `~/.gnupg/**` e `**/.env*`.
- SDD próprio (ADR 0002); GitHub + Renovate (ADR 0006).
