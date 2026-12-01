---
name: pdca
description: Estimativa e PDCA do Sudoku PWA — como estimar tokens e minutos em faixa, registrar em metrics.csv, coletar o real do log jsonl, escrever a retro do ciclo e transformar lição em regra. Use antes de cada ciclo (estimar) e ao fim (retro).
---

# Estimativa e PDCA — procedimento

Fontes: `PROCESSO.md` §8–9; definições de coluna em `docs/process/metricas.md` (dona única das definições).

## Estimar (antes do ciclo)
1. Por tarefa e por agente, faixa **otimista / provável / pessimista** de tokens (in + cache write + out) e minutos.
2. Base (M-032): mediana do real das últimas tarefas da mesma camada em `metrics.csv`, por agente, sem desconto. Âncora de domínio (002, T01 a T04): `eng-testes` 254k, `dev` 96k; âncora de scripts e CI (006, T01 a T07): `eng-testes` 133k e 5,9 min, `dev` 99k e 8,4 min; fechamento em `haiku`: 92k (M-038). Sem histórico, use a tabela da Fase 0 como âncora e diga isso em `obs`.
3. Minutos (M-038): `min_est` provável = mediana do `min_real` das últimas tarefas da mesma camada, por agente; otimista e pessimista, o menor e o maior; sem histórico, `n/d`. `min_real` segue a definição de `metricas.md`.
4. Some o contexto inicial do manifesto (`ctx_inicial_est`) ao provável.
5. Grave uma linha por tarefa × agente em `metrics.csv` **antes** de começar; `limpeza_antes` = `sim`/`nao`.
6. Reancore só com 2 ou mais tarefas consecutivas acima de 1,5× do provável, pela mediana das razões, não pela razão acumulada (M-026).
7. Tarefa de reducer com propriedade e gerador estendido: pessimista = 4× o provável (M-026).
8. Revisão (M-044): uma linha por spawn, gravada antes dele. Âncoras (006): `revisar` 340k; revisão do PR e cada rodada de delta 150k e 3 min; correção 235k. Ao planejar, conte `revisar`, a revisão do PR, uma rodada de delta e uma correção.

## Coletar o real (depois)
1. Recorte o log `~/.claude/projects/<projeto>/<sessão>.jsonl` do commit anterior ao commit da tarefa.
2. Some `message.usage` deduplicando por `message.id`; subagentes em `<sessão>/subagents/agent-<id>.jsonl`, em linha própria.
3. `tokens_real = in + cache_write + out`; `cache_read_real` à parte; `usd_real` = `n/d`.
4. Orquestrador (M-021), em toda retro: some as sessões de topo do período do ciclo (mesmo `jq`, um arquivo por sessão) em linha `orquestrador` de `metrics.csv`, anotando em `obs` o que a janela inclui e o modelo. Desde a v0.12 (M-028) ele roda em `sonnet`; a comparação de base é o ciclo 04 (opus, 1,19M).
5. Consultas (M-028): uma linha `consulta-NN` por consulta, do log do subagente `consultor` (recorte por tempo; ver `metricas.md`); a retro soma tokens e minutos das consultas e conta quantas foram seguidas, contrariadas ou escaladas.
6. Sem dado: `n/d`. **Nunca estime o real.**
7. Piloto M-034 (retro da 003), auditado linha a linha contra a lista de `PROCESSO.md` §1: (a) decisões de faixa 1 e 2 com "antes subiria: sim"; (b) as que o Diretor teria tomado de outro jeito (campo `marca`; sem resposta, `n/d`); (c) candidatas a faixa 2; (e) reservadas tomadas sem o Diretor (sem (d): não há consulta nova). Condição de saída: `melhorias.md`, M-034.

Script de apoio (jq), sobre um arquivo e janela de tempo:
```bash
jq -s --arg a "$INICIO" --arg b "$FIM" '[.[] | select(.message.usage and .timestamp >= $a and .timestamp <= $b)]
  | unique_by(.message.id) | map(.message.usage) | {in: (map(.input_tokens)|add), cw: (map(.cache_creation_input_tokens)|add),
  out: (map(.output_tokens)|add), cr: (map(.cache_read_input_tokens)|add)}' "$LOG"
```

## Retro (fim do ciclo) — `docs/process/retro/ciclo-NN.md`
≤ 10 linhas:
```
# Ciclo NN — spec NNN — DD/MM/AAAA
Funcionou: ...
Custou caro: ... (tokens est./real, rodadas, leituras fora do manifesto)
Ações (1–3): ... → candidata M-NNN em melhorias.md
```

## Lição → regra
1. Cada ação vira candidata `M-NNN` em `docs/process/melhorias.md`, escrita como diff de proposta.
2. Só o Diretor aprova. Aprovada: promova ao lugar **mais barato** que a garante — lint/teste/hook → skill → agente → `CLAUDE.md`.
3. Registre em `docs/process/CHANGELOG-processo.md` com versão nova (v0.2, v0.3…).
4. Regra sem uso em 5 ciclos: proponha remoção.

## A cada 3 ciclos
Revisão estrutural (`PROCESSO.md` §9): custo por achado útil por agente e modelo, fundir/dividir, tamanho dos arquivos, checklist → lint, manifestos, templates. Erro médio de estimativa de tokens: meta < 30% após 5 ciclos. Minutos de CI do mês (GitHub Actions) como métrica.
