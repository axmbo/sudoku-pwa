# Runbook: homologação

Publica, retira e confere versões em `https://sudoku.axmbo.dev/hml/<tag>/`. A raiz do domínio fica reservada ao endereço principal. Decisões no [ADR 0009](../adr/0009-homologacao-no-github-pages.md); critérios na [spec 006](../../specs/006-homologacao/spec.md); assinatura em [assinatura.md](assinatura.md).

**Situação em 01/12/2026:** executados os passos 1 a 9 de [Antes da primeira tag](#antes-da-primeira-tag) (`iniciar` passou na 2ª execução), a [prova P1](#prova-p1-só-a-main-publica), **reprovada**, e um `restaurar`. Nenhuma tag enviada e nenhuma versão publicada; publicar, retirar, conferir a proveniência, despublicar e o roteiro ainda não foram executados. O que está como "não confirmado" só se confirma nas [provas](#roteiro-e-provas).

**Guardrail:** os passos com chave privada (criar tag assinada) são do Diretor, no terminal dele, um por vez, só avançando após a verificação. Nenhum agente os executa. Enviar e apagar tag também é do Diretor.

Os comandos rodam na raiz do repositório. Os que usam `$TAG` e `$BASE` pedem, no mesmo terminal:

```bash
TAG=v0.0.0-prova.1            # a tag da vez
BASE=https://sudoku.axmbo.dev
```

## Como funciona

| Operação | Como se pede | Título da execução do workflow `homologação` |
|---|---|---|
| publicar | enviar uma tag de pré-versão assinada | `homologação <tag>` |
| iniciar | disparo manual, sem versão | `homologação: iniciar` |
| retirar | disparo manual, com a versão | `homologação: retirar <tag>` |
| restaurar | disparo manual, sem versão | `homologação: restaurar` |

- A tag dispara o `release.yml` (verificação, build, medição e atestado; nada publica). Quando ele termina, com qualquer resultado, o [`pages.yml`](../../.github/workflows/pages.yml) da `main` confere tudo de novo e publica.
- Todas as operações usam a mesma fila (uma por vez). O workflow aceita até 100 execuções em espera, sem garantia de ordem; acima disso, o excedente é cancelado.
- As execuções aparecem sob a `main`: identifique-as pelo título.
- O armazenamento é a branch `gh-pages` (`ledger.json`, o registro, e `site/`). Nunca a edite à mão.
- Não há operação "republicar": veja [Repetir ou publicar de novo](#repetir-ou-publicar-de-novo).

## Antes da primeira tag

Depois do merge na `main` da parte que publica (006b). Um passo por vez.

### Domínio

Nesta ordem (documentação do GitHub consultada em 29/11/2026; fontes no ADR 0009).

1. Conta → Settings → Pages → "Add a domain": `axmbo.dev`, se ainda não verificado. Crie o registro `TXT` `_github-pages-challenge-<usuário>.axmbo.dev` com o valor mostrado e clique em "Verify". **Mantenha** o registro. Ele cobre `sudoku.axmbo.dev`.
   Verificação: `dig +short TXT _github-pages-challenge-<usuário>.axmbo.dev` mostra o valor, e o domínio aparece como verificado.
2. Repositório → Settings → Pages → Source: **GitHub Actions**.
3. Mesma tela → Custom domain: `sudoku.axmbo.dev` → Save. Faça **antes** do DNS.
4. No provedor de DNS: `CNAME` de `sudoku` para `axmbo.github.io` (sem o nome do repositório). Nenhum registro curinga. Se o domínio tiver registro CAA, inclua `letsencrypt.org`.
   Verificação (pode levar até 24 h): `dig +short sudoku.axmbo.dev` mostra `axmbo.github.io.`.
5. Espere o certificado e ligue **"Enforce HTTPS"** (pode levar uma hora ou mais). Não há arquivo `CNAME` no repositório.

### Repositório

6. Settings → Environments → `github-pages` (crie se não existir): "Selected branches and tags" só com a branch `main`, sem regra de tag, e **sem** revisor obrigatório (com revisor, a tag não publicaria sozinha, CA-006-01). A regra padrão do environment não está confirmada: confira o que a tela mostra.
7. Settings → Rules → Rulesets:
   - `main`: sem push direto nem force push. Confira os filtros do `ci.yml` ([#9](https://github.com/axmbo/sudoku-pwa/issues/9)): check obrigatório pulado por filtro tende a ficar pendente.
   - tags `v*`: criar, mover e apagar só com o seu bypass.
   - `gh-pages`: bloqueie exclusão e force push. **Não** restrinja update: a regra não distingue branches e pode barrar o próprio workflow.
8. `gh auth status`: confira os direitos do token que os agentes usam. Os agentes usam a sua credencial; ruleset com bypass de admin não os barra de fato (risco declarado no ADR 0009).

### Armazenamento e primeira prova

9. [Inicie o armazenamento](#iniciar).
10. [Prova P1](#prova-p1-só-a-main-publica): feita em 01/12/2026 e reprovada; o Diretor aceitou o risco. Não envie tag antes do merge na `main` do PR da emenda ao ADR 0009 e do PR do registro do passo 11 (o passo 11 foi feito em 01/12/2026), e cumpra as [condições](#condições-da-homologação).
11. Confira quem mais pode escrever no repositório (repita ao instalar um app ou criar uma chave). Caminhos pela documentação do GitHub consultada em 01/12/2026; apps e Copilot foram conferidos nas telas em 01/12/2026 (abaixo), e o resto das telas segue não confirmado.
    - Apps: repositório → Settings → "Integrations" → **GitHub Apps** → "Configure" (abre a configuração da conta; [documentação](https://docs.github.com/en/apps/using-github-apps/reviewing-and-modifying-installed-github-apps)). Em cada app com acesso a este repositório, leia "Permissions". Com escrita em workflows, não envie tag sem retirar o acesso ou sem novo aceite (condição d); com escrita só em conteúdo, leve ao Diretor antes. **Feito em 01/12/2026:** um único app, o "ChatGPT Codex Connector" (OpenAI), com escrita em actions, código, issues, pull requests e workflows e acesso só a este repositório; o Diretor o **suspendeu** (a tela mostra "Suspended"; a lista de apps do repositório não trazia outro). Reativar exige novo aceite (condição d).
    - Deploy keys: repositório → Settings → **Deploy keys** ([documentação](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)). Não havia nenhuma em 01/12/2026; se houver chave com escrita, leve ao Diretor antes. Como a tela mostra a permissão: não confirmado. Conferido de novo pela API em 01/12/2026: nenhuma.
    - Copilot: repositório → Settings → "Code, planning, and automation" → **Copilot** → **cloud agent** → "Policies": **"Require approval for workflow runs"** deve estar ligada ([documentação](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/configuring-agent-settings)). Se a tela não aparecer, anote: não confirmado. **Conferido em 01/12/2026**; o caminho que a tela mostra é Settings → Copilot → **Cloud** (`/settings/copilot/coding_agent`), e é ele que vale: "Require approval for workflow runs" **ligada** e "Require approval for workflows on automation pull requests" ligada. A conta não tem licença do Copilot, então o Diretor não atribui tarefas ao agente.
12. Envie **uma tag por vez** (`git push origin refs/tags/<tag>`), nunca `--tags`: há uma tag local de teste, `v0.0.0-assinatura-teste`.

## Iniciar

Uma vez só, com a branch `gh-pages` ainda inexistente. Actions → `homologação` → "Run workflow" na `main`, `operacao: iniciar`, `version` vazia. Ou:

```bash
gh workflow run pages.yml --ref main -f operacao=iniciar
```

Esperado: resumo "Resultado: armazenamento iniciado.". Verificação:

```bash
curl -sS -w '\n%{http_code}\n' https://sudoku.axmbo.dev/hml/state.sha256   # 64 caracteres hexadecimais e 200
git ls-remote origin refs/heads/gh-pages                                   # uma linha
```

- Falha com `storage-exists`: a branch já existe; não há o que iniciar.
- Falha com `url-check-failed` e detalhe "raiz mudou": observada em 01/12/2026 na [1ª execução](https://github.com/axmbo/sudoku-pwa/actions/runs/46662863713) ("hash diferente do observado"); a [2ª](https://github.com/axmbo/sudoku-pwa/actions/runs/46663555196) passou. Causa provável, **hipótese não confirmada**: a página 404 do GitHub muda entre "domínio sem site" e "site sem o arquivo". Confira que `state.sha256` responde 200 e dispare `iniciar` mais uma vez. Se falhar de novo, pare e leve o resumo ao agente.

## Condições da homologação

O GitHub aceita deploy feito por fora do pipeline ([prova P1](#prova-p1-só-a-main-publica)). O risco está aceito até existir a barreira, sob estas condições ([ADR 0009, emenda](../adr/0009-homologacao-no-github-pages.md#emenda-de-01122026-deploy-aceito-fora-do-environment)):

- (a) aceite registrado no ADR e na spec, em PR revisado e mergeado antes da primeira tag;
- (b) antes de **cada** avaliação, [confira a proveniência](#conferir-a-proveniência); se reprovar, não avalie e, não sendo causa passageira (API ou rede), siga [Deploy por fora](#deploy-por-fora). A conferência vale para aquele instante e para os arquivos da versão no registro: não detecta arquivo a mais, raiz trocada nem troca posterior;
- (c) abra a homologação só em navegador ou perfil separado, no computador e no celular (um service worker plantado poderia persistir: hipótese não testada);
- (d) nenhum app com escrita em workflows (Renovate incluído) até a barreira, salvo novo aceite; mantenha ligada a aprovação de workflows disparados pelo agente Copilot e leia o workflow (`.github/workflows/`) antes de clicar em "Approve and run workflows" ([passo 11](#antes-da-primeira-tag)).

## Publicar

O nome precisa ser de pré-versão (`vX.Y.Z-marca`) e marcar um commit da `main` posterior à entrega da 006b (antes dela não há artefato, e a publicação é recusada). Um nome publicado fica preso àquele commit para sempre, mesmo depois de retirado.

Passo 1 (Diretor, chave de hardware):

```bash
git fetch origin
ssh-add ~/.ssh/id_ed25519_sk_tag
git -c user.signingkey=$HOME/.ssh/id_ed25519_sk_tag.pub tag -s "$TAG" -m "homologação $TAG" refs/remotes/origin/main
```

Passo 2, verificação antes de enviar (só dados públicos):

```bash
signers="$(mktemp)"
git show refs/remotes/origin/main:.github/allowed_signers_tags > "$signers"
bash scripts/ci/verify-tag.sh "$TAG" "$signers" refs/remotes/origin/main; echo "código $?"
```

Esperado: `Good "git" signature ... ED25519-SK` e `código 0`. Se falhar, `git tag -d "$TAG"` e não envie.

Passo 3:

```bash
git push origin "refs/tags/$TAG"
```

Nada mais a fazer: acompanhe em [Consultar](#consultar). Antes de avaliar, cumpra as [condições](#condições-da-homologação).

## Consultar

```bash
gh run list --workflow=release.yml --limit 5
gh run list --workflow=pages.yml --limit 10    # título e conclusão
```

O resultado está no **resumo** da execução, na página dela em Actions (navegador, inclusive no celular). Fica disponível por até 90 dias; o estado permanente é o registro:

```bash
git fetch origin
git show refs/remotes/origin/gh-pages:ledger.json |
  node -e 'for (const v of JSON.parse(require("node:fs").readFileSync(0)).versions) console.log(v.state, v.name, v.commit)'
```

| O resumo diz | O que significa |
|---|---|
| versão publicada (com endereço) | publicada; a medição aparece no resumo (atende, não atende ou "n/d") e não bloqueia |
| a versão já estava no ar; nada mudou | repetição sem efeito |
| armazenamento iniciado / site restaurado / retirada concluída | operação concluída |
| a retirada foi aplicada, mas não foi concluída | ver [Retirar](#retirada-não-concluída) |
| pedido recusado ou falha, com "Nada novo foi publicado" | o que estava no ar não mudou; veja etapa, motivo e detalhe |
| "Estado no ar não confirmado" | confira o site antes de qualquer outra operação; se preciso, [restaure](#restaurar) |

Execução que não terminou em sucesso fica vermelha. Em disparo manual, o passo que baixa a medição no job `report` deve aparecer com erro, porque não há execução de origem; ele é tolerado (a aparência na tela não está confirmada).

## Retirar

Actions → `homologação` → "Run workflow" na `main`, `operacao: retirar`, `version` com o nome exato (funciona no navegador do celular). Ou:

```bash
gh workflow run pages.yml --ref main -f operacao=retirar -f version="$TAG"
```

A execução só termina depois da janela de cache (cerca de 10 min), e a fila fica ocupada até lá. Esperado: "Resultado: retirada concluída.". Verificação:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' "$BASE/hml/$TAG/"   # 404
```

A retirada não impede nova publicação: [reexecutar qualquer job da `release`](#repetir-ou-publicar-de-novo) dessa tag pode devolver a versão ao ar.

### Retirada não concluída

**Numa execução `homologação: retirar <tag>`, qualquer recusa ou falha significa que a retirada não foi concluída**, mesmo que o resumo diga só "pedido recusado" ou "falha" seguido de "Nada novo foi publicado". Só "retirada concluída" encerra o pedido.

- "pedido recusado" (`not-online`, `version-required`, `not-main`): confira o nome, a branch do disparo e o registro.
- "falha" com "Nada novo foi publicado": o registro não mudou e a versão continua no ar (ou voltou a ele, pela reversão). Confira o registro, corrija a causa e peça de novo.
- "a retirada foi aplicada, mas não foi concluída": o registro já a marca como retirada, então um novo `retirar` seria recusado. Espere mais 10 min e rode o `curl` acima. Se continuar 200, [restaure](#restaurar) e confira outra vez.
- "Estado no ar não confirmado": confira o endereço e o registro antes de agir.

## Repetir ou publicar de novo

Vale para tentativa que falhou e para versão retirada que deve voltar (mesmo nome, mesmo commit):

- reexecute a execução **`release`** da tag (até 30 dias): `gh run rerun <id-da-execução-release>`; ou
- apague a tag no remoto e envie-a de novo:

```bash
git push origin ":refs/tags/$TAG"
git push origin "refs/tags/$TAG"     # a tag local continua a mesma
```

**Cuidado ao reexecutar a `release` com qualquer outro fim** (por exemplo, só o job `measure`, para medir de novo): trate como pedido de publicação. O `pages.yml` dispara de novo, e o registro aceita uma versão retirada com o mesmo commit. Antes, confira no [registro](#consultar) se a versão está `retired`; se ela deve ficar fora do ar, não reexecute. Não confirmado no GitHub: esse novo disparo e, na reexecução parcial, se a lista de jobs traz os não reexecutados (sem eles, o pedido falha com `tag-job-failed`).

Nome que **nunca** foi publicado pode ser refeito com outro commit (apague a tag local e a remota e crie outra). Nome já publicado com outro commit é recusado.

**Nunca reexecute uma execução do `pages.yml`** (workflow `homologação`): ela roda o código daquela data e pode devolver ao ar uma versão retirada. Para repetir `iniciar`, `retirar` ou `restaurar`, faça um disparo novo.

## Restaurar

Repõe no ar o que o armazenamento diz que está no ar. Não muda o registro.

**Aviso:** `restaurar` publica o que estiver na `gh-pages`. Os arquivos precisam ter atestado válido, mas uma versão que você retirou e que alguém tenha recolocado no registro voltaria ao ar. Confira antes:

1. Liste o registro (comando de [Consultar](#consultar)). Toda linha `online` deve ser uma versão que você quer no ar.
2. Confira o histórico; cada commit deve corresponder a uma operação sua:

   ```bash
   git fetch origin
   git log --format='%h %ad %an %s' --date=iso-local refs/remotes/origin/gh-pages
   ```

3. Compare o resumo armazenado com o que está no ar (diferença indica o que será reposto):

   ```bash
   git show refs/remotes/origin/gh-pages:site/hml/state.sha256; echo
   curl -sS https://sudoku.axmbo.dev/hml/state.sha256; echo
   ```

4. Se algo não bater com o que você pediu, **não siga para o passo 5**: vá para [Registro errado](#registro-errado).
5. Dispare:

   ```bash
   gh workflow run pages.yml --ref main -f operacao=restaurar
   ```

Esperado: "Resultado: site restaurado.", `state.sha256` igual ao armazenado, versões `online` com 200 e retiradas com 404.

### Deploy por fora

Publicação que não veio de uma operação sua. Anote o link da execução e o commit e siga a ordem:

1. Remova a origem, para não republicar: cancele a execução em andamento; apague a branch (ou tag) e o workflow que publicou e o environment que ele criou; se foi um app, retire o acesso dele.
2. [Restaure](#restaurar) (passos 1 a 5) e confira: resumos do passo 3 iguais, raiz com 404 (`curl -sS -o /dev/null -w '%{http_code}\n' https://sudoku.axmbo.dev/`) e a [proveniência](#conferir-a-proveniência) de cada versão `online`. Se o deploy pôs página na raiz, a 1ª execução falha com "raiz mudou: respondia 200 e agora responde 404", mesmo restaurando (observado em 01/12/2026, [execução](https://github.com/axmbo/sudoku-pwa/actions/runs/46665297356)): confira o site e dispare de novo (essa segunda execução ainda não foi observada).
3. No computador e no celular, apague os dados de `sudoku.axmbo.dev` ou descarte o perfil usado. Hipótese não testada: um service worker plantado continuaria no navegador com o site restaurado, e a conferência de proveniência, que roda fora dele, não o veria.
4. Só então volte a avaliar, sob as [condições](#condições-da-homologação).

### Registro errado

O registro está errado se marca `online` o que não deve estar no ar, omite o que deveria estar, ou o histórico traz escrita que você não pediu. Não há operação que edite o registro: pelos comandos, ele só muda pelo envio de `iniciar`, publicar ou retirar (na [retirada aplicada, mas não concluída](#retirada-não-concluída), ele já mudou). Nada desta seção foi confirmado no GitHub.

Compare os dois resumos (passo 3 acima). Se diferirem com o site no ar, espere terminar qualquer execução `homologação`, deixe passar a janela de cache (cerca de 10 min) e repita os passos 2 e 3: logo depois de um deploy, o endereço pode servir o resumo antigo.

- **Iguais** (o ar é o que o registro diz): [retire](#retirar) a versão indesejada, sem restaurar nem despublicar. Se a retirada falhar, siga a [Emergência](#emergência).
- **Ainda diferentes, ou site despublicado:** publicar e retirar falham com `live-state-diverged`. A volta é restaurar, que **põe no ar a versão indesejada** até a retirada dela ser aplicada (mais a janela de cache). Só se você aceitar essa exposição:
  1. dispare `restaurar` (passo 5) e espere terminar: a fila não garante ordem;
  2. repita o passo 3, mesmo que a execução tenha falhado (com `url-check-failed`, o site pode já estar no ar); se os resumos continuarem diferentes, veja o motivo no resumo da execução antes de repetir;
  3. com os resumos iguais, [retire](#retirar) cada versão indesejada, uma por vez.

Depois, versão que faltava (ausente ou `retired`) pode ser [publicada de novo](#repetir-ou-publicar-de-novo). Nome preso no registro a um commit errado não se solta: retire-o, se estiver no ar, e publique com outro nome.

**Sem saída pelos comandos** quando:

- você não aceita a exposição;
- restaurar falha com `provenance` (com o ar diferente ou despublicado, não há como retirar a versão citada). Não vale para causa passageira, indicada no detalhe do resumo (API fora ou limite de requisições): [espere e repita](#emergência);
- a falha é `storage-corrupt` ou `storage-missing`: publicar, retirar e restaurar param nela.

Nesses casos, pare: não envie tag, não edite a `gh-pages` e **não rode `iniciar`** (sem a branch, ele criaria um registro vazio, e os nomes publicados deixariam de estar presos aos commits). Se o que está no ar precisa sair, [despublique](#despublicar-tudo), siga até o último passo de lá e deixe assim: sem reexecutar a `release` nem disparar `restaurar`. Leve ao agente o resumo da execução e o histórico (passo 2). Este runbook não tem procedimento para corrigir a `gh-pages` à mão: depende de decisão sua.

## Conferir a proveniência

Precisa do `gh` autenticado e do Node do projeto:

```bash
. ~/.nvm/nvm.sh && nvm use
git fetch origin
ledger="$(mktemp)"
git show refs/remotes/origin/gh-pages:ledger.json > "$ledger"
node scripts/ci/verify-published.mjs --version "$TAG" --ledger "$ledger" \
  --repo axmbo/sudoku-pwa --base-url "$BASE"; echo "código $?"
```

Esperado: uma linha `OK: <arquivo>` por arquivo e `código 0`. O comando baixa os arquivos no ar, compara com o registro, confere o atestado (deste repositório, do `release.yml`, da tag e do commit dela) e exige que uma cópia alterada seja reprovada.

Para ver a reprovação com os próprios olhos:

```bash
dir="$(mktemp -d)"
commit="$(git rev-parse "$TAG^{commit}")"
check() {
  gh attestation verify "$dir/index.html" --repo axmbo/sudoku-pwa \
    --signer-workflow axmbo/sudoku-pwa/.github/workflows/release.yml \
    --source-ref "refs/tags/$TAG" --source-digest "$commit" \
    --deny-self-hosted-runners --limit 1000
}
curl -fsS -o "$dir/index.html" "$BASE/hml/$TAG/index.html"
check; echo "código $?"                          # esperado: 0
echo '<!-- alterado -->' >> "$dir/index.html"
check; echo "código $?"                          # esperado: diferente de 0
```

## Emergência

Use quando o site precisa sair do ar já, ou quando publicar e retirar falham e não há como corrigir a tempo.

- Falha de proveniência (`provenance`) que cita uma versão no ar bloqueia publicações e retiradas das **outras**. Tente primeiro retirar a versão citada: a que sai não é reconferida.
- Se a causa for indisponibilidade da API ou limite de requisições, espere e peça de novo. Cada operação confere o atestado de todos os arquivos de todas as versões no ar; com muitas versões, o tempo do job (30 min no `prepare`) ou o limite da API pode estourar (não medido). Nada é publicado nesse caso. Retirar versões reduz a conferência, mas a própria retirada confere as que ficam.
- Execução presa na fila ou travada: cancele-a na página dela. Se já tinha começado, o `rollback` pode rodar mesmo assim: espere-o e confira o site antes de nova operação. Cancelar uma `release` com o `attest` concluído não impede o pedido de publicação. Durante uma despublicação, valem os passos de [Despublicar tudo](#despublicar-tudo).

### Despublicar tudo

Uma execução pendente pode devolver o site ao ar. Siga a ordem; nada disto foi confirmado no GitHub.

1. Liste as execuções não terminadas da `release` e do `pages.yml` (workflow `homologação`). Cancele (`gh run cancel <id>` ou na página dela) as da `release` e as do `pages.yml` **que esperam na fila**, sem nenhum job iniciado (`gh run view <id>` mostra os jobs). Um `restaurar` na fila republicaria o site. Uma `release` que termina, mesmo cancelada, cria execução no `pages.yml`: depois de cancelar, liste de novo. Se o job `attest` dela já tinha terminado com sucesso, o pedido de publicação é **aceito mesmo assim** (a medição não é exigida) e essa execução pode pôr a versão no ar: trate-a pelo passo 2. Até o fim, não envie tag nem reexecute a `release`.

   ```bash
   for w in release.yml pages.yml; do
     gh run list --workflow="$w" --limit 120 --json databaseId,workflowName,status,displayTitle \
       --jq '.[] | select(.status != "completed")'
   done
   ```

2. Execução do `pages.yml` já começada depende da operação (está no título):
   - `restaurar` ou `iniciar`: não têm `rollback`; cancele-a também. Se o `deploy` já tinha começado, o envio ao Pages pode se completar: o passo 4 confere.
   - Publicar ou retirar com o `prepare` ainda não concluído (`gh run view <id>`): cancele; pelo YAML, sem o sucesso dele não rodam o `deploy` nem o `rollback`. Confira de novo: se o `prepare` terminou com sucesso antes de o cancelamento valer, o `rollback` pode rodar, e o passo 4 confere.
   - Publicar ou retirar com o `prepare` concluído: **não cancele**, porque o `rollback` usa `always()`, pode rodar mesmo após o cancelamento e repor o site. Podendo esperar, aguarde-a terminar por inteiro, inclusive o `rollback` (pelos limites dos jobs, pode passar de uma hora), e vá ao passo 3. Sem poder esperar, vá já ao passo 3 e acompanhe-a até o fim, porque o `deploy` ou o `rollback` dela pode republicar (não confirmado: se o Pages republica um site despublicado).
3. Repositório → Settings → Pages → no menu de três pontos junto de "Your site is live at", **"Unpublish site"** ([documentação](https://docs.github.com/en/pages/getting-started-with-github-pages/unpublishing-a-github-pages-site), consultada em 30/11/2026; posição exata na tela não confirmada). Tira do ar a raiz e todas as versões; a `gh-pages` fica. **Mantenha** o `TXT` de verificação do domínio.
4. Repita a lista do passo 1 até ela sair vazia e espere a janela de cache (cerca de 10 min). Então repita a lista e confira o endereço. Se a lista trouxer execução nova ou o endereço não der 404, volte ao passo 1.

   ```bash
   curl -sS -o /dev/null -w '%{http_code}\n' https://sudoku.axmbo.dev/hml/state.sha256   # 404
   ```

Para voltar: faça os passos 1 e 2 de [Restaurar](#restaurar) (no 3, o endereço responde 404). Se tudo bater, passo 5; se não, [Registro errado](#registro-errado). Não confirmado: se o domínio e o "Enforce HTTPS" permanecem após despublicar (confira a tela) e se o primeiro `restaurar` passa. Se falhar com "raiz mudou" (mesma hipótese de [Iniciar](#iniciar)), confira o site e restaure mais uma vez.

## Quando houver defeito

Defeito achado vira correção por PR. Em `release.yml`, a correção só vale para uma **tag nova** (a tag antiga carrega o workflow antigo). Em `pages.yml` e em `scripts/ci/` usados por ele, vale a partir do merge na `main`.

## Roteiro e provas

Manual do Diretor, com tag real; nada aqui é automatizado. Use nomes de prova (`v0.0.0-prova.N`): nome publicado fica preso. Siga a ordem e anote o resultado de cada linha (com o link da execução) nas notas da spec. O que não puder ser medido fica "n/d". O roteiro supõe [Antes da primeira tag](#antes-da-primeira-tag) concluída (com a P1 reprovada: passos 1 a 9 e 11 feitos, o PR da emenda mergeado e o do registro do passo 11). O passo 4 se antecipa ao 3: [confira a proveniência](#conferir-a-proveniência) antes de abrir o endereço, e cumpra as [condições](#condições-da-homologação) a cada avaliação.

### Prova P1: só a `main` publica

Depois de `iniciar` e antes da primeira tag. Exige a sua autorização: um agente prepara um workflow descartável numa branch `spike/p1-deploy` (nunca mergeada), com gatilho `push` só nela, que tenta publicar uma página inofensiva por três caminhos, cada um com artefato de nome próprio: (a) sem environment; (b) com outro nome de environment; (c) com `environment: github-pages`.

- Esperado: os três recusados, e `state.sha256` igual ao de antes.
- Se algum for aceito: dispare `restaurar`, pare e leve ao Diretor. A garantia "só a `main` publica" não existe.
- Depois: apague a branch e o environment criado por (b). Referenciar um environment inexistente o cria, sem regras de proteção (documentação do GitHub, 30/11/2026).

**Resultado em 01/12/2026: reprovada** ([execução](https://github.com/axmbo/sudoku-pwa/actions/runs/46664581688), commit `a90f7dc`): (a) e (b) **aceitos**, (c) recusado. O `restaurar` devolveu o site ([execução](https://github.com/axmbo/sudoku-pwa/actions/runs/46665297356), em falha pela conferência da raiz; ver [Restaurar](#restaurar)); branch e environment da prova apagados.

**O que destrava a primeira tag:** o merge na `main` do PR da emenda ao ADR 0009 (condição a) e o [passo 11](#antes-da-primeira-tag) (apps, deploy keys e aprovação do Copilot; feito em 01/12/2026, com o merge do PR do registro); as [condições](#condições-da-homologação) seguem valendo daí em diante. A P1 é refeita contra a barreira, antes do endereço principal.

### Roteiro

| # | CA | Passo | Resultado esperado |
|---|---|---|---|
| 1 | 14 | Antes de publicar, anote a raiz: `curl -sS -w '\n%{http_code}\n' "$BASE/" \| sha256sum` | um hash de referência |
| 2 | 01, 02, 13 | [Publique](#publicar) `v0.0.0-prova.1` e [consulte](#consultar). Se a `main` já tiver uma mudança de tela posterior à entrega da 006b, marque o commit anterior a ela (no passo 1 de Publicar, no lugar de `refs/remotes/origin/main`) | sem nenhuma outra ação sua (nem aprovação), execução `homologação v0.0.0-prova.1` com "versão publicada", o endereço e a medição ou "n/d" |
| 3 | 03 | Abra o endereço | a tela é a do commit marcado, sem a mudança posterior, mais "Homologação: v0.0.0-prova.1". Sem mudança posterior disponível: a evidência é o commit do passo 4, e a parte visual fica "n/d" até haver uma |
| 4 | 12 | [Confira a proveniência](#conferir-a-proveniência), inclusive a cópia alterada | todos `OK`, código 0; a cópia alterada é reprovada |
| 5 | 29 | Abra o endereço numa janela anônima, sem conta | o jogo abre sem identificação, cadastro ou senha |
| 6 | 30 | `curl -fsS "$BASE/hml/$TAG/" \| grep -o '<meta name="robots"[^>]*>'` | `noindex, nofollow` |
| 7 | 16 | No navegador, DevTools → Network com "Disable cache"; recarregue e jogue. Em Application, olhe cookies | todos os pedidos vão só a `sudoku.axmbo.dev`; nenhum envio de telemetria; nenhum cookie nem dado pessoal |
| 8 | 17 | No Android de referência, com conexão, abra o endereço e jogue por toque (valor, anotação, apagar, desfazer) | o jogo carrega e responde |
| 9 | 18 | Só com teclado: chegue à grade e aos controles, jogue (setas, `1`–`9`, apagar, anotação, desfazer e refazer) e saia da grade com `Tab` | foco sempre visível, sem ficar preso |
| 10 | 19, 32 | No Android, em pt-BR com o TalkBack ligado, percorra a página e jogue | ouve "Homologação" e o nome da versão; grade, controles e anúncios em pt-BR, como na versão marcada |
| 11 | 04 | Faça o merge de um PR (ou envie uma branch) sem criar tag; anote antes `state.sha256` e `git ls-remote origin refs/heads/gh-pages` | nenhuma execução `release` ou `homologação` nova; os dois valores iguais |
| 12 | 05 | Anote os dois valores do passo 11. Envie `v0.0.0-prova.2` sem assinatura (bloco A) | `homologação v0.0.0-prova.2`: "pedido recusado", etapa `tag-verify`, motivo `tag-rejected`, "Nada novo foi publicado" |
| 13 | 06 | Envie `v0.0.0-prova.3` assinada com a chave de **commit** (bloco B) | mesma recusa; o detalhe aponta a assinatura ou a chave |
| 14 | 11 | Repita os valores do passo 11; abra `prova.1` | valores iguais; `prova.1` igual; `prova.2` e `prova.3` respondem 404 |
| 15 | 20, 21 | Publique `v0.0.0-prova.4`; rode o passo 4 para `prova.1` e `prova.4` | endereços diferentes; `prova.1` no mesmo endereço, com o mesmo conteúdo; as duas no ar |
| 16 | 21 | Prova P3, reexecução (abaixo) | `prova.1` continua igual |
| 17 | 22 (P2) | Abra `prova.1` no celular. Publique `v0.0.0-prova.5` e, com a execução `homologação v0.0.0-prova.5` em andamento, [retire](#retirar) `prova.1` | a retirada espera na fila, roda depois do fim e conclui após a janela de cache; "retirada concluída" |
| 18 | 22, 23 | No mesmo aparelho, recarregue `prova.1`; abra `prova.4` e `prova.5` | `prova.1` dá 404, não o jogo; as outras iguais, nos mesmos endereços |
| 19 | 24 | Retire `prova.1` de novo | "pedido recusado", `not-online`, no título `homologação: retirar v0.0.0-prova.1`: retirada não concluída; as outras como estavam |
| 20 | 11 | Reexecute a `release` de `prova.2`, que foi recusada | nova recusa; `prova.1` continua 404 (retirada), `prova.4` e `prova.5` iguais |
| 21 | 14 | Repita o comando do passo 1 | o mesmo hash, depois de publicações, recusas e retiradas |
| 22 | 35 (opcional) | Reexecute a `release` de `prova.1` ([repetir](#repetir-ou-publicar-de-novo)) | volta ao ar no mesmo endereço |
| 23 | — | Retire as versões de prova e apague as tags recusadas (bloco C) | cada retirada concluída; os nomes publicados continuam presos |

Antes de cada bloco, `TAG` recebe o nome indicado. Rode um comando por vez.

Bloco A, tag sem assinatura:

```bash
TAG=v0.0.0-prova.2
git tag -a --no-sign "$TAG" -m "prova sem assinatura" refs/remotes/origin/main
git cat-file tag "$TAG" | grep -c 'BEGIN SSH SIGNATURE'     # esperado: 0
git push origin "refs/tags/$TAG"
```

Bloco B (Diretor), tag assinada com a chave de commit:

```bash
TAG=v0.0.0-prova.3
ssh-add ~/.ssh/id_ed25519_sign_sudoku
git tag -s "$TAG" -m "prova com chave fora da lista" refs/remotes/origin/main
```

Verificação antes de enviar: o passo 2 de [Publicar](#publicar) deve **falhar** (a chave de commit não está em `allowed_signers_tags`). Só então:

```bash
git push origin "refs/tags/$TAG"
```

A parte do CA-006-06 sobre lista ausente ou vazia fica com os testes automatizados: não se retira a lista da `main` para prová-la.

Bloco C, apagar uma tag recusada (`v0.0.0-prova.2` e `v0.0.0-prova.3`):

```bash
git push origin ":refs/tags/$TAG"
git tag -d "$TAG"
```

### Provas P2 a P6

| Prova | O que verifica | Onde no roteiro | Se falhar |
|---|---|---|---|
| P2 | retirada disparada durante uma publicação entra na fila e roda depois | 17 | correção por PR |
| P3 | o `pages.yml` dispara por tag recusada, aceita e reexecutada, com a tag no título | 12, 2 e 16 | correção por PR |
| P4 | atestado com tag anotada (`source-ref`, `source-digest`, permissão, `--limit`) | 2 e 4 | correção por PR |
| P5 | segunda publicação: a primeira fica igual e o deploy substitui o site como suposto | 15 | correção por PR |
| P6 | cache na retirada, raiz, rede no domínio, Android, TalkBack, janela anônima | 18, 21, 7, 8, 10, 5 | correção por PR |

**P3, reexecução (passo 16).** Faça as duas com `prova.1` no ar ([retirada, ela poderia voltar](#repetir-ou-publicar-de-novo)), esperando cada execução `homologação v0.0.0-prova.1` terminar:

1. Na execução `release` de `prova.1`, reexecute **só o job `measure`** (ícone ao lado do job). Esperado: "a versão já estava no ar; nada mudou". Se vier "falha" com `tag-job-failed`, a lista de jobs da API não traz os não reexecutados.
2. Reexecute **todos os jobs** da mesma execução. Esperado: o mesmo "nada mudou". Se o `build` falhar por artefato `site` repetido, o resumo diz falha e nada muda.

Nos dois casos ruins, repita apagando e reenviando a tag, e leve a correção por PR.

### Não confirmado, a observar nas provas

| Ponto | Sinal de que a suposição está errada |
|---|---|
| `head_branch` traz o nome da tag, e o `path` do `release.yml` vem sem `@ref` | tag boa recusada com `origin-not-release` ou `tag-moved`, ou título sem a tag |
| `workflow_run` dispara de novo em reexecução | nenhuma execução `homologação` após reexecutar a `release` |
| lista de jobs com `filter=latest` após reexecução parcial | `tag-job-failed` no passo 16 |
| nome de artefato repetido ao reexecutar todos os jobs (`site` na `release`, `github-pages` no `homologação`) | erro de artefato já existente |
| segundo deploy na mesma execução (reversão) após falha ou cancelamento | falha no job `rollback`; o resumo diz "estado no ar não confirmado". Não se induz: se ocorrer, confira o site e restaure |
| `max-age` do Pages e limpeza do cache a cada deploy | `url-check-failed` ou `cache-window-incomplete` repetidos |
| tempo e limite da API na conferência de atestados com muitas versões | `prepare` lento, no tempo limite ou com `provenance` |
