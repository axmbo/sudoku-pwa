# Consulta 01 — Decisões em três faixas (M-034)

> Spec: processo · Gatilho: julgamento (decisão difícil de reverter na prática e conflito com regras atuais), a pedido do Diretor · Aberta em 29/11/2026 · Skill `consulta`

## Dossiê (Orquestrador)

1. **Problema ou decisão:** criticar a candidata M-034 antes de ela ir ao Diretor.
2. **Objetivo:** o Diretor ser menos interrompido sem que decisão reservada, cara ou de preferência dele seja tomada sem ele.
3. **Requisitos e restrições:** pedido do Diretor: três faixas (1: barata de desfazer e com padrão sensato, o Orquestrador decide, registra e mostra no relatório da etapa; 2: técnica, com dúvida real e não reservada, consulta; concordando, segue e registra; divergindo, sobe; 3: reservada, cara de desfazer com mais de um caminho ou de preferência dele, ele decide, com parecer anexado se técnica). Reservado no mínimo: aprovar spec, ADR e mudança de processo; merge, tag, release; exceção a regra de ouro; chaves e credenciais; ações [CRÍTICO] ou para fora sem autorização permanente; mais o que o processo já reserva. Cada decisão sem ele em uma linha: o quê, quem, motivo, como reverter. Piloto na spec 003 com medidas e condição de saída. Nada de regra muda antes da aprovação.
4. **Referências:** `docs/process/melhorias.md`, seção M-034 (o objeto) e M-028; `PROCESSO.md` §1, §3, §9; `CLAUDE.md` (regras 4, 5, 8; Segurança; Git); `.claude/skills/{consulta,prosseguir,especificar,implementar,revisar,planejar,git-fluxo,retro,pdca}/SKILL.md`; `.claude/agents/consultor.md`; `specs/_templates/consulta.md`; `docs/estado.md` (decisões 13 a 21); `specs/_arquivo/002-solver/notas.md` e `plan.md` ("Pior caso").
5. **Fatos e evidências:** 0 consultas na spec 002 (`melhorias.md`, M-028, medição); Orquestrador em `sonnet` (`.claude/settings.json`); esta é a primeira consulta registrada. Preço por consulta: n/d.
6. **Tentativas e resultados:** não há.
7. **Alternativas consideradas:** A, B, C e D, no fim da M-034.
8. **Perguntas ao Consultor:**
   1. Os critérios separam as faixas de forma objetiva? Onde um Orquestrador interessado em seguir conseguiria classificar para baixo?
   2. A lista reservada está completa frente ao processo e à constituição? O que falta ou sobra?
   3. A definição de concordância protege contra ancoragem e viés do dossiê (quem consulta também escreve o dossiê e julga se concordaram)?
   4. Os conflitos listados estão corretos e completos?
   5. As medidas e os limiares do piloto na 003 decidem alguma coisa com a amostra esperada? Os exemplos estão na faixa certa?
   6. Qual alternativa você recomenda, e que mudanças de texto exigiria?
9. **Posição preliminar do Orquestrador:** C (três faixas com teto de 3 consultas de faixa 2 por spec).

## Parecer (Consultor, gravado pelo Orquestrador)

## Parecer (Consultor)

1. **Problema analisado:** a M-034 (`docs/process/melhorias.md:259-284`) deve reduzir as interrupções ao Diretor sem que uma decisão reservada, cara de desfazer ou de preferência dele seja tomada sem ele. Avaliei os critérios, a lista reservada, a regra de concordância, os conflitos, o piloto e os exemplos.

2. **Fatos identificados** (verificados nos arquivos)
   - F1. O plano da 002 mandava levar ao Diretor o estouro de 500 ms. Diz "a T05 para e o Orquestrador leva ao Diretor: reforçar a poda… ou aceitar o número" (`specs/_arquivo/002-solver/plan.md:108-109`) e chama isso de "meta… não é teste nem CA".
   - F2. O plano entregava ao próprio Orquestrador a parada do oráculo em 10 s (`plan.md:90-92`). Ele afrouxou o limite para 12 s quando a medida dava 9,2 a 10,2 s (`notas.md:34-35`). Foram duas decisões seguidas sobre o mesmo limite.
   - F3. A decisão 15, "grades fora da mutação", mudou o `testNamePattern` do Stryker (`plan.md:145`; `estado.md:25`). Isso mexe no guardrail 4 do §6 (`PROCESSO.md:139`).
   - F4. A rodada com `--force` foi justificada como "detalhe barato de desfazer" (`notas.md:10`), sem regra escrita que a apontasse.
   - F5. A autorização permanente do `git gone` existe só na memória fora do repositório (`memory/git-gone-apos-merge.md`). Ela tem condição: `git cherry` sem `+`. Apagar branch não se desfaz por `git revert`.
   - F6. A `git-fluxo` pede confirmação antes de trocar para uma branch que já existe e antes de criar outra estando fora da `main` (`.claude/skills/git-fluxo/SKILL.md:13`). O CLAUDE.md global pede confirmação antes de pular TDD em qualquer situação da lista dele. Já a regra 11 do CLAUDE.md do projeto e o `PROCESSO.md:131` delegam a isenção à `tasks.md` com validação do `revisor`, e é essa regra de projeto que prevalece.
   - F7. A `prosseguir` passo 3 (`prosseguir/SKILL.md:16`) e a `retomar` passo 5 têm listas próprias do que é do Diretor, o que duplicaria o bloco (regra 12).
   - F8. Na 002 há 5 linhas "Decisão do Orquestrador" em `notas.md`, e o Diretor tomou as decisões 14, 15 e 17 sobre a spec.
   - F9. O agente lê o dossiê inteiro de uma vez. A "posição por último" (`specs/_templates/consulta.md:15`) não esconde nada dele.

3. **Hipóteses**
   - H1. Hoje o Orquestrador pode fazer push na branch da spec, abrir PR e pôr a label `full-ci` sem perguntar a cada vez. O `settings.json` só nega o push com `--force`. Se for assim, aplicar a lista ao pé da letra aumentaria as interrupções.
     - Como verificar: inventariar nos logs as ações externas de rotina (precisa de Bash, dado da etapa 2).
   - H2. A 003 terá de 5 a 10 decisões de faixas 1 e 2, como a 002 (F8).

4. **Alternativas**
   - **A:** cobre o pedido do Diretor, sem limite de custo.
   - **B:** fica com quase todo o ganho real, que está no registro e na lista. As dúvidas técnicas continuam subindo.
   - **C:** é a A com custo limitado. O teto de 3 só é arbitrário se não for ligado à medida (d). Com cerca de 3M de tokens de subagente por spec e 10%, cabem de 2 a 4 consultas.
   - **D:** não resolve nada.

5. **Riscos**
   - **A e C:**
     - O Orquestrador pode classificar a decisão numa faixa mais baixa por quatro brechas: "precedente citado" que seja ele mesmo; dividir uma decisão grande em várias pequenas (F2); chamar de "técnica" uma escolha de prazo ou gasto; nem registrar a decisão.
     - Ele pode ancorar o consultor (F9) e repetir a consulta até obter concordância.
   - **Todas:** H1, a lista aumentar as interrupções em vez de reduzir.
   - **Piloto:** a medida (a), "antes subiria", é informada pelo próprio interessado.

6. **Recomendação:** **C com R1 a R8**. Concordo com a posição preliminar na alternativa. Divirjo em dois pontos:
   - Os exemplos estão errados. Por F1 e F3, a R8 e as grades seriam faixa 3 pelos critérios da própria M-034. Das decisões 14 a 18, nenhuma deixaria de subir. O único caso de faixa 2 é o dos 12 s, que hoje não sobe e passaria a custar uma consulta.
   - Daí o ganho: a faixa 2 vale como controle das decisões que o Orquestrador já toma sozinho, mais do que como redução de interrupções. A M-034 deve dizer isso com essas palavras.

   **Respostas às perguntas 1 a 6**
   - **1.** Os critérios são quase objetivos. As brechas são a 2(d) com precedente próprio; a 2(b), que admite refazer "uma tarefa" (a T05 custou 1.064k); "técnica" sem fronteira com gasto e prazo; decisões encadeadas; e decisão sem registro. Correções em R3, R4 e R5.
   - **2.** Faltam:
     - a regra de parada que manda levar ao Diretor;
     - meta do **plano** não atingida (hoje a lista diz só "da spec");
     - afrouxar gate;
     - rebaixar ou descartar achado blocker ou major;
     - dependência nova;
     - o que toca a constituição.

     Sobram ou estão vagos três itens: "achado de review" (se valer para o `revisor` interno, contradiz o §5), "voltada para fora" (não é a etiqueta `[FORA]`) e "branch fora do fluxo" (F6). Ver R1 e R2.
   - **3.** A regra não protege contra ancoragem (F9), nem contra quem julga a concordância ou contra repetir a consulta. Ver R6.
   - **4.** A lista de conflitos está certa no que traz, mas tem três falhas:
     - Diz que o CLAUDE.md global está "coberto" pela lista, o que é impreciso (F6).
     - Faltam a `git-fluxo` (linha 13), as duplicações da `prosseguir` e da `retomar` (F7) e a memória do `git gone` (F5).
     - Falta a contaminação da medição da M-028 na 003 pelas consultas G5.

     Ver R7.
   - **5.** A amostra fica perto do limite de "inconclusivo" (H2), e (a) ≥ 3 é improvável (F1 a F4), então o piloto deve dar "ajustar".
     - Os limiares de descarte são bons como regra de parada.
     - Falta auditoria independente de (a) e (e), e falta separar tokens `opus` e `sonnet` (preço n/d).

     Exemplos:
     - Os de faixa 3 estão certos.
     - Os de faixa 1 estão errados: `--force` falha na 2(d) e vai para a faixa 2; `git gone` falha na 2(b) e é execução de autorização, não decisão.
     - Na faixa 2, a R8 e as grades estão erradas (vão para a faixa 3).
   - **6.** C, com as mudanças abaixo.

   **Obrigatórias**
   - **R1. Lista reservada: acrescentar.** "regra de parada que manda levar ao Diretor (spec, plano, ADR ou decisão dele); aceitar meta não atingida da spec **ou do plano**; afrouxar gate ou guardrail (limite, timeout, cobertura, mutação, inclusive tirar teste da rodada; workflow de CI); rebaixar severidade ou descartar achado blocker ou major do `revisor`; dependência nova ou troca de versão fora do Renovate; o que toca princípio da constituição ou o orçamento do ADR 0001."
   - **R2. Lista reservada: precisar.**
     - "responder achado de review **externa no PR** (Copilot ou outra ferramenta) e comentar em PR"
     - "trocar para branch já existente, ou criar outra estando fora da `main` (`git-fluxo`)"
     - "ação `[CRÍTICO]` ou externa (GitHub, rede, terceiros: push, PR, issue, label, comentário) sem autorização permanente"

     Antes do piloto, o Diretor decide quais ações de rotina viram permanentes (H1).
   - **R3. Critério 2.**
     - (b): "desfaz por `git revert` dos próprios commits, sem afetar outra tarefa nem tipo público"
     - (d): "padrão escrito: regra, spec, plano ou decisão do Diretor, com ponteiro de linha; decisão anterior do Orquestrador não é padrão"
     - Critério 3: "acrescentar tarefa ao plano ou levar a tarefa acima do pessimista em `metrics.csv` é gasto/prazo"
     - Registro da faixa 1: o campo `padrão: <arquivo:linha>` é obrigatório.
   - **R4. Encadeamento.** "A segunda decisão sobre o mesmo limite, meta ou tema na mesma spec sobe uma faixa."
   - **R5. Decisões sem registro.** "O `revisor` confere no diff que toda mudança em `plan.md`, `tasks.md` ou config de teste ou CI tem linha de registro com a faixa; sem a linha, é major."
   - **R6. Concordância às cegas.**
     - "Na faixa 2, a posição preliminar vai para `notas.md` antes da consulta e não entra no dossiê ('retida: faixa 2')."
     - "O parecer traz `Alternativa recomendada: <letra>`, `Faixa vista: N` e `Depende de hipótese não verificada: sim/não`."
     - "Concordância é a letra igual, confiança alta ou média, intervenção 'não', dependência 'não' e faixa vista ≤ 2. Mudança obrigatória do parecer que não for acatada conta como divergência."
     - "Uma consulta por decisão: depois da divergência, não se consulta de novo sobre ela."
     - Os campos vão ao template e ao agente.
   - **R7. Conflitos e duplicações.**
     - Acrescentar a `git-fluxo` (linha 13); dizer que a regra 11 do projeto prevalece sobre o TDD do CLAUDE.md global.
     - A `prosseguir` passo 3 e a `retomar` passo 5 passam a apontar para o bloco.
     - A memória `git-gone-apos-merge` migra para a lista das permanentes, com a condição do `git cherry`.
     - A medida (c) separa G5 de G1 a G4 (medição da M-028).
   - **R8. Exemplos e ganho.** Corrigir conforme a resposta 5. Texto: "das decisões 14 a 18, nenhuma deixa de subir; o ganho esperado da faixa 2 é controle, não menos perguntas".

   **Opcionais**
   - **R9. Piloto.**
     - "antes subiria: sim" só citando o texto da M-011 (`PROCESSO.md:26`) ou uma regra de parada.
     - (a) e (e) auditadas pelo `curador-pdca` na retro, linha a linha contra a lista.
     - Tokens `opus` separados dos de `sonnet`.
     - "Manter" vale por uma spec e mede de novo na seguinte.
   - **R10.** O teto de 3 conta só G5 e se justifica pela medida (d): "≤ 10% dos tokens de subagente ⇒ ~3 consultas".
   - **R11.** Confiança "alta" quando "antes subiria: sim".

7. **Grau de confiança:** médio-alto.
   - **Alto** nos exemplos e nos conflitos, que conferi linha a linha.
   - **Médio** no custo e na amostra (H1, H2, preço n/d).

8. **Intervenção do Diretor:** sim.
   - É mudança de processo, reservada a ele.
   - Também dependem dele as autorizações permanentes (R2) e o teto (R10).

Leituras fora do dossiê:
- `specs/_templates/` (grep)
- `.claude/settings.json` (grep)
- `.claude/skills/retomar/SKILL.md` (grep)
- `docs/constituicao.md`
- as memórias `perguntas-ao-diretor` e `git-gone-apos-merge`, para conferir a autorização permanente

Verificação que pediria Bash: H1, o inventário das ações externas nos logs.

## Esclarecimento (no máximo uma rodada)

não houve

## Decisão (Orquestrador)

- **Decisão:** seguiu em parte; contrariou a alternativa recomendada.
- **Acatado:** R1, R3, R6, R7, R8, R9, R10, R11.
- **Acatado em parte:**
  - R2: "ação externa" ficou "externa **que escreve**"; leitura de documentação pública não vira pergunta.
  - R4: o encadeamento vale para o mesmo limite, meta ou teto; "tema" ficou de fora por não ser objetivo.
  - R5: a conferência do `revisor` vale só para mudança de decisão; exigir linha em toda mudança de `tasks.md` geraria major por status e redação.
- **Não acatado:** a alternativa C como recomendação. **Motivo:** o próprio parecer conclui que B fica com quase todo o ganho real e que a faixa 2 não reduz perguntas, que é o objetivo do Diretor.
- **Divergência de fato:** o parecer aponta o limite de 12 s como único caso de faixa 2. Pela R1 e pela R4, que ele propõe, afrouxar o limite é faixa 3. O caso de faixa 2 é a decisão anterior (acelerar o oráculo ou trocar a grade, `plan.md:91`).
- **Acréscimo do Orquestrador:** lista de autorizações permanentes P1 a P3, a partir da H1.
- **Resíduo:** a posição retida depende de instrução; o `consultor` tem `Read` e pode ler `notas.md`.
- **Registro:** `docs/process/melhorias.md`, M-034; relatório ao Diretor.
