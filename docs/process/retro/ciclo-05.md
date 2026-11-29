# Ciclo 05 — spec 002 — 29/11/2026
Estimado × real (log jsonl, dedup por `message.id`): T01 a T05 2,61M contra 650k (4,02×) e 1,10M reancorados (2,37×); erro médio por tarefa 222% (112% sem a T05; meta < 30% no 5º ciclo: falhou); ciclo sem a retro 4,49M contra 2,11M (2,12×); minutos 269 contra 117 (2,30×); vazão 0,58M/h; 49 leituras fora do manifesto.
Orquestrador (sonnet): 1,46M, cache read 36,8M, contra 1,19M e 28,6M em opus no ciclo 04 (1,23×; preço n/d); 0 consultas (G1 a G4 sem disparo; 0 seguidas, contrariadas ou escaladas); processo entre ciclos à parte: 0,77M.
Funcionou: 21 CA com teste, 1293 testes, cobertura 100%, mutação 99,90% local; r1 em rodada única (0 blocker, 0 major, 1 minor, 4 nit; PR 1 minor, 1 nit); reancoragem da M-026 cortou o erro da T03 (103% para 24%) e da T04 (403% para 88%).
Custou caro: T05 7,6× (1.064k contra 140k): 616k de cache regravado após pausas, escopo novo por 2 paradas nos mesmos agentes e base baixa; T01 a T04 estimadas pela 005b (UI) em domínio.
Pilotos: M-024 descartar (1 reuso, 2,02×); M-028 manter e medir na 003 (sem consulta); M-030 manter (haiku 116,7k de mediana contra 40,2k em sonnet, preço n/d); M-029 aprovar.
Ações: parada reabre agente e estimativa → M-031; estimar pela mediana do real e vazão 0,6M/h → M-032; TTL de 1 h só na `eng-testes` → M-033 (todas em `melhorias.md`, aguardam o Diretor).
