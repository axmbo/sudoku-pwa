# Notas 002 — Solver

Decisões e descobertas durante a execução. Curto: uma linha por item, com data e tarefa. O `curador-pdca` resume no `RESUMO.md` ao fechar.

- 28/11 · planejar · Orquestrador adotou as paradas de 500 ms por pedido nas referências e de 40 min na mutação completa (detalhe interno, barato de desfazer) → `plan.md`, "Pior caso" e "Custo sob Stryker".
- 28/11 · planejar · Diretor confirmou as grades de referência fora da mutação → `tasks.md`, "Decisões confirmadas".
- 28/11 · planejar · Diretor: sem `/clear` de T01 a T04 (piloto M-024) → skill `implementar` 2.3; a retro pondera o contexto maior do Orquestrador na comparação de custo.
- 28/11 · planejar · R8 e R9 ainda sem conferência de fonte → conferir na T05.
- 28/11 · planejar · Real da sessão do `curador-pdca` (`agent-a7a8e073131e6f686`) está `n/d` em `metrics.csv` → coletar no próximo fechamento. **Resolvida em 29/11:** 180100 tokens e 3,9 min (`metrics.csv`, linha planejar-manifestos).
- 28/11 · analisar · Decisão do Orquestrador (detalhe barato de desfazer): rodada completa da T05 com `npm run test:mut -- --force`, para o incremental não subestimar o tempo → `tasks.md`, T05; `plan.md`, "Custo sob Stryker".
- 28/11 · analisar · Pendente em `metrics.csv` (próximo fechamento): `ctx_inicial_est` da T05 `eng-testes` de 8900 para 9100; real da análise no log (`revisor` `ad0aa58dd2168ac33`, `arquiteto` `a8b00e1b667e31dbd`). **Resolvida em 29/11:** ctx da T05 em 9100; real do `revisor` 155996 tokens (linha analisar) e do `arquiteto` 95915 tokens (linha analisar-arquiteto).
- 29/11 · T01 · "Resposta congelada" = `result.value`; o invólucro `{ok, value}` e as recusas não são congelados (como em `createBoard`) → `solver.ts`, CA-002-17.
- 29/11 · T01 · Para a T02: os casos "parcial" do CA-002-17 usam `givensGrid` (10 vazias) e passam a exercitar a busca; os comentários "por ora" de `solver.ts` saem com a busca.
- 29/11 · T01 · Tokens da T01 passaram do pessimista (200k; 276,8k nos subagentes). Não reancorar ainda: a M-026 pede 2 tarefas seguidas acima de 1,5×.
- 29/11 · T02 · Orquestrador (detalhe barato de desfazer): a 1ª propriedade entra pela via 7b, depois do verde do retrocesso, com o vermelho provado contra cópia de `87d7265`, para manter um vermelho por vez → `tasks.md`, T02.
- 29/11 · T02 · R7 sem a poda: 13699 passos (igual à conta do plano) e 771 ms (medição local do `dev`, mediana de 7, script descartado), acima da meta de 500 ms; a T04 deve zerar os passos e a T05 mede.
- 29/11 · T02 · Só 22 de 5000 grades geradas (0,44%) dão beco no solver sem retrocesso: o retrocesso é coberto pelos exemplos, quase não pelas propriedades.
- 29/11 · T02 · Máscaras de bits são a próxima alavanca de desempenho se o custo estourar (`dev`).
- 29/11 · T02 · A variante do gerador sem solução não foi criada; fica na T03.
- 29/11 · T02 · M-026 disparou (2 tarefas seguidas acima de 1,5×; T01 2,77×, T02 2,60×): T03 e T04 reancoradas por 2,68 (`metrics.csv`, `tasks.md`); T05 não (isenta, outro perfil de tarefa). A mediana exata é 2,69; o 2,68 usado difere 0,3% e foi mantido. A linha "Total" de `tasks.md` e a âncora de `estado.md` seguem com a estimativa original.
- 29/11 · T02 · Agentes `eng-testes` e `dev` da T02 fechados pelo limite de 60k (M-024); a T03 abre agentes novos. Para a retro: na T01 e na T02 os dois agentes passaram de 60k, então o reuso entre tarefas do piloto ainda não ocorreu, e houve `/clear` antes da T02, o que a regra admite sem agente aberto.
- 29/11 · T03 · O corte em ramo posterior (`limit - found` → `limit + found` em `solver.ts:78`) só foi pego pela mutação, não pelos testes previstos na tarefa; `d8d9934` o matou (teste que exige o corte no ramo que ainda teria outra solução).
- 29/11 · T03 · `acceptedGrid` passou a incluir grades com 40 vazias exatas, porque `'two-or-more'` saía em só 1 a 4 de 100 amostras; com a mudança, sai em 20 a 32.
- 29/11 · T04 · Os casos de 2+ lugares e de ordem usam grades com 29, 34 e 36 vazias, acima das "grades pequenas" da tarefa (nenhuma menor foi achada na busca); sem retrocesso, e baratas sob Stryker (incremental de `solver.ts`: domínio com 1005 mortos, 25 timeouts e 0 sobreviventes).
- 29/11 · T04 · Valores exatos (esforço e solução) achados por simulação em Python no scratchpad da `eng-testes` (`t04/`, fora do repo) e confirmados pela produção. A busca de grades pesou 2135 s (35,6 min, 67% das notificações de 53,5 min) nos minutos da `eng-testes`: soma das chamadas Bash com scripts Python de `t04/` no log (tool_use até tool_result).
- 29/11 · T04 · Primeira vez que o reuso entre tarefas do piloto M-024 ocorreu: `dev` (`a6e0721c317b5fd55`) passou da T03 para a T04 por SendMessage, sem spawn. Trecho da T04: 216123 tokens (in 36, cache write 197834, out 18253) e cache read 781978, fora do total. A 1ª mensagem da T04 veio 66 min depois da última da T03 (01:55 para 03:01 BRT) e gravou 46718 de cache write.
- 29/11 · T04 · Para a retro (M-024 e M-004): o cache dos subagentes tem TTL de 5 min (todo o cache write é `ephemeral_5m`), e cada retomada por `SendMessage` depois disso regrava o contexto quase inteiro. Regravação após pausa: `dev` 169,9k de 197,8k na T04 (3 vezes, 14,7 a 66,5 min); `eng-testes` 116,8k de 296,3k na T04 (1 vez, 6,6 min) e 64,9k de 193,3k na T03 (1 vez, 6,1 min). Na T04 isso soma 286,7k dos 604,1k reais.
