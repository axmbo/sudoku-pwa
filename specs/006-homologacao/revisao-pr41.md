# Revisão do PR #41 — spec 006 (parte 006a) — 30/11/2026

Base: `5e4dff1` · Head: `345fdcf` · [PR #41](https://github.com/axmbo/sudoku-pwa/pull/41). Revisão do `revisor` logo depois da abertura, sobre o delta desde a [r1](revisao-r1.md) e o nível do PR. Destino (Diretor, 30/11/2026): corrigir todos os achados neste PR, e o alerta do CodeQL; n2 a n5 se resolvem na label e na descrição do PR, pelo Orquestrador.

Veredito do `revisor`: 0 blocker, 0 major, 1 minor, 7 nit. Sai, desde que o minor seja corrigido antes do merge: somado aos 3 da r1, são 4 abertos, acima do limite de 3.

## Achados do `revisor`

| # | Sev. | Onde | Achado |
|---|---|---|---|
| m1 | minor | `docs/process/CHANGELOG-processo.md:5` | Faltam as 45 travas da T01 (`.claude/settings.json:28-72`); `PROCESSO.md` §9 e o precedente M-025 pedem registro, e o cabeçalho do CHANGELOG não cita settings. |
| n1 | nit | `specs/006-homologacao/qa.md:9` | Diz 6 asserts `seriousViolations`; são 7 chamadas (`e2e/a11y.spec.ts:95,101,108,243,249`; `e2e/homologacao.spec.ts:730,750`), 8 execuções com o laço. |
| n2 | nit | PR | Sem label de tipo (skill `git-fluxo`; o #36 e o #39 têm). Fora da P3. |
| n3 | nit | Descrição do PR | Não cita o passo manual pendente da T01 nem as lacunas das travas. |
| n4 | nit | Descrição do PR | "Fecha a #10" não diz que `frame-ancestors` segue sem efeito (risco aceito, `plan.md:206`); os 3 itens da issue estão desmarcados. |
| n5 | nit | Descrição do PR | "Registros de processo aprovados" são mudanças de regra (v0.16, com P2 e P3; v0.17, com a skill `andamento`). |
| n6 | nit | `docs/estado.md` | PR sem número. Corrigir: número registrado em commit local depois da revisão, a enviar com as demais correções. |
| n7 | nit | `specs/006-homologacao/notas.md:65` | Encaminha o minor 2 da r1 à T08, mas o destino é do Diretor (linha 64 e pendência 8). |

Conferido sem achado: só a #10 em `closingIssuesReferences`; nenhum commit fecha issue nem cita a #40; Conventional Commits com trailer; CA e métricas batem; `.github` e `package.json` sem mudança; remoto sem tag nem `gh-pages`; busca por segredo e caminho local sem achado.

## CodeQL (check vermelho no PR)

| Alerta | Onde | Regra |
|---|---|---|
| [1](https://github.com/axmbo/sudoku-pwa/security/code-scanning/1) | `tests/repo/verify-published.test.ts:151` | `js/incomplete-sanitization` (high) |
| [2](https://github.com/axmbo/sudoku-pwa/security/code-scanning/2) | `tests/repo/verify-published.test.ts:155` | `js/incomplete-sanitization` (high) |

Parecer do Orquestrador (não publicado no PR): o alerta é tecnicamente correto (a expressão escapa só o ponto, não a barra invertida), com impacto nulo: é código de teste, e os caminhos são constantes sem barra invertida (`tests/repo/site-contract.ts:89-94`; `errorLine` recebe só `TARGET` ou `-`). Correção proposta: uma função que escape todos os metacaracteres, usada nos dois pontos, pela `eng-testes`, sem mudar o que os testes verificam.
