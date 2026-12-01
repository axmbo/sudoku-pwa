# Revisão r1 — spec 006 (parte 006b: T08, T08b, T09, T10, T11) — 30/11/2026

Base: `e9483ba` · Head: `901e4a2` · check: verde (rodado pelo Orquestrador: 74 arquivos, 1983 testes, cobertura 100%; não repetido pelo revisor)

Veredito: **nova rodada** (0 blocker, 1 major, 3 minor, 2 nit)

## Achados

Todos por leitura do código; nenhum reproduzido (nenhum teste ou mutante rodado pelo revisor).

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | major | `specs/006-homologacao/plan.md:116`; `scripts/ci/report.mjs:193`; `.github/workflows/pages.yml:103-104` | Deriva plano × código. O plano diz que no `restore` manual "o resumo mostra os dois resumos"; o relatório sai só com "Resultado: site restaurado.", embora o `prepare` já exponha `previous_digest` e `next_digest`. Cenário: o Diretor dispara `restaurar` pelo celular e o resumo não traz nenhum resumo do registro para conferir o que foi ao ar. Declarado em `notas.md` (T11) e pendente em `docs/estado.md`; não está entre os itens aceitos. O runbook (passo 3 de Restaurar) compensa só antes do disparo e pelo terminal. | Decisão do Diretor: (a) implementar, com vermelho antes; ou (b) corrigir o plano, registrar a decisão e abrir issue `débito`. A (b) não exige código. |
| 2 | minor | `.github/workflows/pages.yml:137-141`, `:150` e `:184`, `:152`, `:176`; `tests/repo/pages-workflow.test.ts:606-608` | D-05, D-06, D-07, o caminho `unchanged` no YAML e a credencial do `deploy` não têm teste. Pela leitura, sobrevivem: nome `pages-work` sem `run_attempt` nos dois lados (volta o risco de um `deploy` reexecutado publicar montagem antiga, com versão retirada); remover o passo "Cria a pasta" (repetir a mesma tag passa a falhar); remover `include-hidden-files`; `persist-credentials: false` no `deploy` (todo envio falha depois do deploy). Os CA 11 e 21 têm teste no script, por isso não é major. O caminho `unchanged`, lido, está coerente. | Casos estáticos para o nome com `run_attempt`, a pasta no `unchanged` e a credencial só no `deploy`; ou issue `débito`. |
| 3 | minor | `docs/runbooks/homologacao.md:196`, `:244`, `:159-171`; `scripts/ci/pages-apply.mjs:201-203` | Duas lacunas do runbook. (a) Circular: Restaurar manda, se o registro não bater, "não restaure, vá para Emergência", e a Emergência manda "restaure" para voltar. Depois do "Unpublish", `retire` sai 6 (o `state.sha256` dá 404), então a única volta publica tudo o que o registro marca `online`, inclusive a versão indesejada; não há saída documentada para registro errado. (b) Não avisa que reexecutar qualquer job da execução `release` (por exemplo, só `measure` para medir de novo) dispara o `pages.yml` e republica uma versão retirada (`decide` aplica retirada com o mesmo commit; depende de a lista de jobs trazer os não reexecutados, não confirmado). | Documentar como voltar com registro errado (ou declarar que não há como e o que fazer) e o aviso em "Repetir" e "Retirar". |
| 4 | minor | `tests/repo/pages-workflow.test.ts:304`, `:740` (casos `:486`, `:514`, `:776`, `:794`, `:879`, `:938`); `tests/repo/workflow-sim.ts:203`; `tests/repo/verify-tag.test.ts:174` | Testes novos abrem `bash` ou `git` sem timeout próprio: valem os 5 s do Vitest, abaixo dos 10 s do `spawnSync`. Mesmo padrão do minor 3 da r1 da 006a (#44; M-016/M-017). Instabilidade não observada; se aparecer, é major. | `{ timeout: 20_000 }` nos `describe`, ou acrescentar os arquivos à #44. |
| 5 | nit | `.github/workflows/release.yml:51-54` (e `:23`) | O comentário promete build sem cache, mas, ao contrário do `pages.yml`, não há `package-manager-cache: false` e nenhum teste proíbe `cache:` em `build`. Hoje não há cache automático (`package.json` sem `packageManager` nem `devEngines`). | Fixar `package-manager-cache: false` e cobrir no teste estático. |
| 6 | nit | `scripts/ci/report.mjs` (sem mudança no diff) | Nit 8 da r1 da 006a (escape no resumo) segue aberto; não foi destinado a tarefa da 006b (`notas.md`, linha 67). | Manter registrado ou virar débito. |

Cabem nos 3 minors do critério; resolvido o major, a parte sai (minors aceitos viram issues `débito`).

## Itens da r1 da 006a destinados à 006b

| Item | Situação |
|---|---|
| minor 1 (#42) | Resolvido: reconfere o original depois da recusa (`verify-published.mjs:172-180`), com teste para rede, limite e autenticação. Resíduo declarado (falha passageira só na cópia). |
| minor 2 (#43) | Resolvido: `AbortSignal.timeout` por requisição e prazo único no `waitOnline` (`wait-url.mjs:19`, `:139-146`, `:179`), com teste. Resíduo declarado (até 30 s além do prazo; prazo único do `confirm` sem teste). |
| nit 4 | Resolvido (`verify-published.mjs:4`, `:34`). |
| nit 5 | Resolvido (`encodePath`, `verify-published.mjs:132`); sem teste novo, como combinado. |
| nit 6 | Resolvido: `filter=latest` (`pages.yml:79`; teste `pages-workflow.test.ts:526`; D-04). |
| nit 7 | Resolvido por decisão: `run-name` manual (`pages.yml:8-11`) e seção "Retirada não concluída" do runbook; `report.mjs` sem mudança. |
| nit 8 | Não resolvido; sem tarefa (achado 6). |
| nit 10 | Resolvido (`plan.md:235`). |
| "Para a 006b" (`import.meta.main`, `setup-node`) | Resolvido nos workflows: todo job que roda Node em `release.yml` e `pages.yml` instala o `.nvmrc` antes, com teste. A guarda segue nos scripts; no uso manual, o runbook manda `nvm use` e esperar linhas `OK`. |

## Rastreabilidade (CA da 006b)

- 01: `pages-workflow` 305, 557, 590; `release-workflow` 91
- 02: `pages-workflow` 305, 698, 724, 769, 938; `report.test`
- 03: `release-workflow` 143
- 04: `release-workflow` 54; `pages-workflow` 329, 385, 405, 434, 445, 741, 776, 794
- 05: `release-workflow` 91; `verify-tag` 127; `pages-workflow` 357, 730
- 06: `release-workflow` 108; `verify-tag` 152, 162, 174; `pages-workflow` 486, 514
- 07, 08: `verify-tag` 35, 48; `pages-apply` 953
- 09: `release-workflow` 91; `check-request` 569; `report.test`
- 10: `release-workflow` 91, 218; `pages-apply` 927, 940, 1008, 1134
- 11, 26: `pages-apply` 495, 530, 576, 785-923; `pages-workflow` 621, 655; `wait-url`
- 12: `verify-published.test`
- 13, 28: `release-workflow` 176; `pages-workflow` 698
- 14: `pages-apply` 685, 1050; `pages-workflow` 817
- 16, 17, 18, 19, 32: `e2e/homologacao.spec.ts` (575, 644, 715 e o caso de teclado) e roteiro manual 7 a 10
- 21: `pages-apply` 482, 621, 736; `wait-url` 381
- 22: `pages-apply` 646, 672, 892, `settle` (1234-1367); `pages-workflow` 842, 879
- 23: `ledger`, `ledger.prop`, `site`, `site.prop`, `wait-url`
- 24: `pages-apply` 457, 974; `pages-workflow` 776, 938
- 25, 36: `pages-apply` 448, 512; `ledger`
- 27: `release-workflow` 108, 241; `check-request`
- 29: `pages-workflow` 385; e2e 805; roteiro 5
- 35: `pages-apply` 557; `pages-workflow` 741
- Órfãos: nenhum entre os testes novos (REL-03 a REL-05 são preexistentes e citam REL).
- Manuais ou só com tag real (17, 19, 29 e as provas P1 a P6) não contam como cobertos pelo `check`.

## TDD, segurança, constituição e deriva

- Ordem: T08 `c8f43c2`, `b35d68f`, `fcf23d5` antes de `6fce678`; GREEN sem tocar teste. T08b: via 7b declarada, vermelho por mutante descrito em `2e316a6`. T09 (`9aefb1e`, `12307d8` antes de `a755961`), T10 (`667ded6` antes de `55278a7`) e T11 (`dbe0e48` antes de `43966d9`) isentas.
- Isenção da T11 válida (configuração de CI e documentação, lista fechada; nenhum script de produção mudou). Os ajustes de teste de `dbe0e48` lidos mantêm a exigência no caminho `workflow_run`.
- Workflows: permissões conferem com a tabela do plano; nenhuma expressão de evento em `run:`; entradas por `env`; actions por SHA; `contents: write` só no `deploy`. Pela leitura, nenhum caminho publica sem tag assinada válida da `main`, nem envia à `gh-pages` fora do `confirm` sobre o commit base. Disparo por outra branch depende do environment e da prova P1 (risco declarado, ADR 0009).
- Falha aberta em `scripts/ci/`: nenhuma nova achada.
- `@lhci/cli` 0.16.1: versão exata, prevista no plano e no ADR 0001; 282 entradas `resolved` novas, todas do registry npm com `integrity`; contagem de `hasInstallScript` inalterada (1); entre as já existentes, só `tldts-core` mudou (7.5.5 → 7.6.4); há transitivas `deprecated`, só dev. `npm run audit` não repetido (notas: sem `high`).
- Nenhum segredo por busca de padrões no diff; CSP e terceiros do app inalterados.
- `PROCESSO.md` §7 bate com o texto aprovado (`plan.md:423-432`); v0.19 registrada no CHANGELOG-processo.
- Runbook: comandos, motivos de recusa e ordem antes da primeira tag conferem com scripts, YAML e plano, salvo o achado 3.
- Sem mutação (`src/domain` sem mudança) e sem `qa-auditor` (diff vazio em `src/`, `e2e/`, `index.html`, `vite.config.ts`): o revisor concorda.
- Piloto M-034 (spec 003) não se aplica.
- Não recontados: decisões 25, 27 e 29 (inclusive as lacunas sem teste da T08 e), travas da T01, e os riscos declarados que só se provam no GitHub (`url-check-failed` no primeiro `iniciar`, nome de artefato em reexecução, limite da API, segundo deploy na reversão).

## Notas do Orquestrador

- Achado 1 confirmado por leitura (`report.mjs:193`). No `restore` manual o registro não muda (`pages-apply.mjs`, `next: current`), então `previous_digest` e `next_digest` saem iguais: mostrar só eles não permite conferir nada. O que o runbook compara é o resumo armazenado com o que está no ar, e o `prepare` do `restore` não lê o resumo no ar (`pages-apply.mjs:202`).
- Achado 3 (a) confirmado por leitura (runbook, passo 4 de Restaurar e "Para voltar" da Emergência).
- Nada foi corrigido nesta rodada. Nenhum teste intermitente observado no `check`.
- O revisor declarou ter usado Bash também para leitura (`cat`, `sed`, `grep`, `ls`, `wc`), além de `git`; nada foi escrito (árvore limpa conferida).
- Leituras fora do apontado, declaradas pelo revisor: `scripts/ci/` (`pages-apply`, `provenance`, `verify-published`, `wait-url`, `check-request`, `report`, `site`, `ledger`, `release-name`, `store-branch.sh`); `package.json`, `.nvmrc`, `vitest.config.ts`; `tests/repo/` (`pages-workflow`, `release-workflow`, `verify-tag`, `workflow-sim`, `workflow-text`, `fake-fetch`, trechos de `pages-apply`, diffs de `wait-url` e `verify-published`); busca de CA em `tests/` e `e2e/`; diffs de README, `assinatura.md`, `docs/produto/`, `plano-fase-1.md`, `conferencia-claude-code.md`; `PROCESSO.md` §1 e §6; `docs/estado.md`; corpos de alguns commits.
- Métrica: log `agent-a6fd56fae91c9199a` (sessão `d1bdac6c`, 22 mensagens, dedup por `message.id`), 30/11 20:54 a 21:01 BRT, modelo lido do log `claude-sonnet-5-5`; 353925 tokens.
