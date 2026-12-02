# ADR 0009: Publicação de homologação no GitHub Pages

- **Status:** Aceito (29/11/2026, pelo Diretor); [emendado em 01/12/2026](#emenda-de-01122026-deploy-aceito-fora-do-environment)
- **Data:** 29/11/2026 (revisado no mesmo dia, após a [consulta 01](../../specs/006-homologacao/consulta-01.md) e as decisões do Diretor)
- **Autor:** agente `arquiteto`
- **Complementa:** [ADR 0006](0006-plataforma-versionamento-ci.md) (plataforma). Não o substitui.

## Contexto

A [spec 006](../../specs/006-homologacao/spec.md) exige que uma tag de pré-versão assinada publique a versão em endereço próprio, que cada versão fique no ar até ser retirada, que nada fique acessível em recusa ou falha (como estado final, resposta 16) e que o endereço principal e os dados dele não mudem. A candidata preferida do Diretor é a branch órfã `gh-pages` com uma subpasta por versão.

### Decisões do Diretor (29/11/2026) que este ADR incorpora

1. O deploy sai **só da `main`**. A execução da tag verifica, monta e atesta; um workflow da `main`, disparado automaticamente, reverifica a assinatura e o atestado e publica, conferindo o atestado de cada arquivo do armazenamento. Sem deploy key nem credencial nova. O aceite de 22/11/2026 (`verify-tag.sh` e `release.yml` vêm do commit da tag) fica **revogado para a publicação**. *[Emenda de 01/12/2026](#emenda-de-01122026-deploy-aceito-fora-do-environment): vale para o pipeline do projeto; não garante que só a `main` publica.*
2. Domínio **`sudoku.axmbo.dev`**: a raiz é reservada ao endereço principal e as versões ficam em `/hml/<tag>/`. Definido antes da primeira tag.
3. CA-006-11 vale como estado final.
4. CSP em `<meta>`, sem `frame-ancestors`: risco aceito. A #10 fecha só quando o E2E que acusa violação de CSP estiver na `main`.
5. Travas para os agentes em `.claude/settings.json`, como parte da spec 006.

### Fatos apurados (29/11/2026)

| # | Fato | Fonte |
|---|---|---|
| 1 | Commit enviado por workflow com `GITHUB_TOKEN` não dispara build do Pages por branch | doc "Configuring a publishing source" |
| 2 | Eventos causados pelo `GITHUB_TOKEN` não criam execuções, salvo `workflow_dispatch`, `repository_dispatch` e alguns de `pull_request` | doc "GITHUB_TOKEN" |
| 3 | `workflow_run` só dispara se o workflow estiver na branch padrão; roda com `GITHUB_REF` e `GITHUB_SHA` da branch padrão; dispara qualquer que seja a conclusão; pode ter token de escrita; encadeia no máximo três níveis | doc "Events that trigger workflows" |
| 4 | A regra de branch de um environment é comparada com o `GITHUB_REF` da execução | doc "Deployments and environments" |
| 5 | Nas execuções de `release` disparadas por tag, o campo de branch da execução traz o nome da tag | observado neste repositório (execuções de 22 e 23/11/2026) |
| 6 | O deploy por workflow exige `pages: write` e `id-token: write`; a doc da action diz que o deploy deve mirar o environment `github-pages`, admite outro nome (não recomendado) e, com a fonte GitHub Actions, trata a proteção do environment como recomendada, não obrigatória. **Que o deploy seja recusado fora do environment não está documentado** | README de `actions/deploy-pages`; API "Create a GitHub Pages deployment" (parâmetros `environment` e `oidc_token`, sem regra de validação). **Respondido em 01/12/2026:** aceito fora do environment ([emenda](#emenda-de-01122026-deploy-aceito-fora-do-environment)) |
| 7 | `permissions` de um workflow pode acrescentar acesso ao `GITHUB_TOKEN`; só PR de fork é rebaixado. Um workflow de qualquer branch enviada pode escrever na `gh-pages` | doc "Workflow syntax" (inferência registrada na consulta 01, F2) |
| 8 | O artefato do Pages não pode conter link simbólico nem físico | README de `actions/upload-pages-artifact` |
| 9 | `gh attestation verify` tem `--signer-workflow`, `--source-ref`, `--source-digest`, `--deny-self-hosted-runners` e `--limit` (padrão 30) | manual do `gh` |
| 10 | `actions/attest` aceita até 1.024 sujeitos e pede `id-token` e `attestations` em escrita | README de `actions/attest` |
| 11 | Baixar artefato de outra execução exige token com `actions: read` | README de `actions/download-artifact` |
| 12 | A API REST limita o `GITHUB_TOKEN` a 1.000 requisições por hora por repositório | doc "Rate limits for the REST API" (via busca) |
| 13 | `run-name` aceita os contextos `github` e `inputs`; `queue: max` guarda até 100 execuções pendentes (o padrão é 1) e não combina com `cancel-in-progress: true` | doc "Workflow syntax" |
| 14 | Reexecução só até 30 dias, no mesmo commit e ref; logs e artefatos expiram em no máximo 90 dias | docs "Re-run workflows" e "Actions settings" |
| 15 | Domínio próprio: adicionar nas configurações antes do DNS; subdomínio com `CNAME` para `<usuário>.github.io`; sem curinga no DNS; com workflow próprio o arquivo `CNAME` é ignorado; propagação de até 24 h | doc "Managing a custom domain" |
| 16 | A verificação do domínio (registro `TXT`) cobre os subdomínios imediatos e o registro deve ser mantido | doc "Verifying your custom domain" |
| 17 | Havendo registros CAA, um deles precisa ser `letsencrypt.org`; o HTTPS pode levar até uma hora | doc "Troubleshooting custom domains" |
| 18 | Origem é protocolo, host e porta; o caminho não conta. Service worker controla o caminho do script e abaixo dele | MDN |
| 19 | O Pages registra o IP de quem visita | doc "What is GitHub Pages" |
| 20 | Limites: site de 1 GB; 100 GB/mês de banda (flexível); deploy expira em 10 min | doc "GitHub Pages limits" |
| 21 | `cache-control: max-age=600` em resposta 200 de um site do Pages; o 404 veio sem `cache-control` | observação em `pages.github.com` (29/11/2026 15:08 BRT); **valor não documentado** |
| 22 | Regra `deny` de Bash casa o texto do comando e não é fronteira de segurança | doc do Claude Code, "Configure permissions" |

## Opções consideradas

### Hospedagem

| Opção | Atende | Prós | Contras | Custo |
|---|---|---|---|---|
| **A. Pages publicando da branch `gh-pages`** | Não atende CA-006-01 com `GITHUB_TOKEN` (fato 1) | simples | contorno exige credencial nova ou permissão não confirmada; o push precede o deploy; a branch inteira é servida | zero |
| **B. `gh-pages` como armazenamento e deploy por Actions** | Atende, com as condições abaixo | mantém a candidata; sem credencial nova; a branch não é servida diretamente | cada deploy envia o site inteiro; sequência de deploy e reversão é código nosso | zero |
| **C. Sem branch: remontar de tags ou anexos** | Parcial | nenhum estado em branch | artefatos expiram (contra CA-006-21) | zero |
| **D. Host externo com origem por publicação** | A conferir | isolamento por deploy | conta e token de terceiro; retenção e exclusão de deploys podem contrariar CA-006-21 e 22; contradiz o ADR 0006 | plano gratuito com limites; termos não avaliados |
| **E. Segundo repositório** | Não melhora (julgado pela origem; para a proveniência, ver a [emenda](#emenda-de-01122026-deploy-aceito-fora-do-environment)) | separa o site de projeto | com domínio herdado, mesma origem; exige credencial entre repositórios | zero |

### Quem faz o deploy

| Opção | Garantia | Custo | Situação |
|---|---|---|---|
| **4a. A execução da tag publica** | nenhuma contra um workflow alterado no commit da tag | menor | descartada pelo Diretor |
| **4b. Só a `main` publica** | a verificação roda em código da `main`; o environment aceita só a `main`, mas só barra o job que o referencia (fato 6): **não garante que só a `main` publica** | duas execuções por publicação; mais tarefas | **escolhida** |

### Gatilho do workflow da `main`

| Gatilho | Prós | Contras |
|---|---|---|
| **`workflow_run` (concluída) sobre `release`** | automático (CA-006-01); a execução da tag não ganha permissão alguma; sempre usa o arquivo e o ref da `main` (fatos 3 e 4); dispara também em falha, o que dá um só lugar de resultado | casa pelo **nome** do workflow, que qualquer branch pode imitar; o conteúdo da execução de origem é não confiável |
| `repository_dispatch` ou `workflow_dispatch` enviado pela execução da tag | parâmetros explícitos | exige permissão de escrita (`contents` ou `actions`) numa execução cujo código vem do commit da tag; se ela falhar antes de enviar, não há resultado |
| Disparo manual do Diretor | mais simples | contraria CA-006-01 |

## Decisão

Adotar a **opção B** com a **4b** e `workflow_run`.

1. **Armazenamento:** branch órfã `gh-pages`, com `ledger.json` (não servido) e `site/` (servido): `site/hml/state.sha256` (resumo do registro) e uma pasta `site/hml/<tag>/` por versão no ar. Fonte do Pages: **GitHub Actions**. A branch é criada **só** pela operação manual `iniciar`; depois disso, branch ou registro ausente **falha fechada**. `iniciar` recusa se já houver no ar um estado diferente do registro vazio.
2. **Endereço:** `https://sudoku.axmbo.dev/hml/<tag>/`. A raiz fica reservada ao endereço principal; a homologação só escreve em `site/hml/`.
3. **Quem publica:** `release.yml` (tag `v*`) verifica, monta, mede e atesta, sem escrita no repositório nem no Pages. `pages.yml`, na `main`, é o **dono único** do deploy no pipeline do projeto (o GitHub não o impõe, ver a emenda): disparado por `workflow_run` na publicação e por `workflow_dispatch` em `iniciar`, `retirar` e `restaurar`. Trata a execução de origem como aviso: confere o caminho do workflow, o evento e o repositório, reverifica a tag (script e lista de chaves da `main`), exige o commit igual ao da execução e os jobs obrigatórios com sucesso. Não instala dependências, não usa cache e não executa nada do artefato nem do commit da tag.
4. **Antes de todo deploy**, falhando fechado:
   - integridade do armazenamento contra o registro, só com arquivos regulares e sem nada fora de `hml/`;
   - **atestado de cada arquivo que vai ao ar**: assinante `release.yml`, `source-ref` igual à tag, `source-digest` igual ao commit do registro, e esse commit alcançável da `main`. Só os arquivos que a própria retirada remove ficam fora, para que uma versão com problema possa sempre ser retirada;
   - **estado no ar igual ao do armazenamento** (`state.sha256`), com espera pela janela de cache antes de acusar divergência. `restaurar` é a única operação que pula essa comparação.
5. **Ponto de confirmação:** montar o próximo site em pasta de trabalho, fazer o deploy, conferir no ar (estado, versão afetada, raiz e demais versões) e só então enviar o armazenamento. Falha ou cancelamento depois do início do deploy: um job de reversão reimplanta o armazenamento como está na branch e diz qual estado ficou. Se ele falhar, o resultado é "estado no ar não confirmado". Uma só fila para todas as operações (`concurrency` no workflow, `queue: max`).
6. **Retirada concluída** só depois de a URL responder 404 e de passar a janela de cache lida antes da remoção (600 s na falta). A confirmação do armazenamento vem **antes** dessa espera: cancelar a espera não reverte a retirada, e o resultado diz que ela foi aplicada e ainda não concluída.
7. **CSP (#10):** manter a CSP em `<meta>`. Cabeçalhos próprios no Pages: não confirmado; `frame-ancestors` fica sem efeito (risco aceito pelo Diretor). O código atual não usa estilo inline. **Hoje não existe teste que acuse violação de CSP**: a spec 006 cria esse E2E, e a #10 só fecha com ele na `main`.
8. **Travas dos agentes:** regras `deny` em `.claude/settings.json` para push de tag, `--tags`, push na `gh-pages`, `gh pr merge`, escrita por `gh api` (sem barrar a leitura), `gh workflow run`, `gh run rerun` e `gh release`. São **contornáveis** (fato 22): reduzem erro e injeção, não impedem.

## Emenda de 01/12/2026: deploy aceito fora do environment

O ADR segue aceito. Base: [consulta 02](../../specs/006-homologacao/consulta-02.md) e [notas](../../specs/006-homologacao/notas.md).

**Fato 6 respondido pela prova P1** ([execução](https://github.com/axmbo/sudoku-pwa/actions/runs/46664581688), push só numa branch descartável): o deploy foi **aceito** sem environment e com um environment de outro nome, criado na hora e sem regras; só o job com `github-pages` foi recusado. A página publicada passou a responder na raiz e `hml/state.sha256` deu 404. A consulta não achou barreira documentada neste repositório. A decisão do Diretor 1 e a opção 4b **não garantem que só a `main` publica**: valem para o pipeline do projeto.

**Decisão do Diretor:** publicar a homologação agora, aceitando o risco de um deploy por fora do pipeline (troca o site inteiro, sem PR, e a branch pode ser apagada depois), e fazer a barreira C (alternativa C da consulta) antes do endereço principal. Motivo: não há jogador nem endereço principal, e quem publica hoje é quem já tem a credencial do Diretor (inferência: os apps ainda não foram listados). Condições:

- (a) aceite registrado neste ADR e na spec, em PR revisado, antes da primeira tag;
- (b) conferir a proveniência antes de cada avaliação;
- (c) navegador ou perfil separado para a homologação;
- (d) nenhum app com escrita em workflows (Renovate incluído) até a barreira, salvo novo aceite; manter ligada a aprovação de workflows disparados pelo agente Copilot e ler o workflow antes de aprovar (decisão do Diretor na revisão do PR #54).

**Limites.** A condição (b) confere, naquele instante, os arquivos da versão listados no registro: não detecta arquivo a mais, raiz trocada nem troca posterior. **Hipótese não testada:** um service worker plantado na raiz persistiria no navegador de quem visitou, mesmo com o site restaurado, e alcançaria o futuro endereço principal, na mesma origem.

A checagem do autor no disparo manual fica para a barreira C; a detecção agendada está por decidir.

## O que a decisão garante e o que não garante

| Ameaça | Situação |
|---|---|
| Workflow alterado no commit de uma tag fora da `main` publica | o pipeline recusa (reverificação e atestado). Deploy feito pelo próprio workflow alterado, sem o environment `github-pages`: **sem barreira** (inferência; a P1 testou push de branch) |
| Escrita direta na `gh-pages` por workflow de outra branch (fato 7) | detectada: arquivo sem atestado ou estado diferente do que está no ar. Não é impedida |
| Versão retirada reposta por escrita na `gh-pages` | detectada pela comparação com o estado no ar; `restaurar` a publicaria, por isso exige conferência do Diretor |
| Workflow de outra branch faz o próprio deploy | **sem barreira** (P1, 01/12/2026): publica qualquer conteúdo no lugar do site; vale também para app com escrita em conteúdo e workflows (inferência: a P1 só testou push de branch). Risco aceito para a homologação, com as condições da emenda |
| Quem tem a credencial do Diretor (os agentes a usam) | **sem garantia**: pode fazer merge na `main` (as travas são contornáveis), reexecutar uma execução, disparar `pages.yml` e, se o token administrar o repositório (não conferido), mudar environment e rulesets. Só uma credencial separada resolveria; não adotada |
| `main` sem ruleset | nenhuma das garantias acima se sustenta contra push direto |

## Consequências

**Positivas**
- Sem gasto, sem conta nem credencial nova.
- No pipeline do projeto, a assinatura em hardware passa a ser conferida por código revisado da `main`.
- Domínio próprio isola o jogo do site da conta (origem e CSP `'self'` deixam de ser compartilhadas).
- No pipeline do projeto, um só workflow publica (outro não é impedido, ver a emenda): não há workflow reutilizável, e código e YAML vêm do mesmo commit.

**Negativas e limites**
- Versões e endereço principal **compartilham a origem**: CA-006-15, 33 e 34 são cumpridos pelo código do jogo (que hoje não grava nada). Cookies gravados para `axmbo.dev` por outro subdomínio alcançariam o jogo, que não usa cookies. "Limpar dados do site" apaga os de todas as versões e os do endereço principal.
- Cada deploy depende de a atestação de todas as versões no ar continuar verificável. Se a API cair, o atestado for apagado, o limite de requisições estourar ou o histórico da `main` for reescrito, publicações e retiradas falham fechadas. Saída de emergência: o Diretor despublica o site nas configurações do Pages.
- Entre o deploy e a reversão, uma versão não confirmada fica acessível por alguns minutos (CA-006-11 como estado final).
- Reexecutar uma execução antiga (até 30 dias) republica versão retirada (CA-006-35) ou roda o `pages.yml` daquela data.
- O GitHub registra o IP dos visitantes (o jogo não coleta nada).
- Dependência maior do Pages, das actions de deploy e do atestado. Saída: o armazenamento é um diretório estático.

**Restrições para specs futuras**
- **Antes de haver dado de jogador**, decidir: a origem final do endereço principal (hoje `sudoku.axmbo.dev`; trocar depois perde os dados, princípio 8); o nome de armazenamento por caminho publicado (nunca apagar a origem inteira); a regra do service worker (o do endereço principal exclui `hml/` do controle e do fallback; nenhum `404.html` que abra o jogo); e **se uma versão com persistência pode ir para homologação na mesma origem do endereço principal**.
- Publicação principal: usa o mesmo workflow e a mesma fila, preserva `hml/` e define como o conteúdo da raiz é conferido. Até lá, qualquer arquivo na raiz do armazenamento é recusado.
- **Condição do endereço principal: barreira C** (emenda de 01/12/2026), em spec própria. O site passa a um segundo repositório, e a deploy key com escrita nele vira *secret* do environment `github-pages` deste, restrito à `main`: o secret só chega a job que referencia o environment e passa as regras dele (consulta 02, F4). Impede que workflow de outra branch, app instalado só neste repositório ou erro em branch de trabalho publiquem direto no site; **não protege da credencial do Diretor**, que alcança os dois. Sem mover o armazenamento junto, a `gh-pages` segue gravável por workflow de outra branch (a consulta 02 recomenda movê-la; decide-se na spec da barreira). Revoga em parte a decisão do Diretor 1 (credencial nova). Provas a refazer: **P1 contra ela**, P5, P6 e o tempo da P2. A spec também trata o risco do service worker plantado antes.

## Pontos não confirmados

Persistência de um service worker plantado na raiz e o alcance dele sobre o endereço principal (não testado); apps com escrita no repositório (resolvido em 01/12/2026: um único, o Codex, suspenso pelo Diretor; deploy keys: nenhuma; [runbook](../runbooks/homologacao.md#antes-da-primeira-tag)); `max-age` do Pages e limpeza do CDN a cada deploy; deploy substituir o site inteiro de forma atômica; `workflow_run` disparar de novo em reexecução (a doc só exclui isso para o tipo `requested`); `source-ref` e `source-digest` com tag anotada; permissão mínima para verificar atestado no workflow; maior valor aceito em `--limit` e requisições por verificação; retenção dos atestados; regra padrão do environment `github-pages`; cabeçalhos próprios no Pages; se o token dos agentes (escopo `repo`, entre outros) muda environment e rulesets.

## Fontes (consultadas em 29/11/2026)

- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
- https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages
- https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/troubleshooting-custom-domains-and-github-pages
- https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
- https://docs.github.com/en/actions/concepts/security/github_token
- https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository
- https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations
- https://docs.github.com/en/rest/pages/pages#create-a-github-pages-deployment
- https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
- https://cli.github.com/manual/gh_attestation_verify
- https://github.com/actions/deploy-pages
- https://github.com/actions/upload-pages-artifact
- https://github.com/actions/download-artifact
- https://github.com/actions/attest
- https://code.claude.com/docs/en/permissions
- https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- https://developers.google.com/search/docs/crawling-indexing/block-indexing
- https://developers.cloudflare.com/pages/configuration/preview-deployments/
- https://developers.cloudflare.com/pages/platform/limits/
