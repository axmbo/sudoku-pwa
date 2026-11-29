# Consulta 01 — Hospedagem e segurança da publicação de homologação

> Spec: `006` · Gatilho: G4 (ADR 0009 amplia dependência do Pages/Actions e toca o princípio 8) e julgamento (risco à segurança; decisão difícil de reverter) · Aberta em 29/11/2026 · Skill `consulta`

## Dossiê (Orquestrador)

1. **Problema ou decisão:** o ADR 0009 (`Proposto`) escolhe onde e como publicar versões de homologação por tag assinada; antes de levá-lo ao Diretor, falta uma segunda opinião.
2. **Objetivo:** publicar cada tag de pré-versão em endereço próprio, sem afetar o endereço principal nem os dados dele, sem publicar nada que não tenha passado pela verificação, sem fechar caminho para B-06 (persistência) e B-09 (PWA).
3. **Requisitos e restrições:** [spec 006](spec.md) (aprovada; CA não mudam), em especial CA-006-01, 04, 05 a 08, 11, 14, 15, 21, 22, 33, 34; `docs/constituicao.md`, princípios 4, 8 e 11; ADR 0006; `PROCESSO.md` §7; `docs/estado.md`, decisões 18, 20 e 21 e pendência 1 do Diretor. Gasto pago e conta em terceiro são decisão do Diretor.
4. **Referências:** [ADR 0009](../../docs/adr/0009-homologacao-no-github-pages.md); [plan.md](plan.md), "Decisões de desenho", "Estratégia de teste", "Pendências do Diretor antes da primeira tag", "Divisão da spec" e "Riscos"; [tasks.md](tasks.md) (a `eng-testes` está revisando a coluna de testes em paralelo); `.github/workflows/release.yml`, `.github/workflows/ci.yml` e `scripts/ci/`; issue #10 (CSP).
5. **Fatos e evidências:** tabela "Contexto" do ADR 0009, com as fontes ao fim dele (apurados pelo `arquiteto` em 29/11/2026; o `max-age=600` é só observado). Os pontos que ele não confirmou estão em "Pontos não confirmados".
6. **Tentativas e resultados:** nenhuma; nada foi implementado.
7. **Alternativas consideradas:** opções A a E do ADR 0009; para o item 4 da decisão, deploy na execução da tag (proposto) ou só a partir da `main`.
8. **Perguntas ao Consultor:**
   1. A opção B cumpre CA-006-01, 11, 14, 21 e 22? Há falha na sequência de montagem, deploy, ponto de confirmação, reversão e fila de concorrência que o plano não trata?
   2. A origem compartilhada (versões, endereço principal e site da conta) é aceitável nesta fase, dados CA-006-15, 33 e 34 e os princípios 4 e 8? Ou o domínio próprio do jogo deve ser decidido já? O que precisa estar decidido antes de existir dado de jogador?
   3. Item 4: o aceite de 22/11/2026 (`verify-tag.sh` e `release.yml` vêm do commit da tag) foi dado quando o pipeline não publicava. Com permissão de publicar, e com os agentes usando a credencial do Diretor, ele ainda se sustenta, ou o deploy deve sair só da `main`? Que garantia real cada alternativa dá, com e sem rulesets?
   4. CSP só em `<meta>`, sem `frame-ancestors`: o risco residual está bem avaliado? A issue #10 pode fechar?
   5. A divisão proposta (não dividir, 8 tarefas) se sustenta se a resposta à pergunta 3 mudar o desenho?
9. **Posição preliminar do Orquestrador:** opção B e origem compartilhada na homologação parecem adequadas enquanto o jogo não grava nada. No item 4, confiança baixa: sem preferência firmada.

## Parecer (Consultor, gravado pelo Orquestrador)

1. **Problema analisado:** se a opção B do ADR 0009 cumpre os CA de publicação, isolamento e retirada; se a origem compartilhada serve nesta fase; se o aceite de 22/11/2026 (workflow e verificação vindos do commit da tag) ainda vale agora que o pipeline publica; e se a divisão aguenta uma mudança no item 4 (perguntas 8.1 a 8.5).

2. **Fatos identificados:**
   - F1 (fato) Hoje o `release.yml` só tem `verify-tag`, sem permissão de escrita (`.github/workflows/release.yml:8-31`). O `verify-tag.sh`, que confere ancestralidade e assinatura, vem do commit da tag (`:31`). Só a lista de chaves vem da `main` (`:27`).
   - F2 (fato) A chave `permissions` pode "adicionar ou remover" acesso ao `GITHUB_TOKEN`, e só PR de fork é rebaixado para leitura (doc "Workflow syntax", seção `permissions`). Inferência: um workflow de qualquer branch enviada pode pedir `contents: write` e escrever na `gh-pages`.
   - F3 (fato) Um workflow reutilizável local (`./.github/...`) vem do mesmo commit do chamador (doc "Reuse workflows"). O `pages-apply.yml` virá do commit da tag; só os scripts que ele baixa vêm da `main` (plan.md:31).
   - F4 (fato) `queue: max` existe, guarda até 100 execuções pendentes e não combina com `cancel-in-progress: true` (doc "Workflow syntax"). O ADR está correto nesse ponto.
   - F5 (fato) Um site de projeto pode ter domínio próprio, que se sobrepõe ao herdado do site da conta. A doc não diz se o endereço antigo redireciona (doc "About custom domains"). Por isso o "mesma origem" da opção E (ADR 0009:37) só vale sem domínio próprio. A rejeição da E se mantém, porque exige credencial entre repositórios.
   - F6 (fato) `.claude/settings.json:5-28` não nega push de tag, `--tags`, push na `gh-pages`, `gh pr merge` nem `gh api` de escrita. A regra "tag nunca tem autorização permanente" existe só no processo.
   - F7 (fato) Não há listener de `securitypolicyviolation` em `e2e/` nem em `src/` (busca vazia). A frase "um E2E acusa violação de CSP" (ADR 0009:48; plan.md:51) descreve o que a T08 fará, não o que existe hoje.
   - F8 (fato) `parseLedger(null)` devolve registro vazio (plan.md:98), o `pages-apply` "cria a branch órfã se faltar" (plan.md:31) e cada deploy envia o site inteiro (ADR 0009:34).

3. **Hipóteses:**
   - H1 O deploy do Pages só é aceito em job do environment `github-pages`. Há indício em relatos de comunidade; a doc diz só que o environment "impõe" as regras. Se for falso, a regra de branch do environment não protege nada. Verificar nas provas com tag real.
   - H2 A concorrência do job chamador cobre os jobs do reutilizável, inclusive o `rollback`. Declarar o mesmo grupo dentro e fora pode cancelar a execução por "deadlock" (comportamento relatado, não confirmado). Verificar na T05.
   - H3 Ruleset não distingue o `GITHUB_TOKEN` do workflow legítimo do token de uma branch qualquer (o ator é o mesmo). A busca não resolveu.
   - H4 O token do `gh` usado pelos agentes tem direito de administração, isto é, pode mudar ruleset e environment. Verificar com `gh auth status` (Diretor, etapa 2).

4. **Alternativas (item 4):**
   - **4a, a tag publica (proposta):** mais simples, 8 tarefas. Não há garantia real contra quem tem a credencial do Diretor: uma tag `v*` em commit fora da `main` traz um workflow que pula a verificação. A chave de hardware não protege, porque quem a confere é o próprio código da tag. Com ruleset de tags, nada muda para os agentes, que passam pelo bypass do Diretor.
   - **4b, deploy só a partir da `main`:** um `workflow_run` ou disparo manual roda o código da `main`, e o environment aceita só a `main`. A assinatura em hardware passa a ser conferida por código revisado, e um ataque exige mudar a `main` ou as configurações. Sem ruleset na `main` não há garantia nenhuma. Com ruleset na `main` sem bypass e 0 aprovações, um `gh pr merge` com a credencial do Diretor ainda passa (F6). Custo: cerca de 1 tarefa a mais e duas execuções por publicação.
   - **Lacuna comum, não tratada no plano:** pela F2, um push de branch qualquer pode reescrever a `gh-pages`. Como registro e arquivos mudam juntos, a conferência de hash contra o registro não detecta, e o próximo deploy legítimo publica o conteúdo alterado. A 4b só entrega o que o ADR 0009:52 promete com uma de duas medidas:
     - o deploy confere o atestado de cada arquivo do armazenamento (assinante `release.yml`, `source-ref` da tag, commit do registro alcançável da `main`);
     - só jobs do environment escrevem na `gh-pages` (deploy key como segredo do environment, mais ruleset; é credencial nova, decisão do Diretor).
   - **Garantia contra a credencial compartilhada:** só uma credencial separada daria isso (token dos agentes sem administração, ou bypass por chave que só o Diretor tem). Ambas são credencial nova.

5. **Riscos:**
   - R1 (8.1, CA-21) Se a branch for apagada ou o registro sumir, o armazenamento vira vazio (F8) e o próximo deploy tira do ar todas as versões, sem erro. Correção: criar a branch só num bootstrap explícito; depois disso, falta de branch ou de registro falha fechada; antes do deploy, comparar com o estado no ar (um resumo do registro servido no site).
   - R2 (8.1, CA-11) Entre o deploy e a reversão, a versão nova fica acessível por alguns minutos. O CA só se cumpre se for lido como estado final. O plano deve declarar essa leitura. Nenhuma opção cumpre a leitura ao pé da letra, porque são dois recursos sem atomicidade entre eles.
   - R3 (8.1, CA-14, 21, 23) A conferência da URL olha só a versão nova. Conferir também a raiz e as versões no ar custa pouco e pega deploy não atômico (premissa listada no ADR 0009:74).
   - R4 (8.1) Há descompasso entre o YAML, que vem da tag, e os scripts, que vêm da `main`. Reexecutar uma tag antiga (CA-35, até 30 dias) chamaria scripts de interface nova. Chamar `<repo>/.github/workflows/pages-apply.yml@main` alinha os dois. Isso não é controle de segurança (F3).
   - R5 (8.1) Link simbólico no armazenamento: `assertIntegrity` deve aceitar só arquivo regular, porque o empacotamento do Pages pode seguir o link (não confirmado).
   - R6 (8.2) A origem `www.axmbo.dev` é a mesma do site da conta. Script ou service worker de lá lê ou controla o jogo (o ADR já registra). Além disso, a CSP `'self'` passa a liberar qualquer arquivo do site da conta, e "limpar dados do site" no aparelho do testador apaga também os dados do endereço principal (inferência).
   - R7 (8.2, CA-21) Pôr domínio próprio no repositório depois muda o endereço de toda versão já publicada (F5; redirecionamento não documentado).

6. **Recomendação:**
   - **8.1:** sim, a opção B, com R1 a R3 incorporados ao plano. O R1 eu trato como bloqueante.
   - **8.2:** a origem compartilhada é aceitável enquanto o jogo não grava nada. Mas o domínio do repositório deve ser decidido **antes da primeira tag**, e não só antes de haver dado de jogador: pelo R7, decidir depois quebra o "mesmo endereço" do CA-21. Um subdomínio próprio custa um registro DNS (domínio verificado, contra tomada), isola o jogo do site da conta e não isola as versões entre si.
   - **Antes de haver dado de jogador:** fixar a origem final do endereço principal, o nome de armazenamento por caminho (já no ADR), a regra do service worker e se uma versão com persistência pode ir para homologação na mesma origem do endereço principal.
   - **8.3:** o aceite de 22/11 não vale para o novo cenário. O impacto mudou de "check verde falso" para "conteúdo arbitrário na origem do site da conta". Prefiro a 4b, com o armazenamento conferido por atestado. Se o Diretor ficar com a 4a, que aceite por escrito que a chave de hardware não protege a publicação. Em qualquer caso, negar no `settings.json` push de tag, `--tags`, push na `gh-pages`, `gh pr merge` e `gh api` de escrita. É barato, reduz erro e injeção, mas é contornável.
   - **8.4:** o risco de enquadramento está bem avaliado como baixo (não há conta nem ação sensível). Proteção contra enquadramento por script não compensa. A #10 só pode fechar quando o listener de CSP existir no E2E do PR (F7) e o Diretor aceitar o risco. Hoje, não.
   - **8.5:** com a 4a, não dividir se sustenta. Com a 4b e a conferência, são de 9 a 10 tarefas. Nesse caso, dividir pela linha de permissão, e não por publicar e retirar:
     - 006a, sem nada com escrita: T01 a T04, biblioteca de conferência e E2E;
     - 006b: workflows, retirada, deploy pela `main` e runbook.

     Assim nenhuma parte publica sem ter retirada.
   - **Frente à posição preliminar:** concordo com a opção B e com a origem compartilhada enquanto não há dados, com ressalva quanto ao momento da decisão do domínio. Divirjo no item 4: tenho posição firmada, a de que o aceite não se sustenta.

7. **Grau de confiança:** médio. Alto em F2, F3, F8 e R1, conferidos no plano e na doc. Médio na 4b, porque H1 e H4 decidem quanto valem o environment e o ruleset. Baixo em R5 e no "deadlock" da H2.

8. **Intervenção do Diretor:** sim. Cabem a ele:
   - reconfirmar ou revogar o aceite de 22/11 (8.3);
   - aceitar a leitura do CA-11 como estado final (R2);
   - decidir o domínio antes da primeira tag (8.2);
   - aprovar uma credencial nova, se a escolha for deploy key;
   - decidir o fechamento da #10.

Leituras fora do dossiê:
- `.claude/settings.json`;
- `index.html`;
- `docs/runbooks/assinatura.md#L126-142`;
- busca por `securitypolicyviolation`, `style=` e `Content-Security-Policy` em `e2e/` e `src/`, e `docs/process/revisoes/passo-5-r1.md:14` (via busca);
- docs públicas do GitHub: workflow syntax, reuse workflows, custom workflows do Pages, publishing source, custom domains, GITHUB_TOKEN;
- buscas genéricas sobre bypass de ruleset para o GitHub Actions e sobre o environment exigido pelo deploy-pages.

## Esclarecimento (no máximo uma rodada)

Não houve.

## Decisão (Orquestrador)

- **Decisão:** escalou ao Diretor (parecer com "intervenção do Diretor: sim"), que em 29/11/2026 seguiu o consultor nos itens 8.1 a 8.4; a divisão da spec (8.5) foi decidida no mesmo dia: dividir pela linha de permissão, como no parecer. Conferidos no repositório pelo Orquestrador em 29/11/2026: F1, F6 e F7; e que não há ruleset nem proteção na `main`.
- **Motivo:** n/d.
- **Registro:** [notas.md](notas.md) (linhas de 29/11); linha `consulta-01` em `docs/process/metrics.csv`; decisões levadas à revisão 2 do [plano](plan.md) e ao [ADR 0009](../../docs/adr/0009-homologacao-no-github-pages.md) (aceito em 29/11/2026).
