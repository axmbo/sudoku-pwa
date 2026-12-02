# Revisão do PR #57 — spec 006 — 01/12/2026
Base: `b16b815` · Head: `2a9165e` · check: não rodado (só documentos)
Veredito: sai (0 blocker, 0 major, 3 minor, 1 nit)

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `docs/runbooks/homologacao.md:59` e `:337` | O passo 11 ainda aparece como pendente em "O que destrava a primeira tag" (`:337`) e no passo 10 (`:59`), o que contradiz o passo 11 já feito (`:61-63`) e o roteiro (`:325`). O corpo do PR diz ter incluído a referência ao PR do registro em "O que destrava", mas o diff não toca `:337`. | Em `:337` e `:59`, trocar "passo 11" por "passo 11 (feito em 01/12/2026) e o merge do PR do registro", ou tirar o merge do registro de `:325`; corrigir o corpo do PR. |
| 2 | minor | `docs/runbooks/homologacao.md:60`; `docs/adr/0009-homologacao-no-github-pages.md:141` | `:60` ainda diz "nas telas, não confirmados", mas apps e Copilot foram conferidos nas telas. No ADR `:141`, "apps com escrita no repositório (a listar; ...)" segue aberto, e o fato agora é conhecido. | Ajustar `:60` e fechar o item do ADR com ponteiro ao runbook ou às notas. |
| 3 | minor | `docs/runbooks/homologacao.md:61` e `:63`; `notas.md:134` | O runbook traz "acesso só a este repositório" e "aprovação para workflows de PR de automação ligada", que a `notas.md` não registra. | Igualar runbook e notas (os dois fatos foram vistos pelo Orquestrador nas telas), ou tirar os trechos. |
| 4 | nit | `docs/runbooks/homologacao.md:63` | O caminho observado (`/settings/copilot/coding_agent`, Settings → Copilot → Cloud) difere do descrito no mesmo item. | Dizer qual vale. |

Conferido sem achado: condição (d) coerente com o ADR 0009 `:101` e a consulta-02 `:110`; `estado.md` com 40 linhas, `b16b815` e 22:09 BRT corretos; linha de `metrics.csv` com 29 campos; âncoras e links novos existem; sem segredo nem dado pessoal além do nome do app (público). Rastreabilidade: n/a (só documentos). Órfãos: nenhum.
