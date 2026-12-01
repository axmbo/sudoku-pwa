---
name: implementar
description: Executa uma tarefa de tasks.md em TDD — eng-testes (vermelho) depois dev (verde e refatoração) — e atualiza estado e métricas.
argument-hint: <NNN> <TXX>
disable-model-invocation: true
---

# /implementar $ARGUMENTS

Pré-requisito: análise de consistência `ok` em `tasks.md`.

1. Leia só a tarefa em `tasks.md`. Passe o **manifesto** dela a cada agente, nunca o conteúdo. Não há preparo por tarefa. Regra que muda manifesto ou estimativa é aplicada num só spawn do `curador-pdca` a todas as tarefas pendentes da parte. Descoberta de tarefa anterior o Orquestrador passa como ponteiro (linhas de `notas.md`) no prompt. Novo spawn só para tarefa nova (M-031) ou mudança de escopo ou de arquivos, e com linha de estimativa em `metrics.csv` (M-043).
2. Tarefa com `tdd: sim`:
   1. `eng-testes` escreve o(s) teste(s), confirma a falha certa (`PROCESSO.md` §6, "Motivo do vermelho"), commita `test(...)`.
   2. `dev` implementa até o verde, commita; refatora se houver o que melhorar.
   3. **Um contexto por agente por tarefa (M-004).** Abra a `eng-testes` e o `dev` uma vez cada; mande os vermelhos e GREENs seguintes da mesma tarefa por `SendMessage` ao agente já aberto. Agente novo só ao trocar de tarefa ou na parada da M-031 (passo 4) (cada spawn custa ~40k tokens de cache).
   4. **Exceção a regra (M-006).** Antes de propor ao Diretor uma exceção a regra, busque o tema em `PROCESSO.md` e `docs/process/CHANGELOG-processo.md` e cite a regra conflitante na proposta.
3. Tarefa isenta (a isenção precisa estar declarada em `tasks.md`): se o entregável é teste (teste de invariante sobre estado existente), só a `eng-testes`, porque o hook do `dev` bloqueia teste; nas demais isenções (build/CI, visual, código gerado), só o `dev`.
4. `npm run check` verde antes de seguir (gate de máquina). Mesma falha depois de 2 tentativas de correção (G2) ou `dev` e `eng-testes` divergindo sem a spec resolver (G3): skill `consulta`.
   - **Comando longo (M-029)** roda com `run_in_background`, e o agente espera a notificação; nunca laço `while pgrep -f`; espera por PID só com `timeout`. O Orquestrador repassa esta regra no prompt do `dev` e da `eng-testes`.
   - **Parada de tarefa (M-031)** que acrescente escopo (critério do plano ou decisão): registre o real até ali, feche os agentes e abra a linha `TNNb` em `metrics.csv` com estimativa nova; a continuação usa agente novo com manifesto.
   - **Medição longa (M-031):** rodada completa de mutação ou medição acima de 5 min roda com o Orquestrador, em `run_in_background`, e o agente recebe o caminho do log.
5. `curador-pdca`, com `model: haiku` (fechamento mecânico): real de tokens e minutos em `metrics.csv` (inclui `leituras_fora_manifesto`), `docs/estado.md` atualizado, `notas.md` se houve descoberta. Antes do commit, confira o diff da linha de métricas e do **Próximo**.
6. Commit do estado; sugira `/clear` + `/prosseguir` para a próxima tarefa.
7. Última tarefa concluída: próximo é `/revisar NNN`.
