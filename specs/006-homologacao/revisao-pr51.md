# Revisão do PR #51 — spec 006 (parte 006b) — 30/11/2026

Base: `e9483ba` · Head: `d56f202` · check: verde no CI (jobs `check` do push e do PR; não rodado localmente pelo revisor)

Veredito: **sai** (0 blocker, 0 major, 1 minor, 4 nit)

## Achados

| # | Sev. | Arquivo:linha | Achado | Sugestão | Como |
|---|---|---|---|---|---|
| 1 | minor | `docs/runbooks/homologacao.md:275-280`, `:286`; `.github/workflows/pages.yml:15-18`; `scripts/ci/pages-apply.mjs:198-204` | Em "Despublicar tudo", a lista só consulta `pages.yml`. Uma `release` já em andamento não aparece ("não reexecute" não a cobre) e, ao terminar, cria execução nova, até depois de a lista sair vazia e o 404 ser conferido. Pelo script, a publicação falha com `live-state-diverged`; só republicaria se o endereço ainda servisse o `state.sha256` antigo do cache logo após o "Unpublish" (não confirmado). A lista também não é repetida depois da espera de 10 min. | Nos passos 1 e 4, listar também `release.yml` (aguardar ou cancelar) e repetir a lista junto com o `curl`. | lido |
| 2 | nit | `docs/runbooks/homologacao.md:211`, `:156-157` | "(a retirada não concluída já o mudou)" aponta para uma seção em que a maioria dos casos não muda o registro; só "aplicada, mas não concluída" muda. | "a retirada aplicada, mas não concluída, já o mudou". | lido |
| 3 | nit | `docs/runbooks/homologacao.md:269`, `:275`, `:282`; `.github/workflows/pages.yml:194-197` | "Não cancele a que já começou" se justifica pelo `rollback`, que só existe em publicar e retirar; num `restaurar` ou `iniciar` antes do `deploy`, cancelar evitaria a republicação (o passo 4 a detecta). A linha 269 manda cancelar execução travada, mesmo iniciada. A listagem do passo 1 não mostra se algum job começou. | Excetuar `restaurar` e `iniciar`; citar `gh run view <id>`. | lido |
| 4 | nit | `docs/estado.md:8`, `:40` | No head, "PR a abrir" com o #51 aberto; #42 e #43 seguem no índice de débitos e o merge as fecha. | Atualizar antes do merge. | lido |
| 5 | nit | corpo do PR #51; `specs/006-homologacao/notas.md:119`; `revisao-006b-r2.md:45` | "O minor e os nits da r2 foram corrigidos no runbook": o nit 5 era do `estado.md` (`d56f202`), e a nota atribui tudo ao `3290331`. "O que muda" omite README, `assinatura.md` e a inclusão da B-12 no MVP (`visao.md`, `backlog.md`; decisão 28), que vão no mesmo merge. | Ajustar a frase e citar a B-12 e os documentos. | lido |

## Conferido sem achado

- `3290331`: as quatro correções da r2 conferem com `pages.yml`, `pages-apply.mjs`, `provenance.mjs`, `ledger.mjs`, `store-branch.sh` e `report.mjs`. A ordem de "Registro errado" e de "Para voltar" não publica o indevido sem aviso. Âncoras internas e a do corpo do PR existem.
- Comando `gh run list ... --json ... --jq`: sintaxe reproduzida com `ci.yml` (o `pages.yml` ainda não está na `main`); `gh run cancel` e `rerun` só por leitura.
- `d56f202`: `estado.md`, notas, parecer r2 e `metrics.csv` batem em contagens, tokens, minutos, horários e commits, salvo os achados 4 e 5.
- Números do corpo do PR conferem; os quatro links apontam para arquivos presentes no head.
- CA: a lista (01 a 14, 21 a 28, 35, 36) bate com a rastreabilidade da r1; o 29 é citado em teste, mas está pendente no endereço real, como o corpo diz.
- O PR fecha só #42 e #43; nenhuma palavra de fechamento nos commits; #40 aberta. #42 resolvida em `verify-published.mjs:172-180` e #43 em `wait-url.mjs:139-146` e `:179`, com testes. #44, #49 e #50 abertas.
- `git diff --check` limpo. TDD, mutação e M-034 não se aplicam ao delta.

## CI e CodeQL (30/11/2026 21:23 BRT)

`check` (push e PR), `audit` (PR), `analyze` e `CodeQL` passaram, sem alerta novo nem aberto; `e2e` ainda rodava; `mutation` e jobs duplicados pulados.

## Notas do Orquestrador

- Achados 1 a 5 conferidos por leitura; confirmados.
- Ressalvas do revisor: só `git` e `gh` de leitura no Bash, com utilitários de leitura encadeados; um comando foi negado pela permissão e não foi repetido. Nada gravado nem comentado.
- Métrica: log `agent-a6d6ce439a31bc1c2` (sessão `d1bdac6c`), 30/11 21:20 a 21:24 BRT, 194631 tokens, 4.4 min.
- Depois da revisão, o `e2e` do PR passou: nenhum check pendente nem falho no head `d56f202`.
