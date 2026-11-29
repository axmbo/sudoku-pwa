# Plano 002 — Solver

- **Spec:** [spec.md](spec.md) · **Autor:** `arquiteto` (28/11/2026)
- **ADRs:** [0007](../../../docs/adr/0007-convencoes-do-dominio.md) (`Result`, `unknown` na fronteira, saída congelada), [0005](../../../docs/adr/0005-worker-e-gerador-deterministico.md) (backtracking com menor candidato, corte em 2, sem sorte no domínio), [0001](../../../docs/adr/0001-stack-e-ferramentas.md) (orçamento). **Nenhum ADR novo** (ver "Decisões do plano").

## Módulos e fronteiras

| Arquivo | Papel | Importa |
|---|---|---|
| `src/domain/solver.ts` (novo) | `solve`, `countSolutions` e a busca privada | `board` (`flattenGrid`, `Grid`), `conflicts` (`findConflicts`), `units` (`ALL_UNITS`, `unitCells`), `digit`, `result` |
| `src/domain/__arbitraries__/solvable.ts` (novo) | geradores de grades para propriedades e validador de grade completa (`isCompleteValidGrid`) | `grid`, tipos do domínio |
| `src/domain/__arbitraries__/oracle.ts` (novo) | oráculo de teste independente (contagem e candidatos por célula) | só tipos (`Digit`) |
| `src/domain/__arbitraries__/reference-grids.ts` (novo) | grades de referência, respostas registradas e tetos | só tipos |
| `vitest.stryker.config.ts` | um padrão a mais em `testNamePattern` | |

`board.ts`, `conflicts.ts` e `units.ts` não mudam. A UI não importa o solver nesta spec. Sem estado nem constante calculada no nível do módulo em `solver.ts`: tabelas auxiliares nascem a cada pedido (mutante estático no Stryker é caro). O módulo segue puro: sem relógio, sorte, DOM ou I/O.

## Tipos públicos

```ts
// solver.ts
export type SolverRefusal = 'malformed-grid' | 'conflicting-grid';

export type SolveOutcome =
  | { readonly status: 'solved'; readonly solution: Grid; readonly effort: number }
  | { readonly status: 'unsolvable'; readonly effort: number };

export type SolutionCount = 'none' | 'one' | 'two-or-more';
export interface CountOutcome {
  readonly count: SolutionCount;
  readonly effort: number; // passos de busca, inteiro >= 0
}

export function solve(input: unknown): Result<SolveOutcome, SolverRefusal>;
export function countSolutions(input: unknown): Result<CountOutcome, SolverRefusal>;
```

- **Fronteira:** `input` é `unknown` (ADR 0007). A entrada nunca é alterada (`flattenGrid` copia). `solution` e o objeto de resposta saem congelados.
- **Recusas e precedência:** `flattenGrid` devolve `null` ⇒ `'malformed-grid'`; senão, `findConflicts` não vazio ⇒ `'conflicting-grid'`. A ordem implementa o CA-002-16. Recusa não traz esforço. O nome difere de `'conflicting-givens'` porque os valores podem não ser pistas (decisão do autor 2).
- Não há `maxEffort`, cancelamento, ordem de tentativa nem seed (decisões do Diretor 2 e 3).

## Busca

Uma única busca com limite de soluções: `solve` usa limite 1 e `countSolutions` usa limite 2. Por isso as duas concordam (CA-002-13) e `solve` devolve a primeira solução da ordem fixa.

Em cada ponto da busca:

1. Sem célula vazia: é uma solução; conta e para ao atingir o limite.
2. Escolhe a **restrição com menos opções**, examinando em ordem fixa: (a) cada célula vazia, índice 0 a 80, cujas opções são os dígitos admitidos; (b) cada unidade na ordem de `ALL_UNITS`, dígitos 1 a 9 ausentes nela, cujas opções são as células vazias da unidade que admitem o dígito. Empate: vale a primeira examinada (só troca por contagem estritamente menor).
3. Tenta as opções em ordem crescente (dígito ou índice) e retrocede. Zero opções é beco sem saída.

A T02 implementa só (a), em `solve`; a T03 liga `countSolutions`, ainda sem (b); a T04 acrescenta (b), guiada por teste vermelho. Representação interna livre (máscaras de bits são o esperado). Profundidade máxima de 81, sem risco de pilha.

Não se recomenda parar o exame ao achar contagem zero: não muda nada observável e cria mutante equivalente.

## Passo de busca (definição do esforço)

**Um passo é uma colocação tentativa de um dígito em uma célula vazia, feita pela busca.**

| Conta | Não conta |
|---|---|
| toda colocação, inclusive a forçada (opção única) e a depois desfeita | valores da entrada |
| colocações feitas até a segunda solução, em `countSolutions` | retroceder (apagar) |
| | exame de restrições e validação da entrada |

Consequências testáveis: grade completa ⇒ 0; beco visível já na entrada ⇒ 0; resolvida com `k` vazias ⇒ `effort >= k` (igual a `k` sem retrocesso); `countSolutions` ⇒ esforço `>=` o de `solve` para a mesma grade, e igual quando não há solução. O número é determinístico para uma versão do código; **não** é contrato estável entre versões (mudar a heurística muda o número). Corresponde aos "nós explorados" do ADR 0001 (nós = passos + a raiz).

## Grades de referência

**Quando nascem:** `reference-grids.ts` é criado na T05. Nas T01 a T04, só entram as fixtures de `grid.ts` e `puzzle.ts`, R1, R2, R5, R6, R7 e variantes com prova em comentário, como **texto no próprio teste**; R3, R4, R8, R9 e R10 não são usadas. A ordem das tarefas não muda: tetos e respostas registradas dependem da busca completa (T04).

Ficam em `__arbitraries__/reference-grids.ts` (o hook do `dev` bloqueia o diretório: ele não afrouxa teto). Cada entrada tem `id`, grade em texto de 81 caracteres (`.` = vazio), `source`, resposta registrada (`status` e `solution`; `count`) e, por operação, `measured` e `ceiling`.

| id | Propriedade | Grade ou construção | Fonte | Como se garante |
|---|---|---|---|---|
| R1 `empty` | vazia | 81 `.` | construção | contagem de vazias |
| R2 `complete` | completa | solução listada abaixo (vale por ser completa e válida; não depende de R9) | construída | validador de grade completa válida |
| R3 `seventeen-clues` | 17 pistas, única | `.......1.4.........2...........5.4.7..8...3....1.9....3..4..2...5.1........8.6...` | coleção de G. Royle (UWA), CC BY 2.5: linha 1 de [`sudoku17.sdk`](https://raw.githubusercontent.com/grkuntzmd/sudoku/master/test_puzzles/sudoku17.sdk), cópia em repositório de terceiro (conferida em 28/11/2026) | 17 pistas contadas; oráculo conta 1 |
| R4 `brute-force-hard` | custosa para busca exaustiva, única | `..............3.85..1.2.......5.7.....4...1...9.......5......73..2.1........4...9` | [Wikimedia Commons](https://en.wikipedia.org/wiki/File:Sudoku_puzzle_hard_for_brute_force.svg) | custo: fonte; oráculo conta 1; linha 0 da solução = `987654321` ([Wikipedia](https://en.wikipedia.org/wiki/Sudoku_solving_algorithms)) |
| R5 `two-solutions` | exatamente duas | R2 sem as células (3,5), (3,8), (4,5), (4,8) | construída | prova abaixo; oráculo conta 2 |
| R6 `evident-unsolvable` | sem solução evidente | linha 0 = `.12345678`; 9 em (4,0) | construída | (0,0) não admite dígito (validador) |
| R7 `search-unsolvable-small` | sem solução, toda vazia com candidato | linha 0 `........2`; 1 em (1,0), (2,3), (3,6), (6,7) | construída | o 1 não tem lugar na linha 0; validador e oráculo conta 0 |
| R8 `search-unsolvable-hard` | idem, só por busca longa | `.....5.8....6.1.43..........1.5........1.6...3.......553.....61........4.........` | [Norvig](https://norvig.com/sudoku.html) (transcrição extraída da grade exibida: **conferir na T05**) | validador de candidatos; ausência de solução vem da fonte (oráculo não roda) |
| R9 `classic` | única, solução conhecida | `53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79` | exemplo usual do artigo "Sudoku" da Wikipedia (**não conferido na fonte**) | oráculo conta 1 e confere a solução |
| R10 `sparse-hard` | várias soluções, pior caso conhecido | `.....6....59.....82....8....45........3........6..3.54...325..6..................` | Norvig, `hard1` | várias soluções: fonte; solução registrada passa no validador |

Solução de R2 (linhas): `534678912 672195348 198342567 859761423 426853791 713924856 961537284 287419635 345286179`. Prova de R5: nas linhas 3 e 4 e nas colunas 5 e 8 faltam só 1 e 3; há exatamente dois preenchimentos.

- **Oráculo independente** (`oracle.ts`): backtracking pela célula vazia com menos candidatos, laços explícitos sobre as vizinhas, corte em 2, sem importar código de produção. Tem testes próprios em R5, R6, R7, na grade de 4 soluções (T03) e numa completa.
- **Tempo do oráculo em R3 e R4** (não confirmado): limite de **10 s** por grade, medido na T05 com a suíte inteira (`--reporter=verbose`) e registrado em `notas.md`. O timeout do teste é 30 s, folga de 3x para a suíte em paralelo; o limite de 10 s é critério de medição, não asserção.
- **Regra de parada:** acima de 10 s, a T05 para e leva ao Orquestrador (trocar a grade ou o oráculo). Não se passa a confiar a unicidade à fonte sem essa decisão.
- **Ajuste do limite (Orquestrador, 29/11/2026):** com o oráculo acelerado (`ea6ccb5`), R4 na suíte com cobertura ficou em 9,2 e 10,2 s. Depois da parada ao achar célula sem candidato, aceita-se **até 12 s** (folga de 2,5x no timeout). Acima disso, parar de novo. Tempo no CI: n/d, conferir no PR.
- **Sob Stryker:** R3 e R4 não rodam (`describe` "grades de referência" fora da mutação) e o limite de 10 s não se aplica; os testes pequenos de `oracle.test.ts` rodam, com os 120 s da config.
- Se uma grade não tiver a propriedade declarada (transcrição errada), troca-se a grade por outra com fonte, com registro em `notas.md`; nunca se ajusta a propriedade.
- Solução registrada de R1, R3, R4 e R10: saída do solver, aceita só depois de passar no validador independente.

## Tetos de esforço (decisão do autor 5)

- **Medição:** na T05, com a busca completa (T04), roda-se cada grade nas duas operações e grava-se `measured`.
- **Folga:** `ceiling = Math.ceil(measured * 5 / 4)` (25%; zero continua zero). Proposta do plano: o esforço é determinístico, então a folga só absorve ajustes pequenos de ordem; troca de heurística exige recalibrar.
- **Testes:** `effort <= ceiling` e `ceiling === Math.ceil(measured * 5 / 4)`, o segundo contra afrouxamento solto.
- **Aumentar teto:** atualizar `measured` e `ceiling`, justificar no corpo do commit e em `notas.md`; o `revisor` confere. Sem justificativa é major.
- **Julgamento da primeira medição:** os números vão para `notas.md` e para a `/revisar`.

## Pior caso e tempo aceitável

- **Sempre conclusiva:** a busca é finita e não tem limite nem "desisti"; todo pedido aceito termina.
- **Meta de tempo (proposta, não confirmada, não é teste nem CA):** até 500 ms por pedido em cada grade de referência, na máquina de desenvolvimento e sem cobertura. Com CPU 4x do ADR 0001 equivale a cerca de 2 s, o maior orçamento de geração de lá. Medida pela duração por teste do relatório `--reporter=verbose` (sem `performance.now` no domínio).
- **Se estourar** (em especial R8 ou R10), a T05 para e o Orquestrador leva ao Diretor: reforçar a poda dentro desta spec ou aceitar o número.
- **Estourou em R8 (Diretor, 29/11/2026):** acelerar o passo (representação por máscaras de bits e escolha da restrição em uma passada), **sem mudar a ordem da busca**: respostas, soluções e esforço ficam idênticos. Se R8 continuar acima de 500 ms, registra-se o número em `notas.md` e a spec segue, sem reforçar a poda.
- **Limite honesto:** as referências são amostra; não há cota provada para entrada arbitrária. O uso previsto na 003 (grades derivadas de uma completa) não passa pelos casos patológicos; cancelamento é do Worker (003).

## Estratégia de teste

Arquivos: `solver.test.ts` (exemplos rápidos e valores exatos), `solver.prop.test.ts` (propriedades, com `PROP_TIMEOUT = 30_000`), `solver.reference.test.ts` e `__arbitraries__/reference-grids.test.ts` (`describe` com "grades de referência"), `__arbitraries__/{solvable,oracle}.test.ts`.

| CA | Camada | Observação |
|---|---|---|
| CA-002-01 | unit | poucas vazias com solução conhecida; R9 nas referências |
| CA-002-02 | prop + unit | validador independente sobre grades solúveis |
| CA-002-03 | prop | cada célula preenchida preservada |
| CA-002-04 | unit | mesma grade, esforço 0 |
| CA-002-05 | unit | grade vazia ⇒ completa válida |
| CA-002-06 | unit + prop | R5: devolve uma das duas, sempre a mesma (valor fixado) |
| CA-002-07 | unit | sem `solution` na resposta; esforço 0 |
| CA-002-08 | unit + referência | R7 e variantes pequenas; R8 nas referências |
| CA-002-09 | unit | evidente e por busca |
| CA-002-10 | unit | poucas vazias e grade completa |
| CA-002-11 | unit | R5 |
| CA-002-12 | unit | grade de 4 soluções (R2 sem dois retângulos) com esforço exato, que prova o corte; grade vazia ⇒ `'two-or-more'` |
| CA-002-13 | prop | `solve` x `countSolutions` e diferencial contra o oráculo |
| CA-002-14 | unit + prop | linhas, colunas, buracos, tipos; entrada arbitrária |
| CA-002-15 | unit | linha, coluna, bloco; parcial e completa |
| CA-002-16 | unit | malformada e repetida ⇒ só `'malformed-grid'` |
| CA-002-17 | unit + prop | cópia profunda antes e depois; aceitas e recusadas; entrada congelada |
| CA-002-18 | prop | cópias de mesmo conteúdo, com pedidos quaisquer no meio |
| CA-002-19 | referência | relógio falso em outras datas; `vi.spyOn` em `Math` e `Date` e `vi.stubGlobal` de `performance`, `crypto` e `fetch` que lançam (sem citar os nomes proibidos pelo lint); sabotagem só durante a chamada síncrona, restaurada em `finally`; resposta igual à registrada. "Outro aparelho": o CI repete os registros em outra máquina |
| CA-002-20 | unit + prop | inteiro >= 0, repetível, invariantes do passo, valores exatos em grades pequenas |
| CA-002-21 | referência | R1 a R10, duas operações, tetos |

**Diferencial e geradores:** `solvable.ts` parte da solução fixa de `grid.ts`, troca os rótulos dos dígitos e apaga **no máximo 40 células**; uma variante altera uma célula preenchida sem criar conflito, apagando também as vizinhas (até 3) que tinham o dígito novo, dentro do mesmo limite (gera casos sem solução); `acceptedGrid` mistura as duas com grades de exatamente 40 vazias, onde as várias soluções são mais frequentes. O limite evita busca patológica e teste instável. Teste de alcance do gerador leva "gerador ... alcança" no nome.

## Custo sob Stryker

- Fora da mutação: os `describe` "grades de referência" (`testNamePattern` passa a `^(?!.*(regressão de tempo|gerador.*alcança|grades de referência))`). Continuam no `npm run check`.
- Mutantes da heurística (ordem, desempate, poda) morrem em `solver.test.ts`, por **esforço exato e solução exata** em grades pequenas; é a via 7b das T02 a T04. Nas T02 e T03, valor exato só com prova de que a poda da T04 não o muda (regra em `tasks.md`).
- Testes que matam mutante usam grades de poucas vazias ou com prova à mão: mutante que torna a busca exponencial vira timeout, e o custo do timeout cresce com o tempo dos testes.
- Propriedades já limitadas a 10 rodadas por `tests/stryker.setup.ts`.
- Atenção: os testes do solver cobrem `flattenGrid`, `findConflicts` e `unitCells`, o que acrescenta testes aos mutantes desses arquivos.
- Na T02 a T04, iterar com `stryker run --mutate src/domain/solver.ts`; na T05, depois do commit do `dev` com o `testNamePattern`, a `eng-testes` faz a rodada completa local antes do PR (`npm run test:mut -- --force`, para o incremental não subestimar o tempo), com tempo em `notas.md`. Referência medida: 22 min local e 17m44s no CI (25/11/2026, 004); número atual: n/d. Proposta: acima de 40 min (limite do job: 60), parar e levar ao Diretor.

## Orçamento de performance

- **JS e CSS iniciais, LCP, TBT, Lighthouse:** sem impacto; nada da UI importa o solver.
- **Chunk do Worker (<= 30 kB gzip):** o Worker nasce na 003, que mede; tamanho do solver: não medido.
- **Teto de nós:** esta spec entrega a medida e os primeiros tetos; entram no PR pelo `npm run check` (determinísticos).
- **`npm run check`:** acréscimo de tempo não medido; testes de referência com timeout de 30 s; registrar na T05 (job `quality`: limite de 10 min).

## O que a 003 reaproveita

`countSolutions` (unicidade na escavação), `solve`, o campo `effort` e a definição de passo (teto de nós por nível), o formato de referência com tetos e o oráculo. Nada além disso é preparado: ordem sorteada, preenchimento, candidatos exportados, solver lógico e Worker são da 003, que pode acrescentar a opção à busca sem mudar o comportamento daqui. A 003 não deve depender de **qual** solução `solve` devolve em grade com várias: se o fizer, a ordem da busca passa a integrar `GENERATOR_VERSION`. O custo por chamada da validação de entrada não foi medido; otimizar, se preciso, é decisão da 003.

## Decisões do plano

1. Restrição com menos opções por célula **e** por posição de dígito na unidade, em vez de só por célula: continua o "menor candidato" do ADR 0005 e poda becos que a escolha por célula só descobre tarde. O relato de Norvig (1439 s em um caso sem solução, em Python e com propagação) mostra que o pior caso existe; o ganho aqui **não foi medido**. Não cria dependência nem muda fronteira, por isso não vira ADR.
2. Recusa e resposta como valor, nomes `solve` e `countSolutions`, contagem como literal (o tipo impede número acima de 2).
3. Exclusão das referências da mutação, no padrão das exclusões já decididas (25 e 28/11/2026); confirmada pelo Diretor em 28/11/2026.

## Riscos

- Tempo alto em R8 ou R10 → medição na T05 e parada com decisão do Diretor.
- Job de mutação estourar → exclusão das referências, grades pequenas e medição antes do PR.
- Tetos tirados de uma primeira versão lenta (limite aceito na decisão do Diretor 3) → julgamento dos números e meta de tempo.
- Grade de referência transcrita errada ou sem fonte conferida (R8, R9) → validadores e oráculo; conferência na T05.
- Oráculo repetir o erro do solver → algoritmo e código separados, provas à mão em R5 a R7.
- Propriedade instável por busca patológica → limite de vazias nos geradores.
