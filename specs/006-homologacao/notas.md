# Notas 006 — Publicação de homologação

Decisões e descobertas durante a execução. Curto: uma linha por item, com data e tarefa. O `curador-pdca` resume no `RESUMO.md` ao fechar.

- 29/11 · planejar · [consulta 01](consulta-01.md) (`consultor`; G4 e julgamento): escalou ao Diretor, que seguiu o parecer nos itens 8.1 a 8.4; a divisão (8.5) decidida depois → plano revisão 2 e [ADR 0009](../../docs/adr/0009-homologacao-no-github-pages.md).
- 29/11 · planejar · Diretor: publicação só pela `main`, com atestado de cada arquivo; revoga, para a publicação, o risco aceito em 22/11 (`verify-tag.sh` e `release.yml` vindos do commit da tag) → plano, "Publicação e operações" e "Proveniência".
- 29/11 · planejar · Diretor: domínio `sudoku.axmbo.dev` → plano, "Hospedagem e endereço" e "Pendências do Diretor antes da primeira tag".
- 29/11 · planejar · Diretor: CA-006-11 vale como estado final → nota do CA e resposta 16 da [spec](spec.md).
- 29/11 · planejar · Diretor: CSP sem `frame-ancestors` aceita; a [#10](https://github.com/axmbo/sudoku-pwa/issues/10) fecha quando o E2E com a escuta de violação estiver na `main` → plano, "CSP"; T07.
- 29/11 · planejar · Diretor: travas dos agentes no `.claude/settings.json` fazem parte da 006 → T01.
- 29/11 · planejar · o plano não traz a assinatura de `wait-url.mjs`: a T04 a define pelos testes e a T08 a consome → manifestos da T04 e da T08.
- 29/11 · planejar · Diretor: spec dividida em 006a (T01 a T07, sem permissão de escrita) e 006b (T08 a T11), na mesma pasta; só a issue #40 (006a cita, 006b fecha) → `tasks.md`.
- 29/11 · planejar · Diretor: escritas por `gh api` negadas (não `ask`), e também `gh workflow run`, `gh run rerun` e `gh release` → T01; efeito: ele responde threads de review e reexecuta CI.
- 29/11 · planejar · Diretor: aprovou o ADR 0009 e o plano, com os cinco limites (sem garantia contra a credencial dele; "só a `main`" depende da prova P1; origem compartilhada; falha de atestado para publicar e retirar; retirada não confere o atestado do que remove).
- 29/11 · planejar · Diretor: aprovou o texto do `PROCESSO.md` §7 (M-006), a aplicar na T10.
- 29/11 · planejar · Orquestrador: o `curador-pdca` rodou depois das decisões que mudavam as tarefas (ordem diferente da skill, para não estimar duas vezes).
