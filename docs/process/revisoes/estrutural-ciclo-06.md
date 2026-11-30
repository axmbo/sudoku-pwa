# Revisão estrutural do ciclo 06 (`PROCESSO.md` §9) — 30/11/2026
Base: ciclos 04 (005b), 05 (002) e 06 (006a); `metrics.csv`, retros, `melhorias.md` e logs. Cada proposta é uma candidata `M-NNN`; só o Diretor aprova.

## 1. Custo por achado útil (blocker, major ou minor; nit não conta)
| Etapa (agente) | Ciclo 04 | Ciclo 05 | Ciclo 06 | 3 ciclos, por achado |
|---|---|---|---|---|
| Análise (`revisor`, sonnet) | 110,1k / 7 = 15,7k | 156,0k / 4 = 39,0k | 413,4k / 10 = 41,3k | 679,5k / 21 = 32,4k |
| Revisão de código (`revisor`, sonnet) | 196,7k / 6 = 32,8k | 224,3k / 1 = 224,3k | 339,9k / 3 = 113,3k | 761,0k / 10 = 76,1k |
| Revisão do PR (`revisor`, sonnet) | 35,1k / 3 = 11,7k | 74,0k / 1 = 74,0k | 145,1k / 1 = 145,1k | 254,2k / 5 = 50,8k |
| `qa-auditor` | sonnet 53,4k / 1 major | não acionado | haiku 36,3k / 0 | n = 2, sem comparação |

- Total do `revisor`: 1,69M / 36 = 47,1k. A análise achou 4 dos 5 majors do `revisor` no período (o `qa-auditor` achou mais 1, no ciclo 04) e é a etapa mais barata por achado: manter. A análise do ciclo 04 é total do harness (outra medida); os tamanhos de diff não foram normalizados.
- Fora da conta: correções do `arquiteto` e das implementadoras. CodeQL achou 2 alertas `high` em código de teste no PR #41 sem tokens de LLM.
- Consultor (opus): 1 consulta na 006 (161,1k) e 1 fora de spec no período (99,3k); recomendações sem escala de severidade, logo sem custo por achado.

## 2. Troca de modelo
- Sem candidata. `revisor`, implementadoras e Orquestrador em `sonnet`; `qa-auditor` e fechamento em `haiku`; consultor em `opus`. Orquestrador: 2,13M na 006a contra 1,46M na 002 e 1,19M em opus no ciclo 04 (preço n/d); a medição pedida pela M-028 é na 003.

## 3. Fundir ou dividir agentes
Linhas de `metrics.csv` com real, ciclos 04 + 05 + 06, sem as linhas de detalhe `revisar-rN` da 005b: `eng-testes` 31, `curador-pdca` 23, `dev` 20, `revisor` 9, `arquiteto` 5, `qa-auditor` 2, `produto-ux` 2, `devsecops` 1, `consultor` 2 (1 fora de spec).
- Sem fusão nem divisão: `devsecops` volta a atuar na 006b (T09 a T11); as fronteiras `eng-testes`/`dev` são do hook.
- O `curador-pdca` somou 1,34M na 006 (20,8% dos 6,46M de subagentes, sem a retro), mais que o `dev` (640k): 817k em 9 fechamentos haiku e 526k em sonnet (manifestos 229k, documentos do PR 213k, fechamento da revisão 83k). Ver M-039.

## 4. Tamanho (`wc -l`, 30/11/2026)
- `CLAUDE.md` 61/80. Agentes, corpo sem frontmatter: máximo 25/40. Skills: máximo 64/80 (`andamento`), depois `pdca` 51 e `git-fluxo` 48. Nenhuma poda de regra.
- **Alerta:** `docs/estado.md` 40/40: a próxima atualização precisa podar antes de somar.
- Sem limite escrito: `PROCESSO.md` 208 linhas; `metrics.csv` ~162 mil caracteres, dos quais ~46 mil nas linhas da 006 (estimativa de 4 caracteres por token: ~40k e ~11k tokens), acima do orçamento de 15k se lido inteiro. Ver M-039.

## 5. Checklist que pode virar lint ou script
- Coleta do real: a cada retro o mesmo `jq` é refeito, e 10 linhas da 006a ficaram `n/d` até aqui (o agente não mede o próprio log): M-039.
- Teste no pre-commit: `vitest related` não acha teste para `scripts/ci/report.mjs` (reproduzido em 30/11/2026), embora `tests/repo/report.test.ts` o importe por `report-contract.ts`: M-036.
- M-023 (tamanho e links) segue aprovada e não implementada ([#28](https://github.com/axmbo/sudoku-pwa/issues/28), aberta).

## 6. Manifestos
- Declarados até 14,5k (T08), sem L0. A 1ª mensagem dos 19 agentes de tarefa da 006a mediu 18,9k a 19,9k antes de ler o manifesto (log): a regra 10 do `CLAUDE.md` ("15 mil de contexto inicial") não vale na letra; a skill `gestao-contexto` exclui só o L0.
- Leituras fora do manifesto: 124 em 19 linhas (6,5 por linha; 4,9 na 002). Linhas que citam cada padrão (busca textual em `obs`): `package.json` 9, `metricas.md` 8, script ou contrato vizinho 8, `git` 7, `PROCESSO.md` 5, `tsconfig.json` 5, `plan.md` 5, eslint 4, prettier 4, hooks 4. Ver M-040.
- Manifesto inchado: nenhum registro.

## 7. Templates
- Logs modificados desde 27/11/2026 16:30 BRT que citam o caminho: `consulta` 22, `tasks` 15, `spec` 12, `plan` 10, `RESUMO` 7, `notas` 6. Nenhum sem citação (citação não prova leitura). Sem candidata.

## 8. Regras sem uso em 5 ciclos
- Isenção de TDD "mudança só de contrato de tipo" (M-005, v0.6, `PROCESSO.md` §6): sem menção em `specs/`, nos templates nem em mensagem de commit desde 24/11/2026, ciclos 02 a 06: **M-041**.
- Em observação (menos de 5 ciclos): gatilhos G1 a G3 do consultor sem disparo registrado (v0.12). M-029: uso não medido.

## 9. Erro da estimativa de tokens (meta < 30% após 5 ciclos)
- Tarefas, erro médio |real − estimado| / estimado: 28, 22, 68, 222 e **20%** (ciclos 02 a 06). Meta atingida no 6º ciclo; média simples dos cinco: 72%. Na 006a, 21% nos 7 identificadores originais; por linha, `eng-testes` 26% e `dev` 41%.
- Linhas sem tarefa (especificar, analisar, revisão, QA, PR; 9 linhas da 006 com estimativa): erro médio 99%; `revisar-pr` 4,15×, `analisar` 2,58× (só `revisor`), `especificar` 1,95×.
- Minutos: 0,40× na 006a. Vazão por ciclo, 04 a 06: 0,63, 0,58 e 1,06M/h (nas tarefas). Ver M-038.

## 10. Minutos de CI (GitHub Actions, novembro de 2026)
- `gh run list` e `gh run view`, de 22/11 até 30/11 07:44 BRT: 179 execuções, 184 jobs executados, 280,5 min somados (377 arredondando cada job para cima): `mutation` 120,6, `ci` 107,4, `codeql` 40,3, Copilot 12,1, `release` 0,2. Só a última tentativa de cada execução (limite inferior).
- Janela da 006 (29/11 14:28 a 30/11 07:45 BRT): 13 jobs, 35,2 min (`mutation` semanal agendada 17,0; `ci` 15,0; `codeql` 3,2).
- Repositório público; minutos faturados não consultados (n/d).

## Candidatas desta revisão e da retro
M-036 (pre-commit), M-037 (ordem da consulta no `/planejar`), M-038 (estimativa de minutos e âncoras), M-039 (coleta por script), M-040 (manifesto de script e orçamento de 15k), M-041 (isenção sem uso); detalhes em [melhorias](../melhorias.md).
