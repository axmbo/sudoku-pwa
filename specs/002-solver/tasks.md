# Tarefas 002 — Solver

- **Spec:** [spec.md](spec.md) · **Plano:** [plan.md](plan.md)
- **Autores:** `arquiteto` + `eng-testes` · **Análise de consistência:** ok em 28/11/2026 ([analise.md](analise.md))
- **Status:** concluídas (T01 a T05, 29/11/2026). Testes revisados pela `eng-testes` e manifestos e estimativas fechados pelo `curador-pdca` (28/11/2026).

Ordem obrigatória: T01 → T05. Nas T01 a T04, os testes que matam mutantes usam grades pequenas (plano, "Custo sob Stryker"), com as células vazias listadas em comentário.

- **Grades antes da T05:** só as fixtures de `grid.ts`/`puzzle.ts`, R1, R2, R5, R6, R7 e variantes com prova em comentário, como texto no próprio teste. Nenhuma usa R3, R4, R8, R9 ou R10. R2 vale por ser grade completa válida, não por ser a solução de R9.
- **Valor exato antes da T04:** a poda só muda o caminho num nó em que algum par (unidade, dígito) tem estritamente menos posições que o mínimo por célula. Esforço ou solução exatos nas T02 e T03 só com prova, em comentário, de que isso não ocorre em nenhum nó visitado. Valem: grade completa; R6; cadeia de únicos nus (esforço `k`); R5 (resolver 4, solução R2; contar 8); grade de 4 soluções da T03 (contar 12). Não se fixa esforço nem solução exatos da grade vazia, nem esforço de R7 ou de outro beco que só a busca revela.

## T01 — Contrato, recusas e grade completa

- **Status:** concluída em 29/11/2026 (1183 testes; real dos agentes em `metrics.csv`; agentes fechados pelo limite de 60k, M-024).
- **CA cobertos:** CA-002-04, 10 (grade completa), 14, 15, 16, 17 (exemplos)
- **tdd:** sim
- **Testes esperados:** `src/domain/solver.test.ts`
  - grade completa: `solve` devolve `'solved'`, grade idêntica e esforço 0; `countSolutions` devolve `'one'` e esforço 0 (CA-002-04, 10);
  - malformada (linhas, células, buraco, `0`, `10`, `1.5`, texto, não array) nas duas operações, sem `value` (CA-002-14);
  - conflito em linha, coluna e bloco, parcial e completa (CA-002-15);
  - malformada e repetida ⇒ `'malformed-grid'` (CA-002-16);
  - entrada igual antes e depois, aceita ou recusada; entrada congelada aceita; resposta e `solution` congeladas (CA-002-17; INV: ADR 0007).
- **Vermelho:** 7a. Símbolo novo no primeiro teste de `solve` e no primeiro de `countSolutions`; os demais, por asserção.
- **via 7b para mutantes:** sim — variantes de recusa (CA-002-14, 15) já cobertas pelo GREEN anterior, precedência (CA-002-16, imposta pela ordem `flattenGrid` → `findConflicts`) e entrada inalterada ou congelada (CA-002-17) podem nascer verdes; o congelamento da resposta é 7a se o GREEN anterior não congelar.
- **Arquivos a criar/alterar:** `src/domain/solver.ts`, `src/domain/solver.test.ts`
- **Manifesto de contexto** (lista fechada):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/002-solver/tasks.md`: parágrafo "Ordem obrigatória", os dois itens abaixo dele e a seção T01
  - `specs/002-solver/spec.md#L16-23`, `#L41-44`, `#L68-71`, `#L85-106`
  - `specs/002-solver/plan.md#Módulos e fronteiras`, `#Tipos públicos`, `#Custo sob Stryker`
  - `src/domain/board.ts#L15-55`
  - `src/domain/conflicts.ts`
  - `src/domain/result.ts`, `src/domain/digit.ts`
  - `src/domain/__arbitraries__/puzzle.ts#L1-12` (`solutionGrid`)
- **Estimativa:** tokens 65k/100k/200k · minutos 4/9/21 (`eng-testes` 62k, `dev` 38k no provável) · contexto inicial ≈ 5,5k (`eng-testes`) e 6,7k (`dev`)
- **Agentes:** `eng-testes` → `dev`

## T02 — Resolver: busca por célula e esforço

- **Status:** concluída em 29/11/2026 (1202 testes; real dos agentes em `metrics.csv`, 364,6k tokens contra 140k prováveis; agentes fechados pelo limite de 60k, M-024).
- **CA cobertos:** CA-002-01, 02, 03, 05, 06, 07, 08, 20 (`solve`)
- **tdd:** sim
- **Testes esperados:**
  - `solver.test.ts`: uma vazia, depois várias em cadeia de únicos nus, com solução conhecida e esforço `k` (CA-002-01, 20); R5 ⇒ solução R2, esforço 4 (CA-002-06); R6 ⇒ `'unsolvable'`, sem `solution`, esforço 0 (CA-002-07); beco só pela busca com poucas vazias, só o status e a ausência de `solution` (CA-002-08); caso com retrocesso, solução conhecida e `effort > k` (CA-002-01, 20); grade vazia ⇒ completa válida, no fim do arquivo (CA-002-05).
  - Caso com retrocesso: tem de retroceder **também com a poda**, com prova em comentário (nenhum par (unidade, dígito) abaixo do mínimo por célula em nenhum nó da raiz até o da escolha errada, inclusive). Sem grade que cumpra isso, o `effort > k` passa para a T04 e a pendência vai para `notas.md`.
  - `solver.prop.test.ts` (`PROP_TIMEOUT = 30_000`): grade válida completa, por validador do teste (CA-002-02, 06); preenchidas mantidas (CA-002-03, 06); `effort >=` vazias (CA-002-20). A repetibilidade fica na propriedade da T03.
  - `__arbitraries__/solvable.test.ts`: INV do gerador (sem conflito, até 40 vazias, preserva uma solução conhecida); "o gerador solúvel alcança" grades com várias vazias.
- **Vermelho:** 7a por asserção, a começar pela grade de uma vazia.
- **via 7b para mutantes:** sim — cadeia de várias vazias, R5, R6, beco, retrocesso, grade vazia, as propriedades (inclusive a primeira, porque o retrocesso a precedeu: vermelho provado contra cópia do solver de `87d7265` no scratchpad e descrito no corpo do commit) e os testes do gerador (nascem com a fixture) podem nascer verdes.
- **Arquivos a criar/alterar:** `src/domain/solver.ts`, `solver.test.ts`, `solver.prop.test.ts`, `src/domain/__arbitraries__/solvable.ts`, `solvable.test.ts`
- **Escopo do GREEN:** só a escolha por célula (plano, "Busca", item 2a); não ligar `countSolutions` à busca.
- **Manifesto de contexto** (lista fechada):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/002-solver/tasks.md`: parágrafo "Ordem obrigatória", os dois itens abaixo dele e a seção T02
  - `specs/002-solver/spec.md#L16-60`, `#L115-120`
  - `specs/002-solver/plan.md#Busca`, `#Passo de busca`, `#Grades de referência` (R5, R6), `#Estratégia de teste` (geradores), `#Custo sob Stryker`
  - `src/domain/solver.ts`, `src/domain/solver.test.ts`
  - `src/domain/units.ts`
  - `src/domain/board.ts#L15-20` (`Grid`), `src/domain/digit.ts`, `src/domain/result.ts`
  - `src/domain/__arbitraries__/grid.ts`
- **Estimativa:** tokens 90k/140k/350k · minutos 6/12/37 (`eng-testes` 92k, `dev` 48k) · contexto inicial ≈ 8,9k (`eng-testes`) e 11,7k (`dev`, com os testes novos projetados)
- **Agentes:** `eng-testes` → `dev`

## T03 — Contar soluções com corte em 2

- **Status:** concluída em 29/11/2026 (1227 testes, branches do domínio 100%; real dos agentes em `metrics.csv`, 304,0k tokens contra 402k prováveis; `eng-testes` fechada por contexto de 129,2k, M-024; `dev` segue aberto para a T04; M-026 não disparou, T03 em 0,76×).
- **CA cobertos:** CA-002-09, 10, 11, 12, 13, 14 e 17 (propriedades), 18, 20
- **tdd:** sim
- **Testes esperados:**
  - `solver.test.ts`: `'none'` evidente (R6, esforço 0) e por busca (CA-002-09); `'one'` com poucas vazias (CA-002-10); R5 ⇒ `'two-or-more'`, esforço 8 (CA-002-11, 20); corte: R2 sem (3,5), (3,8), (4,5), (4,8), (6,3), (6,8), (7,3), (7,8), dois retângulos independentes, 4 soluções ⇒ `'two-or-more'`, esforço 12 (sem o corte, 24), igual com a poda (CA-002-12, 20); grade vazia ⇒ `'two-or-more'`, depois dos casos pequenos (CA-002-12).
  - `solver.prop.test.ts`: uma propriedade para a concordância, com `effort` de contar `>=` o de resolver e igual sem solução (CA-002-13, 20); diferencial contra o oráculo (CA-002-13); `fc.anything()` ⇒ `'malformed-grid'` nas duas, entrada inalterada (CA-002-14, 17); grades aceitas inalteradas (CA-002-17); mesma resposta e mesmo esforço após pedidos quaisquer, nas duas operações (CA-002-18, 20).
  - `__arbitraries__/oracle.test.ts`: INV do oráculo e dos validadores em R5, R6, R7, na grade de 4 soluções e na completa.
  - `__arbitraries__/solvable.test.ts`: "os geradores de grades alcançam" `'none'`, `'one'` e `'two-or-more'`, pelo oráculo; provar uma vez com mutante manual do gerador.
- **Vermelho:** 7a por asserção em `countSolutions` com grade parcial; símbolo novo no primeiro teste do oráculo. O teste do corte vem antes dos demais de várias soluções.
- **via 7b para mutantes:** sim — casos de contagem depois do primeiro vermelho, corte, valores exatos, concordância, diferencial, recusa, pureza, determinismo, oráculo e alcance podem nascer verdes.
- **Arquivos a criar/alterar:** `solver.ts`, `solver.test.ts`, `solver.prop.test.ts`, `__arbitraries__/oracle.ts`, `oracle.test.ts`, `__arbitraries__/solvable.ts` (variante sem solução), `solvable.test.ts`
- **Escopo do GREEN:** sem a escolha (b) (plano, "Busca"), que é da T04.
- **Manifesto de contexto** (lista fechada):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/002-solver/tasks.md`: parágrafo "Ordem obrigatória", os dois itens abaixo dele e a seção T03
  - `specs/002-solver/spec.md#L62-83`, `#L87-90`, `#L100-120`
  - `specs/002-solver/plan.md#Busca`, `#Passo de busca`, `#Grades de referência`, `#Estratégia de teste`, `#Custo sob Stryker`
  - `src/domain/solver.ts`, `solver.test.ts`, `solver.prop.test.ts`
  - `src/domain/__arbitraries__/solvable.ts`, `solvable.test.ts`, `grid.ts`
  - `src/domain/board.ts#L15-20` (`Grid`), `src/domain/digit.ts`, `src/domain/result.ts`
  - `dev`: não lê `oracle.ts` nem `oracle.test.ts`
- **Estimativa:** tokens 255k/402k/1,01M · minutos 18/35/106 (reancorada 29/11, M-026, mediana 2,68; anterior 95k/150k/375k e 6/13/39 min; `eng-testes` 281k, `dev` 121k no provável) · contexto inicial ≈ 11,9k (`eng-testes`) e 14,2k (`dev`, com os testes novos projetados): perto do limite; se passar de 15k ou houver leitura fora do manifesto, dividir em T03a (contagem e corte em `solver.ts`) e T03b (oráculo, propriedades e geradores)
- **Agentes:** `eng-testes` → `dev`

## T04 — Poda por posição de dígito na unidade

- **Status:** concluída em 29/11/2026 (1234 testes, branches e mutação do domínio 100%; real dos agentes em `metrics.csv`, 604,1k tokens contra 321k prováveis (1,88×) e 66,6 min contra 27,6; `eng-testes` fechada por contexto de 180,4k e `dev` de 79,5k, M-024; M-026 não disparou, T03 em 0,76×).
- **CA cobertos:** CA-002-08, 20 (reforço; sustenta o CA-002-21)
- **tdd:** sim
- **Testes esperados:** `solver.test.ts`
  - R7 ⇒ `'unsolvable'` e `'none'` com esforço 0 (CA-002-08, 20);
  - dígito com um único lugar na unidade, com mínimo por célula `>= 2`: esforço e solução exatos, com esforço (e a solução, se houver várias) diferente do da busca só por célula (triangulação, CA-002-20);
  - desempate célula x unidade e ordem das unidades: valores exatos, em grades pequenas (CA-002-20);
  - `effort > k` com retrocesso, se não coube na T02 (CA-002-20);
  - os valores exatos das T02 e T03 devem valer com e sem a poda; se algum quebrar no GREEN, desfazer a produção e voltar ao RED.
- **Vermelho:** 7a por asserção em R7. Conta à mão (não medida): a busca só por célula preenche apenas a linha 0 e gasta 13699 passos.
- **via 7b para mutantes:** sim — desempate, ordem das unidades, retrocesso e a triangulação, se o GREEN de R7 já a cobrir.
- **Arquivos a criar/alterar:** `src/domain/solver.ts`, `solver.test.ts`
- **Manifesto de contexto** (lista fechada):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/002-solver/tasks.md`: parágrafo "Ordem obrigatória", os dois itens abaixo dele e a seção T04
  - `specs/002-solver/spec.md#L57-60`, `#L115-120`
  - `specs/002-solver/plan.md#Busca`, `#Passo de busca`, `#Grades de referência` (R7), `#Custo sob Stryker`
  - `src/domain/solver.ts`, `solver.test.ts`
  - `src/domain/units.ts`
  - `src/domain/board.ts#L15-20` (`Grid`), `src/domain/digit.ts`, `src/domain/result.ts`
- **Estimativa:** tokens 201k/321k/804k · minutos 14/28/85 (reancorada 29/11, M-026, mediana 2,68; anterior 75k/120k/300k e 5/10/32 min; `eng-testes` 214k, `dev` 107k no provável) · contexto inicial ≈ 9,9k (`eng-testes`) e 10,6k (`dev`)
- **Agentes:** `eng-testes` → `dev`

## T05 — Grades de referência, tetos, ambiente e custo

- **Status:** concluída em 29/11/2026 (1293 testes, cobertura 100%, mutação da rodada completa 99,90%; real dos agentes em `metrics.csv`, 1064,5k tokens de `eng-testes` e `dev` contra 140k prováveis (7,6×; pessimista 270k, 3,9×), mais 69,1k do `web-fetch` sem estimativa; minutos de trabalho 91 contra 34 prováveis; agentes encerrados ao fim da tarefa, M-024; M-026: segunda tarefa seguida acima de 1,5× (T04 1,88×, T05 7,6×), sem reancoragem, por decisão do Orquestrador: não restam tarefas).
- **CA cobertos:** CA-002-19, 21; reforço de 01, 05, 08
- **tdd:** isento — teste de invariante sobre estado existente sem código de produção novo; configuração de build/CI (`vitest.stryker.config.ts`). Provar o vermelho uma vez em cópia no scratchpad e descrever no corpo do commit: teto abaixo do medido; resposta registrada trocada; grade sem a propriedade declarada; solver que consulta a sorte do ambiente (CA-002-19). O commit `perf` em `solver.ts` (ver "Aceleração do passo") é REFACTOR reaberto da T04 e fica fora desta isenção.
- **Testes esperados** (`describe` com "grades de referência", timeout de 30 s):
  - `__arbitraries__/reference-grids.test.ts`: cada grade tem a propriedade declarada, por validador e oráculo conforme a tabela do plano (CA-002-21);
  - `solver.reference.test.ts`: um teste por grade e operação, resposta registrada, `effort <= ceiling` e fórmula do teto (CA-002-21; CA-002-01, 05, 08);
  - mesmo arquivo: respostas iguais com datas diferentes e relógio, sorte e rede do ambiente sabotados só durante a chamada síncrona, restaurados em `finally` (CA-002-19).
- **Medições a registrar em `notas.md`:** `measured` e `ceiling`; duração por pedido (meta proposta de 500 ms; **estourou, parar e levar ao Diretor**); tempo do `npm run check`; rodada completa do Stryker, `npm run test:mut -- --force` (acima de 40 min, parar). Duração do oráculo em R3 e R4 (`--reporter=verbose`, com a suíte inteira; não confirmada): **acima de 10 s, parar e levar ao Orquestrador** (timeout do teste: 30 s). Limite ajustado para **12 s** durante a execução (Orquestrador, 29/11/2026; plano, "Grades de referência").
- **Fontes:** conferir R8 e R9 (sem acesso à web, o Orquestrador confere); o que ficar sem conferência é registrado como "não confirmado". R3 já conferida (plano, 28/11/2026). A unicidade não passa a valer pela fonte sem decisão do Orquestrador (plano, "Regra de parada").
- **via 7b para mutantes:** não (tarefa isenta)
- **Ordem e commits:** (1) `dev` altera o `testNamePattern` (inócuo antes de os testes existirem), `npm run check`, commit `build` (isenção de build/CI). (2) `eng-testes` escreve os testes, confere que `npx vitest run -c vitest.stryker.config.ts reference` os pula, mede, faz a rodada completa (`npm run test:mut -- --force`) e commita `test` com `notas.md` e a prova do vermelho no corpo (isenção de invariante).
- **Arquivos a criar/alterar:** `__arbitraries__/reference-grids.ts`, `reference-grids.test.ts`, `src/domain/solver.reference.test.ts`, `vitest.stryker.config.ts`, `specs/002-solver/notas.md`; acrescentados durante a execução: `src/domain/solver.ts` (`862989c`) e `__arbitraries__/oracle.ts` (`ea6ccb5`, `c096533`)
- **Defeito em produção achado aqui:** para a tarefa; vermelho próprio antes da correção (`PROCESSO.md` §6).
- **Aceleração do passo (Diretor, 29/11/2026; plano, "Pior caso e tempo aceitável"):** entre (1) e (2), o `dev` reabre o REFACTOR da T04 em `solver.ts`, num commit `perf`, sem editar teste e sem criar isenção de TDD. Prova: `npm run check` verde; esforço, resposta e solução de R1 a R10 idênticos antes e depois (script no scratchpad); `stryker run --mutate src/domain/solver.ts` sem sobrevivente (se sobrar, a `eng-testes` o mata pela via 7b). Meta: R8 até 500 ms; não chegando, registra o número e segue. Manifesto do `dev` nesta parte: esta seção, `plan.md#Busca`, `#Passo de busca`, `#Grades de referência`, `#Pior caso e tempo aceitável`, `#Custo sob Stryker`, `solver.ts`, `solver.test.ts` (só leitura), `units.ts`, `board.ts#L15-20`, `digit.ts`, `result.ts`.
- **Manifesto de contexto** (lista fechada):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/002-solver/tasks.md`: parágrafo "Ordem obrigatória", os dois itens abaixo dele e a seção T05
  - `specs/002-solver/spec.md#L29-32`, `#L45-48`, `#L57-60`, `#L100-124`, `#L140-166`
  - `specs/002-solver/plan.md#Grades de referência`, `#Tetos de esforço`, `#Pior caso e tempo aceitável`, `#Custo sob Stryker`, `#Estratégia de teste` (CA-002-19)
  - `src/domain/solver.ts#tipos públicos`
  - `src/domain/__arbitraries__/oracle.ts`
  - `src/domain/board.ts#L15-20` (`Grid`), `src/domain/digit.ts`
  - `specs/002-solver/notas.md`
  - `dev`: só `estado.md`, esta seção e "Decisões confirmadas" de `tasks.md`, `plan.md#Custo sob Stryker`, `vitest.stryker.config.ts` e `tests/stryker.setup.ts`
  - `vitest.stryker.config.ts`, `tests/stryker.setup.ts`
- **Estimativa:** tokens 92k/140k/270k · minutos 24/34/68 (`eng-testes` 110k, `dev` 30k; os minutos da `eng-testes` somam 18/22/40 de espera da rodada completa do Stryker) · contexto inicial ≈ 9,1k (`eng-testes`) e 4,3k (`dev`)
- **Agentes:** `dev` (só a configuração do Stryker) → `eng-testes`

Total: 417k/650k/1,50M tokens e 46/78/198 minutos de subagente (somados antes do arredondamento por tarefa; `eng-testes` e `dev`; vazão 0,88/0,7/0,57M tokens/h, M-009(b)). Fora desse total, o fechamento por tarefa em `haiku` (M-030): 60k/80k/100k cada, 300k/400k/500k nas cinco. Manifestos em ~4 caracteres por token (`wc -m` dos arquivos atuais, `estado.md` ≈ 2,3k; arquivos ainda não criados: tamanho projetado, hipótese), sem L0 nem skills pré-carregadas: nenhum passa de 15k; o maior é a T03 (`dev`, 14,2k). Piloto M-024 (skill `implementar`, passo 2.3): `eng-testes` e `dev` seguem abertos de T01 a T04, que compartilham `solver.ts` e `solver.test.ts`, enquanto o contexto não passar de 60k; a T05 não altera esses arquivos e abre agentes novos. Linhas por tarefa x agente em `docs/process/metrics.csv`.

## Decisões confirmadas (perguntas do arquiteto)

- Referências fora da mutação (Diretor, 28/11/2026).
- Parar se um pedido passar de 500 ms nas referências (Orquestrador, `notas.md`, 28/11/2026).
- Parar se a mutação completa passar de 40 min (Orquestrador, `notas.md`, 28/11/2026).
