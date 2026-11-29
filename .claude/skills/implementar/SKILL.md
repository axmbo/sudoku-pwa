---
name: implementar
description: Executa uma tarefa de tasks.md em TDD — eng-testes (vermelho) depois dev (verde e refatoração) — e atualiza estado e métricas.
argument-hint: <NNN> <TXX>
disable-model-invocation: true
---

# /implementar $ARGUMENTS

Pré-requisito: análise de consistência `ok` em `tasks.md`.

1. Leia só a tarefa em `tasks.md`. Passe o **manifesto** dela a cada agente, nunca o conteúdo.
2. Tarefa com `tdd: sim`:
   1. `eng-testes` escreve o(s) teste(s), confirma a falha certa (`PROCESSO.md` §6, "Motivo do vermelho"), commita `test(...)`.
   2. `dev` implementa até o verde, commita; refatora se houver o que melhorar.
   3. **Um contexto por agente por tarefa (M-004).** Abra a `eng-testes` e o `dev` uma vez cada; mande os vermelhos e GREENs seguintes da mesma tarefa por `SendMessage` ao agente já aberto. Agente novo só ao trocar de tarefa (cada spawn custa ~40k tokens de cache).
      **Piloto M-024 (só na spec 002):** mantenha `eng-testes` e `dev` abertos entre tarefas consecutivas que compartilham arquivos (`SendMessage` com o manifesto novo); feche se o contexto passar de 60k (in + cache read + cache write da última mensagem em `agent-<id>.jsonl`, com o `jq` da skill `pdca`) ou a tarefa seguinte não compartilhar arquivos. Registre `spawns` e `cache_write` por tarefa em `obs`; a retro compara com a mediana da 005b. De T01 a T04, com os agentes abertos, o passo 6 não sugere `/clear`: a próxima tarefa roda na mesma sessão, com `/prosseguir`.
   4. **Exceção a regra (M-006).** Antes de propor ao Diretor uma exceção a regra, busque o tema em `PROCESSO.md` e `docs/process/CHANGELOG-processo.md` e cite a regra conflitante na proposta.
3. Tarefa isenta (a isenção precisa estar declarada em `tasks.md`): se o entregável é teste (teste de invariante sobre estado existente), só a `eng-testes`, porque o hook do `dev` bloqueia teste; nas demais isenções (build/CI, visual, código gerado), só o `dev`.
4. `npm run check` verde antes de seguir (gate de máquina). Mesma falha depois de 2 tentativas de correção (G2) ou `dev` e `eng-testes` divergindo sem a spec resolver (G3): skill `consulta`.
5. `curador-pdca`, com `model: haiku` (fechamento mecânico): real de tokens e minutos em `metrics.csv` (inclui `leituras_fora_manifesto`), `docs/estado.md` atualizado, `notas.md` se houve descoberta. Antes do commit, confira o diff da linha de métricas e do **Próximo**.
6. Commit do estado; sugira `/clear` + `/prosseguir` para a próxima tarefa.
7. Última tarefa concluída: próximo é `/revisar NNN`.
