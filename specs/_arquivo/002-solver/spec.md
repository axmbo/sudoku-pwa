# Spec 002 — Solver

- **Status:** aprovada
- **Issue:** nenhuma (item [B-02](../../../docs/produto/backlog.md))
- **Autor:** `produto-ux` · **Aprovação do Diretor:** 28/11/2026

## Problema e motivação

O jogo já representa a grade e aponta conflitos (spec 001), mas não sabe dizer se uma grade tem solução, qual é ela, nem se é a única. Sem isso não há como criar puzzles novos nem garantir a solução única prometida ao jogador (princípio 7 da [constituição](../../../docs/constituicao.md)). Esta spec entrega essa capacidade, sem nada visível na tela.

## Histórias

- **H1.** Como Diego, quero que todo puzzle tenha exatamente uma solução, para vencer por lógica, sem precisar chutar.
- **H2.** Como Marta, quero que o puzzle do dia sempre tenha solução e que ela seja a mesma em qualquer aparelho, para confiar no desafio diário.

## Termos

- **Grade de entrada:** 9 linhas por 9 colunas, cada célula vazia ou com um valor inteiro de 1 a 9. Todo valor preenchido é tratado como fixo, seja pista ou jogada: quem pede escolhe o que enviar.
- **Solução:** grade completa, sem valor repetido em linha, coluna ou bloco, que mantém todos os valores da grade de entrada.
- **Resolver:** pedir uma solução da grade de entrada.
- **Contar:** pedir quantas soluções a grade tem, com corte em 2. As respostas possíveis são "nenhuma", "uma" e "duas ou mais".
- **Recusa:** a grade de entrada não é aceita, por estar malformada ou em conflito. É diferente de "sem solução".
- **Esforço:** quantidade de passos de busca gastos para responder. Não depende do aparelho nem do relógio.

## Critérios de aceite

### Resolver

- **CA-002-01** — Puzzle de solução única é resolvido
  - Dado uma grade de entrada com exatamente uma solução, conhecida de antemão
  - Quando se pede para resolver
  - Então a resposta é "resolvida", com uma grade igual à solução conhecida
- **CA-002-02** — Toda grade devolvida é uma grade válida completa
  - Dado qualquer grade de entrada que tenha ao menos uma solução
  - Quando se pede para resolver
  - Então a grade devolvida tem as 81 células com valores de 1 a 9, sem repetição em linha, coluna ou bloco
- **CA-002-03** — Valores já preenchidos são mantidos
  - Dado qualquer grade de entrada que tenha ao menos uma solução
  - Quando se pede para resolver
  - Então toda célula preenchida na entrada tem, na grade devolvida, o mesmo valor na mesma posição
- **CA-002-04** — Grade já completa
  - Dado uma grade de entrada completa e sem repetição
  - Quando se pede para resolver
  - Então a resposta é "resolvida", com uma grade idêntica à de entrada
- **CA-002-05** — Grade vazia
  - Dado uma grade de entrada com as 81 células vazias
  - Quando se pede para resolver
  - Então a resposta é "resolvida", com uma grade válida completa
- **CA-002-06** — Várias soluções
  - Dado uma grade de entrada com duas ou mais soluções
  - Quando se pede para resolver
  - Então a resposta é "resolvida", com uma dessas soluções
- **CA-002-07** — Sem solução evidente
  - Dado uma grade de entrada sem conflito em que alguma célula vazia não admite nenhum valor de 1 a 9
  - Quando se pede para resolver
  - Então a resposta é "sem solução", sem nenhuma grade, nem parcial
- **CA-002-08** — Sem solução que só a busca revela
  - Dado uma grade de entrada sem conflito, em que toda célula vazia admite ao menos um valor, mas que não pode ser completada
  - Quando se pede para resolver
  - Então a resposta é "sem solução", sem nenhuma grade, nem parcial

### Contar soluções

- **CA-002-09** — Nenhuma solução
  - Dado uma grade de entrada aceita e sem solução, tanto no caso evidente quanto no que só a busca revela
  - Quando se pede para contar
  - Então a resposta é "nenhuma"
- **CA-002-10** — Uma solução
  - Dado uma grade de entrada com exatamente uma solução, inclusive uma grade já completa e sem repetição
  - Quando se pede para contar
  - Então a resposta é "uma"
- **CA-002-11** — Exatamente duas soluções
  - Dado uma grade de entrada com exatamente duas soluções
  - Quando se pede para contar
  - Então a resposta é "duas ou mais"
- **CA-002-12** — Corte em 2
  - Dado uma grade de entrada com muito mais de duas soluções, como a grade vazia
  - Quando se pede para contar
  - Então a resposta é "duas ou mais", a mesma do caso de exatamente duas, e nunca um número maior
- **CA-002-13** — Resolver e contar concordam
  - Dado qualquer grade de entrada aceita
  - Quando se pede para resolver e para contar
  - Então a resposta de resolver é "sem solução" se, e somente se, a contagem é "nenhuma"; e, se a contagem é "uma" ou "duas ou mais", a resposta é "resolvida"

### Entrada recusada

- **CA-002-14** — Grade malformada
  - Dado uma grade de entrada com quantidade de linhas diferente de 9, linha com quantidade de células diferente de 9, ou célula cujo conteúdo não é vazio nem inteiro de 1 a 9
  - Quando se pede para resolver ou para contar
  - Então o pedido é recusado com o motivo "grade malformada", sem solução nem contagem
- **CA-002-15** — Grade em conflito
  - Dado uma grade de entrada bem formada, parcial ou completa, com valor repetido em uma linha, coluna ou bloco
  - Quando se pede para resolver ou para contar
  - Então o pedido é recusado com o motivo "grade em conflito", distinto de "sem solução" e de "nenhuma"
- **CA-002-16** — Precedência entre motivos de recusa
  - Dado uma grade de entrada que é malformada e também repete valor numa unidade
  - Quando se pede para resolver ou para contar
  - Então vale somente o motivo "grade malformada"

### Pureza e determinismo

- **CA-002-17** — A grade de entrada não é alterada
  - Dado qualquer grade de entrada, aceita ou recusada
  - Quando se pede para resolver ou para contar
  - Então a grade de entrada continua idêntica ao que era antes do pedido
- **CA-002-18** — Mesma grade, mesma resposta
  - Dado duas grades de entrada com o mesmo conteúdo
  - Quando se pede a mesma operação para cada uma, em momentos diferentes e depois de pedidos anteriores quaisquer
  - Então as respostas são idênticas, inclusive a grade devolvida célula a célula quando há várias soluções
- **CA-002-19** — Resposta independente do ambiente
  - Dado um conjunto fixo de grades de referência com as respostas registradas
  - Quando os pedidos são repetidos com outra data, outra hora, outra fonte de sorte do ambiente ou outro aparelho
  - Então cada resposta é igual à registrada, sem precisar de rede

### Esforço

- **CA-002-20** — O esforço é informado e é determinístico
  - Dado uma grade de entrada aceita
  - Quando se pede para resolver ou para contar
  - Então a resposta vem com o esforço gasto (inteiro maior ou igual a zero), e repetir o mesmo pedido informa o mesmo número
- **CA-002-21** — Teto de esforço nas grades de referência
  - Dado o conjunto fixo de grades de referência, com ao menos: vazia; completa; puzzle de solução única com 17 pistas; puzzle de solução única reconhecidamente custoso para busca exaustiva; grade com exatamente duas soluções; grade sem solução evidente; e grade sem solução que só a busca revela
  - Quando se pede para resolver e para contar cada uma
  - Então toda resposta é conclusiva e o esforço não passa do teto registrado para aquela grade e operação

## Acessibilidade e UX

n/a: a spec não tem interface nem texto visível ao jogador; os motivos de recusa e as respostas entre aspas são nomes de resultado, não mensagens de tela.

## Fora de escopo

- Solver lógico por técnicas, candidatos explicados e classificação de dificuldade: spec 003.
- Gerador de puzzles, seed, versão do gerador e sorteio de qualquer tipo, inclusive o preenchimento sorteado de uma grade completa e a escolha da ordem em que os valores são tentados: spec 003 (ver decisão do Diretor 2).
- Execução em segundo plano sem travar a tela, cancelamento e orçamentos de tamanho e de tempo real da geração: spec 003, junto do gerador.
- Contar o número total de soluções acima de 2, ou listar todas.
- Verificar jogadas do jogador contra a solução, revelar valores e **dicas**: dicas são pós-MVP; vitória é da spec 004.
- Qualquer tela, mensagem ou botão de "resolver" para o jogador.
- Trocar o puzzle fixo usado hoje pela interface: spec 003.

## Decisões do autor

Detalhes com padrão sensato, registrados aqui; o Diretor pode revertê-los na clarificação.

1. Grade em conflito é recusada, e não respondida como "sem solução" (CA-002-15), para quem pede distinguir entrada errada de puzzle impossível; segue o critério da spec 001 (CA-001-23).
2. Os motivos e a precedência seguem a spec 001 (CA-001-22, 23 e 25). O motivo se chama "grade em conflito" porque aqui os valores podem não ser pistas.
3. Não há número mínimo de pistas: grade com poucas pistas é aceita e respondida normalmente.
4. A resposta é sempre conclusiva: não há "desisti" por limite de tempo ou de esforço (ver decisão do Diretor 3).
5. Os tetos do CA-002-21 são fixados a partir da primeira medição, com folga definida no plano; aumentar um teto depois exige justificativa registrada.
6. Não há critério por tempo de relógio, que varia entre máquinas; o controle de desempenho desta spec é o esforço.
7. Tamanho previsto: cerca de 5 tarefas; não há necessidade de dividir a spec.

## Decisões do Diretor

Tomadas em 28/11/2026. Não há perguntas em aberto.

1. **Várias soluções: "resolver" devolve sempre a mesma para a mesma grade, sem prometer qual.** As grades de referência registram o resultado, e mudá-lo é uma alteração deliberada.
   - Motivo: o jogo só aceita puzzle de solução única, então qual das várias sai não chega ao jogador; a forma de buscar fica livre.
   - Custo de desfazer: baixo agora, pois ninguém grava essa solução; médio se algo salvo vier a depender dela.
2. **O preenchimento sorteado de uma grade completa fica inteiro na 003.** A 002 não recebe sorte nem ordem de tentativa.
   - Motivo: a 002 fica menor e sem sorteio, e o contrato nasce junto de quem o usa. A 003 talvez precise reabrir o solver para reaproveitar a busca.
   - Custo de desfazer: baixo; acrescentar a opção na 003 não muda nenhum comportamento desta spec.
3. **A 002 mede o esforço e fixa um teto por grade de referência e operação, conferido a cada alteração; a resposta é sempre conclusiva.**
   - Motivo: pioras são percebidas cedo, sem depender de máquina, e a 003 reaproveita a medida no teto de geração.
   - Limite: os tetos saem da primeira medição; pegam pioras posteriores, mas não provam que a primeira versão é rápida. Os números medidos são julgados no plano e na revisão.
   - Custo de desfazer: baixo para deixar de medir; uma melhoria na busca pode exigir recalibrar os tetos.
