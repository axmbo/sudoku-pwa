# Revisão r1 — spec 002 — 29/11/2026

Base: e82f18026f263ef3c57700407ad4877f71eff157 · Head: c39140163b11c9270f4b979ef0879c5625eee8ad · check: verde
(1293 testes, 55 arquivos, cobertura 100%, 161 s; conferido pelo Orquestrador, não repetido)

Veredito: **sai** (0 blocker, 0 major, 1 minor, 4 nit)

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `specs/002-solver/tasks.md:128` (e `:123`, `:132`) | A T05 não reflete a execução: mantém a parada do oráculo em 10 s (`plan.md:92` aceita 12 s); "Arquivos a criar/alterar" omite `solver.ts` (`862989c`) e `__arbitraries__/oracle.ts` (`ea6ccb5`, `c096533`); a isenção diz "sem código de produção novo" e só a linha 134 explica o `perf`. | Registrar na T05 o limite de 12 s, os dois arquivos e que o `perf` é REFACTOR da T04, fora da isenção. |
| 2 | nit | `docs/estado.md:7` (`.github/workflows/mutation.yml:20`) | "Conferir no PR os tempos ... de mutação no CI": o job só roda no PR com a label `full-ci`. | Aplicar a label no PR. |
| 3 | nit | `specs/002-solver/plan.md:12` (e `:141`) | O plano põe os validadores em `oracle.ts`, mas `isCompleteValidGrid` está em `solvable.ts:92`; a descrição dos geradores omite `sparsestGrid` (`solvable.ts:79`) e as até 3 células apagadas pela variante alterada. | Ajustar as duas linhas. |
| 4 | nit | `specs/002-solver/tasks.md:5` | Status "rascunho" com análise ok e T01 a T05 concluídas. | Atualizar. |
| 5 | nit | `docs/process/metrics.csv:186` | Real da `T05-fechamento` em branco, sem pendência anotada. | Coletar no fechamento da revisão, ou `n/d`. |

## Conferências sem achado

- **Solver (por leitura):** os ramos por célula e por (unidade, dígito) particionam as soluções, sem contagem dupla; `limit - found` corta na segunda; `values` é restaurado antes do limite e preservado ao atingi-lo; recusa de forma precede a de conflito; entrada copiada, resposta e solução congeladas; sem relógio, sorte, I/O ou estado mutável de módulo (ADR 0007 e princípio de domínio puro). A restrição por unidade estende o "menor candidato" do ADR 0005, como o plano justifica.
- **Oráculo:** importa só tipos; vetor de booleanos e percurso de vizinhas, sem máscaras nem escolha por unidade. Em comum com a produção, só a escolha da célula com menos candidatos, prevista no plano. `ea6ccb5` preserva a vizinhança e a parada de `c096533` é correta (zero candidatos leva a 0 soluções); equivalência e mutantes manuais descritos nos commits (não reexecutados).
- **TDD:** em T01 a T04, `test` precede `feat` em cada ciclo; vias 7a e 7b declaradas em `tasks.md` e justificadas nos corpos; símbolo novo com a falha colada. T05: os dois motivos são da lista fechada, com prova do vermelho em `cf85a4c`. `862989c` não muda comportamento nem testes (REFACTOR autorizado pela decisão 17; resposta e esforço idênticos e 0 sobreviventes, segundo o commit). `ea6ccb5` e `c096533` mudam só auxiliar de teste, com prova descrita.
- **Mutação:** nenhum código mutável mudou após a rodada completa de 29/11 (09:44 a 10:13 BRT); depois de `862989c` (09:08) só mudaram testes, `__arbitraries__` e documentos. O sobrevivente em `serialize.ts:95` não é código novo, e a justificativa de equivalência procede.
- **Tetos (primeira medição):** `ceiling = ceil(measured * 5/4)` confere nas dez grades e com `notas.md`; só R8 exige busca longa (8341 passos). Tempo de R8 dentro da meta na medida isolada; acima dela em paralelo e com cobertura, registrado e coberto pela decisão 17.
- **CI (tempos no CI: n/d):** job `check` com limite de 10 min contra 161 s locais; R4 com timeout de 30 s contra 8,3 a 8,6 s locais com cobertura. A mutação roda no PR só com `full-ci`; `reports/` não tem cache no CI, logo é rodada completa: 28 min 27 s locais contra limite de 60 (em 25/11 foram 22 min local e 17m44s no CI; extrapolar para a 002 é hipótese). Margens suficientes.
- **Processo e docs:** v0.13, M-030 e o ajuste do M-024 têm aprovação do Diretor no `CHANGELOG-processo.md` (decisão 15 para o M-024); decisões 9 a 12 movidas para o RESUMO da 004 (15 linhas); backlog coerente com a spec.
- **Segurança:** sem dependência nova, rede, segredo, dado pessoal ou mudança de CSP.

## Rastreabilidade

Arquivos: S = `solver.test.ts`, P = `solver.prop.test.ts`, R = `solver.reference.test.ts`, G = `__arbitraries__/reference-grids.test.ts`.

- 01 S, R · 02 P · 03 P · 04 S · 05 S, R · 06 S, P · 07 S · 08 S, R
- 09 S · 10 S · 11 S · 12 S · 13 P · 14 S, P · 15 S · 16 S
- 17 S, P · 18 P · 19 R · 20 S, P · 21 R, G

CA-002-01 a 21 cobertos. Órfãos: só os `INV:` de `oracle.test.ts` e `solvable.test.ts` (oráculo, validadores e geradores), admitidos pela skill `tdd-dominio` e previstos no plano.

## Tratamento (Orquestrador, 29/11/2026)

- 1, 3 e 4: corrigidos nos documentos, no próprio PR (só texto, barato de desfazer); nenhum vira issue.
- 2: label `full-ci` aplicada ao PR.
- 5: coleta no fechamento da revisão.
- Correção de 29/11/2026 (revisão pós-PR, aprovada pelo Diretor): em "CI", a faixa local da R4 dizia 8,3 a 9,2 s. O erro veio do pedido do Orquestrador ao `revisor`; 9,2 s era da versão anterior do oráculo (`ea6ccb5`).
