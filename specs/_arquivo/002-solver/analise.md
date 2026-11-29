# Análise de consistência r1 — spec 002 (solver) — 28/11/2026

Branch `feat/002-solver`, commit `5e20602`. Sem código: `npm run check` não se aplica.
Veredito: **nova rodada** (0 blocker, 1 major, 3 minor, 4 nit).

## Itens da skill `sdd`

| # | Item | Resultado |
|---|---|---|
| 1 | CA em tarefa e na estratégia de teste | ok: CA-002-01 a 21 nos dois |
| 2 | Escopo escondido | ok: congelamento vem do ADR 0007; poda e passo de busca são decisões do plano |
| 3 | Isenções de TDD | ok: só a T05, com dois motivos da lista fechada e prova do vermelho |
| 4 | Tipos x ADRs e constituição | ok: `Result`, `unknown`, congelamento, domínio puro; `flattenGrid`, `findConflicts`, `ALL_UNITS` e `unitCells` existem como o plano cita |
| 5 | Manifestos | existem e citam seções ou linhas; ressalva no achado 4 |

Conferido à mão (sem execução): R2 completa; R5 resolve em 4 (solução R2) e conta em 8; grade de 4 soluções gasta 12 com corte e 24 sem; R6 gasta 0; R7 gasta 0 com a poda e 13699 só por célula. O vermelho da T04 falha de fato. Fontes externas de R3, R4, R8, R9 e R10 não foram conferidas.

## Achados

| # | Sev. | Arquivo:linha | Achado | Dono | Correção sugerida |
|---|---|---|---|---|---|
| 1 | major | `specs/002-solver/tasks.md:140` (e `:122`, `:139`; `plan.md:147`) | Ordem inviável na T05: a `eng-testes` faz a rodada completa do Stryker (critério de parada de 40 min) antes de o `dev` excluir "grades de referência" em `vitest.stryker.config.ts`. A medição sairia na configuração errada, com R3, R4, R8 e R10 sob mutação. | arquiteto | `dev` altera a configuração primeiro (o padrão é inócuo antes de os testes existirem), ou a rodada completa vira passo posterior ao commit do `dev`, com executor declarado; ajustar "Agentes" e a estimativa. |
| 2 | minor | `specs/002-solver/tasks.md:50` (e `:73`; `plan.md:44`) | O escopo do GREEN da T02 não exclui `countSolutions`. O plano descreve uma busca única com limite; se o `dev` ligar a contagem na T02, o vermelho 7a da T03 pode não falhar. A T03 também não exclui a poda (b), que sustenta o vermelho da T04. | arquiteto | T02: "não ligar `countSolutions` à busca". T03: "sem a escolha (b)". |
| 3 | minor | `specs/002-solver/tasks.md:44` | A prova do caso com retrocesso olha só o "ramo errado". O que garante `effort > k` com a poda é não haver par (unidade, dígito) abaixo do mínimo por célula no nó da escolha e no caminho até ele; senão a poda toma a jogada forçada e não erra. | arquiteto | Exigir a prova da raiz até o nó da escolha, inclusive. |
| 4 | minor | `specs/002-solver/tasks.md:142` (e `:125`, `:136`, `:9`; `plan.md:70`) | A T05 pode passar `solver.test.ts` a importar R5 a R7, mas o arquivo não está em "Arquivos a criar/alterar" e a linha 142 diz que a T05 não altera esses arquivos. O manifesto também omite `notas.md`, que a tarefa altera. | arquiteto | Retirar a troca opcional, ou listar o arquivo e ajustar a linha 142; incluir `notas.md` no manifesto. |
| 5 | nit | `specs/002-solver/tasks.md:9`-`:10` (`plan.md:70`) | A lista de grades antes da T05 omite R1 (vazia), usada nas T02 e T03; a lista "Valem" omite a grade de 4 soluções, com esforço exato na T03. | arquiteto | Incluir as duas. |
| 6 | nit | `specs/002-solver/tasks.md:95` | "Esforço e solução exatos, diferentes" da busca só por célula: com solução única, a solução não difere. | arquiteto | "Esforço (e a solução, se houver várias) diferente". |
| 7 | nit | `specs/002-solver/plan.md:92` | Dois itens de lista colados na mesma linha ("da config.- Se uma grade"). | arquiteto | Quebrar a linha. |
| 8 | nit | `specs/002-solver/tasks.md:142` | Minutos: as tarefas somam 45 (otimista) e 197 (pessimista); o total diz 46 e 198. | arquiteto | Corrigir ou declarar o arredondamento. |

## Critério para `ok`

Corrigir o achado 1; os 3 minors cabem no limite, mas são correções de uma ou duas linhas. A data em `tasks.md` só entra com `ok`.

## Rodada 2 — 28/11/2026

Delta sobre `5e20602` (`tasks.md`, `plan.md`, `notas.md`). Sem código: `npm run check` não se aplica.
Veredito: **ok** (0 blocker, 0 major, 0 minor, 0 nit).

| # r1 | Sev. | Situação | Evidência |
|---|---|---|---|
| 1 | major | resolvido | Ordem `dev` → `eng-testes` (`tasks.md:126`, `:142`; `plan.md`, "Custo sob Stryker"): commit `build` antes, depois conferência de que os testes são pulados, rodada completa com `--force` e commit `test`. As duas isenções seguem na lista fechada e a prova do vermelho fica no corpo do commit `test` |
| 2 | minor | resolvido | T02 não liga `countSolutions`; T03 sem a escolha (b); `plan.md`, "Busca", diz o mesmo |
| 3 | minor | resolvido | Prova exigida da raiz até o nó da escolha errada, inclusive (`tasks.md`, T02) |
| 4 | minor | resolvido | Troca opcional retirada de `tasks.md` e `plan.md`; `notas.md` no manifesto da T05; contexto da `eng-testes` ajustado para 9,1k |
| 5 | nit | resolvido | R1 nas duas listas; grade de 4 soluções (contar 12) em "Valem" |
| 6 | nit | resolvido | Esforço (e solução, se houver várias) diferente (`tasks.md`, T04) |
| 7 | nit | resolvido | Itens separados (`plan.md`, "Grades de referência") |
| 8 | nit | resolvido | Arredondamento declarado na linha do total |

Nenhuma inconsistência nova no delta.
