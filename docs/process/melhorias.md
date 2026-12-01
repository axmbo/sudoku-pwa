# Melhorias candidatas do processo

Lições da retro viram candidatas aqui, escritas como diff de proposta. Só o Diretor aprova. Aprovada, a regra é promovida ao lugar mais barato que a garante (lint/teste/hook → skill → agente → `CLAUDE.md`) e registrada no [CHANGELOG-processo](CHANGELOG-processo.md). Procedimento: skill `pdca`.

Formato:

```
## M-NNN — <título> (ciclo NN, DD/MM/AAAA)
- Lição: ...
- Proposta (diff): ...
- Lugar de promoção: lint | teste | hook | skill <x> | agente <x> | CLAUDE.md
- Estado: candidata | aprovada em DD/MM (v0.N) | recusada (motivo)
```

## Candidatas

## M-001 — Typecheck do pre-commit ignora o que está fora do stage (ciclo 01, 23/11/2026)
- Lição: o `tsc` enxerga arquivos não rastreados e fora do stage; um vermelho guardado barrou outro commit e, no RED, um TS2339 em arquivo fora do stage passaria.
- Proposta (diff): `tsc-red-filter` / `pre-commit.sh` checam só os arquivos do stage (ou documentar a limitação na skill `tdd`).
- Lugar de promoção: hook
- Evidência do ciclo (retro 24/11/2026): sem nova ocorrência registrada em `notas.md` nas T02–T07; o `extra-pre-commit-v0.4` (63k) tratou só o vermelho de símbolo novo, não o stage. Amostra única.
- Reavaliação (retro 25/11/2026, ciclo 02): nenhuma ocorrência nas 8 tarefas da 004 (15 tarefas sem recorrência). **Recomendação: manter até a revisão estrutural do ciclo 03 e descartar se seguir sem ocorrência** (regra de 5 ciclos sem uso; o custo de manter é nulo, o de implementar um hook por filtro de stage não se paga sem recorrência).
- Reavaliação (revisão estrutural do ciclo 03, 27/11/2026): nenhuma ocorrência nas 12 tarefas da 005a (27 tarefas sem recorrência em 3 ciclos; `notas.md` da 005a não cita stage fora do índice). **Recomendação: descartar**, conforme o critério fixado; reabre-se com uma ocorrência nova. Ver [estrutural-ciclo-03](revisoes/estrutural-ciclo-03.md).
- Estado: **descartada** em 27/11/2026 (Diretor, revisão estrutural do ciclo 03): sem ocorrência em 27 tarefas

## M-002 — Tolerar TS7006 no vermelho (ciclo 01, 23/11/2026)
- Lição: símbolo inexistente gera TS7006 em cascata; a `eng-testes` anotou o tipo à mão.
- Proposta (diff): incluir TS7006 na lista tolerada do `tsc-red-filter` ou documentar a anotação manual no agente `eng-testes`.
- Lugar de promoção: hook
- Evidência do ciclo (retro 24/11/2026): sem nova ocorrência em `notas.md` nas T02–T07. Amostra única.
- Reavaliação (retro 25/11/2026, ciclo 02): reincidiu na T02 da 004 (TS7006 em cascata barrou o pre-commit; a `eng-testes` tipou à mão, `notas.md`); 2 ocorrências em 15 tarefas, ambas resolvidas com a anotação manual. **Recomendação: promover só a opção documental** (uma linha no agente `eng-testes`, que tem 33 linhas de limite 40: "TS7006 em cascata no vermelho de símbolo novo: tipe o parâmetro à mão"); não mexer no `tsc-red-filter`, para não afrouxar o RED.
- Estado: **promovida** em 25/11/2026 (v0.8), só a nota de uma linha no agente `eng-testes`; `tsc-red-filter` inalterado

## M-003 — Brief da eng-testes com contagens em formato fixo (ciclo 01, 23/11/2026)
- Lição: no vermelho 1 da T02 a mensagem de commit saiu com contagem confusa de testes (o orquestrador fez amend).
- Proposta (diff): o brief da `eng-testes` exige a linha `total N / falham F / passam P` no retorno e no corpo do commit de teste.
- Lugar de promoção: agente eng-testes
- Evidência do ciclo (retro 24/11/2026): o débito de `estado.md` aponta commits de T02, T03 e T06 sem o vermelho no corpo, então o problema de forma do commit de teste se repetiu em 3 de 7 tarefas. Reforça a M-003, com contagem ou vermelho no corpo.
- Estado: **promovida** em 24/11/2026 (v0.6) ao agente `eng-testes`, ampliada com a falha colada no corpo

## M-004 — Reaproveitar o contexto de eng-testes e dev entre vermelhos (ciclo 01, 23/11/2026)
- Lição: na T03 cada agente ficou num único contexto (SendMessage) por 5 vermelhos; tokens reais por vermelho da eng-testes: T01 21k, T02 41k, T03 12,8k; o dev gastou 9,5k por ciclo. T03 fechou em 0,56x o provável (111,8k contra 200k). Amostra de uma tarefa; confundida com o tamanho de cada vermelho.
- Proposta (diff): `/implementar` (skill) manda cada vermelho/GREEN seguinte da mesma tarefa por SendMessage ao agente já aberto; agente novo só ao trocar de tarefa.
- Lugar de promoção: skill `implementar`
- Estado: **promovida** à skill `implementar` (passo 2.3) pelo Diretor em 23/11/2026, após a T06; CHANGELOG-processo v0.5
- Segunda amostra (T04, 23/11/2026): mesmo padrão (spawn + 1 SendMessage por agente). Tokens reais (log jsonl, dedup por `message.id`): eng-testes 49,1k (24,6k por vermelho), dev 26,5k (13,2k por GREEN); total 75,6k = 0,76× o provável (100k). Sem leitura fora do manifesto. Dois vermelhos por tarefa diluem pouco o custo fixo do spawn, então o por-ciclo sobe contra a T03 (12,8k e 9,5k), mas segue abaixo do provável. Duas amostras abaixo do provável (0,56× e 0,76×), confundidas com o tamanho da tarefa. Recomendação: promover à skill `implementar`; decisão do Diretor.
- Terceira amostra (T05, 23/11/2026): mesmo padrão (spawn + 1 SendMessage por agente). Tokens reais (log jsonl, dedup por `message.id`): eng-testes 48,3k (24,2k por vermelho), dev 32,4k (16,2k por GREEN); total 80,7k = 0,54× o provável (150k). O harness reportou 44,4k e 33,5k (soma 78k): diverge do log em ~3%; vale o log. 5 leituras fora do manifesto (eng-testes 2, dev 3), contra 0 na T04. Três amostras abaixo do provável (0,56×, 0,76×, 0,54×); o por-ciclo sobe com o tamanho do arquivo de teste (`board.test.ts`). Recomendação inalterada: promover; decisão do Diretor.
- T06 (23/11/2026), **M-004 não aplicada** (falha do orquestrador, confirmada): 6 subagentes, um spawn por ciclo, sem SendMessage. Não é contra-amostra da melhoria; é amostra do custo de não segui-la. Tokens reais (log jsonl, dedup por `message.id`): eng-testes 140,0k (46,7k por vermelho; ~40k de cache write por spawn), dev 70,9k (23,6k por GREEN); total 211,0k = 1,05× o provável (200k), contra 0,54× a 0,76× nas três amostras com SendMessage. O harness reportou 213,3k (diverge ~1,1%; vale o log). Confundida com o tamanho da tarefa (3 ciclos, `board.test.ts` de ~8,2k tokens); o custo fixo de ~40k de cache write por spawn explica quase todo o excesso. Como a regra vivia só na memória do orquestrador, o Diretor aprovou promovê-la à skill.

## M-005 — Vermelho só de tipo não cabe no §6 (revisão r1 da spec 001, 24/11/2026)
- Lição: o R1-01 (assinaturas `number` → `unknown` em `placeValue`/`eraseValue`) só tem vermelho de tipo (TS2345), porque o comportamento em runtime já estava coberto. O pre-commit só tolera erros de símbolo inexistente, e a lista fechada de isenções não cobre mudança só de contrato. O Diretor autorizou exceção pontual: teste e produção num único commit `fix(domain)`, com o `tsc` vermelho no corpo.
- Proposta (diff): incluir na lista fechada do `PROCESSO.md` §6 "mudança só de contrato de tipo, com comportamento já coberto (vermelho do `tsc` colado no corpo do commit)"; não ampliar o `tsc-red-filter`, para não afrouxar o RED de todos os ciclos.
- Conflito: a exceção contraria a regra do [CHANGELOG-processo](CHANGELOG-processo.md) v0.3 ("isenção de TDD só por tarefa, nunca pontual dentro de tarefa `tdd: sim`"), confirmada pelo Diretor em 23/11/2026. O orquestrador não sinalizou o conflito ao propor a exceção; achado PR-04 da revisão do PR #2. O Diretor manteve a exceção em 24/11/2026.
- Lugar de promoção: `PROCESSO.md` §6 (e revisão da regra do v0.3)
- Evidência do ciclo (retro 24/11/2026): ocorrência única (R1-01), sem outra necessidade de vermelho só de tipo nas 7 tarefas; o custo do commit único foi baixo (correção R1-01 + R1-03: 68k de subagentes).
- Recomendação do curador: aprovar a classe "só contrato de tipo" no §6 e emendar a regra do v0.3 para "pontual só nessa classe, declarada em `notas.md`"; mantém a regra por tarefa para todo o resto.
- Estado: **promovida** em 24/11/2026 (v0.6) ao `PROCESSO.md` §6, com a emenda da regra do v0.3

## M-006 — Sinalizar conflito com regra existente ao propor exceção (ciclo 01, 24/11/2026)
- Lição: o orquestrador propôs a exceção do R1-01 sem avisar que contrariava a regra do v0.3; o conflito só apareceu na revisão do PR (PR-04).
- Proposta (diff): na skill `implementar`, passo de exceção: "antes de propor exceção a uma regra, grep em `PROCESSO.md` e `CHANGELOG-processo.md` pelo tema; se houver regra, cite-a na pergunta ao Diretor".
- Lugar de promoção: skill `implementar`
- Estado: **promovida** em 24/11/2026 (v0.6) à skill `implementar`

## M-007 — `estado.md` atrasado no PR (ciclo 01, 24/11/2026)
- Lição: o PR #2 foi aberto com `estado.md` ainda apontando `/revisar 001` como próximo, sem r1, r2 nem M-005 (PR-01).
- Proposta (diff): o checklist da skill `revisar` ganha "`estado.md` reflete o estado do PR (revisão, próximo passo)", e o `curador-pdca` o atualiza antes de abrir o PR.
- Lugar de promoção: skill `revisar`
- Estado: **promovida** em 24/11/2026 (v0.6) à skill `revisar`

## M-008 — `testes_novos` com definição única (ciclo 01, 24/11/2026)
- Lição: na T05 a coluna trouxe 10 (só o `placeValue`) quando o delta do projeto era 18 (240 para 258) (PR-02); a T02, a T04 e a T06 já usavam o delta.
- Proposta (diff): `metricas.md` define `testes_novos` = delta de testes do projeto na tarefa (`vitest` antes e depois), e o brief da `eng-testes` pede os dois totais.
- Lugar de promoção: `docs/process/metricas.md` (e agente `eng-testes`)
- Estado: **promovida** em 24/11/2026 (v0.6) a `metricas.md`

## M-009 — Calibrar estimativa de minutos e manifesto com contratos (ciclo 01, 24/11/2026)
- Lição: minutos de subagentes nas tarefas somam 59, mas só o log de tokens é confiável; o orquestrador mediu vazão ~1,04M tokens/h ativa (não reverificada). T05 teve 5 leituras fora do manifesto (`Result`, `units`, `conflicts`, `package.json`, `stryker.config.json`).
- Proposta (diff): na skill `pdca` (Estimar), `min_est` provável = tokens prováveis / vazão medida, com a vazão revista a cada ciclo; na skill `gestao-contexto`, manifesto de tarefa que usa `Result`/`Unit`/`CellConflict` inclui esses contratos por linhas.
- Lugar de promoção: skill `pdca` e skill `gestao-contexto`
- Estado: **promovida** em 24/11/2026 (v0.6) só a parte (a), à skill `gestao-contexto`; parte (b) (`min_est` pela vazão) **promovida** em 27/11/2026 (v0.10) à skill `pdca` (Estimar, passo 3), vazão 0,7M tokens/h
- Reavaliação (retro 25/11/2026, ciclo 02): vazão de `eng-testes` com tokens e minutos medidos na 004 (T01 a T08, relógio): 0,16M a 1,13M tokens/h, mediana ~0,67M (a informada de ~1,04M no ciclo 01 fica no topo); os minutos estimados (320) ficaram 2,6× acima dos 124,6 medidos, e 6 de 17 linhas têm `min_real` n/d. Dispersão de 7× não permite uma vazão única. **Recomendação: manter como candidata** (mantida pelo Diretor em 25/11/2026); reavaliar na revisão estrutural do ciclo 03, exigindo `min_real` em todas as linhas (hoje n/d demais) e, se promover, `min_est = tokens_est / 0,67M por hora` por agente, e não uma constante global.
- Reavaliação (revisão estrutural do ciclo 03, 27/11/2026): 005a tem `min_real` em todas as linhas de tarefa; vazão = 1,03M / 69,8 min = 0,88M tokens/h (004: 1,19M / 124,6 min = 0,57M/h); os minutos estimados (385) ficaram 5,5× acima dos medidos (004: 2,6×). A dispersão entre ciclos caiu a 1,5× (era 7× por linha). **Recomendação (aprovada em 27/11/2026, v0.10): promover (b)** com vazão única de 0,7M tokens/h, revista a cada ciclo, não por agente (a amostra por agente é pequena), e só depois de M-022 alinhar a definição de `min_real`. Alternativa: manter candidata mais um ciclo (custo: estimativa de minutos segue 3× a 5× alta).

## M-010 — Prever a via 7b no template de tasks.md para mutantes (ciclo 02, 24/11/2026)
- Lição: na T01 da 004, mutantes sobreviventes em `canUndo`/`canRedo` só se mataram com `Game` montado à mão, num `test` isolado nascido verde (via 7b, commit 51b359e, aceito pelo Diretor em 24/11/2026); a tarefa era `tdd: sim` e não declarava isso. Origem: `specs/_arquivo/004-estado-de-jogo/notas.md`, descoberta 3.
- Proposta (diff): `specs/_templates/tasks.md` ganha, por tarefa, campo opcional "via 7b para mutantes: sim/não (estado ainda não alcançável pela API; `Game` montado à mão)".
- Lugar de promoção: `specs/_templates/tasks.md` (e `PROCESSO.md` §6 se citar a via)
- Reavaliação (retro 25/11/2026, ciclo 02): ocorrências em T01 (51b359e), T02 (3 pontos), T03 (refazível à mão), T04 (tipo diferente: refazer por tipo, achado só no Stryker); sem ocorrência em T05 a T08. 7a/7b continuam sem definição em `PROCESSO.md`, `.claude/skills/` e `.claude/agents/` (R1-02). **Recomendação: promover**, ampliada: campo "via 7b para mutantes" no template de tasks, mais "refazer por tipo de jogada" em "Testes esperados" quando houver desfazer/refazer, e a definição de 7a/7b no `PROCESSO.md` §6 (ver M-012, que a complementa).
- Estado: **promovida** em 25/11/2026 (v0.8), ampliada: campo 7b e "refazer por tipo" no template de tasks, definição de 7a/7b no `PROCESSO.md` §6 (com a M-012)

## M-011 — Interação com o Diretor e comando `/prosseguir` (ciclo 02, 24/11/2026)
- Lição: na T05 da 004, perguntas chegavam ao Diretor com subagentes ainda rodando (saída nova enquanto ele respondia) e em todos os níveis, inclusive detalhe de teste, sem contexto suficiente. Retomar exigia `/clear`, `/retomar` e saber qual era a próxima etapa.
- Proposta (diff): `PROCESSO.md` §1 ganha "Interação com o Diretor" (pergunta só com tudo parado; só decisão de Diretor sobe; relatório gerencial; complexa uma por vez). Skill nova `/prosseguir` executa a etapa da linha **Próximo** do `estado.md`, que passa a trazer um único comando. O `/clear` continua manual (a skill não o dispara).
- Lugar de promoção: `PROCESSO.md` §1 e §5; skill `prosseguir`; skills `retomar`, `implementar`, `analisar`, `gestao-contexto`; `CLAUDE.md` ("Ao começar").
- Estado: aprovada em 24/11/2026 (v0.7), por pedido direto do Diretor, fora de retro.

## M-012 — Definir 7a/7b e exigir vermelho antes de corrigir defeito (ciclo 02, 25/11/2026)
- Lição: na revisão r1 da 004, R1-01 (comportamento novo no commit `refactor` dc9708e, coberto só depois em ddac5f8) e R1-02 (commits `test` nascidos verdes em tarefas `tdd: sim`: e614b26, a8ea390, 63444ce, ddac5f8, rotulados "7a" sem a definição existir) eram major; o Diretor aceitou por escrito, sem reescrever histórico. O GREEN também adiantou ciclos seguintes (T07, T08). Origem: `specs/_arquivo/004-estado-de-jogo/notas.md`, revisão r1.
- Proposta (diff): `PROCESSO.md` §6 define 7a (commit `test` que falha pelo vizinho do que muda) e 7b (nasce verde: só para mutante/estado inalcançável, declarado em `tasks.md`); acrescenta "defeito achado no REFACTOR ou na revisão pede um vermelho antes, nunca comportamento novo em `refactor`" e "o GREEN não implementa o ciclo seguinte". A skill `tdd-dominio` aponta para o §6, sem copiar.
- Lugar de promoção: `PROCESSO.md` §6 (regra), skill `tdd-dominio` (ponteiro)
- Estado: **promovida** em 25/11/2026 (v0.8) ao `PROCESSO.md` §6; a skill `tdd-dominio` só aponta

## M-013 — Mutation completo antes do PR e propriedades sob Stryker (ciclo 02, 25/11/2026)
- Lição: o job `mutation` do PR #16 falhou 2 vezes (timeout de 5 s por teste sob `perTest`; 5ec38aa e d191a54) e travou a spec depois da revisão; o Stryker incremental relatou 2 sobreviventes e o completo 8 (cache incremental suspeito). A solução do Diretor (opção C) foi `vitest.stryker.config.ts` com timeout de 120 s e no máximo 10 rodadas por propriedade; rodada completa local 22 min, CI 17m44s. Custo em tokens n/d (orquestrador, sem log).
- Proposta (diff): skill `revisar` (ou `implementar`, último passo): "antes de abrir o PR, rode a mutação completa (`full-ci` ou local) no que mudou; o incremental só serve para iterar e não fecha tarefa". Skill `tdd-dominio`: propriedade nova roda sob a config do Stryker (limite de rodadas), e teste de tempo fica fora dela. Issue [#17](https://github.com/axmbo/sudoku-pwa/issues/17) cobre o cache incremental no CI.
- Lugar de promoção: skill `revisar` e skill `tdd-dominio`
- Estado: **promovida** em 25/11/2026 (v0.8) às skills `revisar` (passo 5) e `tdd-dominio`

## M-014 — Fixture e gerador alcançam os estados que o teste quer (ciclo 02, 25/11/2026)
- Lição: T02 e T03 usaram células "vazias" que eram pistas (fixture só com vazias na diagonal e em (2,7); o `dev` descartou a produção e devolveu à `eng-testes`, d4a3943 e 26410a0); na T06 o gerador quase não produzia estados com refazível e o mutante sobreviveu. Três ocorrências em 8 tarefas, todas descobertas só no GREEN ou no mutante.
- Proposta (diff): agente `eng-testes` (ou skill `tdd-dominio`): "fixture com poucas vazias lista as células vazias em comentário no arquivo; gerador de propriedade prova com mutante manual que alcança o estado coberto".
- Lugar de promoção: agente `eng-testes` (33 de 40 linhas) ou skill `tdd-dominio` (41 de 80)
- Estado: **promovida** em 25/11/2026 (v0.8) ao agente `eng-testes`

## M-015 — PR fecha a issue com palavra-chave que o GitHub reconhece (ciclo 02, 25/11/2026)
- Lição: o PR #16 trazia "Fecha #14" no corpo; o GitHub só reconhece palavras em inglês (`Closes`, `Fixes`, `Resolves`), então `closingIssuesReferences` ficou vazio e a issue #14 seguiu aberta após o merge (25/11/2026 10:08 BRT).
- Proposta (diff): skill `git-fluxo` (modelo do corpo do PR): "a linha de fechamento usa `Closes #N` (em inglês)"; conferir `closingIssuesReferences` ao abrir o PR.
- Lugar de promoção: skill `git-fluxo` (46 de 80 linhas)
- Estado: **promovida** em 25/11/2026 (v0.8) à skill `git-fluxo`

## M-016 — Propriedade da 004 estoura o timeout de 5 s sob carga (005a T02, 26/11/2026)
- Lição: `game.prop.test.ts` > "CA-004-22: won se e só se..." levou 5167 ms com a suíte inteira em paralelo (load average ~3,6) e falhou o gate; isolado leva ~1,2 s e a 2ª rodada passou. Teste instável por tempo trava o `npm run check` sem defeito real.
- Proposta (diff): dar `timeout` explícito (ex.: 15 s) ou reduzir `numRuns` nessa propriedade, em item de backlog próprio (não na tarefa da UI); avaliar issue `débito` para o Diretor. Sem regra nova no processo.
- Lugar de promoção: teste/config (`vitest.config.ts`), fora de skill e agente
- Estado: corrigida em `55c4efa` (timeout próprio de 30 s na CA-004-22, rodadas e seeds intactas; Diretor, 26/11/2026); issue [#23](https://github.com/axmbo/sudoku-pwa/issues/23) fecha com o merge do PR da 005a

## M-017 — Template de teste de propriedade já nasce com timeout próprio (005a T04, 26/11/2026)
- Lição: as 8 propriedades fast-check do `reducer` (UI) estouraram os 5 s no `npm run check` completo, mesmo defeito do #23 / `55c4efa`; o `dev` parou o GREEN, o orquestrador tirou o `reducer.ts`, a eng-testes ajustou o RED (`9dbd375`) e o `dev` recolocou o arquivo: uma rodada extra de cada um (T04 1,35x o provável).
- Proposta (diff): no template de propriedade (skill `tdd-ciclo` ou o exemplo do agente `eng-testes`), declarar `const PROP_TIMEOUT = 30_000` e passá-lo a toda propriedade já no RED. Sem regra nova de processo; M-016 corrige só a CA-004-22.
- Lugar de promoção: template/skill (o mais barato que garante); alternativa: teste estático que rejeite `fc.assert` sem timeout
- Estado: **promovida** em 26/11/2026 (v0.9) à skill `tdd-dominio` (seção property-based); o teste estático ficou de fora

## M-018 — Teste que depende de contagem no puzzle fixo deriva a contagem do `FIXED_PUZZLE` (005a T05, 26/11/2026)
- Lição: 2 testes de `sameValue` (CA-005-05) assumiram dois 5 no puzzle fixo, mas há três (o terceiro, dado em (1,5)); o `dev` pegou no GREEN, desfez a produção e voltou ao RED: uma rodada extra de eng-testes e dev (T05 fechou em 0,72x, mas a rodada custou ~1 passe de cada). Ocorrência única.
- Proposta (diff): em `eng-testes` ou na skill `tdd-dominio`/de UI, uma linha: "teste que depende de contagem ou posição no puzzle fixo calcula o valor a partir de `FIXED_PUZZLE` (ou confere no arquivo antes), nunca de memória".
- Lugar de promoção: skill de teste de UI ou agente `eng-testes`; alternativa: manifesto de testes de UI traz as contagens por dígito do puzzle fixo
- Reavaliação (ciclo 03, 27/11/2026): não repetiu de T06 a T12 (`notas.md`); ocorrência única em 12 tarefas. **Recomendação: descartar** (custo de manter é nulo, mas uma linha no agente `eng-testes`, 35 de 40, não se paga sem recorrência).
- Estado: **descartada** em 27/11/2026 (Diretor): ocorrência única

## M-019 — Inspeção visual do build antes da primeira revisão (ciclo 03, 27/11/2026)
- Lição: depois da r1 saída, a inspeção visual do Diretor achou defeitos de acabamento (teclado, "Apagar" a 200%, degrau de 1 px) que a revisão de código não pega: T11, T12, r2, r3 custaram 151,6k (8% do real de subagentes) e geraram #26 e #27. A r2 só achou os minors porque usou capturas (320, 390, 1280, 390-200).
- Proposta (diff): skill `revisar`, antes da r1 de spec com UI: o `qa-auditor` (ou o `dev` na T07) gera capturas do build em 320, 390, 1280 px e 390 px com texto a 200%, grava em `specs/NNN-*/capturas/` fora do git (ou no diretório de artefatos do CI) e o `revisor` as lê junto do diff. Alternativa B: tarefa de CSS (isenta de TDD) fecha com as mesmas capturas anexadas à `notas.md`. Alternativa C: nada (a inspeção segue com o Diretor).
- Prós/contras: A e B antecipam o defeito para uma rodada só (economia estimada de 1 a 2 revisões, 30k a 70k); custo ~10k a 15k de qa-auditor por ciclo de UI; C não custa nada e depende do Diretor. **Recomendação: B** (o mais barato: a T07 já existe e o E2E já abre o build; a captura é um passo do Playwright).
- Lugar de promoção: skill `revisar` (A) ou template de tasks para tarefa de CSS (B)
- Estado: **promovida** em 27/11/2026 (v0.10), alternativa B, à skill `qualidade-web` (seção "Tarefa de CSS/layout"): o lugar mais barato, pois o `dev` e o `qa-auditor` já a carregam e ela já trata zoom e acessibilidade

## M-020 — Checklist de manifesto para tarefa de UI (ciclo 03, 27/11/2026)
- Lição: `notas.md` da 005a registra leituras fora do manifesto repetidas: exports de `game.ts` (`getGameStatus`/`GameStatus`) em T04, T05 e T06; `vitest.config.ts` (projeto `ui`) e a convenção de seed em T01 e T02; CA com texto fixo na T03; seletores e ganchos na T08 (9 arquivos). A M-009(a) cobriu só `Result`/`Unit`/`CellConflict`.
- Proposta (diff): skill `gestao-contexto`, "Montar um manifesto": passo 2b "tarefa de UI inclui: assinaturas dos exports de `src/domain/game.ts` usados (por linhas), o projeto `ui` de `vitest.config.ts`, a convenção de seed, os CA de texto fixo e, para E2E/CSS, a lista de classes e ganchos da tarefa anterior".
- Prós/contras: três linhas na skill (42 de 80), corta ~2 a 3 leituras por tarefa de UI; risco: manifesto maior (+0,3k a 1k), ainda longe dos 15k. Alternativa: um manifesto-base de UI em `docs/process/` que os manifestos referenciam (mais um arquivo para manter). **Recomendação: as 3 linhas na skill.**
- Lugar de promoção: skill `gestao-contexto`
- Estado: **promovida** em 27/11/2026 (v0.10) à skill `gestao-contexto` (passo 2b)

## M-021 — Medir o orquestrador na retro (ciclo 03, 27/11/2026)
- Lição: nos 3 ciclos o orquestrador foi `n/d`, mas o log de topo existe. Medição do ciclo 03 (sessões de topo de 25/11 13:08Z a 27/11 19:30Z, dedup por `message.id`, modelo `claude-opus-5-5`): 1,86M tokens (in 928 + cache write 1.647.923 + out 213.991 = 1.862.842), contra 1,84M de todos os subagentes rastreados. É teto: a janela inclui a retro do ciclo 02 e o v0.8/v0.9. O custo do orquestrador é metade do ciclo e nunca entrou na âncora.
- Proposta (diff): skill `pdca`, "Coletar o real": passo "orquestrador: some as sessões de topo do intervalo do ciclo (jq da skill, um arquivo por sessão), em linha `orquestrador` de `metrics.csv`, com a ressalva de que a janela pode incluir trabalho fora da spec". Alternativa B: trocar o modelo do orquestrador para sonnet em ciclos de implementação (decisão do Diretor, custo menor, risco de pior coordenação); C: não medir.
- Prós/contras: A custa uma consulta `jq` por retro (~2k de tokens) e conserta a âncora; B é a maior alavanca de custo, mas sem dado de qualidade; C mantém o ponto cego. **Recomendação: A agora; B só depois de 2 ciclos medidos** (decisão sobre o modelo é do Diretor).
- Lugar de promoção: skill `pdca` e `metricas.md`
- Estado: **promovida** em 27/11/2026 (v0.10) à skill `pdca` (Coletar o real, passo 4) e à skill `retro`; troca de modelo do orquestrador só após 2 ciclos medidos, por decisão do Diretor. Alternativa B decidida em 28/11/2026, com 2 ciclos medidos (03, teto, e 04): orquestrador em `sonnet` junto com a M-028 (v0.12)

## M-022 — `min_real` com uma definição só (ciclo 03, 27/11/2026)
- Lição: `metricas.md` define `min_real` como relógio com a espera do Diretor; a 005a registrou o tempo de trabalho do subagente (duração da notificação ou do log), e a 004 misturou as duas formas. Sem definição única, a vazão da M-009(b) não é comparável.
- Proposta (diff): `metricas.md` (Tempo): "`min_real` = minutos de trabalho do subagente (duração do log ou da notificação), sem a espera do Diretor; espera e relógio vão em `obs`". Alternativa: manter o relógio e medir a espera à parte (o log não separa).
- Prós/contras: a primeira casa com `min_est` (trabalho, sem espera) e com a prática de 2 ciclos; a segunda exige dado que o log não dá. **Recomendação: a primeira**, antes de promover M-009(b).
- Lugar de promoção: `docs/process/metricas.md`
- Estado: **promovida** em 27/11/2026 (v0.10) a `docs/process/metricas.md` (definição única de `min_real`)

## M-023 — Teste estático de tamanho e de links dos arquivos de processo (ciclo 03, 27/11/2026)
- Lição: a higiene de tamanho (`wc -l`, `estado.md` já em 40 de 40) e a conferência de links relativos (o arquivamento da 005a exigiu corrigir `../../docs/` e `../005b-...` à mão) são checklist manual a cada retro. Nenhum teste em `tests/repo/` cobre isso.
- Proposta (diff): `tests/repo/processo.test.ts` (vitest, mesmo projeto de `readme-unico.test.ts`): `CLAUDE.md` ≤ 80, `estado.md` ≤ 40, corpo de agente ≤ 40, skill ≤ 80 linhas; e todo link markdown relativo em `docs/`, `specs/`, `.claude/` aponta para arquivo existente. Alternativa B: script no `npm run check`; C: manter manual.
- Prós/contras: A usa a infraestrutura que já roda no `check` e no CI, sem ferramenta nova (regra global de documentação); custo de escrever ~1 tarefa pequena (TDD aplica); risco: links com âncora e fora de `docs/` geram falso positivo, resolvido ignorando `#`. **Recomendação: A**, como item de backlog próprio, não nesta retro.
- Lugar de promoção: teste (`tests/repo/`)
- Estado: **aprovada em 27/11/2026, implementação pendente** (item de backlog próprio: [#28](https://github.com/axmbo/sudoku-pwa/issues/28))

## M-024 — Agentes vivos entre tarefas, RED/GREEN por SendMessage (ciclo 04, 28/11/2026; proposta do Diretor)
- Lição: a M-004 (skill `implementar`, passo 2.3) já manda os vermelhos e GREENs da mesma tarefa ao agente aberto, mas fecha o agente ao trocar de tarefa. Em T03 a T10 o `cache write` (`tokens_cache_write_real`) soma 979k dos 1,23M de tokens das tarefas (80%); T01 e T02 sem quebra (n/d). O log não separa o custo fixo do spawn do crescimento do contexto, e a T04 (eng-testes 33 mensagens, 312k) mostra que um agente longo também fica caro. Não há medida de custo com agente vivo entre tarefas.
- Conflito com regra existente (M-006): `implementar` 2.3 ("agente novo só ao trocar de tarefa"), `CLAUDE.md` regra 10 (contexto limpo entre tarefas, 15k iniciais) e `gestao-contexto` ("limpar entre tarefas independentes"). A proposta só vale para tarefas da mesma spec que tocam os mesmos arquivos.
- Proposta (diff): `implementar` 2.3: "Na mesma spec, mantenha `eng-testes` e `dev` abertos entre tarefas consecutivas que compartilham arquivos (`SendMessage` com o manifesto da tarefa nova); feche o agente se o contexto passar de 60k ou se a próxima tarefa não compartilhar arquivos. Registre `spawns` e `cache_write` por tarefa em `obs`." Alternativa B: piloto só na spec 002 (domínio puro, sem UI), comparado com a base 005b. Alternativa C: não mudar.
- Prós/contras: A pode cortar a releitura de spec, plano e testes vizinhos, mas aumenta o contexto e o `cache read` a cada volta e esbarra no hook do `dev` e no limite de 15k; B mede antes de mudar a regra, ao custo de 1 ciclo. **Recomendação: B** (piloto na 002, 1 spawn por agente na spec, medir tokens por tarefa contra a mediana da 005b).
- Lugar de promoção: skill `implementar`
- Estado: **descartada** em 29/11/2026 (v0.14). Antes: **aprovada em 28/11/2026, alternativa B** (piloto na spec 002, skill `implementar` 2.3; regra só muda depois da medição) (v0.11). Ajuste do Diretor em 28/11/2026 (alternativa A): sem `/clear` de T01 a T04 enquanto os agentes ficarem abaixo de 60k; a retro pondera o contexto maior do Orquestrador (v0.13)
- Medição (retro ciclo 05, `metrics.csv`, linhas 002): reuso entre tarefas só 1 vez (`dev`, T03 para T04): 216k contra 107k reancorados (2,02×), com 86% do cache write regravado após pausas de 14,7 a 66,5 min; nos outros 7 fins de agente em T01 a T04 o contexto passou de 60k. Mediana por tarefa T01 a T04: 334,3k e cache write 261,1k contra 99,7k e 66,5k da 005b (3,35× e 3,9×; domínio contra UI, sem atribuição ao piloto). Orquestrador na T04, sem `/clear`: 63,2k novos e cache read 3,69M contra 101,9k e 1,95M no trecho da T03 (n=1).
- **Recomendação da retro: descartar** (o piloto vence com a 002; volta a M-004, um agente por tarefa, e a regra 10). Alternativas: ajustar (reusar só com pausa < 5 min e contexto < 60k: pela medição, quase nunca ocorre) ou manter (sem ganho medido). Diff: remover o parágrafo "Piloto M-024" de `implementar` 2.3.
- Decisão do Diretor (29/11/2026): **descartada** (v0.14).

## M-025 — `--no-verify` nunca por conta do agente (ciclo 04, 28/11/2026)
- Lição: o RED `a502ecf` (T10) foi commitado com `--no-verify` sem necessidade (revisão r2, achado 9; `notas.md` da 005b): `scripts/hooks/pre-commit.sh` já aceita commit só de testes. O Diretor já tinha descartado `--no-verify` caso a caso no v0.2 ([CHANGELOG-processo](CHANGELOG-processo.md)), mas a regra só existe lá: nenhum de `CLAUDE.md`, `PROCESSO.md`, skills e agentes a cita. Reaplicar prettier, eslint e `tsc` à mão custou uma conferência manual do orquestrador, e o commit saiu sem a garantia do hook.
- Proposta (diff): (A) `.claude/settings.json`, `permissions.deny`: `Bash(git commit*--no-verify*)` e `Bash(git commit* -n *)` (o agente é barrado e relata ao Diretor); mais uma linha em `git-fluxo`: "Nunca `--no-verify`. Hook que barra: relate e pare". (B) só a linha em `git-fluxo`. (C) manter.
- Prós/contras: A é a garantia mais barata (permissão, sem tokens) e não depende de lembrar; falso positivo só se o Diretor quiser o desvio (ele mesmo pode rodar). B depende de leitura. **Recomendação: A.** Ver M-006: conflito nenhum, só tornar explícita a decisão do v0.2.
- Lugar de promoção: `.claude/settings.json` (permissão) + skill `git-fluxo`
- Estado: **aprovada em 28/11/2026, alternativa A** (`.claude/settings.json` + `git-fluxo`) (v0.11)

## M-026 — Reancorar por tarefa isolada superestima; T04 de reducer com propriedade (ciclo 04, 28/11/2026)
- Lição: a T04 fez 454k contra 110k (4,13×); a decisão 30 dobrou T05 a T08 (330k para 660k), mas o real delas foi 374,5k (0,57× do dobrado, 1,13× do original). Uma tarefa-outlier contaminou a razão (T01 a T04: 1,96×, T03 1,94× numa tarefa de 60k). T01 a T09: 1,09M contra 1,14M reancorados (0,96×) e 1,34× das tasks.md originais (810k); erro absoluto médio por tarefa 68% (38% sem a T04), longe da meta de 30% do ciclo 05. Minutos: `min_real` T01 a T09 90,2 contra `min_est` 97,9 (0,92×); vazão com a T10: 1,23M ÷ 117,4 min = 0,63M tokens/h (dentro de 0,57 a 0,88). Causa da T04 (`notas.md`): 5 REDs (3 de correção) por teste existente de "conjunto exato" e propriedade lenta com chaves de alcance do gerador erradas; a lição da T03 (conjunto exato) funcionou na T05.
- Proposta (diff): `pdca`, "Estimar": (a) "Reancore só com 2 ou mais tarefas consecutivas acima de 1,5× do provável, e use a mediana das razões, não a razão acumulada"; (b) tarefa de reducer com propriedade e gerador estendido tem faixa pessimista de 4× do provável (005a T04 1,35×, 005b T04 4,13×); (c) `eng-testes`: "RED de propriedade nova roda isolada com meta de tempo (~3 s) e confere as chaves de alcance do gerador com a seed fixa antes de commitar" (nota T04→T05). Alternativa: só (a).
- Prós/contras: evita dobrar a âncora por um outlier; (b) e (c) têm 1 a 2 amostras, então a recomendação é só (a) e (b) agora. O agente `eng-testes` está em 35 de 40 linhas, (c) cabe, mas só vale com recorrência. **Recomendação: (a) e (b) na skill `pdca`; (c) fica como evidência até repetir.**
- Lugar de promoção: skill `pdca` (Estimar)
- Estado: **aprovada em 28/11/2026, (a) e (b)** na skill `pdca`; (c) fica como evidência (v0.11)

## M-027 — Duplicatas de contraste em `theme.contrast.test.ts` e Stryker com `disableBail` (ciclo 04, 28/11/2026)
- Lição: a [análise de redundância](analise-redundancia-testes.md) (152,7k tokens, 6 min) achou 42 testes (3,8% de 1104) em 5 blocos de `src/ui/theme.contrast.test.ts`, duplicata exata de outros pares de cor; o resto da suíte não tem redundância removível com segurança. O Stryker com `disableBail: false` só guarda o primeiro matador (894 mortos, 1 `killedBy` cada): só uma rodada com `disableBail: true` (~28 min) provaria testes dispensáveis, e ela não foi feita.
- Proposta (diff): não é regra de processo. Abrir uma issue `débito` (decisão 6): "Consolidar os 5 blocos duplicados de `theme.contrast.test.ts` (42 testes), o teste que fica cita CA-005-32, 005-04, 005-39 e 005-11; avaliar com `disableBail: true` junto da divisão de `board.test.ts` (decisão 7)". Alternativas: tarefa de ciclo futuro (a análise recomendou item da retro, alternativa 3) ou nada.
- Prós/contras: a issue dá dono e prazo ao custo de ruído; ganho de legibilidade, não de tempo (testes estáticos de milissegundos). **Recomendação: issue `débito`**, já com o texto acima, sem classe (c) e sem remover nada até a rodada `disableBail`. Cabe ao Diretor autorizar a criação (a IA não abre issue sozinha).
- Lugar de promoção: issue `débito` (GitHub)
- Estado: **aprovada em 28/11/2026**: issue `débito` [#33](https://github.com/axmbo/sudoku-pwa/issues/33)

## M-028 — Consultor técnico: escalonamento cognitivo sob demanda (28/11/2026; proposta do Diretor)
- Lição: o orquestrador (opus) custou 1,19M tokens (in + cache write + out) e 28,6M de cache read no ciclo 04, contra 2,06M de todos os subagentes (sonnet); no ciclo 03, teto de 1,86M. Em 28/11/2026 16:25 BRT o `/usage` marcava 98% da janela semanal. O opus fica ligado o tempo todo para cobrir decisões difíceis que são raras.
- Proposta (diff): orquestrador em `sonnet` (`model` em `.claude/settings.json`); agente novo `consultor` (`opus`, `effort: high`, só leitura: Read, Grep, Glob, WebFetch, WebSearch, sem Bash nem Agent), acionado por gatilhos objetivos G1 a G4 nas skills de etapa e por gatilhos de julgamento, com dossiê em arquivo, no máximo uma rodada de esclarecimento e escalada ao Diretor; regra em `PROCESSO.md` §1, procedimento na skill `consulta`, template `specs/_templates/consulta.md`, teste estático `tests/repo/consultor.test.ts`.
- Alternativas: (B) `/advisor opus` nativo, experimental: sem dossiê, mas recebe a conversa inteira (sem independência e com custo crescente), não deixa registro e é herdado pelos subagentes; (C) `opusplan` ou `/model opus` na hora: mesmo contexto e viés, e trocar de modelo no meio da sessão reescreve o cache inteiro no preço do opus; (D) manter o opus.
- Prós/contras: A tem contexto independente, parecer auditável e opus só sob demanda; o dossiê escrito pelo sonnet é o gargalo, e a qualidade da coordenação em sonnet é desconhecida (medir). Custo por consulta estimado em 40k a 150k tokens opus, sem medição. **Recomendação: A**, com piloto na spec 002 e comparação com o ciclo 04 na retro.
- Etapa 2 (condicional): Bash com hook `PreToolUse` de lista branca só leitura, se os pareceres do piloto registrarem verificações que pediam comando.
- Lugar de promoção: teste estático + agente + skill + `PROCESSO.md` §1 + `CLAUDE.md` regra 5 + `.claude/settings.json`
- Estado: **aprovada em 28/11/2026, alternativa A**; Bash fora (etapa 2 só com dado do piloto); esforço `high`, `xhigh` por regra da skill; registro por esta candidata e CHANGELOG, sem ADR; consultor reaproveitado por `SendMessage` no mesmo tema ou spec e na mesma sessão, abaixo de ~60k de contexto (Diretor, 28/11/2026) (v0.12)
- Medição (retro ciclo 05): 0 consultas na 002 (nenhum log `consultor`); seguidas, contrariadas e escaladas: 0. G1 a G4 sem disparo: r1 saiu do loop; sem falha persistente nem divergência entre agentes registrada; nenhum ADR mudou em `e82f180..ce96e0f`. Orquestrador em `sonnet`: 1,46M contra 1,19M do ciclo 04 em opus (1,23×; cache read 36,8M contra 28,6M; 1,32M sem o `/especificar`), 0,39× o subagente comparável (antes 0,58×); preço n/d. Erros dele registrados em `notas.md`: faixa da R4 errada no pedido à r1 (1 minor no PR) e mutação cancelada por push com label (#38); r1 sem blocker nem major.
- **Recomendação da retro: manter** o orquestrador em `sonnet` e o consultor; medir de novo na 003 (risco alto, primeira chance real de gatilho). Etapa 2 (Bash): sem dado, segue fora.
- Decisão do Diretor (29/11/2026): **mantida**, nova medição na spec 003.

## M-029 — Nunca esperar comando longo com `while pgrep -f ...` (28/11/2026; registrada a pedido do Diretor, a avaliar na retro da 002)
- Lição: o padrão de `pgrep -f` casa com a própria linha de comando do laço de espera, que nunca termina; um laço assim ficou 4h28 vivo (28/11/2026, de 11:45 a 16:14 BRT) e foi encerrado à mão.
- Proposta (diff): skill `git-fluxo` ou `gestao-contexto` (a decidir na retro): "comando longo roda com `run_in_background`, e o agente espera a notificação de término; nunca laço `while pgrep -f`". Alternativa: hook ou permissão que negue `pgrep -f` em laço.
- Lugar de promoção: a decidir na retro da 002
- Avaliação (retro ciclo 05, logs de 28/11 13:36 a 29/11 12:17 BRT, 712 chamadas Bash): nenhum laço `while pgrep -f`; 3 esperas por `pid=$(pgrep -f ...)` com `timeout N tail --pid`, encerradas em 15 a 97 s. O `pgrep -f` ainda pode casar com o próprio shell: só o `timeout` limita o dano.
- **Recomendação: aprovar**, uma linha na skill `implementar`, passo 2: "Comando longo roda com `run_in_background` e o agente espera a notificação; nunca laço `while pgrep -f`; espera por PID só com `timeout`." Alternativas: permissão `deny` (barata, mas falta conferir se o padrão casa comando composto) ou descartar (1 incidente em 2 ciclos, 4h28).
- Estado: **aprovada em 29/11/2026** (v0.14); a linha ficou no passo 4 da skill `implementar`, e não no 2, para valer também nas tarefas isentas

## M-030 — Fechamento de tarefa do `curador-pdca` em `haiku` (28/11/2026)
- Lição: nos 7 dias até 28/11/2026, o fechamento custou, a preço de tabela, mediana de US$ 0,160 em sonnet (n=31) e US$ 0,021 em haiku (n=2), com cerca de 2× mais tokens em haiku; qualidade não auditada.
- Proposta: `implementar`, passo 5, passa `model: haiku`; retro, manifestos e estimativas seguem em sonnet. A retro da 002 confere erros e retrabalho.
- Lugar de promoção: skill `implementar` + agente `curador-pdca`
- Estado: **aprovada em 28/11/2026** (v0.13)
- Medição (retro ciclo 05): 5 fechamentos haiku, 595,8k tokens, mediana 116,7k e 2,4 min em média, contra mediana de 40,2k em 9 fechamentos sonnet de tarefa da 005b (2,9×) e 80k estimados (1,49× no total). Preço do ciclo n/d (a base desta M, n=2 em haiku, dava US$ 0,021 contra 0,160). Retrabalho visto: `min_real` da T01 corrigido pelo Orquestrador e `usd_real` da T05 em branco; os tokens das linhas T01 a T05 conferem com os logs.
- **Recomendação: manter**, estimando 120k por fechamento (M-032). Alternativa: voltar ao sonnet se a 003 repetir correções ou se a conta de preço, com fonte oficial, inverter.
- Decisão do Diretor (29/11/2026): **mantida**.

## M-031 — Parada de tarefa reabre estimativa e agente; medição longa fora do contexto (ciclo 05, 29/11/2026)
- Lição: a T05 fez 1.064k contra 140k (7,6×). Duas paradas (R8 > 500 ms; oráculo > 10 s) somaram escopo nos mesmos agentes (9 entradas na `eng-testes`, contexto final 202,8k e 125,7k no `dev`) e as pausas > 5 min regravaram 622k (58% do real, 67% do excesso). Sem a regravação, ainda 442k (3,2×): `perf` e oráculo fora da estimativa, base no menor real de `dev`. A M-026 disparou (T04 1,88×, T05 7,6×) sem tarefa para reancorar: ela só age entre tarefas.
- Proposta (diff): skill `implementar`: "Parada de tarefa que acrescente escopo (critério do plano ou decisão): registre o real até ali, feche os agentes e abra a linha `TNNb` em `metrics.csv` com estimativa nova; a continuação usa agente novo com manifesto. Rodada completa de mutação e medição acima de 5 min: o Orquestrador roda em `run_in_background` e o agente recebe o caminho do log."
- Prós/contras: torna o escopo novo visível e troca regravação de 100k a 200k por um spawn (1ª mensagem medida: 18,4k a 19,2k, mais releituras); custa passagem por arquivo e saída de comando no contexto do Orquestrador. Alternativas: só a primeira frase; ou só estimar com 4× a tarefa com critério de parada (não reduz o gasto). **Recomendação: as duas frases.**
- Lugar de promoção: skill `implementar`
- Estado: **aprovada em 29/11/2026**, as duas frases (v0.14), no passo 4 da skill `implementar`

## M-032 — Estimar pela mediana do real da mesma camada; vazão 0,6M/h (ciclo 05, 29/11/2026)
- Lição: erro absoluto médio por tarefa na 002: 222% (112% sem a T05; 301% contra as originais), contra 28%, 22% e 68% nos ciclos 02 a 04; a meta < 30% no 5º ciclo falhou. A base foi a 005b (UI, 99,7k por tarefa) para domínio; T01 a T04 reais: 276,8k, 364,6k, 304,0k e 604,1k. Minutos T01 a T05: 269,2 contra 116,8 (2,30×); vazão 0,58M/h (0,52 sem a T05).
- Proposta (diff): skill `pdca`, "Estimar", item 2: "Base: mediana do real das últimas tarefas da mesma camada, por agente, sem desconto"; âncora de domínio (002, T01 a T04): `eng-testes` 254k, `dev` 96k; fechamento haiku 120k. Item 3: vazão 0,6M/h (medida 0,52 a 0,88) no lugar de 0,7.
- Prós/contras: usa só real medido; a mediana carrega a regravação de cache e deve ser revista se M-031 ou M-033 forem aprovadas; amostra de 4 tarefas. Alternativas: só trocar a vazão; ou manter e depender da M-026 (errou 2,6× a 2,8× nas 2 primeiras). **Recomendação: aprovar.**
- Lugar de promoção: skill `pdca` (Estimar)
- Estado: **aprovada em 29/11/2026** (v0.14)

## M-033 — TTL do cache dos subagentes: 1 h só na `eng-testes` (ciclo 05, 29/11/2026; decisão 16)
- Lição: simulação sobre os logs (só cache, em tokens de entrada equivalentes: gravação 1,25× em 5 min e 2× em 1 h, leitura 0,05×, preços citados em `specs/_arquivo/002-solver/notas.md`; peso na assinatura n/d). Pausa medida entre respostas consecutivas; 1 h evita regravar só as pausas de 5 a 60 min; empate com 38,5% de gravação evitável.
- Alternativas: **A** manter 5 min: 4,10M em `eng-testes` + `dev` (T01 a T05), sem mudança. **B** 1 h em `dev` e `eng-testes`: 3,93M (-4,1%; +2,7% em T01 a T04, -18,1% na T05; `dev` isolado +17,2%). **B'** 1 h só na `eng-testes`: de 2,96M para 2,55M (-13,8%; +0,4% em T01 a T04, -31,7% na T05; evitável 51%, sendo 33% a 40% em T01 a T04 e 66% na T05; 835k a menos de cache write). **C** 1 h em todos os 27 subagentes: 6,64M para 7,56M (+13,9%).
- Prós/contras: B' quase não perde em tarefa normal e ganha onde há espera longa; o ganho vem de 1 tarefa, encolhe se a M-031 cortar as pausas, e o campo é `experimental` (conferir o formato, regra 13). A não muda nada e deixa a cauda cara. **Recomendação: B'**, revisando na retro da 003.
- Proposta (diff): `.claude/agents/eng-testes.md`, front matter: `experimental: cacheTtl` de 1 h (sintaxe a conferir na versão instalada; v2.1.248+).
- Lugar de promoção: agente `eng-testes`
- Estado: **decidida em 29/11/2026, alternativa A** (Diretor): TTL de 5 min mantido, sem mudança de regra; a retro da 003 mede de novo, já com a M-031 em vigor

## M-034 — Decisões em três faixas, com o consultor na do meio (fora de ciclo, 29/11/2026; proposta do Diretor)
- Lição: o Diretor quer ser menos interrompido. `PROCESSO.md` §1 só distingue "sobe" de "o Orquestrador decide", e o `consultor` (M-028) não evita pergunta nenhuma.
- Crítica: [consulta 01](consultas/2026-11-29-faixas-de-decisao.md) (parecer do `consultor`, o que foi acatado e o que não foi). O texto abaixo já é o revisado.
- Proposta (diff), `PROCESSO.md` §1: o item "Só decisão de Diretor sobe" vira o bloco **Faixas de decisão**, dono único das faixas, dos critérios, da lista reservada, das autorizações permanentes e do registro.
  - Faixa 1: o Orquestrador decide, registra e mostra no relatório da etapa.
  - Faixa 2: o Orquestrador registra a posição em `notas.md` **antes** de consultar, e o dossiê leva "posição retida: faixa 2" (o `consultor` é instruído a não lê-la). O parecer traz `Alternativa recomendada: <letra>`, `Faixa vista: N` e `Depende de hipótese não verificada: sim/não`. **Concordância** = mesma letra, confiança alta ou média (alta se a decisão antes subiria), intervenção "não", dependência "não" e faixa vista ≤ 2; mudança obrigatória do parecer não acatada é divergência. Uma consulta por decisão; esclarecimento não transforma divergência em concordância. Concordando, segue e registra; senão, sobe com as duas posições.
  - Faixa 3: o Diretor decide; questão técnica leva o parecer anexado.
- **Reservado ao Diretor (faixa 3):** escopo, prioridade, ordem das specs, item de backlog e divisão de spec; comportamento visível ao jogador e mudança de spec ou CA; o que toca princípio da constituição ou o orçamento do ADR 0001; aprovar spec, ADR e mudança de processo (`PROCESSO.md`, `CLAUDE.md`, constituição, skills, agentes, settings, hooks); merge, tag, release e publicação; exceção a regra de ouro ou do processo, inclusive pular TDD fora da lista fechada; regra de parada que manda levar ao Diretor (spec, plano, ADR ou decisão dele); aceitar meta não atingida da spec ou do plano; afrouxar gate ou guardrail (limite, timeout, cobertura, mutação, tirar teste da rodada, workflow de CI); rebaixar severidade ou descartar achado blocker ou major do `revisor`; dependência nova ou troca de versão fora do Renovate; chaves, credenciais e permissões; ação `[CRÍTICO]` ou externa que escreve (GitHub ou terceiros: push, PR, issue, label, comentário) sem autorização permanente; criar issue e aceitar minor como débito; responder achado de review externa no PR (Copilot ou outra) e comentar em PR; gasto pago e conta em serviço de terceiro; trocar para branch existente, ou criar outra estando fora da `main` (`git-fluxo`); escalada da 4ª rodada (G1) e consulta sem conclusão; pausar ou retomar por orçamento; rever decisão já tomada por ele.
- **Autorizações permanentes** (lista no bloco; cada uma o Diretor aprova à parte): **P1** (concedida em 29/11/2026) `git fetch --prune` ao atualizar a `main` e `git gone` após merge, só sem commit `+` no `git cherry`; migra da memória para a lista. **P2** (proposta) push sem `--force` da branch de trabalho e abertura de PR nos passos em que a skill já manda (`revisar` 7, `retro`). **P3** (proposta) pôr e retirar a label `full-ci` como as skills mandam. Nunca permanentes: merge, tag, release, comentário em PR.
- **Critérios, em ordem (vale o primeiro que casar; na dúvida, a faixa mais alta):**
  1. Está na lista reservada → faixa 3. Uso de autorização permanente não é decisão.
  2. Todas: (a) efeito só no repositório local ou no scratchpad; (b) desfaz por `git revert` dos próprios commits, sem afetar outra tarefa nem tipo público; (c) não muda spec, CA, ADR, regra, tipo público nem meta, limite ou teto escrito no plano; (d) padrão escrito que aponta a opção (regra, spec, plano ou decisão do Diretor, com `arquivo:linha`; decisão anterior do Orquestrador não é padrão) → faixa 1.
  3. Cara de desfazer com mais de um caminho, ou de preferência (produto, UX, prazo, gasto, fornecedor) → faixa 3. Acrescentar tarefa ao plano ou levar tarefa acima do pessimista de `metrics.csv` é gasto e prazo.
  4. Técnica, com ≥ 2 alternativas plausíveis sem padrão escrito que escolha → faixa 2. O que sobrar sem ser técnico → faixa 3.
  - **Encadeamento:** a segunda decisão sobre o mesmo limite, meta ou teto na mesma spec sobe uma faixa.
- **Registro** (uma linha por decisão sem o Diretor, em `notas.md` da spec; fora de spec, `docs/process/decisoes.md`): `DD/MM · D-NN · faixa N · decidido: … · por: Orquestrador [+ consultor, consulta-NN] · motivo: … · padrão: <arquivo:linha> (obrigatório na faixa 1) · reverter: … · antes subiria: sim (cita a M-011 ou a regra de parada) / não`. O relatório da etapa lista as linhas.
- **Conferência:** o `revisor` confere no diff que toda mudança **de decisão** (alternativa, limite, escopo, config de teste ou CI) em `plan.md`, `tasks.md` ou configuração tem linha de registro com a faixa, salvo a ditada por spec ou plano aprovado; status, medidas e redação ficam fora. Sem a linha, **major**.
- **Exemplos reais:** faixa 1 (triviais; os candidatos mais fortes das `notas.md` não cumprem a 2(d)): nome da branch `docs/002-retro` (padrão: `git-fluxo/SKILL.md:11`); retro em `curador-pdca` com `sonnet` (padrão: `CLAUDE.md` regra 5). Faixa 2: acelerar o oráculo, ou trocar a grade, quando R4 passou de 10 s (`plan.md:91` entrega ao Orquestrador sem escolher; decidiu sozinho). Faixa 3: R8 acima de 500 ms (`plan.md:109` manda levar ao Diretor; decisão 17); afrouxar o limite do oráculo para 12 s (hoje o Orquestrador decidiu sozinho: **passaria a subir**); grades fora da mutação (decisão 15); TTL do cache (M-033).
- **Ganho esperado:** das decisões 14 a 18, nenhuma deixa de subir, e as perguntas da retro do ciclo 05 seriam todas faixa 3. A faixa 2 dá **controle** sobre o que o Orquestrador já decide sozinho, não menos perguntas. O que reduz perguntas são as autorizações permanentes (P2 e P3).
- **Demais arquivos:** `CLAUDE.md` regra 8 → "**Pare e pergunte** o que é reservado ao Diretor ou caro de desfazer com mais de um caminho; o resto segue as faixas (`PROCESSO.md` §1)." · skill `consulta`: gatilho **G5** (faixa 2), posição retida, definição de concordância, "Quando não acionar", passo 6, registro, `description` · `specs/_templates/consulta.md`: campos Faixa, os três do parecer, decisão "concordou e seguiu / subiu" · agente `consultor`: os três campos, conferir a faixa, não ler a posição retida · skills `prosseguir` (passo 3 aponta para o bloco; passo 5 lista as decisões) e `retomar` (passo 5 aponta) · skill `revisao` e agente `revisor`: a conferência · skills `retro` e `pdca`: medidas · `PROCESSO.md` §3 (`decisoes.md`) e versão · `CHANGELOG-processo.md` · memórias `perguntas-ao-diretor` e `git-gone-apos-merge`.
- **Conflitos com regras atuais (M-006):**
  - `PROCESSO.md` §1: "Concordância entre os dois não substitui aprovação do Diretor" passa a valer só para o reservado; "Quando: só com gatilho citado" exige o G5; o item da M-011 ("Só decisão de Diretor sobe… ou algo caro de desfazer") é absorvido.
  - M-028: G1 vai ao Diretor mesmo com concordância. G2 segue com concordância se o conserto não cair no reservado. G3 sobe se a solução mudar spec ou CA. G4 é sempre faixa 3. Julgamento "difícil de reverter" ou "risco à segurança ou aos dados" consulta, mas decide na faixa 3. As consultas G5 contaminam a medição da M-028 na 003: medir G5 separado de G1 a G4.
  - Skill `consulta`, item 9 do dossiê ("posição preliminar por último"): no G5 ela sai do dossiê. "Pergunta de rotina ao Diretor não é gatilho" segue: o G5 exige o critério 4.
  - Skills `prosseguir` (passo 3) e `retomar` (passo 5) têm listas próprias do que é do Diretor (regra 12).
  - Skill `git-fluxo` (linha 13) e `CLAUDE.md` global do Diretor (comentar em PR só após parecer aprovado; confirmar branch): na lista reservada. Em TDD, o global manda confirmar a isenção; vale a regra 11 do projeto (isenção em `tasks.md`, validada pelo `revisor`), por precedência declarada no próprio global. P2 depende de o Diretor autorizar push e PR, hoje confirmados a cada vez.
- **Piloto (spec 003, do `/especificar` à retro):** (a) decisões que deixaram de subir (faixas 1 e 2 com "antes subiria: sim"); (b) decisões que o Diretor teria tomado de outro jeito (marca no relatório da etapa; sem marca, n/d; silêncio não é acordo); (c) consultas G5 separadas de G1 a G4, concordou / divergiu; (d) tokens `opus` das consultas separados dos `sonnet`, e minutos (log; sem número, n/d); (e) decisões reservadas tomadas sem o Diretor. (a) e (e) auditadas pelo `curador-pdca`, linha a linha contra a lista. Teto: 3 consultas G5 (≈ 10% dos tokens de subagente de uma spec como a 002; a 1ª consulta custou 99k); acima, sobe.
- **Fim do piloto:** **descartar** se (e) ≥ 1, ou (b) ≥ 2, ou 1 em (b) exigir mais que `git revert`; **manter** (por uma spec, medindo de novo na seguinte) se (e) = 0, (b) ≤ 1, (a) ≥ 3, ≥ 80% das linhas revistas e consultas ≤ 10% dos tokens de subagentes; **ajustar** nos demais; menos de 5 decisões nas faixas 1 e 2: inconclusivo, estender. Pelos exemplos, (a) ≥ 3 é improvável sem P2 e P3, que não contam em (a): o resultado provável é "ajustar".
- Alternativas:
  - **A**, três faixas: cobre o pedido; custo de consultas sem teto.
  - **B**, faixas 1 e 3, registro, conferência e permanentes, **sem** consulta nova; o que seria faixa 2 segue como hoje e é só marcado "faixa 2 (candidata)" para medir o volume. Prós: pega quase todo o ganho de perguntas a custo quase zero. Contras: sem segunda opinião nas escolhas técnicas do Orquestrador.
  - **C**, A com teto de 3 consultas G5 por spec. Prós: controle com custo limitado (~3 × 99k em `opus`, amostra de 1). Contras: processo maior, ganho de interrupção igual ao de B.
  - **D**, manter: nada muda.
  - **Recomendação: B com P2 e P3.** O objetivo é ser menos interrompido, e a consulta não contribui para isso; há um só exemplo real de faixa 2. Se o piloto de B contar ≥ 3 candidatas na 003, passar a C. O `consultor` recomendou C, pelo controle.
- Lugar de promoção: `PROCESSO.md` §1 + skill `consulta` + template + agentes `consultor` e `revisor` + `CLAUDE.md` regra 8
- Estado: **aprovada em 29/11/2026, alternativa B** (v0.15); P2 e P3 **aprovadas em 29/11/2026** (v0.16), a P2 estendida à retro
- Faixa 2 na B (Diretor, 29/11/2026, revisão do PR #39): o Orquestrador decide, registra e mostra no relatório; toda candidata é registrada.
- Piloto da B (spec 003): sem G5, sem teto de consultas e sem a medida de tokens de consulta no critério; medidas (a), (b), candidatas a faixa 2 e (e). **Descartar** se (e) ≥ 1, ou (b) ≥ 2, ou 1 em (b) exigir mais que `git revert`; **manter** (por uma spec) se (e) = 0, (b) ≤ 1, (a) ≥ 3 e ≥ 80% das linhas revistas; **ajustar** nos demais; menos de 5 decisões nas faixas 1 e 2: inconclusivo, estender. Com 3 ou mais candidatas a faixa 2, propor a alternativa C.

## M-035 — Quadro de andamento vira a skill `andamento` (fora de ciclo, 29/11/2026; pedido do Diretor)

- Lição: o quadro do que foi feito e do que falta para o MVP era refeito de memória, e a forma variava entre sessões.
- Proposta: skill `andamento`, só leitura, com as fontes, a forma e as regras do quadro; a skill `retro` a usa no relatório final.
- Lugar de promoção: skill `andamento` + skill `retro`
- Estado: **aprovada em 29/11/2026** (v0.17)

## M-036 — Pre-commit roda o projeto `repo` quando há script de produção (ciclo 06, 30/11/2026)
- Lição: o hook respondeu "No affected test files found" em commits GREEN da 006a (`notas.md`: T03, T03b, T05, T06), e o Orquestrador conferiu à mão com `npm run check`. Reproduzido em 30/11/2026: `vitest related --run --passWithNoTests scripts/ci/report.mjs` não acha teste, embora `report.test.ts` o importe por `report-contract.ts`; `ledger.mjs` acha 1 de 71 e `release-name.mjs` 2. Causa não determinada. O projeto `repo` inteiro (24 arquivos, 680 testes) rodou em 7,5 s nesta máquina.
- Proposta (diff), `scripts/hooks/pre-commit.sh`, depois do `vitest related`: `if printf '%s\n' "$production" | grep -q '^scripts/'; then npx --no-install vitest run --project repo; fi`.
- Custo: ~7,5 s por commit que toque `scripts/`, tokens desprezíveis (resumo do vitest; n/d), mais uma tarefa pequena (hook é configuração; vermelho ou isenção declarada). Ganho: o GREEN volta a ter teste no commit, antes da 006b, que mexe em `scripts/`.
- Alternativas: **A** o diff acima; **B** investigar por que o `related` perde o arquivo (custo n/d, pode não ter conserto no projeto); **C** manter e depender do `npm run check` antes da revisão (custo zero, o commit segue sem garantia).
- **Recomendação: A**, antes da T08.
- Lugar de promoção: hook
- Estado: **aprovada em 30/11/2026, alternativa A** (v0.18); ampliada na revisão do PR #46 (Diretor, 30/11/2026): `.sh` no gatilho e testes sem as variáveis de repositório do git

## M-037 — Consulta antes do plano completo (ciclo 06, 30/11/2026)
- Lição: na 006, o `arquiteto` entregou plano e ADR (260,4k, 15:06 a 15:16 BRT); a consulta G4 rodou depois, em paralelo à revisão de testes da `eng-testes` (127,6k) sobre tarefas que mudaram; vieram a revisão 2 do plano (330,9k), a 2ª passada da `eng-testes` (208,5k) e uma correção pontual (133,2k). `planejar` somou 1,29M. A parte evitável não se separa das decisões do Diretor (n/d); teto: 458k (1ª passada da `eng-testes` + revisão 2).
- Proposta (diff), skill `planejar`, passo 1: "Spec que dispara G4 ou gatilho de julgamento: o `arquiteto` grava primeiro só o ADR e as decisões em aberto; consulta e decisão do Diretor; só então `plan.md` e `tasks.md`, a `eng-testes` e os manifestos." O passo 4 passa a apontar para o 1.
- Custo: um spawn a mais do `arquiteto` ou uma retomada (custo n/d; a 1ª mensagem de um agente de tarefa mediu ~19,5k) e uma ida ao Diretor mais cedo. Ganho: plano e testes escritos uma vez; sem medida, só o teto acima.
- Alternativas: **A** o diff; **B** só segurar a `eng-testes` até a consulta e a decisão (menor mudança, evita a passada descartada); **C** manter.
- **Recomendação: A**, medindo `planejar` na próxima spec com G4.
- Lugar de promoção: skill `planejar`
- Estado: **aprovada em 30/11/2026, alternativa A** (v0.18)

## M-038 — Minutos e âncoras pela mediana do real (ciclo 06, 30/11/2026)
- Lição: com a M-032, o erro de tokens por tarefa caiu a 21%, mas os minutos ficaram em 0,40× na 006a (174 contra 433). A vazão única não se sustenta: 0,70, 0,58 e 1,06M/h nas tarefas dos ciclos 04 a 06; fechamentos a ~3M/h. A âncora de fechamento (120k) está acima do real: mediana 85,0k na 006 e 92,1k nas 14 medições em haiku (002 e 006).
- Proposta (diff), skill `pdca`, "Estimar": item 3 → "`min_est` provável = mediana do `min_real` das últimas tarefas da mesma camada, por agente; otimista e pessimista, o menor e o maior; sem histórico, `n/d`". Item 2: fechamento haiku **92k** (no lugar de 120k) e âncora de scripts e CI (006, T01 a T07): `eng-testes` 133k e 5,9 min, `dev` 99k e 8,4 min.
- Custo: algumas linhas na skill; nenhum teste. Ganho: minutos pela mesma regra dos tokens; sai um parâmetro revisto a cada ciclo.
- Alternativas: **A** o diff; **B** só trocar a vazão (1,0M/h em tarefa e 3,0M/h em fechamento: dois parâmetros, um ciclo de amostra); **C** parar de estimar minutos e registrar só `min_real` (mais barato; perde a previsão de prazo); **D** manter 0,6M/h.
- **Recomendação: A.** As linhas sem tarefa (erro médio de 99%) ficam como estão: já usam mediana, e falta amostra para outra regra.
- Lugar de promoção: skill `pdca`
- Estado: **aprovada em 30/11/2026, alternativa A** (v0.18)

## M-039 — Coleta do real por script e `obs` curta (revisão estrutural do ciclo 06, 30/11/2026)
- Lição: a soma por log é mecânica e refeita à mão; 10 linhas da 006a (9 fechamentos e o curador do `planejar`) ficaram `n/d` até a retro, porque o agente não mede o próprio log em curso. O `curador-pdca` somou 1,34M na 006 (20,8% dos subagentes). `metrics.csv` tem ~162 mil caracteres (~40k tokens estimados), e as linhas da 006, ~46 mil.
- Proposta: (a) item de backlog: script em `scripts/process/` que recebe o agente ou a janela e devolve as colunas reais (último registro por `message.id`, modelo, janela em BRT, `min_real`), usado pelo fechamento e pela retro; `metricas.md` aponta para ele. (b) `metricas.md`: "`obs` em linha nova tem até 300 caracteres: id do log, janela e ressalva; justificativa longa vai em `notas.md` ou na retro". Linhas antigas ficam.
- Custo: (a) uma tarefa de script com TDD, da ordem de 0,3M a 0,4M (estimativa pela âncora de scripts da 006); (b) uma linha. Ganho: menos `n/d` e menos contexto do curador; economia em tokens não medida (n/d), pois o fechamento também faz `tasks.md`, `estado.md` e notas.
- Alternativas: **A** (a) e (b); **B** só (b); **C** fechamento de tarefa de lacuna junto da próxima (na 006a, T03b e T05b custaram 160,8k de fechamento; sem script); **D** manter.
- **Recomendação: (b) já; (a) como issue** (a IA não abre issue sozinha).
- Lugar de promoção: script/teste (`scripts/process/`) e `docs/process/metricas.md`
- Estado: **aprovada em 30/11/2026** (v0.18): (b) aplicada; (a) na issue [#45](https://github.com/axmbo/sudoku-pwa/issues/45), a implementar

## M-040 — Manifesto de script e o que são os 15k (revisão estrutural do ciclo 06, 30/11/2026)
- Lição: 124 leituras fora do manifesto em 19 linhas da 006a (6,5 por linha; 4,9 na 002), com padrões repetidos: `package.json` 9 linhas, `metricas.md` 8, script ou contrato vizinho 8, `PROCESSO.md` 5, `tsconfig.json` 5. A 1ª mensagem dos 19 agentes mediu 18,9k a 19,9k antes do manifesto, acima dos "15 mil de contexto inicial" da regra 10.
- Proposta (diff): (a) skill `gestao-contexto`, passo 2c: "Tarefa de script ou de repositório inclui: `scripts` do `package.json`, `tsconfig.json`, os contratos e scripts vizinhos importados (por linhas), a definição de `testes_novos` no próprio manifesto e, para a `eng-testes`, as linhas de TDD do `PROCESSO.md` §6." (b) `PROCESSO.md` §4 e `CLAUDE.md` regra 10: "15 mil tokens de **manifesto** por subagente (sem L0, prompt do agente e skills)".
- Custo: (a) três linhas (skill em 43 de 80) e manifesto maior (+1k a 2k estimados); (b) duas frases. Ganho: menos leituras avulsas (tokens n/d) e uma regra que pode ser cumprida.
- Alternativas: **A** (a) e (b); **B** só (b); **C** manter os 15k totais e cortar o L0 e as instruções fixas (ganho e custo n/d).
- **Recomendação: A.**
- Lugar de promoção: skill `gestao-contexto`, `PROCESSO.md` §4, `CLAUDE.md` regra 10
- Estado: **aprovada em 30/11/2026, alternativa A** (v0.18)

## M-041 — Retirar a isenção de TDD "só contrato de tipo" (revisão estrutural do ciclo 06, 30/11/2026)
- Lição: a classe da M-005 (v0.6, 24/11/2026) nasceu de um caso da spec 001 e não tem menção em `specs/`, nos templates nem em mensagem de commit nos ciclos 02 a 06 (busca textual). `PROCESSO.md` §9: regra sem uso em 5 ciclos é candidata a remoção.
- Proposta (diff), `PROCESSO.md` §6: tirar da lista fechada "e mudança só de contrato de tipo, com comportamento já coberto (...)" e a frase "a única exceção pontual é essa mudança só de contrato de tipo"; `CHANGELOG-processo.md` registra a emenda.
- Custo: edição de uma linha; se o caso voltar, uma pergunta ao Diretor. Ganho: regra de TDD sem exceção pontual e menos texto.
- Alternativas: **A** retirar; **B** manter por mais 5 ciclos (custo quase nulo, a exceção fica disponível sem pergunta).
- **Recomendação: A**, pelo critério do §9.
- Lugar de promoção: `PROCESSO.md` §6
- Estado: **aprovada em 30/11/2026, alternativa A** (v0.18)

## M-042 — Toda correção é revisada no PR (spec 006, PR #51, 30/11/2026)
- Lição: as correções da revisão do PR #51 iriam para o merge sem que ninguém além do autor as visse.
- Proposta (diff), `PROCESSO.md` §5: toda mudança que atende a um achado passa por nova revisão do delta antes do merge; revisão ignorada por inteiro não pede nova revisão.
- Lugar de promoção: `PROCESSO.md` §5 (a skill `git-fluxo` aponta)
- Estado: **aprovada em 30/11/2026** (pedido direto do Diretor; v0.20)
- Origem das exceções (01/12/2026, M-046): "correção anterior ao PR é revisada com ele" e "registrar a revisão não é correção" vieram da redação, não do pedido; o Diretor as manteve em 30/11/2026.

## M-043 — Manifestos preparados uma vez por parte (ciclo 07, 30/11/2026)
- Lição: a 006b gastou 939,0k em 5 preparos do `curador-pdca` (161,9k a 206,5k cada, sem linha de estimativa; um deles escreveu a T08b), 21% do real da parte e 55% das cinco tarefas; com os 5 fechamentos (499,6k), o `curador-pdca` somou 1,44M contra 1,69M das tarefas. Motivo: o n3 da revisão do PR #46 mandou aplicar a M-040 e a M-038 "antes do RED", e a aplicação foi feita tarefa a tarefa. As leituras fora do manifesto não caíram (8,7 por linha em 6 linhas; 6,5 na 006a).
- Proposta (diff), skill `implementar`, passo 1, acrescentar: "Não há preparo por tarefa. Regra que muda manifesto ou estimativa é aplicada num só spawn do `curador-pdca` a todas as tarefas pendentes da parte. Descoberta de tarefa anterior o Orquestrador passa como ponteiro (linhas de `notas.md`) no prompt. Novo spawn só para tarefa nova (M-031) ou mudança de escopo ou de arquivos, e com linha de estimativa em `metrics.csv`."
- Custo: duas ou três linhas na skill (25 hoje, limite 80). Ganho: teto de ~0,6M numa parte como a 006b (T09 a T11: 609,9k), sem contar o spawn único, maior que um preparo simples (n/d). Risco: manifesto desatualizado e mais leituras fora (n/d).
- Alternativas: **A** o diff. **B** manter o preparo por tarefa em `haiku` (mesmos tokens, preço menor, n/d; qualidade do manifesto não medida). **C** manter e só estimar a linha. **D** manter.
- **Recomendação: A**, medindo as leituras fora na próxima spec.
- Lugar de promoção: skill `implementar`
- Estado: **aprovada em 01/12/2026**, alternativa A (v0.21)

## M-044 — Estimar cada rodada de revisão e a correção (ciclo 07, 30/11/2026)
- Lição: as revisões da 006b somaram 1,24M contra 245k estimados (5,06x): `revisar` 353,9k contra 210k (1,69x), revisão do PR 194,6k contra 35k (5,56x) e 690,8k sem estimativa (r2 155,5k, correção 259,2k, 2ª e 3ª do PR 276,2k).
- Proposta (diff), skill `pdca`, "Estimar", item novo: "Revisão: uma linha por spawn, gravada antes dele. Âncoras (006): `revisar` 340k; revisão do PR e cada rodada de delta 150k e 3 min; correção 235k. Ao planejar, conte `revisar`, a revisão do PR, uma rodada de delta e uma correção."
- Custo: três linhas na skill (51 de 80) e uma linha de métrica por spawn. Ganho: a estimativa do ciclo passa a incluir a parte que, na 006b, foi 28% do real; não reduz tokens. Âncoras de poucas amostras (correção: 2; delta: 3).
- Alternativas: **A** o diff. **B** só trocar as âncoras de `revisar` e da revisão do PR, sem prever delta e correção (menos texto; deixa ~0,7M fora). **C** manter.
- **Recomendação: A.**
- Lugar de promoção: skill `pdca`
- Estado: **aprovada em 01/12/2026**, alternativa A (v0.21)

## M-045 — Bash de leitura do `revisor` (ciclo 07, 30/11/2026)
- Lição: os 5 pareceres da 006b registram Bash além de `git` e `npm run check` (`ls`, `grep`, `awk`, `head`, `gh` de leitura), contra a instrução; nada foi gravado. A revisão do PR precisa de `gh`, que o texto não admite.
- Proposta (diff), `.claude/agents/revisor.md`, "Entradas": "Bash só para `git` e `npm run check`." → "Bash só para leitura (`git` e `gh` sem escrita; `ls`, `grep`, `wc`, `head`, sem redirecionamento) e `npm run check`; para ler arquivo e buscar, prefira Read, Grep e Glob."
- Custo: uma linha. Ganho: instrução que pode ser cumprida e ressalva que deixa de se repetir; tokens n/d. Contra: afrouxa uma restrição; a garantia de só leitura continua sendo texto e as regras de permissão.
- Alternativas: **A** o diff. **B** manter a restrição e repeti-la no prompt, com `gh` de leitura (já falhou: a r2 descumpriu com a instrução). **C** hook `PreToolUse` que barre o que sair da lista (garante; custo n/d, tarefa do `devsecops` com conferência do formato, regra de ouro 13).
- **Recomendação: A**; C só se houver escrita indevida.
- Lugar de promoção: agente `revisor`
- Estado: **aprovada em 01/12/2026**, alternativa A (v0.21)

## M-046 — Fecha a regra de revisão das correções (issue #52; retro da 006, 30/11/2026)
- Lição: a regra da v0.20 (M-042) não diz como as revisões de correção contam nas 3 rodadas, o registro não distingue o pedido do Diretor das duas exceções da redação, o alcance omite conserto de CI e defeito visto pelo autor, e não diz o efeito de ignorar achado ([parecer](../../specs/006-homologacao/revisao-pr51-r3.md), achados 1 a 3). A 006b teve 5 revisões, só a r1 reprovada.
- (1) Contagem. **A** só a rodada que não atinge o critério soma no teto, loop e PR juntos: a 006b contaria 1; o teto continua; rodadas aprovadas com correção não têm limite (acabam sem achado ou com o Diretor ignorando; ~150k cada). **B** toda revisão soma: teto rígido; a 006b (5) teria disparado o G1 (opus) e a escalada com tudo aprovado. **C** 3 no loop e 3 no PR: simples; até 6 e as aprovadas ainda contam. **Recomendação: A.**
- (2) Exceções. **A** manter as duas e registrar a origem (acrescentadas na redação, mantidas pelo Diretor em 30/11/2026) em M-042 e no CHANGELOG: sem mudança de comportamento. **B** retirá-las: fiel à letra do pedido; registrar parecer passaria a pedir revisão, sem fim, e correção anterior ao PR ganharia rodada própria (~150k). **Recomendação: A.**
- (3) Alcance. **A** toda mudança enviada depois de aberto o PR, salvo o registro: cobre CI vermelho e defeito do autor, como em "toda correção"; custa uma rodada também em ajuste pequeno (mudanças juntadas num envio pagam uma só). **B** só código, teste, regra e runbook: mais barata; fronteira discutível. **C** só achado de revisão, dito no texto: custo zero; correção sem revisor. **Recomendação: A.**
- (4) Ignorar. **A** só o Diretor ignora, e isso não muda o critério de saída. **B** deixar o critério à decisão do Diretor, registrada: flexível; esvazia o gate. **Recomendação: A.**
- Proposta (diff, nas recomendadas), `PROCESSO.md` §5, "Loop de revisão":
  - "Máximo de **3 rodadas**; a 3ª sem sair" → "Máximo de **3 rodadas reprovadas** por parte (as que não atingem o critério de saída, no loop ou no PR; rodada aprovada não conta); a 3ª reprovada"; o resto da linha fica.
  - Item "Toda correção", texto novo: "**Toda correção é revisada no PR, sempre.** Toda mudança enviada depois de aberto o PR (achado de revisão de qualquer origem ou severidade, CI vermelho ou defeito visto pelo autor; em código, teste, documento ou corpo do PR) passa por nova revisão do `revisor`, só do delta, antes do merge, também quando o achado é atendido em parte. Só o Diretor decide ignorar achado; revisão ignorada por inteiro, sem mudança, não pede outra, e ignorar não muda o critério de saída. Correção feita antes de o PR existir é revisada com ele, sem dispensar a rodada do loop que o critério de saída exigir. Registrar a própria revisão (parecer, métricas, estado) não é correção, salvo quando é a mudança que atende a um achado."
  - Skill `revisao`, "Critério de saída": "Máximo de 3 rodadas; a 3ª sem sair" → "Máximo de 3 rodadas reprovadas (contagem em `PROCESSO.md` §5); a 3ª". Skill `revisar`, passo 6: "A 3ª rodada sem sair" → "A 3ª rodada reprovada". Skill `consulta`, G1: "a rodada 3 não saiu do loop" → "a 3ª rodada reprovada" e "na 4ª" fica.
  - `CHANGELOG-processo.md`, versão nova: os quatro pontos e a origem das exceções; em M-042, uma linha com a mesma origem. A entrada v0.20 não é reescrita. A issue #52 fecha no PR que aplicar.
- Custo: poucas linhas, sem teste; tokens só os das rodadas que o alcance (3A) acrescentar (n/d). Ganho: teto e alcance sem ambiguidade.
- Lugar de promoção: `PROCESSO.md` §5 (skills `revisao`, `revisar` e `consulta` apontam)
- Estado: **aprovada em 01/12/2026**, alternativa A (v0.21)
