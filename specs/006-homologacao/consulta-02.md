# Consulta 02 — deploy do Pages aceito fora do environment

> Spec: `006` · Gatilho: julgamento (risco à segurança; decisão difícil de reverter; revisão de ADR aceito) · Aberta em 01/12/2026 · Skill `consulta`

## Dossiê (Orquestrador)

1. **Problema ou decisão:** a prova P1 mostrou que um workflow de qualquer branch enviada publica o site do Pages; decidir como tratar a garantia "só a `main` publica".
2. **Objetivo:** saber se há barreira praticável (ideal: sem gasto, conta ou credencial nova), quanto ela garante, e se a primeira homologação pode sair antes dela.
3. **Requisitos e restrições:** `spec.md` H2 e CA-006-04 a 11 e 14; ADR 0009 (decisão do Diretor 1: o deploy sai só da `main`; tabela "O que a decisão garante"; "Restrições para specs futuras"); ADR 0006; constituição, princípios 4 e 11; repositório público com um só colaborador (admin), cuja credencial os agentes usam; `PROCESSO.md` §1 (autorização P2: agentes enviam branch de trabalho).
4. **Referências:** `docs/adr/0009-homologacao-no-github-pages.md`; `specs/006-homologacao/consulta-01.md` (F2, H1, H4); `specs/006-homologacao/plan.md`; `docs/runbooks/homologacao.md` ("Antes da primeira tag", "Prova P1", "Retirar", "Restaurar", "Conferir a proveniência"); `.github/workflows/pages.yml` e `release.yml`; `scripts/ci/pages-apply.mjs`; `.claude/settings.json` (`permissions.deny`).
5. **Fatos e evidências (01/12/2026):**
   - Execução <https://github.com/axmbo/sudoku-pwa/actions/runs/46664581688>, push só na branch `spike/p1-deploy` (commit `a90f7dc`, já apagada), três jobs com `pages: write` e `id-token: write`, cada um com artefato próprio, usando `actions/deploy-pages` v5.0.1: (a) sem `environment` **publicou**; (b) `environment: p1-outro` (criado na hora, sem regras) **publicou**; (c) `environment: github-pages` foi recusado ("Branch \"spike/p1-deploy\" is not allowed to deploy to github-pages due to environment protection rules").
   - Depois da prova, a raiz respondia 200 com a página do job (b) e `hml/state.sha256` respondia 404; `restaurar` devolveu o site (execução 46665297356, que terminou em falha só pela conferência da raiz: "respondia 200 e agora responde 404").
   - Fonte do Pages: GitHub Actions; domínio `sudoku.axmbo.dev` verificado, HTTPS imposto. Environment `github-pages`: só a branch `main`, sem revisor, sem bypass de admin.
   - Rulesets ativos: `main` (sem exclusão nem force push, histórico linear, PR com 0 aprovações, check `analyze`, sem bypass); `tags-v` (criar, mudar, apagar só admin); `gh-pages` (sem exclusão nem force push). Permissão padrão dos workflows: leitura. O login do `gh` tem `repo`, `read:org`, `notifications`, `gist`.
   - Nenhuma versão publicada; nenhum endereço principal em uso; nenhum jogador.
   - A primeira execução de `iniciar` falhou com "raiz mudou: hash diferente do observado" e a segunda passou.
6. **Tentativas e resultados:** nenhuma correção tentada.
7. **Alternativas consideradas:** A. aceitar o risco, emendar o ADR 0009 e condicionar o endereço principal a uma barreira. B. buscar barreira no GitHub (configuração do repositório, rulesets, políticas de Actions, outra fonte do Pages). C. mover o site para um segundo repositório em que ninguém trabalhe por branches (opção E do ADR, a reavaliar). D. outro host (opção D do ADR). E. separar a credencial dos agentes (token de escopo menor).
8. **Perguntas ao Consultor:**
   1. A documentação do GitHub oferece alguma forma de recusar deploy do Pages vindo de job sem o environment `github-pages` (ou de outra branch)? Cite a fonte; diga o que for não documentado.
   2. Para cada alternativa (e outras que veja): o que passa a ser garantido, contra quem, a que custo, e o que muda em spec, ADR, código e runbook. Em especial, uma credencial de agentes sem a permissão que permite alterar `.github/workflows/` fecharia o caminho, também com envio por SSH?
   3. Além do Diretor e dos agentes, quem ou o que poderia disparar esse deploy neste repositório público (PR de fork, Dependabot, Renovate, agente Copilot, action de terceiro comprometida)?
   4. A homologação pode ser publicada antes de qualquer mudança? Quais provas seguintes (P2 a P6) continuam válidas, e o que deve ser condição para o endereço principal?
   5. Há detecção barata (por exemplo, conferência agendada do `state.sha256` e da raiz, ou dos deployments) que valha como mitigação, e o que ela não detecta?
9. **Posição preliminar do Orquestrador:** A agora (a homologação não tem jogador e quem publica é quem já tem a credencial, risco que o ADR declara), com a barreira como condição do endereço principal e uma conferência de detecção; sem opinião firme sobre B a E.

## Parecer (Consultor, gravado pelo Orquestrador)

1. **Problema analisado:** se existe barreira documentada que recuse o deploy do Pages feito por um job sem o environment `github-pages` (ou de outra branch), quanto vale cada alternativa e se a homologação pode sair antes dessa barreira. **Resposta à pergunta 1: não existe.** A documentação só oferece proteção pelo environment, e essa proteção vale apenas para o job que o referencia. Transparência: li o arquivo da consulta inteiro de uma vez, inclusive o item 9. A análise abaixo foi conferida nos fontes antes de compará-la com a posição preliminar.
2. **Fatos identificados:**
   - F1 (fato) A doc de workflow próprio do Pages diz que o job precisa de "a minimum of `pages: write` and `id-token: write`" e que "An `environment` must be established to enforce branch/deployment protection rules". Não diz que um deploy fora do environment é recusado. Fonte: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
   - F2 (fato) A doc de fonte de publicação só *recomenda* "a deployment protection rule so that only the default branch can deploy to this environment". Na publicação por branch, o site "will always be deployed with a GitHub Actions workflow run". Fonte: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
   - F3 (fato) `POST /pages/deployments` exige só a permissão Pages (escrita). Mudar a fonte do site (`PUT /pages`) exige Pages e também Administration, que o `GITHUB_TOKEN` não tem. Fonte: https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens
   - F4 (fato) "Secrets stored in an environment are only available to workflow jobs that reference the environment", e só depois de passarem as regras configuradas. Um environment inexistente referenciado num workflow é criado sem regras. Fontes: https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments e https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
   - F5 (fato) Push rulesets, que incluem "Restrict file paths", valem para "a private or internal repository". Este repositório é público. Fontes: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets e .../available-rules-for-rulesets
   - F6 (fato) O escopo `workflow` "Grants the ability to add and update GitHub Actions workflow files", com uma exceção: arquivo idêntico a um que já existe em outra branch. Fonte: https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps
   - F7 (fato) O remoto é SSH (`.git/config:18`). O token do `gh` não tem `workflow` (dossiê, item 5). Inferência: o push da `spike/p1-deploy` passou pela chave SSH do Diretor, que não tem escopos.
   - F8 (fato) Em PR de fork, as permissões de escrita viram leitura. Execuções do Dependabot recebem token só de leitura e nenhum secret. Fontes: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax e https://docs.github.com/en/code-security/dependabot/troubleshooting-dependabot/troubleshooting-dependabot-on-github-actions
   - F9 (fato) Os workflows disparados por push do agente Copilot esperam aprovação humana por padrão. Desde 13/03/2026, o admin pode dispensar essa aprovação. Fonte: https://github.blog/changelog/2026-03-13-optionally-skip-approval-for-copilot-coding-agent-actions-workflows/
   - F10 (fato) Em repositório público, o workflow agendado é desligado após 60 dias sem atividade. Fonte: https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows
   - F11 (fato) Hoje só os jobs `deploy` e `rollback` do `pages.yml` têm `pages: write`, e os dois usam `environment: github-pages` (`pages.yml:162-165` e `203-206`). O `attest` do `release.yml` tem `id-token` e `attestations` (`release.yml:114-115`). O Renovate ainda não está configurado (`docs/estado.md:33`).
   - F12 (fato) A deploy key dá acesso a um único repositório. A chave SSH do usuário tem as mesmas permissões dele. Fonte: https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys
3. **Hipóteses (verificar na M-028, etapa 2):**
   - Ha. Deploy sem environment não deixa registro na API de deployments nem evento `deployment_status`. Ver na página de deployments a execução 46664581688.
   - Hb. O `workflow_dispatch` enviado com `GITHUB_TOKEN` chega com `github.actor` igual a `github-actions[bot]`. Testar numa branch descartável.
   - Hc. Com fonte "branch", o Pages ainda aceita deploy de artefato vindo de qualquer workflow. F2 sugere que sim.
   - Hd. Push de arquivo de workflow por SSH não é barrado por escopo. Hoje a base é F7 mais relatos de comunidade; não há doc.
   - He. Apps e deploy keys com escrita no repositório. Listar com `gh api` (só leitura).
   - Hf. Um service worker plantado continua ativo quando a atualização recebe 404. É leitura da especificação, não foi testado.
4. **Alternativas (pergunta 2):**
   - **A. Aceitar e emendar.** Não acrescenta garantia nenhuma. Custo zero no código; muda o ADR 0009 (tabela e "Pontos não confirmados"), a H2 e o CA-006-04 (exceção explícita na spec) e o runbook (P1).
   - **B. Barreira no próprio repositório.** Nenhuma é documentada:
     - o environment só pega o job que o cita (F1, F4);
     - não há push ruleset em repositório público (F5); torná-lo privado tem custo;
     - a lista de actions permitidas vale para o repositório inteiro, e a API pode ser chamada sem a action (F3);
     - trocar para a fonte "branch" depende da Hc.
     Endurecimentos baratos, que não fecham o caminho: (i) `check-request.mjs` recusar o disparo manual cujo autor não seja o dono (Hb). Isso fecha a cadeia em que um workflow de branch escreve na `gh-pages` e depois dispara `restaurar` sem a conferência do Diretor; (ii) incluir `write-all` e `pages:` na conferência estática das branches (pergunta 5).
   - **C. Segundo repositório para o site.** É a única opção com barreira **documentada** e sem gasto: a credencial de escrita no repositório do site fica como *secret do environment* `github-pages`, restrito à `main` (F4, F12, P1c). Garante a publicação contra workflow de outra branch, contra apps instalados só neste repositório (Renovate, Copilot) e contra erro dos agentes nas branches de trabalho. **Não** protege da credencial SSH ou `repo` do Diretor, que alcança os dois repositórios. Custo: credencial nova (deploy key), o que revoga parte da decisão 1 do Diretor, além de domínio, `pages.yml`, `pages-apply.mjs`, runbook e provas. O armazenamento deve ir junto, para fechar também a escrita na `gh-pages`. A nota "Não melhora" do ADR na opção E tratava de origem, não de proveniência: precisa ser reavaliada.
   - **D. Outro host.** Mesma barreira de C (token como secret do environment), com conta de terceiro e conflito com o ADR 0006. Não vejo vantagem sobre C.
   - **E. Credencial separada para os agentes.** Resposta direta à pergunta 2: **não fecha o caminho com envio por SSH.**
     - Um token sem `workflow` só barra quem envia por HTTPS com ele (F6). O remoto é SSH, e a chave SSH não tem escopos (F7, Hd).
     - Enquanto os agentes rodarem no mesmo usuário do sistema, alcançam o ssh-agent e o `hosts.yml` do `gh`. As regras `deny` são contornáveis (ADR 0009, fato 22).
     - O ruleset também não distingue token da mesma conta. Fechar de verdade exige identidade própria (conta de máquina ou GitHub App) **e** agentes isolados da credencial do Diretor.
     - Sem mudar arquivo de workflow, uma branch hoje não publica (F11). Isso vale enquanto nenhum job sem environment ganhar `pages: write`.
5. **Riscos (pergunta 3, por vetor):**
   - Diretor e agentes (chave SSH): podem publicar já.
   - Renovate (app com escrita em conteúdo e workflows) ou app comprometido: publicaria por branch. Hoje não está instalado.
   - Agente Copilot: só se a aprovação for dispensada (F9).
   - PR de fork e Dependabot: token só de leitura, sem `pages`/`id-token` (F8; `id-token` incluído por inferência).
   - Fork que imite o nome `release` cai no `workflow_run` e é tratado pelo `check-request.mjs` (ADR 0009, decisão 3).
   - Action ou `npm` comprometidos no `release.yml`: não publicam, mas geram atestado "legítimo" de um build adulterado. É limite do atestado, não desta consulta.
   - Em A, B e E: o deploy por fora troca o site inteiro, inclusive a raiz (fato da P1), sem PR e com a branch apagável depois. Pode plantar um service worker na raiz que persiste no navegador de quem visitou (Hf). Isso alcançaria o futuro endereço principal na mesma origem.
   - Em C: credencial nova a guardar e retrabalho na 006b.
6. **Recomendação:**
   - **Pergunta 4:** sim, a homologação pode sair antes, se o Diretor aceitar. A exposição já existe desde o `iniciar` e não cresce com as tags: o que muda é o valor do alvo.
   - Condições para sair antes:
     - (a) aceite explícito do Diretor, registrado no ADR e na spec;
     - (b) rodar "Conferir a proveniência" antes de cada avaliação;
     - (c) nenhum app com escrita em workflows (Renovate) antes da barreira, salvo novo aceite;
     - (d) navegador ou perfil separado para a homologação.
   - P2 a P6 continuam válidas em A, B e E. Em C, refazer P5, P6 e o tempo da P2. P3 e P4 ficam valendo. A P1 é refeita contra a barreira escolhida.
   - **Condição para o endereço principal:** barreira documentada, isto é, C (ou D), mais nova P1.
   - **Pergunta 5:** um agendamento na `main` que compare o `state.sha256` no ar com a `gh-pages`, a raiz e caminhos-canário (`/sw.js`, `/index.html`, `/404.html`), e que procure nas branches workflows com `pages:`, `id-token` ou `write-all`, ajuda como mitigação. Não detecta:
     - arquivo extra em caminho desconhecido;
     - deploy desfeito entre duas rodadas;
     - service worker já instalado;
     - desligamento por um admin ou pela inatividade (F10);
     - atraso do cron.
     A raiz instável (o "raiz mudou") gera falso alarme.
   - Ajuste de runbook: na restauração pós-incidente, "200 e agora 404" na raiz é o esperado (execução 46665297356).
   - **Concordo** com A agora, com barreira e detecção como condições. **Divirjo** em quatro pontos:
     1. A não é decisão do Orquestrador. É revisão de ADR aceito, e a própria P1 do runbook manda levar ao Diretor.
     2. O risco não se resume a "quem já tem a credencial": inclui apps futuros e deploy sem PR nem rastro na branch.
     3. B e E não entregam barreira; a recomendada é C.
     4. O endurecimento (i) da alternativa B e o service worker devem entrar já.
7. **Grau de confiança:** alto na ausência de barreira documentada e no mecanismo do secret de environment (F1 a F5, F4 e a P1c). Médio em E (Hd sem doc) e nos limites da detecção. Médio na recomendação de C, que depende do custo de retrabalho, não medido.
8. **Intervenção do Diretor:** sim. Há revisão de ADR aceito, mudança de spec e CA, aceite de risco de segurança, credencial nova (C ou E), revogação parcial da decisão 1 e a regra de parada da P1.

Leituras fora do dossiê: `.git/config` (remoto); grep em `.github/workflows/*` (permissões de `ci`, `codeql`, `mutation` e `release`); grep em `docs/estado.md` e no ADR 0006 (Renovate); `specs/_templates/consulta.md` (formato).

## Esclarecimento (no máximo uma rodada)

Não houve.

## Decisão (Orquestrador)

- **Decisão:** escalou ao Diretor, que escolheu em 01/12/2026 **publicar a homologação agora (A)** e fazer a barreira **C** antes do endereço principal. Condições: (a) aceite registrado no ADR 0009 e na spec (exceção no CA-006-04), em PR revisado, antes da primeira tag; (b) conferir a proveniência antes de cada avaliação; (c) navegador ou perfil separado para a homologação; (d) nenhum app com escrita em workflows (Renovate incluído) até a barreira, salvo novo aceite. A P1 é refeita contra a barreira.
- **Motivo:** sem jogador nem endereço principal; quem publica hoje é quem já tem a credencial do Diretor.
- **Complemento (Diretor, 01/12/2026, revisão do PR #54):** a condição (d) passa a incluir manter ligada a aprovação de workflows disparados pelo agente Copilot e ler o workflow antes de aprovar.
- **Contrariado em parte:** a checagem do autor no disparo manual (alternativa B, i) fica para a C, não para já: com a publicação direta aberta, quem a contornaria publica sem precisar dela (posição apresentada ao Diretor antes da escolha). A detecção agendada também fica por decidir.
- **Hipótese Ha:** conferida por consulta em 01/12/2026: o job sem environment não aparece em `deployments`; os outros dois aparecem.
- **Registro:** `notas.md`, ADR 0009, `spec.md`, runbook, `estado.md`.
