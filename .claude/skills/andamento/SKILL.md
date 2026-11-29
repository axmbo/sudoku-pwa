---
name: andamento
description: Quadro de andamento geral do Sudoku PWA — itens do MVP por fase e estágio do ciclo atual. Use quando o Diretor pedir o quadro (ou quadrinho) de andamento, onde estamos no projeto ou quanto falta para o MVP, e no relatório que fecha um ciclo.
---

# /andamento

Mostra o quadro no chat. Só leitura: não grava arquivo, não commita, não abre subagente.

## Fontes

| O quê | Onde |
|---|---|
| Itens, nomes e specs | `docs/produto/backlog.md` (linhas `B-NN`; as pós-MVP ficam fora) |
| Fases, ordem de execução e risco | `docs/process/plano-fase-1.md` (e o plano da fase vigente) |
| Item, tarefa e etapa atuais | `docs/estado.md` |
| Spec concluída | `specs/_arquivo/` |
| Tarefas e partes da spec atual | `specs/NNN-*/tasks.md` |

A coluna Estado do backlog pode estar atrasada: `estado.md` e `specs/_arquivo/` prevalecem. Se `git status` ou `git log` contradisser o estado, diga em uma linha abaixo do quadro.

## Formato

Um bloco de código `text`, nesta forma:

```text
MVP: 10 itens do backlog
[■■■ ◧ □□□□□□]   3 concluídos · 1 em andamento · 6 pendentes

FASE 1: domínio e primeira UI
  ✅ B-01  Tabuleiro e conflitos        (001)
  ✅ B-04  Estado de jogo               (004)
  ✅ B-05  Grade jogável e acessível    (005a, 005b)
  🔄 B-02  Solver                       (002)   ← estamos aqui
  ⬜ B-03  Gerador e dificuldade        (003)   risco alto, talvez 2 ciclos

FASE 2: completa o MVP
  ⬜ B-06  Persistência local
  ⬜ B-07  Timer e estatísticas
  ⬜ B-08  Desafio diário
  ⬜ B-09  PWA: instalar, offline, atualizar
  ⬜ B-10  Novo jogo e escolha de nível

CICLO ATUAL (002)
  especificar ✅ → planejar ✅ → analisar ✅ → implementar ✅ (T01–T05)
  → revisar 🔄 (r1) → PR e merge ⬜ → retro ⬜
```

O exemplo mostra a forma; itens, números e marcas vêm sempre das fontes.

## Regras

- Marcas: ✅ concluído (spec mergeada), 🔄 em andamento, ⬜ pendente. Na barra, ■, ◧ e □, um por item, agrupados por marca.
- O total conta todos os itens `B-NN` fora do pós-MVP.
- Em cada fase: concluídos na ordem em que fecharam, o atual, e os pendentes na ordem do plano.
- Nome curto do item, colunas alinhadas. Observação à direita só no item atual (`← estamos aqui`) e no pendente com risco alto no plano.
- Entre ciclos, sem item 🔄: marque o próximo com `← próximo` e mostre o ciclo dele todo ⬜.
- Spec dividida em partes: `especificar`, `planejar` e `analisar` numa linha comum; depois, uma sequência por parte, rotulada (`006a:`).
- Em `implementar`, indique as tarefas feitas e a atual ou próxima, como `(T01–T03 feitas; próxima T03b)`.

## Depois do quadro

- Uma linha: contagem de itens não mede esforço.
- Horas, tokens ou percentual só se pedidos, com o real de `docs/process/metrics.csv` e as estimativas registradas, separados; sem número, `n/d`.
