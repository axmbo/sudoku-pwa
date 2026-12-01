# Revisão do PR #56 — spec 006 — 01/12/2026
Base: `5325474` · Head: `3fc28e4` · check: verde (CI do PR; não repetido pelo revisor)
Veredito: sai (0 blocker, 0 major, 0 minor, 1 nit)

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | nit | `docs/estado.md:9` | "passo 11" não diz de que roteiro é; a referência (runbook, "Antes da primeira tag") só aparece em `:32`. | Escrever "passo 11 do runbook" na mesma linha (arquivo no limite de 40). |

Rastreabilidade: sem CA e sem teste; nenhum código ou teste mudou. Órfãos: n/a. TDD isento (configuração de build). Piloto M-034: troca segue decisão registrada do Diretor ([notas](notas.md); [triagem do #54](https://github.com/axmbo/sudoku-pwa/pull/54#issuecomment-7315675746)).

Conferido: no lock só `version`, `resolved` e `integrity` mudaram; `integrity` igual ao registro e ao tarball; arquivos instalados iguais aos do tarball; `npm audit signatures` verificou 751 pacotes; mesmo publicador da 7.0.6, sem atestado de proveniência no `dist` das duas versões. `eslint` e `execa` pedem `^7.0.6`. A 7.1.2 está fora das faixas da GHSA-ghv9-86vm-4v8m (publicada em 30/11/2026 23:58 BRT) e cobre a GHSA-3xgq-45jj-v275. Publicada em 29/11 00:57 BRT; não achada regra de idade mínima. A correção do `%~dp0`, presente na 6.0.10, já está na 7.1.2. No Linux o caminho alterado não executa; no Windows, quebra de linha em argumento via `cmd.exe` passa a lançar `TypeError`. CI no head: `check`, `audit`, `e2e`, `analyze` e CodeQL aprovados, `mutation` pulado.

Não verificado: releases, changelog e issues do repositório de origem (consulta negada por permissão); comportamento no Windows; execução do `npm update`, `npm ci` e `build` local.

Fora do diff: há correção disponível para o `qs` (`moderate`); troca de versão reservada ao Diretor ou ao Renovate.
