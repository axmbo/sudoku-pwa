# Backlog

Priorizado de cima para baixo; um item = uma spec = um ciclo. Os critérios aqui são de alto nível; os CA com ID nascem na `spec.md`. Domínio puro primeiro, UI depois.

| # | Item | Critérios de alto nível | Spec | Estado |
|---|---|---|---|---|
| B-01 | Tabuleiro e validação de conflitos | representar grade 9×9 com pistas; colocar/apagar valor; detectar conflitos em linha, coluna e bloco; pista imutável | 001 | mergeada |
| B-02 | Solver | resolver por backtracking; contar soluções com corte em 2; devolver grade válida | 002 | mergeada |
| B-11 | Publicação de homologação (antes da B-03) | tag assinada publica uma versão em URL de homologação (pode ser sub-URL), idealmente temporária e própria da versão; publicar nunca afeta a URL principal; verificação da assinatura, build, Lighthouse e atestado de proveniência (`PROCESSO.md` §7); CSP ([#10](https://github.com/axmbo/sudoku-pwa/issues/10)) e hospedagem decididas no plano, que também resolve o "deploy no Pages" do §7 frente à decisão 20 (M-006) | 006a, 006b ([#40](https://github.com/axmbo/sudoku-pwa/issues/40)) | — |
| B-03 | Gerador com seed e dificuldade | mesma seed + versão ⇒ mesmo puzzle; solução única; nível pela técnica mais difícil exigida | 003 | — |
| B-04 | Estado de jogo | anotações; desfazer/refazer; detectar vitória; serialização versionada | 004 | mergeada |
| B-05 | Grade acessível (primeira UI) | jogar só por teclado e com leitor de tela; conflito sem depender de cor; toque ≥ 44 px | 005a ([#19](https://github.com/axmbo/sudoku-pwa/issues/19)), 005b ([#20](https://github.com/axmbo/sudoku-pwa/issues/20)) | mergeada |
| B-06 | Persistência local | retomar o jogo ao reabrir; schema versionado com migração (o jogo gravado da 004 é a v1; o timer entra na v2, com migração v1→v2); sobreviver à atualização do SW; teto de tamanho do dado lido antes do `deserializeGame` (revisão r1 da 004, R1-05) | — | — |
| B-07 | Timer e estatísticas | timer com pausa automática (no jogo gravado, `schemaVersion` 2: ver plano da 004); estatísticas por nível (jogos, vitórias, melhor tempo, sequência) | — | — |
| B-08 | Desafio diário | um desafio por nível por dia, igual em todos os dispositivos na mesma data local; histórico por dia e nível | — | — |
| B-09 | PWA: instalação, offline e atualização | instalável; funciona offline após a 1ª visita; atualização pede recarga sem perder jogo | — | — |
| B-10 | Novo jogo e seleção de nível | escolher nível; geração no Worker sem travar a UI; tempo dentro do orçamento | — | — |
| B-12 | Ajuda "Como jogar?" | tela curta com as regras do Sudoku e os controles por teclado, toque e leitor de tela; alcançável a partir da tela do jogo, acessível e disponível offline | — ([#47](https://github.com/axmbo/sudoku-pwa/issues/47)) | — |
| — | **Pós-MVP:** exportar/importar estatísticas (JSON) | backup manual contra limpeza de dados do navegador (ADR 0004); importação validada por schema | — | pós-MVP |
| — | **Pós-MVP:** dicas | dica indica a técnica e a célula, sem revelar direto | — | pós-MVP |
