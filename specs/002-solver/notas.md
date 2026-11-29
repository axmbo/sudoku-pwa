# Notas 002 — Solver

Decisões e descobertas durante a execução. Curto: uma linha por item, com data e tarefa. O `curador-pdca` resume no `RESUMO.md` ao fechar.

- 28/11 · planejar · Orquestrador adotou as paradas de 500 ms por pedido nas referências e de 40 min na mutação completa (detalhe interno, barato de desfazer) → `plan.md`, "Pior caso" e "Custo sob Stryker".
- 28/11 · planejar · Diretor confirmou as grades de referência fora da mutação → `tasks.md`, "Decisões confirmadas".
- 28/11 · planejar · Diretor: sem `/clear` de T01 a T04 (piloto M-024) → skill `implementar` 2.3; a retro pondera o contexto maior do Orquestrador na comparação de custo.
- 28/11 · planejar · R8 e R9 ainda sem conferência de fonte → conferir na T05.
- 28/11 · planejar · Real da sessão do `curador-pdca` (`agent-a7a8e073131e6f686`) está `n/d` em `metrics.csv` → coletar no próximo fechamento.
- 28/11 · analisar · Decisão do Orquestrador (detalhe barato de desfazer): rodada completa da T05 com `npm run test:mut -- --force`, para o incremental não subestimar o tempo → `tasks.md`, T05; `plan.md`, "Custo sob Stryker".
- 28/11 · analisar · Pendente em `metrics.csv` (próximo fechamento): `ctx_inicial_est` da T05 `eng-testes` de 8900 para 9100; real da análise no log (`revisor` `ad0aa58dd2168ac33`, `arquiteto` `a8b00e1b667e31dbd`).
