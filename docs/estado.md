# Estado do projeto

> Snapshot vivo para retomada. Máximo de 40 linhas. Só estado; regras ficam em `CLAUDE.md` e `PROCESSO.md`.

- **Fase:** 1 (domínio e primeira UI). Regras vivas: `PROCESSO.md` v0.16 (histórico no [CHANGELOG-processo](process/CHANGELOG-processo.md)). `main` em `5e4dff1` (29/11/2026 14:21 BRT, merge do #39).
- **Specs concluídas e arquivadas** (entregas, números e dívidas no RESUMO de cada uma): [001](../specs/_arquivo/001-tabuleiro-conflitos/RESUMO.md), [002](../specs/_arquivo/002-solver/RESUMO.md), [004](../specs/_arquivo/004-estado-de-jogo/RESUMO.md), [005a](../specs/_arquivo/005a-grade-acessivel/RESUMO.md), [005b](../specs/_arquivo/005b-anotacoes-e-tema/RESUMO.md). Retros dos ciclos 01 a 05 em [process/retro](process/retro/); a próxima revisão estrutural é no ciclo 06. M-023 aprovada, implementação pendente ([#28](https://github.com/axmbo/sudoku-pwa/issues/28)).
- **Retro da 002 (ciclo 05), regras v0.15 e item B-11** mergeados pelo [#39](https://github.com/axmbo/sudoku-pwa/pull/39) em 29/11/2026 14:21 BRT ([ciclo-05](process/retro/ciclo-05.md)); sem CI na `main`, porque só mudaram arquivos fora dos filtros. 002 mergeada pelo [#36](https://github.com/axmbo/sudoku-pwa/pull/36). Nenhum agente aberto.
- **Próximo:** `/implementar 006 T01` (com /clear antes; branch feat/006-homologacao, [spec 006](../specs/006-homologacao/spec.md), issue [#40](https://github.com/axmbo/sudoku-pwa/issues/40)). Analisada em 29/11/2026: ok na r2 ([análise](../specs/006-homologacao/analise.md)). [ADR 0009](adr/0009-homologacao-no-github-pages.md) aceito, 11 tarefas, 006a (T01–T07) e 006b (T08–T11); estimativa provável 7,2M tokens e 624 min (base fraca).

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
16. Cache dos subagentes (29/11/2026): manter o TTL de 5 min e decidir na retro da 002, com a T05 medida ([notas](../specs/_arquivo/002-solver/notas.md)); decidido: manter 5 min (decisão 19).
17. R8 acima de 500 ms (29/11/2026): acelerar o passo da busca sem mudar ordem, respostas nem esforço; não chegando à meta, aceitar o número, sem reforçar a poda.
18. Homologação (29/11/2026): depois do merge da 002 e antes da 003, publicar uma versão parcial por tag assinada ([plano](process/plano-fase-1.md)).
19. Retro do ciclo 05 (29/11/2026): aprovadas M-029, M-031 e M-032; M-024 descartada; M-028 e M-030 mantidas (v0.14); M-033 na alternativa A (TTL de 5 min, medir de novo na 003).
20. Homologação (29/11/2026): não usa a URL principal; pode ser uma sub-URL, desde que publicar a homologação não afete a URL principal; idealmente temporária e própria de cada versão; hospedagem a decidir no planejamento (ajusta o "deploy no Pages" da decisão 18).
21. Homologação por SDD (29/11/2026): item B-11 e spec 006. No `/planejar` (29/11/2026): publicar só pela `main` com atestado por arquivo; domínio `sudoku.axmbo.dev`; divisão em 006a/006b; travas dos agentes na T01 ([notas](../specs/006-homologacao/notas.md)).
22. M-034 (29/11/2026): alternativa B aprovada, em piloto na spec 003 (v0.15); autorizações permanentes P2 (inclusive na retro) e P3 aprovadas no mesmo dia (v0.16; [melhorias](process/melhorias.md)).

## Pendências do Diretor

1. **Antes da primeira tag de homologação** (depois do merge da 006b): domínio, Pages, environment e rulesets (`main`, `v*`, `gh-pages`), na ordem do [plano 006](../specs/006-homologacao/plan.md), "Pendências do Diretor"; nada configurado ainda.
2. Renovate sem configuração nem PR do bot, embora `SECURITY.md`, `PROCESSO.md` §7 e ADR 0006 o citem (28/11/2026: alertas do Dependabot ligados, sem security updates; 29/11/2026: configurar o Renovate em tarefa própria, depois da 006).

## Débitos e riscos
Issues `débito` no GitHub (25/11/2026): [#7](https://github.com/axmbo/sudoku-pwa/issues/7) ordem TDD no CI; [#8](https://github.com/axmbo/sudoku-pwa/issues/8) gates pendentes do PR; [#9](https://github.com/axmbo/sudoku-pwa/issues/9) filtros do `ci.yml` e CodeQL; [#10](https://github.com/axmbo/sudoku-pwa/issues/10) CSP; [#11](https://github.com/axmbo/sudoku-pwa/issues/11) lint do domínio; [#12](https://github.com/axmbo/sudoku-pwa/issues/12) hooks; [#3](https://github.com/axmbo/sudoku-pwa/issues/3) congelar `ALL_UNITS`/`unitCells`/`CellConflict`; [#4](https://github.com/axmbo/sudoku-pwa/issues/4) texto da `tasks.md` da 001; [#17](https://github.com/axmbo/sudoku-pwa/issues/17) cache incremental do Stryker no CI; [#21](https://github.com/axmbo/sudoku-pwa/issues/21) gate de tamanho do bundle; [#22](https://github.com/axmbo/sudoku-pwa/issues/22) cobertura de `src/ui/model`; [#24](https://github.com/axmbo/sudoku-pwa/issues/24) teclas modificadoras na grade; [#26](https://github.com/axmbo/sudoku-pwa/issues/26) degrau de 1 px nas linhas finas; [#27](https://github.com/axmbo/sudoku-pwa/issues/27) "Apagar" em texto intermediário; [#30](https://github.com/axmbo/sudoku-pwa/issues/30) anotações a ~9 px em zoom real; [#31](https://github.com/axmbo/sudoku-pwa/issues/31) marca de foco por teclado; [#33](https://github.com/axmbo/sudoku-pwa/issues/33) duplicatas em `theme.contrast.test.ts`; [#37](https://github.com/axmbo/sudoku-pwa/issues/37) mutantes de `pruneTargets` instáveis; [#38](https://github.com/axmbo/sudoku-pwa/issues/38) mutação `full-ci` cancelada por rodada sem a label. Riscos aceitos, sem ação: `verify-tag.sh` e `release.yml` vêm do commit da tag (22/11/2026; revogado para a publicação em 29/11/2026, ADR 0009); `npm audit` com 5 moderadas em dev, gate `high`; `Stryker disable` em `digit.ts:3` e `isCoordinate`. Verificações pendentes da 005a: TalkBack manual e Lighthouse. Sem issue: `reference-grids.ts:4` cita o caminho antigo da spec 002 (corrigir na próxima mudança de código).
