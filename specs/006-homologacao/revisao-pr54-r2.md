# Revisão do PR #54, r2 — spec 006 — 01/12/2026
Base: `633dc72` · Head: `973559c` · check: verde (1983 testes, informado; não repetido)
Veredito: sai (0 blocker, 0 major, 1 minor, 3 nit)
**Diretor (01/12/2026):** sem nova rodada; achados 1 a 3 viram a [#55](https://github.com/axmbo/sudoku-pwa/issues/55); o 4 se resolve no PR do `audit`.

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `docs/runbooks/homologacao.md:235` (e `:240`, `:251`, `:227`) | A seção nova "Deploy por fora", com lista própria de 1 a 4, ficou entre os passos de Restaurar e "Registro errado". "(passo 3 acima)" e "repita os passos 2 e 3" agora têm como lista mais próxima a errada, em que o 2 é "Restaure" (que "Registro errado" condiciona, porque pode repor versão indesejada) e o 3 é apagar dados do navegador. Em `:227`, "resumos do passo 3" fica dentro de uma lista que tem outro passo 3. | Escrever "de Restaurar" nessas referências, ou mover "Deploy por fora" para depois de "Registro errado" e ajustar `:227`. |
| 2 | nit | `docs/runbooks/homologacao.md:226` | "Remova a origem" cita branch, tag, workflow, environment e app, mas não deploy key, que o passo 11 (`:62`) trata como via de escrita. | Acrescentar "se foi uma deploy key, apague-a". |
| 3 | nit | `docs/runbooks/homologacao.md:89` (e `:335`) | (b) manda toda reprovação não passageira para "Deploy por fora", que só define publicação alheia (falha local, como `gh` sem login ou `TAG` errada, não é). Em `:335`, "ver Restaurar" aponta para a explicação da raiz, que passou para a subseção. | "excluídas causas locais ou passageiras"; apontar `#deploy-por-fora`. |
| 4 | nit | `docs/estado.md:9` | O PR próprio do `audit` (`cross-spawn`), decidido para depois deste, está nas notas, mas não no "Próximo" nem nas pendências. | Citar na linha existente (o arquivo está no limite de 40 linhas). |

Fechamento da r1: 1 (passo 11, condição (d) no ADR, runbook, consulta, estado e PR; "O que destrava") fechado · 2 (armazenamento e provas P1, P5, P6, tempo da P2) fechado · 3 (`spec.md:26`) fechado · 4 ("Deploy por fora", ver achados 1 e 2) fechado · 5 (inferências rotuladas) fechado · 6 (`:325`) fechado · 7 (`estado.md:38`) fechado · 8 (`obs` da consulta-02) fechado · 9 (corpo do PR) fechado.

Conferido: âncoras novas contra os títulos (leitura); renumeração 11 para 12 sem referência antiga sobrando nos arquivos buscados (os "passo 11" em `:354` e `:356` são linhas do roteiro); `estado.md` com 40 linhas; 3 linhas alteradas do CSV com 29 colunas, `obs` abaixo de 300 (por leitura), soma de tokens da linha de correção confere; comentário de triagem publicado no PR. Não verificado: telas e documentação externa citadas no passo 11. `audit` vermelho não contado.

Rastreabilidade: delta só de documentos; nenhum teste ou código mudou. Órfãos: n/a. TDD e piloto M-034: não se aplicam.
