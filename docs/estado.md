# Estado do projeto

> Snapshot vivo para retomada. Máximo de 40 linhas. Só estado; regras ficam em `CLAUDE.md` e `PROCESSO.md`.

- **Fase:** 1 (domínio e primeira UI). Regras vivas: `PROCESSO.md` v0.13 (histórico no [CHANGELOG-processo](process/CHANGELOG-processo.md)). `main` em `e82f180` (28/11/2026 22:10 BRT).
- **Specs concluídas e arquivadas** (entregas, números e dívidas no RESUMO de cada uma): [001](../specs/_arquivo/001-tabuleiro-conflitos/RESUMO.md), [004](../specs/_arquivo/004-estado-de-jogo/RESUMO.md), [005a](../specs/_arquivo/005a-grade-acessivel/RESUMO.md), [005b](../specs/_arquivo/005b-anotacoes-e-tema/RESUMO.md). Retros dos ciclos 01 a 04 em [process/retro](process/retro/); a próxima revisão estrutural é no ciclo 06. M-023 aprovada, implementação pendente ([#28](https://github.com/axmbo/sudoku-pwa/issues/28)).
- **Spec ativa: 002 (solver, B-02), T05 concluída em 29/11/2026**: 1293 testes, cobertura 100%, mutação da rodada completa 99,90% (1 sobrevivente em `serialize.ts:95`, igual ao main, justificado em [notas](../specs/002-solver/notas.md)). R8 foi de ~857 ms para 162-182 ms em regime, com o `perf` do `dev` (decisão 17); limite do oráculo nas referências ajustado pelo Orquestrador para 12 s (R4 8,3-8,6 s). Real de 1064,5k tokens em `eng-testes` e `dev` contra 140k prováveis (7,6×; pessimista 270k) e 91 min de trabalho contra 34; `web-fetch` 69,1k sem estimativa. M-026 disparou (T04 1,88×, T05 7,6×); sem reancoragem, por decisão do Orquestrador: não restam tarefas de implementação. Nenhum agente aberto. Conferir no PR os tempos de oráculo e de mutação no CI.
- Analisada (ok na r2) em 28/11/2026, branch `feat/002-solver`, sem issue: [spec](../specs/002-solver/spec.md) (21 CA), [plan](../specs/002-solver/plan.md), [tasks](../specs/002-solver/tasks.md), [análise](../specs/002-solver/analise.md), [notas](../specs/002-solver/notas.md); sem ADR novo. Pilotos M-024, M-028 e M-030, comparados na retro; candidata [M-029](process/melhorias.md).
- **Próximo:** `/revisar 002` (com /clear antes).

## Decisões do Diretor (22/11/2026 a 29/11/2026; as da 005a no RESUMO dela)

1. MVP: níveis, conflitos, anotações + undo/redo, timer + estatísticas, desafio diário. Dicas no pós-MVP.
2. UI Preact 11 (ADR 0003); persistência IndexedDB via `idb-keyval` (ADR 0004). Licença MIT.
3. nvm + `.nvmrc` com a versão exata; o CI usa `node-version-file`. Referência: Android modesto.
4. Subagentes em sonnet por padrão; opus só com justificativa (v0.12: `consultor` em opus por gatilho; ver decisão 13). Código em inglês; UI e docs em pt-BR.
5. Desafio diário: um por nível por dia, pela data local (ADR 0005); exportar/importar JSON no pós-MVP.
6. Minors aceitos viram issues `débito` no GitHub; aqui fica só o índice.
7. `board.test.ts` (~8,2k tokens) será dividido por operação antes de crescer, tarefa futura.
8. Depois da 001, segue 004 e depois 005 (primeiro rodável), com puzzle fixo até a 003; 002 e 003 depois (24/11/2026; [plano](process/plano-fase-1.md)).

Decisões 9 a 12 (spec 004): [RESUMO da 004](../specs/_arquivo/004-estado-de-jogo/RESUMO.md).

13. Ordem e modelos (28/11/2026): manter 002 → 003 → Fase 2 (adiantar B-10 e B-06 depois da 003a se decide na `/planejar 003`, quando se souber se a 003 se divide); parar até a janela semanal reiniciar (98% em 28/11 16:25 BRT); M-028 aprovada (alternativa A, sem Bash na etapa 1, `effort: high`, registro sem ADR) e, com ela, a M-021 alternativa B (orquestrador em `sonnet` no settings do projeto).
14. Spec 002 (28/11/2026): com várias soluções, resolver devolve sempre a mesma, sem prometer qual; preenchimento sorteado fica na 003; a 002 mede o esforço e fixa teto por grade de referência, com resposta sempre conclusiva.
15. Plano da 002 (28/11/2026): grades de referência fora da mutação; piloto M-024 sem `/clear` de T01 a T04.
16. Cache dos subagentes (29/11/2026): manter o TTL de 5 min e decidir na retro da 002, com a T05 medida ([notas](../specs/002-solver/notas.md)).
17. R8 acima de 500 ms (29/11/2026): acelerar o passo da busca sem mudar ordem, respostas nem esforço; não chegando à meta, aceitar o número, sem reforçar a poda.

## Pendências do Diretor

1. Proteção da `main` + regra de quem cria tags `v*` (adiada em 23/11/2026: "depois").
2. Renovate sem configuração nem PR do bot, embora `SECURITY.md`, `PROCESSO.md` §7 e ADR 0006 o citem (28/11/2026: o Diretor ligou os alertas do Dependabot, sem security updates, e deixou o Renovate pendente).
## Débitos e riscos
Issues `débito` no GitHub (25/11/2026): [#7](https://github.com/axmbo/sudoku-pwa/issues/7) ordem TDD no CI; [#8](https://github.com/axmbo/sudoku-pwa/issues/8) gates pendentes do PR; [#9](https://github.com/axmbo/sudoku-pwa/issues/9) filtros do `ci.yml` e CodeQL; [#10](https://github.com/axmbo/sudoku-pwa/issues/10) CSP; [#11](https://github.com/axmbo/sudoku-pwa/issues/11) lint do domínio; [#12](https://github.com/axmbo/sudoku-pwa/issues/12) hooks; [#3](https://github.com/axmbo/sudoku-pwa/issues/3) congelar `ALL_UNITS`/`unitCells`/`CellConflict`; [#4](https://github.com/axmbo/sudoku-pwa/issues/4) texto da `tasks.md` da 001; [#17](https://github.com/axmbo/sudoku-pwa/issues/17) cache incremental do Stryker no CI; [#21](https://github.com/axmbo/sudoku-pwa/issues/21) gate de tamanho do bundle; [#22](https://github.com/axmbo/sudoku-pwa/issues/22) cobertura de `src/ui/model`; [#24](https://github.com/axmbo/sudoku-pwa/issues/24) teclas modificadoras na grade; [#26](https://github.com/axmbo/sudoku-pwa/issues/26) degrau de 1 px nas linhas finas; [#27](https://github.com/axmbo/sudoku-pwa/issues/27) "Apagar" em texto intermediário; [#30](https://github.com/axmbo/sudoku-pwa/issues/30) anotações a ~9 px em zoom real; [#31](https://github.com/axmbo/sudoku-pwa/issues/31) marca de foco por teclado; [#33](https://github.com/axmbo/sudoku-pwa/issues/33) duplicatas em `theme.contrast.test.ts`. Riscos aceitos, sem ação: `verify-tag.sh` e `release.yml` vêm do commit da tag (22/11/2026); `npm audit` com 5 moderadas em dev, gate `high`; `Stryker disable` em `digit.ts:3` e `isCoordinate`. Verificações pendentes da 005a: TalkBack manual e Lighthouse.
