# Revisão do PR #51, terceira rodada (delta) — spec 006 (parte 006b) — 30/11/2026

Base: `ae98e88` · Head: `de4241d` · check: verde local, informado pelo Orquestrador (não repetido pelo revisor)

Veredito: **sai** (0 blocker, 0 major, 2 minor, 4 nit)

## Achados

Todos por leitura; no nit 6 a conta foi refeita.

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `PROCESSO.md:125` com `:123`; `.claude/skills/revisao/SKILL.md:29` | O texto não diz se a revisão de correção conta nas "3 rodadas". Se conta, a 006b já tem r1, r2 e três no PR, e o teto (G1, escalada na 4ª) estaria estourado. Se não conta, uma correção que não sai fica sem teto. Com todas saindo, o ciclo só acaba quando uma revisão é ignorada por inteiro. | Dizer como contam. Por exemplo: só a revisão que não atinge o critério soma no teto. |
| 2 | minor | `PROCESSO.md:125`; `docs/process/CHANGELOG-processo.md:7-9`; `docs/process/melhorias.md:361-363`; corpo do PR, "O que muda" | As duas exceções (correção anterior ao PR; registro não é correção) não foram pedidas literalmente. M-042, CHANGELOG, corpo e comentários descrevem a regra sem elas e a dão como "aprovada" ou "determinada pelo Diretor". O texto também restringe "toda correção" à que atende a achado de revisão: conserto de CI vermelho ou defeito visto pelo autor depois do PR fica sem regra clara. "Revisada com ele" pode ser lida como dispensa da rodada do loop antes do PR (`.claude/skills/revisar/SKILL.md:15`). | Levar as exceções e a restrição ao Diretor e registrar a resposta em M-042 e no CHANGELOG. Dizer que a exceção anterior ao PR não dispensa a rodada exigida pelo critério de saída. |
| 3 | nit | `PROCESSO.md:125` com `:122` | "Revisão ignorada por inteiro não pede nova revisão" não diz quem pode ignorar nem que o critério de saída continua valendo. | "O Diretor pode ignorar; o critério de saída continua valendo." |
| 4 | nit | `docs/runbooks/homologacao.md:275` | "Trate-a pelo passo 2" vale só para execução já começada; a criada pela `release` cancelada pode estar na fila (passo 1). O resultado prático coincide. | "trate-a pelo passo 1 (na fila) ou 2 (começada)". |
| 5 | nit | `docs/runbooks/homologacao.md:286` | Se o `prepare` teve sucesso antes de o cancelamento valer, o texto cita só o `rollback`; o `deploy` também pode ter começado. O passo 4 detecta. | Citar "o `deploy` ou o `rollback`". |
| 6 | nit | corpo do PR, "Métricas", linha "Revisões do PR" | "343k (9,80×)" e "7,5 min" somam duas rodadas contra a estimativa de uma só (35k, 3,5 min). A primeira sozinha dá 5,56×. | Anotar "estimativa só da 1ª" ou dar o fator só dela. |

## Conferido sem achado

- `e4f4452`: `release` cancelada com `attest` bem-sucedido é aceita pelo `check-request`; cancelar antes do sucesso do `prepare` não roda `deploy` nem `rollback` (o `settle` de retirada roda e não publica). Nenhuma ordem de passos republica o site sem o passo 4 detectar. A correção atende o minor 1 da segunda rodada.
- `2364397`: o pedido do Diretor está dito (atendimento parcial pede revisão; ignorada por inteiro não pede); a exceção do registro evita o laço; `git-fluxo` aponta sem copiar; versão v0.20 coerente; sem contradição direta com as skills `revisar`, `revisao` e `retro`, fora os achados 1 e 2.
- `5fae941`, `de4241d` e os comentários de triagem e fechamento conferem com os commits e o parecer.
- Delta só de documentos: rastreabilidade CA inalterada; TDD, mutação e M-034 não se aplicam.
- CI no momento da revisão: `check` em andamento; `audit`, `analyze` e CodeQL aprovados.

## Notas do Orquestrador

- Achado 2 procede: as duas exceções foram acréscimo do Orquestrador, avisado no chat só quanto à do registro; M-042, CHANGELOG, corpo do PR e comentários não as distinguem do pedido do Diretor.
- Ressalva do revisor: usou `grep` e `head` no Bash, contra a instrução; nada gravado.
- Métrica: log `agent-a19b88826648f4166` (sessão `d1bdac6c`), 30/11 22:33 a 22:36 BRT, 127850 tokens, 2,4 min.
