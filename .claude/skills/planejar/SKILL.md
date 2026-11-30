---
name: planejar
description: Gera plan.md e tasks.md (com manifestos e estimativas) de uma spec aprovada — arquiteto + eng-testes + curador-pdca.
argument-hint: <NNN>
disable-model-invocation: true
---

# /planejar $ARGUMENTS

Pré-requisito: `specs/$ARGUMENTS-*/spec.md` com status `aprovada`. Senão, pare.

1. Acione o `arquiteto` com ponteiros: a spec, os ADRs relevantes e `specs/_templates/{plan,tasks}.md`. Ele grava `plan.md` e o rascunho de `tasks.md`. Spec que dispara G4 ou gatilho de julgamento (M-037): o `arquiteto` grava primeiro só o ADR e as decisões em aberto; consulta e decisão do Diretor (passo 4); só então `plan.md` e `tasks.md`, a `eng-testes` e os manifestos.
2. Acione a `eng-testes` para revisar a coluna de testes de cada tarefa (camada certa, propriedades por invariante).
3. Acione o `curador-pdca` para fechar os manifestos (orçamento de 15k tokens) e estimar cada tarefa × agente em `docs/process/metrics.csv`.
4. ADR novo `Proposto`: leve ao Diretor antes de seguir (com G4 ou gatilho de julgamento, na ordem do passo 1). Se ele criar dependência tecnológica relevante ou tocar os princípios 5 a 8 da constituição, antes passe pelo gatilho G4 (skill `consulta`) e leve o parecer junto.
5. Atualize `docs/estado.md`; commit `docs(spec): planeja NNN`.
6. Grave `/analisar NNN` como **Próximo** no `estado.md` e sugira `/clear` + `/prosseguir`.
