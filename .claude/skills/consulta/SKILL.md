---
name: consulta
description: Escalonamento ao consultor (opus, só leitura) — quando acionar (gatilhos G1 a G4 e de julgamento), quando não, como montar o dossiê, acionar, fazer no máximo uma rodada de esclarecimento, registrar a decisão e escalar ao Diretor. Use antes de decidir algo arquitetural, caro de desfazer ou incerto, ou quando um gatilho das skills de etapa disparar.
argument-hint: <tema ou pergunta>
---

# Consulta ao consultor — procedimento

Regra: `PROCESSO.md` §1, "Escalonamento ao consultor" (M-028). O Orquestrador coordena e decide; o `consultor` só aconselha.

## Quando acionar
**Gatilhos objetivos (obrigatórios)**, disparados nas skills de etapa:
- **G1** (`revisar`): a rodada 3 não saiu do loop. Consulte antes de escalar na 4ª; o parecer vai no relatório ao Diretor.
- **G2** (`implementar`, CI): a mesma falha persiste depois de 2 tentativas de correção.
- **G3** (`analisar`, `implementar`, `revisar`): agentes divergem (ex.: `revisor` × `arquiteto`, `dev` × `eng-testes`) e a spec ou o plano não resolvem.
- **G4** (`planejar`): ADR novo ou mudança em ADR aceito que crie dependência tecnológica relevante ou toque os princípios 5 a 8 da constituição, antes de levá-lo ao Diretor.

**De julgamento (facultativos):** decisão arquitetural de longo prazo ou que afete vários módulos; bug sem causa clara ou difícil de reproduzir; conflito entre requisitos, specs ou documentos; risco à segurança, à integridade dos dados ou de regressão alta; decisão difícil de reverter; várias alternativas plausíveis sem vencedora clara; imprevisto sem procedimento no processo; confiança baixa do Orquestrador numa decisão importante.

## Quando não acionar
Correção simples e localizada; bug já diagnosticado; refatoração de rotina; ajuste de UI sem consequência arquitetural; tarefa com spec clara; decisão convencional, reversível e de baixo risco; atividade com procedimento estabelecido; tema já decidido pelo Diretor. Pergunta de rotina ao Diretor não é gatilho. Sem gatilho citado, não há consulta.

## Como consultar
1. Copie `specs/_templates/consulta.md` para `specs/NNN-*/consulta-NN.md` (ou `docs/process/consultas/AAAA-MM-DD-slug.md` fora de spec) e preencha o **Dossiê**: os 9 itens, com ponteiros (regra de ouro 2) e a posição preliminar por último.
2. Acione o agente `consultor` com o caminho do arquivo e as perguntas. **Não passe `model`**: o `opus` do frontmatter vale, e o parâmetro o sobrescreveria (é a exceção justificada à regra de usar modelo barato em subagente). Passe `effort: xhigh` só se a decisão for irreversível ou tocar princípio da constituição; nunca `max`.
3. Grave o parecer devolvido na seção **Parecer**, sem editar.
4. Esclarecimento: no máximo **uma** rodada, por `SendMessage` ao mesmo agente (o contexto dele continua). Registre na seção própria.
   **Reaproveitar o consultor.** Consulta nova sobre o mesmo tema ou a mesma spec, na mesma sessão, vai por `SendMessage` ao consultor já aberto, com o caminho do dossiê novo, enquanto o contexto dele estiver abaixo de ~60k (medida: in + cache read + cache write da última mensagem em `agent-<id>.jsonl`, com o `jq` da skill `pdca`). Diga na mensagem que é uma consulta nova, que pede parecer completo e análise do zero, sem presumir o parecer anterior, e que divergir dele é permitido. Cada consulta tem a sua rodada de esclarecimento. Tema diferente, contexto acima disso ou depois do `/clear`: consultor novo, com o dossiê apontando para as consultas anteriores. Registre em `obs` se a consulta reaproveitou o consultor.
5. Escreva a **Decisão**: seguiu, seguiu em parte, contrariou (com o motivo, obrigatório) ou escalou.
6. Sem conclusão satisfatória depois da rodada de esclarecimento, ou com "intervenção do Diretor: sim": leve ao Diretor no relatório gerencial (`PROCESSO.md` §1, M-011), com as duas posições, quando nenhum subagente estiver rodando. O que é reservado ao Diretor segue a "Autoridade" do `PROCESSO.md` §1.

## Registrar
- Uma linha em `notas.md` da spec apontando para o arquivo (ou no `estado.md`, se for decisão do Diretor).
- Uma linha em `docs/process/metrics.csv`: `tarefa` = `consulta-NN`, `agente` = `consultor`, modelo do log; em `obs`, o gatilho, se o parecer foi seguido e as verificações que pediriam Bash (dado da etapa 2 da M-028).
- Na primeira consulta depois de uma mudança no agente, confira no `agent-<id>.jsonl` que `message.model` é `claude-opus-5-5`.
