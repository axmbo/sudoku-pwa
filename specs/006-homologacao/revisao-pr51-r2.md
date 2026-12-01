# Revisão do PR #51, segunda rodada (delta) — spec 006 (parte 006b) — 30/11/2026

Pedida pelo Diretor para as correções feitas depois da [primeira revisão do PR](revisao-pr51.md).

Base: `d56f202` · Head: `ae98e88` · check: verde (informado pelo Orquestrador; `check`, `e2e`, `audit`, `analyze` e `CodeQL` aprovados no PR, `mutation` pulado)

Veredito: **sai** (0 blocker, 0 major, 1 minor, 2 nit)

## Achados

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `docs/runbooks/homologacao.md:275`, `:285-286`, `:269`; `.github/workflows/release.yml:65-71`, `:108-109`; `scripts/ci/check-request.mjs:184-205`; `.github/workflows/pages.yml:194-197`; `tests/repo/check-request.test.ts:598-618` | Cancelar uma `release` pode publicar. O `check-request` exige só `verify-tag`, `build` e `attest` com sucesso e não lê a conclusão da execução. `measure` roda em paralelo ao `attest` e pode durar até 15 min; cancelar nesse intervalo encerra a `release` e gera uma publicação aceita (CA-006-28). Com o site ainda no ar (antes do passo 3), ela pode publicar e gravar a versão como `online`. O texto só diz que a cancelada "cria execução", não que ela publica. Se essa execução já começou, o passo 2 manda não cancelar, o que é amplo demais: o `rollback` exige `prepare` com sucesso, então cancelar antes de o `prepare` terminar não publica nem reverte. A linha 269 (execução travada) tem o mesmo efeito para a `release`. | No passo 1: "`release` com `attest` concluído publica mesmo cancelada". No passo 2: publicar ou retirar pode ser cancelada enquanto o `prepare` não terminou com sucesso; depois disso, não cancelar. |
| 2 | nit | `docs/runbooks/homologacao.md:285`, `:227-229`; `scripts/ci/pages-apply.mjs:268-270`; `scripts/ci/wait-url.mjs:94` | Cancelar o primeiro `iniciar` entre o deploy e o envio deixa a `gh-pages` ausente, com o site possivelmente no ar. "Registro errado" trata `storage-missing` como sem saída e manda não rodar `iniciar`, embora aqui repetir o `iniciar` seja o caminho. Caso muito improvável. | Excetuar o `iniciar` interrompido antes de qualquer publicação. |
| 3 | nit | `docs/runbooks/homologacao.md:278-281` | `--limit 120` conta também as concluídas, porque o filtro é aplicado depois: uma execução pendente mais antiga que as 120 mais recentes sumiria da lista. Irrelevante no volume atual. | Consultar por `--status`, ou registrar o limite. |

O achado 1 não é major: exige emergência coincidindo com uma `release` ativa, os passos 3 e 4 ainda terminam com o site despublicado, o conteúdo é build estático de homologação e a correção é só de texto. A instrução de cancelar a `release` entrou no `6ab38d9`. Não reproduzido: leitura do YAML, do script e do teste existente (não rodado). Nada confirmado no GitHub.

## Conferido sem achado

- Cancelar `restaurar` ou `iniciar` já começado não deixa registro pela metade (leitura): `restaurar` nunca envia à `gh-pages`; `iniciar` só envia no `confirm`, num único `git push`. Nenhum dos dois tem `rollback`.
- Nenhum outro caminho de volta ao ar sem aviso.
- Comando do laço reproduzido com `release.yml` e `ci.yml`; com `pages.yml`, HTTP 404 por não estar na branch padrão (não confirmado até o merge), assim como `gh run cancel` e o disparo após cancelamento.
- `:211` bate com `pages-apply.mjs:270` e `report.mjs`; âncoras conferem por leitura.
- `36863a5` e `ae98e88` coerentes; corpo do PR e comentário de fechamento conferem com os commits e o parecer.
- Delta só de documentos: TDD, mutação e M-034 não se aplicam; rastreabilidade CA inalterada.

## Situação dos 5 achados da primeira revisão do PR

Resolvidos os cinco (por leitura). A correção do 1 abriu o achado 1 acima; a do 3 deixou o resíduo do achado 2.

## Notas do Orquestrador

- Achado 1 confirmado por leitura: `check-request.mjs` (`refuseFailedJob`) e o teste de CA-006-28 aceitam `measure` cancelado com a origem em `failure`.
- Ressalva do revisor: usou também `ls`, `grep`, `awk` e `head` no Bash, contra a instrução; nada gravado.
- Métrica: log `agent-a57a518f1d8ea9a72` (sessão `d1bdac6c`), 30/11 22:25 a 22:28 BRT, 148302 tokens, 3,1 min.
