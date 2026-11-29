# Estado do projeto

> Snapshot vivo para retomada. Máximo de 40 linhas. Só estado; regras ficam em `CLAUDE.md` e `PROCESSO.md`.

- **Fase:** 1 (domínio e primeira UI). Regras vivas: `PROCESSO.md` v0.13 (histórico no [CHANGELOG-processo](process/CHANGELOG-processo.md)). `main` em `e82f180` (28/11/2026 22:10 BRT).
- **Specs concluídas e arquivadas** (entregas, números e dívidas no RESUMO de cada uma): [001](../specs/_arquivo/001-tabuleiro-conflitos/RESUMO.md), [004](../specs/_arquivo/004-estado-de-jogo/RESUMO.md), [005a](../specs/_arquivo/005a-grade-acessivel/RESUMO.md), [005b](../specs/_arquivo/005b-anotacoes-e-tema/RESUMO.md). Retros dos ciclos 01 a 04 em [process/retro](process/retro/); a próxima revisão estrutural é no ciclo 06. M-023 aprovada, implementação pendente ([#28](https://github.com/axmbo/sudoku-pwa/issues/28)).
- **Spec ativa: 002 (solver, B-02), T04 concluída em 29/11/2026** (1234 testes, branches e mutação do domínio 100%; real de 604,1k tokens nos subagentes contra 321k prováveis, 1,88×; T03 deu 304,0k contra 402k, 0,76×). Nenhum agente aberto: `eng-testes` (180,4k) e `dev` (79,5k) fechados por contexto (M-024). M-026 não disparou (T04 é a primeira acima de 1,5×, sem segunda seguida); T05 isenta, o provável fica. O `dev` da T03 foi reusado na T04, 1ª vez do piloto. Analisada (ok na r2) em 28/11/2026, branch `feat/002-solver`, sem issue: [spec](../specs/002-solver/spec.md) (21 CA), [plan](../specs/002-solver/plan.md), [tasks](../specs/002-solver/tasks.md) (T01 a T05; âncora 2,23M e 148 min, sem orquestrador), [análise](../specs/002-solver/analise.md), [notas](../specs/002-solver/notas.md); sem ADR novo. Pilotos: M-024 (skill `implementar` 2.3) e M-028 (orquestrador em `sonnet`, `consultor` em `opus`), comparados na retro com os 1,19M (opus) do ciclo 04; candidata [M-029](process/melhorias.md).
- **T05 parada em 29/11/2026** pela regra dos 500 ms: R8 leva ~857 ms por pedido (8341 passos); demais referências ≤ 18 ms. Passo 1 commitado (`12adbfe`); testes, tetos e Stryker ainda não feitos. Números e fontes em [notas](../specs/002-solver/notas.md); espera a pendência 3.
- **Próximo:** `/implementar 002 T05` (bloqueada pela pendência 3; o passo 1 do `dev` já está feito).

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

## Pendências do Diretor

1. Proteção da `main` + regra de quem cria tags `v*` (adiada em 23/11/2026: "depois").
2. Renovate sem configuração nem PR do bot, embora `SECURITY.md`, `PROCESSO.md` §7 e ADR 0006 o citem (28/11/2026: o Diretor ligou os alertas do Dependabot, sem security updates, e deixou o Renovate pendente).
3. **Bloqueia a T05** (29/11/2026): R8 acima da meta de 500 ms. A, acelerar o passo da busca sem mudar a ordem nem o esforço (recomendada); B, aceitar o número e deixar para a 003; C, reforçar a poda.

## Débitos e riscos
Issues `débito` no GitHub (25/11/2026): [#7](https://github.com/axmbo/sudoku-pwa/issues/7) ordem TDD no CI; [#8](https://github.com/axmbo/sudoku-pwa/issues/8) gates pendentes do PR; [#9](https://github.com/axmbo/sudoku-pwa/issues/9) filtros do `ci.yml` e CodeQL; [#10](https://github.com/axmbo/sudoku-pwa/issues/10) CSP; [#11](https://github.com/axmbo/sudoku-pwa/issues/11) lint do domínio; [#12](https://github.com/axmbo/sudoku-pwa/issues/12) hooks; [#3](https://github.com/axmbo/sudoku-pwa/issues/3) congelar `ALL_UNITS`/`unitCells`/`CellConflict`; [#4](https://github.com/axmbo/sudoku-pwa/issues/4) texto da `tasks.md` da 001; [#17](https://github.com/axmbo/sudoku-pwa/issues/17) cache incremental do Stryker no CI; [#21](https://github.com/axmbo/sudoku-pwa/issues/21) gate de tamanho do bundle; [#22](https://github.com/axmbo/sudoku-pwa/issues/22) cobertura de `src/ui/model`; [#24](https://github.com/axmbo/sudoku-pwa/issues/24) teclas modificadoras na grade; [#26](https://github.com/axmbo/sudoku-pwa/issues/26) degrau de 1 px nas linhas finas; [#27](https://github.com/axmbo/sudoku-pwa/issues/27) "Apagar" em texto intermediário; [#30](https://github.com/axmbo/sudoku-pwa/issues/30) anotações a ~9 px em zoom real; [#31](https://github.com/axmbo/sudoku-pwa/issues/31) marca de foco por teclado; [#33](https://github.com/axmbo/sudoku-pwa/issues/33) duplicatas em `theme.contrast.test.ts`. Riscos aceitos, sem ação: `verify-tag.sh` e `release.yml` vêm do commit da tag (22/11/2026); `npm audit` com 5 moderadas em dev, gate `high`; `Stryker disable` em `digit.ts:3` e `isCoordinate`. Verificações pendentes da 005a: TalkBack manual e Lighthouse.
