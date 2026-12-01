# Definição das métricas de `metrics.csv`

Fonte única das definições das colunas de [metrics.csv](metrics.csv). A estimativa e o real usam sempre a mesma regra.

## Tokens

- **`tokens` = input + cache write + output**, somados entre todos os modelos que aparecem nas linhas de uso do `/cost`. Mede o que a sessão processou de novo.
- **Cache read** fica fora de `tokens` e vai para a coluna própria `cache_read_real`. Em sessões longas ele domina o total e distorceria a calibração da estimativa.
- Custo em dólares (`usd_real`): `n/d` enquanto não houver uma fonte oficial de preço aplicada aos tokens. Não estimar.
- Colunas reais: `tokens_in_real`, `tokens_cache_write_real`, `tokens_out_real`, `cache_read_real`, `tokens_real` (= in + cache_write + out), `usd_real`.
- Colunas estimadas: `tokens_est_otim`, `tokens_est` (provável) e `tokens_est_pess`, todas pela mesma regra de `tokens`.

## Coleta do real

- **Fonte:** o log da sessão do Claude Code, `~/.claude/projects/<projeto>/<sessão>.jsonl`. Cada resposta do modelo traz `message.usage` com `input_tokens`, `cache_creation_input_tokens` (cache write), `output_tokens` e `cache_read_input_tokens`. A extensão do VS Code não tem `/cost`, por isso o log é a fonte.
- Some deduplicando por `message.id` (o streaming repete a mesma mensagem) e recorte por intervalo de tempo. O real de um passo vai do commit do passo anterior até o commit do próprio passo.
- Subagentes gravam logs próprios em `~/.claude/projects/<projeto>/<sessão>/subagents/agent-<id>.jsonl`, e esse arquivo é somado à parte, numa linha própria. O `subagent_tokens` da notificação de término usa outra regra e não é usado.
- Um `/clear` inicia outro arquivo de sessão, e o recorte por tempo continua valendo.
- **Consulta (M-028):** cada consulta ao `consultor` tem linha própria, `tarefa` = `consulta-NN` e `agente` = `consultor`, somada do log do subagente (inclusive a rodada de esclarecimento, que continua o mesmo arquivo; consultor reaproveitado por `SendMessage` também continua o mesmo arquivo, e cada consulta é recortada por tempo). Em `obs`: o gatilho, se reaproveitou o consultor, a decisão (seguiu, em parte, contrariou, escalou) e as verificações que pediriam Bash.
- Número indisponível = `n/d`. Nunca estimar o real.
- **`obs` curta (M-039):** em linha nova, até 300 caracteres: id do log, janela e ressalva. Justificativa longa vai em `notas.md` ou na retro. Linhas antigas ficam como estão.

## Tempo

- `min_est_otim`, `min_est`, `min_est_pess`: minutos de trabalho estimados, sem contar a espera pelo Diretor.
- `min_real` (definição única, M-022): minutos de **trabalho do subagente** (duração do log do subagente ou da notificação), **sem** a espera do Diretor; espera e relógio, se forem conhecidos, vão em `obs`. Outros arquivos apontam para cá. A estimativa não inclui a espera, e a diferença entre as duas entra na calibração.

## Contexto

- `limpeza_antes`: `sim` se houve `/clear` + retomada imediatamente antes do passo, senão `nao`. Serve para comparar o custo dos passos com e sem limpeza.
- `ctx_inicial_est`: tokens estimados do manifesto de um subagente, sem L0, prompt do agente e skills (orçamento padrão: 15k; M-040).
- `leituras_fora_manifesto`: quantos arquivos foram lidos fora do manifesto da tarefa.

## Qualidade

`rodadas_revisao` (todas as rodadas, aprovadas ou reprovadas), `achados_blocker|major|minor`, `testes_novos` (delta de testes do projeto na tarefa: total depois menos total antes), `cobertura_dominio` (% de branches em `src/domain/`) e `mutation_score` (% em `src/domain/`). Em branco quando não se aplicam.
