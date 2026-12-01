# Revisão r2 — spec 006 (parte 006b, delta) — 30/11/2026

Base: `901e4a2` · Head: `e22b562` · check: verde (rodado pelo Orquestrador: 74 arquivos, 1983 testes, cobertura 100%; não repetido pelo revisor)

Veredito: **sai** (0 blocker, 0 major, 1 minor, 4 nit)

## Achados

Todos por leitura; nenhum reproduzido (nada rodado no GitHub, nenhum teste ou mutante).

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `docs/runbooks/homologacao.md:269`, `:271`, `:229`; `.github/workflows/pages.yml:155-157`, `:192-197`, `:232`; `scripts/ci/pages-apply.mjs:201-204` | "Unpublish site" pode ser desfeito por execução em andamento ou na fila, e a Emergência não avisa. (a) Com o `prepare` já concluído em `apply`, o `deploy` publica de novo, supondo que o `deploy-pages` republique um site despublicado (não confirmado). (b) Se o `deploy` ou o `confirm` falhar em publicar ou retirar, o `rollback` roda `restore`, que não compara com o ar, e republica. (c) Cancelar a execução não basta: o `rollback` usa `always()` e tende a rodar mesmo após o cancelamento. (d) Um `restaurar` na fila também republica. Publicar ou retirar que ainda não passou do `prepare` falha com `live-state-diverged`. O "deixe assim" da linha 229 depende disto. | Na Emergência: antes de despublicar, listar as execuções `homologação`, cancelar as da fila e esperar a em andamento terminar por inteiro (inclusive `rollback`); depois, conferir o endereço. Ou issue `débito`. |
| 2 | nit | `docs/runbooks/homologacao.md:211` e `:158`; `scripts/ci/pages-apply.mjs:270` | "O registro só muda quando `iniciar`, publicar ou retirar conclui": a retirada "aplicada, mas não concluída" já mudou o registro (envio no `confirm`, antes do `settle`). | "...só muda pelo envio de `iniciar`, publicar ou retirar". |
| 3 | nit | `docs/runbooks/homologacao.md:215`, `:225-229`, `:267-268`; `scripts/ci/provenance.mjs:70`; `pages-apply.mjs:384` | Bordas de "Registro errado". (a) Em "Iguais" diz "não despublique" e não diz o que fazer se a retirada falhar (por exemplo, duas versões sem proveniência); a lista "Sem saída" só cita `provenance` do restaurar. (b) `provenance` também é API fora ou limite de requisições, que a Emergência manda esperar e repetir, mas a lista trata como sem saída. (c) Com a `gh-pages` ausente, a frase sugere que `iniciar` serviria (com o site despublicado ou 404), sem orientar; ele zeraria o vínculo nome-commit. O "pare" mantém tudo do lado seguro. | Remeter à Emergência em (a); excetuar a causa passageira em (b); dizer "não inicie" em (c), se for essa a intenção. |
| 4 | nit | `docs/runbooks/homologacao.md:213-216`; `pages-apply.mjs:201-204` | O ramo "Diferentes" decide por uma leitura única. Logo após um deploy, o cache pode servir o resumo antigo; o `prepare` espera a janela antes de acusar divergência, e o runbook levaria a restaurar e expor a versão sem precisar. | Esperar a janela de cache (cerca de 10 min) e comparar de novo antes de seguir por "Diferentes". |
| 5 | nit | `docs/estado.md:8-9`, `:37` | Coerência: no head, ainda diz "aguarda decisão do Diretor; nada corrigido" e a pendência 6 segue aberta, mas `notas.md` e os commits `16bcc76` e `e22b562` já decidiram e corrigiram. | Atualizar no fechamento da r2, antes do PR. |

O item que o autor da correção declarou fora do escopo ("Unpublish" com execução além do `prepare`) é o achado 1, um pouco mais amplo que o declarado (inclui o `rollback`, inclusive após cancelamento, e o `restaurar` na fila). Não é major: exige coincidir emergência com execução ativa, o conteúdo é build estático de homologação e a correção é só de texto.

## Situação dos achados da r1 (por leitura)

| r1 | Situação |
|---|---|
| 1 (major) | Resolvido. `plan.md:116` bate com `report.mjs:192-193`, com `pages-apply.mjs:198-206` e com o passo 3 de Restaurar; link e âncora conferem. A busca em `plan.md` e `tasks.md` não achou outra promessa dos "dois resumos" no restaurar manual. #49 aberta (`débito`, `major`). |
| 2 (minor) | Débito #50 aberta (`débito`, `minor`). Não recontado. |
| 3 (minor) | Resolvido. A circularidade saiu: Restaurar, Emergência e "Registro errado" encadeiam, com saída declarada quando não há comando, conferida com o código. Aviso de reexecução presente em Retirar, Repetir e P3, coerente com `decide` e o roteiro. Resíduos: achados 2 a 4. |
| 4 (minor) | Comentário na #44 conferido, issue aberta. Não recontado. |
| 5 e 6 (nit) | Só registrados. Não recontados. |

Nenhuma âncora quebrada nem procedimento que ponha no ar o indevido sem aviso, fora os achados 1 e 4. P1 a P6 sem contradição.

## Demais itens

- Delta só de documentos (3 commits `docs`, 6 arquivos): TDD, mutação e `qa-auditor` não se aplicam; rastreabilidade CA inalterada desde a r1; nenhum órfão novo.
- `git diff --check` limpo; trailer nos 3 commits; linha nova do `metrics.csv` com o número de colunas certo. Nenhum segredo no diff lido. Piloto M-034 não se aplica.
- Critério de saída atendido (0/0/1). O minor aceito vira issue `débito` ou é corrigido antes do PR.

## Notas do Orquestrador

- Correções da r1 conferidas no diff antes da r2; `npm run check` verde repetido no head `e22b562`.
- Autor da correção do runbook (`devsecops`) deixou uma decisão que pode esperar: os casos sem saída pelos comandos (exposição não aceita, `provenance` no `restaurar`, `gh-pages` corrompida ou ausente) seguem como limite escrito no runbook, ou ganham issue para provar correção manual.
- O revisor declarou ter usado Bash também para leitura (`ls`, `grep`, `awk`, `head`) e `gh issue view` (#44, #49, #50), apesar da instrução; nada foi escrito.
- Leituras fora do apontado, declaradas: `scripts/ci/` (`site.mjs`, `provenance.mjs`, `wait-url.mjs`, `report.mjs`, `verify-tag.sh`), `release.yml`, `plan.md` inteiro, buscas em `tasks.md`, `spec.md`, ADR 0009, `notas.md`, `tests/repo/` e as três issues.
- Destino (Diretor, 30/11/2026): achados 1 a 4 corrigidos no runbook antes do PR (`3290331`), sem issue e sem r3; o texto é conferido na revisão do PR. Correção conferida pelo Orquestrador só por leitura do diff. Achado 5 corrigido no `estado.md`.
- Métrica: r2, log `agent-acd1a1d09df76abdc`, 30/11 21:10 a 21:13 BRT, 155467 tokens; correções do runbook (r1 e r2), log `agent-a4d5780c8f28f7d48`, 259184 tokens, 3,9 min de trabalho. Sessão `d1bdac6c`, modelo lido do log `claude-sonnet-5-5`.
