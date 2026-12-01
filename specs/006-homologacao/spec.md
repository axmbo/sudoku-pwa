# Spec 006 — Publicação de homologação

- **Status:** aprovada
- **Issue:** #40
- **Autor:** `produto-ux` · **Aprovação do Diretor:** 29/11/2026; limite de H2 e exceção do CA-006-04 em 01/12/2026
- **Item do backlog:** B-11 · spec enxuta (decisão 21 de [estado](../../docs/estado.md))

## Problema e motivação

O Diretor ainda não tem como abrir uma versão parcial do jogo num celular real para avaliá-la antes de seguir com o produto. A versão de homologação precisa sair somente de uma tag assinada por ele, ser verificável e nunca afetar o endereço principal. Ela também permite fazer em aparelho real verificações ainda pendentes, como o roteiro com leitor de tela.

## Termos

- **Endereço principal:** o endereço reservado ao jogo oficial, tenha ele conteúdo ou não.
- **Endereço de homologação:** o endereço próprio de uma versão parcial, onde ela é avaliada. Nunca é o endereço principal.
- **Nome de versão:** o nome da tag, que identifica a versão.
- **Nome de pré-versão:** nome de versão com número seguido de hífen e marca de pré-versão (exemplo: `v0.1.0-rc.1`). `v0.1.0` não é nome de pré-versão.
- **Tag válida:** tag com nome de pré-versão, assinada com uma chave da lista permitida vigente na linha principal do projeto, cujo nome confere com o assinado e que marca um conteúdo pertencente à linha principal.
- **Versão publicada:** versão que já ficou disponível em homologação, esteja no ar ou retirada.
- **Versão retirada:** versão publicada que o Diretor mandou tirar do ar.

## Histórias

- **H1.** Como Diretor, quero que uma tag assinada por mim publique a versão em homologação, para avaliá-la em aparelho real sem passos manuais.
- **H2.** Como Diretor, quero que nada seja publicado quando algo não confere, para confiar que o que avalio é o que assinei e que o endereço principal está protegido.
  - Limite (Diretor, 01/12/2026): os critérios desta spec valem para o processo de publicação do projeto. Uma publicação feita por fora dele não é impedida e é risco aceito para a homologação, nas condições da [emenda do ADR 0009](../../docs/adr/0009-homologacao-no-github-pages.md#emenda-de-01122026-deploy-aceito-fora-do-environment). Ela pode trocar o site inteiro, inclusive o endereço principal, e assim desmentir também o que prometem os CA-006-05 a 11, 14, 20 a 25 e 27.
- **H3.** Como pessoa que abre o endereço de homologação (por toque, teclado ou leitor de tela), quero jogar a versão marcada e saber qual é ela, para avaliá-la como um jogador a usaria.
- **H4.** Como Diretor, quero manter as versões no ar até decidir retirá-las, para comparar e encerrar avaliações quando quiser.

## Critérios de aceite

### Publicação

- **CA-006-01** — Tag válida publica
  - Dado uma tag válida cujo nome nunca foi publicado
  - Quando o Diretor a envia ao repositório do projeto
  - Então a versão fica disponível no endereço de homologação dela, sem outra ação dele
- **CA-006-02** — Resultado informado ao Diretor
  - Dado o envio de uma tag de versão
  - Quando o processo de publicação termina
  - Então o Diretor consegue consultar a tag e o resultado: em caso de sucesso, o endereço da versão; em caso de recusa ou falha, a etapa, o motivo e a indicação de que nada novo foi publicado
- **CA-006-03** — Conteúdo igual ao da tag
  - Dado que a linha principal recebeu mudanças depois do conteúdo marcado pela tag
  - Quando a versão dessa tag é publicada
  - Então o endereço dela mostra o jogo do conteúdo marcado, sem as mudanças posteriores, acrescido apenas da identificação de homologação (CA-006-31)
- **CA-006-04** — Só tag publica
  - Dado um envio de trabalho sem tag de versão, inclusive a entrada de mudanças na linha principal
  - Quando o envio chega ao repositório
  - Então nenhuma versão é publicada nem alterada em homologação
  - Exceção (Diretor, 01/12/2026): o critério vale para o processo de publicação do projeto. Um envio de trabalho que traga a própria publicação, por fora desse processo, consegue mudar o site: risco aceito para a homologação (limite de H2)
- **CA-006-20** — Endereço próprio por versão
  - Dado uma ou mais versões publicadas
  - Quando uma versão com outro nome é publicada
  - Então a nova ganha um endereço diferente do de todas as outras, e cada anterior mantém o seu
- **CA-006-21** — No ar até a retirada
  - Dado uma versão no ar
  - Quando o tempo passa, há outras publicações, recusas ou falhas, ou a mesma tag é processada de novo, sem o Diretor mandar retirá-la
  - Então ela continua acessível no mesmo endereço, com o mesmo conteúdo

### Recusas e falhas

- **CA-006-05** — Tag sem assinatura
  - Dado uma tag de versão sem assinatura
  - Quando o Diretor ou outra pessoa a envia
  - Então ela é recusada, com o motivo, e nada é publicado
- **CA-006-06** — Chave fora da lista permitida
  - Dado uma tag assinada com chave que não está na lista permitida vigente na linha principal, ou a lista ausente ou vazia
  - Quando a tag é enviada
  - Então ela é recusada, com o motivo, e nada é publicado, mesmo que o conteúdo marcado traga uma lista que inclua a chave
- **CA-006-07** — Nome divergente
  - Dado uma tag assinada reapresentada com um nome diferente do que foi assinado
  - Quando ela é enviada
  - Então ela é recusada, com o motivo, e nada é publicado
- **CA-006-08** — Conteúdo fora da linha principal
  - Dado uma tag assinada que marca um conteúdo que não pertence à linha principal
  - Quando ela é enviada
  - Então ela é recusada, com o motivo, e nada é publicado
- **CA-006-27** — Nome que não é de pré-versão
  - Dado uma tag de versão assinada por chave permitida cujo nome não é de pré-versão (exemplo: `v0.1.0`)
  - Quando ela é enviada
  - Então nada é publicado em homologação, e o Diretor é informado de que o motivo é o nome
- **CA-006-25** — Nome publicado não muda de conteúdo
  - Dado um nome de versão já publicado, com a versão no ar ou retirada
  - Quando chega uma tag com esse nome marcando outro conteúdo
  - Então ela é recusada, com o motivo, nada novo é publicado, e a versão desse nome continua como estava (no ar sem mudança, ou retirada)
- **CA-006-26** — Repetir tentativa que falhou
  - Dado uma tag válida cuja publicação falhou e cujo nome nunca foi publicado
  - Quando a tentativa é repetida com o mesmo conteúdo e nada falha
  - Então a versão é publicada
- **CA-006-36** — Nome só fica preso ao publicar
  - Dado um nome de versão cuja publicação falhou e que nunca foi publicado
  - Quando a tag é refeita com o mesmo nome marcando outro conteúdo, é válida e nada falha
  - Então a versão é publicada com esse outro conteúdo
- **CA-006-09** — Montagem da versão falha
  - Dado uma tag válida cujo conteúdo não permite montar o jogo
  - Quando a publicação é tentada
  - Então nada é publicado e o Diretor é informado da falha
- **CA-006-10** — Atestado de proveniência falha
  - Dado uma tag válida para a qual não é possível emitir o atestado de proveniência
  - Quando a publicação é tentada
  - Então nada é publicado e o Diretor é informado da falha
- **CA-006-11** — Falha não deixa publicação parcial
  - Dado versões já publicadas, no ar ou retiradas, ou nenhuma
  - Quando uma nova publicação é recusada, falha ou é interrompida (a medição de qualidade não conta, CA-006-28)
  - Então nenhuma versão nova fica acessível, nem em parte, as que estavam no ar continuam como estavam e as retiradas continuam retiradas
  - Nota (Diretor, 29/11/2026): o critério se mede no estado final, depois de a falha ser tratada

### Retirada

- **CA-006-22** — Retirar uma versão
  - Dado uma versão no ar
  - Quando o Diretor manda retirá-la
  - Então o endereço dela deixa de abrir o jogo, inclusive num aparelho que já o tinha aberto e o carrega de novo, e o Diretor consegue consultar que a retirada foi concluída
- **CA-006-23** — Retirada não afeta as outras versões
  - Dado duas ou mais versões no ar
  - Quando o Diretor retira uma delas
  - Então as outras continuam acessíveis nos mesmos endereços, com o mesmo conteúdo
- **CA-006-24** — Retirada não concluída
  - Dado uma ordem de retirada que não pode ser concluída ou que cita uma versão que não está no ar
  - Quando o processo termina
  - Então o Diretor consegue consultar que a retirada não foi concluída e o motivo, e as outras versões continuam como estavam
- **CA-006-35** — Versão retirada pode voltar
  - Dado uma versão retirada
  - Quando o Diretor a publica de novo, com o mesmo nome e o mesmo conteúdo, e nada falha
  - Então ela volta a ficar no ar no mesmo endereço

### Confiança na versão publicada

- **CA-006-12** — Proveniência conferível
  - Dado uma versão publicada em homologação
  - Quando o Diretor confere o atestado de proveniência dos arquivos da versão
  - Então a conferência confirma que eles vieram deste projeto, do conteúdo marcado pela tag, e reprova um arquivo alterado
- **CA-006-13** — Resultado da medição de qualidade em celular
  - Dado uma tag válida
  - Quando a versão passa pelo processo de publicação até a medição de qualidade em celular prevista para tags (`PROCESSO.md` §7)
  - Então o Diretor consegue consultar, identificado pela tag, o resultado e se o orçamento foi atendido, ou "n/d" quando a medição não puder ser feita
- **CA-006-28** — Medição não bloqueia
  - Dado uma tag válida cuja medição fica abaixo do orçamento ou não pode ser feita
  - Quando a versão passa pelo processo e nada mais falha
  - Então ela é publicada

### Acesso, isolamento e privacidade

- **CA-006-29** — Abre sem identificação
  - Dado uma versão no ar
  - Quando qualquer pessoa que tenha o endereço o abre
  - Então o jogo abre sem identificação, cadastro ou senha
- **CA-006-30** — Pedido para não listar
  - Dado uma versão no ar
  - Quando um buscador visita o endereço dela
  - Então recebe o pedido para não listá-la
- **CA-006-14** — Endereço principal intacto
  - Dado o endereço principal em um estado qualquer, com ou sem conteúdo
  - Quando uma publicação de homologação termina com sucesso, é recusada ou falha, ou uma retirada é pedida
  - Então o conteúdo e a disponibilidade do endereço principal permanecem os mesmos
- **CA-006-15** — Dados do endereço principal intactos
  - Dado um aparelho que guarda dados do endereço principal, gravados pelo jogo ou colocados de propósito para a verificação
  - Quando a pessoa usa uma versão de homologação no mesmo navegador e essa versão grava ou apaga os próprios dados
  - Então os dados do endereço principal continuam iguais
- **CA-006-33** — Versão começa sem dados
  - Dado um aparelho que guarda dados de outra versão ou do endereço principal, gravados pelo jogo ou colocados de propósito para a verificação
  - Quando a pessoa abre uma versão pela primeira vez no mesmo navegador
  - Então ela abre como numa primeira visita e não usa aqueles dados
- **CA-006-34** — Dados das outras versões intactos
  - Dado um aparelho que guarda dados de uma versão, gravados pelo jogo ou colocados de propósito para a verificação
  - Quando a pessoa usa outra versão no mesmo navegador e esta grava ou apaga os próprios dados
  - Então os dados da primeira continuam iguais
- **CA-006-16** — Nenhum terceiro
  - Dado um endereço de homologação
  - Quando a pessoa abre e joga a versão
  - Então o jogo não pede nada a endereços de terceiros, não envia telemetria e não coleta dado pessoal

### Uso e identificação da versão

- **CA-006-31** — Identificação na tela
  - Dado uma versão no ar
  - Quando a pessoa abre o endereço dela
  - Então a tela mostra "Homologação" e o nome da versão, igual ao da tag, sem exigir ação
- **CA-006-32** — Identificação no leitor de tela
  - Dado uma versão no ar e um leitor de tela ativo em pt-BR
  - Quando a pessoa percorre a página
  - Então ela ouve "Homologação" e o nome da versão
- **CA-006-17** — Toque no celular de referência
  - Dado o Android de referência com conexão
  - Quando a pessoa abre o endereço de uma versão no ar
  - Então o jogo da versão carrega e pode ser jogado por toque
- **CA-006-18** — Teclado
  - Dado um endereço de homologação aberto num navegador
  - Quando a pessoa usa somente o teclado
  - Então ela chega à grade e aos controles e joga, com foco visível e sem ficar presa
- **CA-006-19** — Leitor de tela em pt-BR
  - Dado o Android de referência com o leitor de tela ativo em pt-BR
  - Quando a pessoa abre o endereço de homologação e navega pelo jogo
  - Então a grade, os controles e os anúncios são lidos em pt-BR como na versão marcada pela tag

## Acessibilidade e UX

- A publicação não pode retirar nada do que a versão marcada já oferece em teclado, leitor de tela, foco, toque e contraste (CA-006-17 a 19). Funções que a versão parcial ainda não tem não entram por esta spec.
- Teclado: nenhuma etapa entre abrir o endereço e jogar exige mouse ou toque. A identificação de homologação é só texto e não acrescenta parada na navegação por Tab.
- Leitor de tela: a página se apresenta em pt-BR; a identificação é alcançada pela navegação de leitura e não é anunciada de novo a cada jogada.
- Foco: a identificação não tira o foco do jogo nem cria armadilha de foco.
- Toque: a identificação não cobre a grade nem os controles, inclusive em tela de 320 px e com texto a 200%; se algum controle for acrescentado, tem alvo de no mínimo 44 × 44 px.
- Contraste: a identificação tem contraste mínimo de 4,5:1 e não depende de cor para ser entendida.

## Fora de escopo

- Publicar no endereço principal e promover uma versão homologada: spec futura, que também decide o destino das tags que não são de pré-versão.
- Instalação, uso sem rede e aviso de atualização: B-09. A versão de homologação não promete funcionar sem rede.
- Persistência do jogo: B-06. Continuidade de dados entre versões de homologação não é oferecida.
- Retirada automática, por prazo ou por quantidade de versões.
- Restrição de acesso ao endereço de homologação.
- Registro formal de aprovação ou reprovação da homologação: o Diretor avalia fora do produto.
- Proteção da linha principal e regra de quem pode criar tags de versão: pendência do Diretor já registrada em [estado](../../docs/estado.md).
- Dicas e demais itens pós-MVP.
- Decisões adiadas ao planejamento, sem escolha nesta spec:
  - hospedagem;
  - forma do endereço de homologação (inclusive sub-endereço);
  - como o Diretor manda retirar uma versão e onde consulta os resultados;
  - política de segurança de conteúdo ([#10](https://github.com/axmbo/sudoku-pwa/issues/10));
  - como conciliar o passo de publicação previsto em `PROCESSO.md` §7 com a decisão 20 (M-006).

## Respostas do Diretor (29/11/2026)

| # | Tema | Resposta | CA |
|---|---|---|---|
| 1 | Acesso | (a) quem tem o endereço, sem identificação; buscadores são solicitados a não listar | 29, 30 |
| 2 | Versão nova | (a) endereço próprio; anteriores continuam | 01, 20 |
| 3 | Duração | (a) até o Diretor mandar retirar; retirada, o endereço não abre o jogo | 21 a 24 |
| 4 | Mesmo nome | (a) publicada não muda; outro conteúdo é recusado; tentativa que falhou pode ser repetida | 25, 26 |
| 5 | Reconhecimento | (a) "Homologação" e nome da versão na tela, legíveis pelo leitor de tela | 31, 32 |
| 6 | Medição ruim ou impossível | (a) publica e informa o resultado ou "n/d" | 13, 28 |
| 7 | Tags que publicam | (b) só nome de pré-versão | 27 |
| 8 | Dados entre versões | (a) cada versão começa sem dados e não mexe nos das outras | 33, 34 |
| 13 | Volta de versão retirada | (a) pode voltar com o mesmo nome e conteúdo, no mesmo endereço | 35 |
| 14 | Nome após publicação que falhou | (a) nunca publicado, a tag pode ser refeita com o mesmo nome e outro conteúdo; o nome só fica preso ao publicar | 36 |
| 15 | Divisão da spec | (a) decide-se no planejamento, com as tarefas contadas pelo arquiteto | — |
| 16 | Falha depois de o site ir ao ar (planejamento) | o CA vale como estado final; aceita-se a janela até a reversão, e, se ela falhar, o resultado diz que o estado no ar não está confirmado | 11 |
| 17 | Publicação por fora do processo do projeto (01/12/2026) | publicar a homologação agora, com o risco aceito e condições; barreira antes do endereço principal; os CA valem para o processo do projeto | 04 (e limite de H2) |

A numeração segue a da conversa com o Diretor (9 a 12 são pendências fora da spec).

## Perguntas em aberto

Nenhuma.
