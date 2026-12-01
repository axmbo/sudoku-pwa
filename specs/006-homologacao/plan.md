# Plano 006 — Publicação de homologação

- **Spec:** [spec.md](spec.md) · **Autor:** `arquiteto` · **Revisão 3** (29/11/2026, interfaces fechadas pela análise r1; a revisão 2, posterior à [consulta 01](consulta-01.md), foi a aprovada pelo Diretor)
- **ADRs:** [0001](../../docs/adr/0001-stack-e-ferramentas.md) (orçamento, `@lhci/cli`), [0006](../../docs/adr/0006-plataforma-versionamento-ci.md) (scripts em `scripts/ci/`, actions fixadas por SHA), [0009](../../docs/adr/0009-homologacao-no-github-pages.md) (Aceito em 29/11/2026, junto com este plano).

## Decisões de desenho

### Hospedagem e endereço
Branch órfã `gh-pages` como armazenamento e deploy por Actions (ADR 0009). `https://sudoku.axmbo.dev/hml/<tag>/`; a raiz fica reservada ao endereço principal. A URL base é constante em `pages-apply.mjs` (os testes a substituem por opção); `iniciar` só conclui se o domínio responder em HTTPS, então o domínio está provado antes da primeira tag.

Armazenamento: `ledger.json`, `site/hml/state.sha256` (SHA-256 do registro em forma canônica) e `site/hml/<tag>/`. Qualquer outro arquivo, link simbólico ou entrada não regular falha fechada.

Em `buildNextSite`, `storeDir` é o armazenamento inteiro (`ledger.json` e `site/`) e `outDir` é a nova raiz do site (o conteúdo de `site/`, com `hml/`, que contém o `state.sha256`), que vira o artefato do Pages. Na publicação, ele confere o `buildDir` contra `operation.files` (mesmos caminhos e hashes) e lança, sem deixar saída utilizável. Ele não grava `ledger.json`: quem grava é o `pages-apply.mjs`, em `<work-dir>/store`, com o registro `next` e a cópia de `outDir` em `site/` (no `init`, o registro vazio e o `state.sha256` dele). O E2E compõe do mesmo jeito o armazenamento da publicação seguinte.

### Nome e build (G3-c)
- Nome de pré-versão (CA-006-27): `^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*$`. Conferido **depois** da assinatura. "Mesmo conteúdo" significa mesmo commit.
- `base: './'` **incondicional**: o build comum e o de homologação diferem só pela identificação (CA-006-03), e o E2E exercita a mesma base.
- `HOMOLOG_VERSION` ausente: build comum. Presente e **vazia** (ou inválida): o build **falha** com o motivo, para nunca sair versão sem identificação e sem `noindex`.
- Identificação (CA-006-30 a 32): plugin acrescenta `<meta name="robots" content="noindex, nofollow">` e, antes de `#app`, `<header class="homolog">Homologação: <tag></header>`. HTML estático, sem JS, foco, região viva ou sobreposição; cores `--color-text` e `--color-bg`. Sem `robots.txt`.

### Execução da tag (`release.yml`, tag `v*`, nome `release`)

| Job | Faz | Permissões além de `contents: read` | Depende de |
|---|---|---|---|
| `verify-tag` | `verify-tag.sh` e depois o nome de pré-versão | nenhuma | — |
| `build` | `npm ci`, build do commit da tag com `HOMOLOG_VERSION` = tag, envia o artefato `site` | nenhuma | `verify-tag` |
| `measure` | Lighthouse sobre o artefato servido localmente; envia `measure.json`; passos com `continue-on-error` e tempo próprio menor que o do job | nenhuma | `build` |
| `attest` | `actions/attest` sobre todos os arquivos do artefato | `id-token: write`, `attestations: write` | `build` |

Sem job de relatório: o resultado de toda tag, inclusive recusa, sai em `pages.yml`.

### Publicação e operações (`pages.yml`, nome `homologação`, só da `main`)
- Gatilhos: `workflow_run` de `release` com `types: [completed]`, qualquer conclusão; `workflow_dispatch` com `operacao` (`retirar`, `iniciar`, `restaurar`) e `version`.
- Uma fila no nível do workflow: `group: pages`, `cancel-in-progress: false`, `queue: max`. Sem workflow reutilizável (H2 e R4 deixam de existir; a fila é verificada nas provas).
- `run-name`: `homologação <tag>` na publicação; `homologação: <operacao> <version>` no disparo manual.
- Todos os jobs fazem checkout do commit da própria execução (`main`). Nenhum roda `npm ci`, usa cache ou executa arquivo do artefato. Nome de tag e entradas chegam ao shell só por `env`.

| Job | Quando | Faz | Permissões além de `contents: read` | Environment |
|---|---|---|---|---|
| `check` | sempre | busca a tag anotada e a lista de jobs da execução de origem; `check-request.mjs` | `actions: read` | — |
| `prepare` | depois de `check` | baixa o artefato (publicação); `pages-apply.mjs prepare`; envia o artefato do Pages e o de trabalho | `actions: read`, `attestations: read` | — |
| `deploy` | `decision == apply` | deploy; `pages-apply.mjs confirm` | `contents: write`, `pages: write`, `id-token: write` | `github-pages` |
| `rollback` | `always()`, `prepare` com sucesso e `apply`, operação publicar ou retirar, `deploy` sem sucesso | `prepare --operation restore --expect <anterior>,<próximo>`; deploy; `confirm` | `pages: write`, `id-token: write`, `attestations: read` | `github-pages` |
| `settle` | `always()` e operação retirar | `pages-apply.mjs settle` (o script decide se há o que esperar) | nenhuma | — |
| `report` | `always()` | baixa `measure.json`; `report.mjs`; resumo; sai diferente de 0 se o resultado não for sucesso | `actions: read` | — |

`check`, `prepare` e `deploy` não usam `always()`, `failure()`, `cancelled()` nem `continue-on-error`. A reversão envia o artefato do Pages com outro nome, porque nomes não se repetem na mesma execução.

### `check-request.mjs`
```
check-request.mjs [--jobs <arquivo.json>]
```

```ts
type TagVerifier = (tag: string, signersFile: string, mainRef: string) => { readonly status: number | null; readonly stderr: string };
function runCheckRequest(argv: readonly string[], env: NodeJS.ProcessEnv, deps?: { readonly cwd: string; readonly verifyTag: TagVerifier }): number; // código de saída
```

- **Evento:** `GITHUB_EVENT_NAME` (`workflow_run` ou `workflow_dispatch`), `GITHUB_EVENT_PATH`, `GITHUB_REF` e `GITHUB_REPOSITORY`. Publicação lê `workflow_run.{path,event,head_repository.full_name,head_branch,head_sha}` (`head_branch` como nome da tag e o formato de `path`: não confirmado; prova P3). Manual lê `inputs.operacao` e `inputs.version`; `version` vazia ou só com espaços vale como ausente.
- **Jobs:** só na publicação, `--jobs` com a resposta da API de jobs da execução de origem (`{ "jobs": [{ "name", "conclusion" }] }`); os jobs de `release.yml` não declaram `name`.
- **Saídas** (como as do `pages-apply.mjs`; quebra de linha em valor vira espaço): `operation` (`publish`, `retire`, `init`, `restore`) e `version` sempre que o evento permitir lê-los, inclusive na recusa; `commit` só em publicação aceita; `stage`, `reason`, `detail` em toda saída 1 ou 3.
- **Código:** 0 aceito; 1 erro inesperado (`check`, `unexpected`); 2 uso (argumento desconhecido, variável ausente, outro evento ou `operacao`, publicação sem `--jobs`); 3 recusado.
- Sempre: `GITHUB_REF` é `refs/heads/main`.

| Ordem | Recusa (código 3) | `reason` | `stage` |
|---|---|---|---|
| sempre | ref diferente da `main` | `not-main` | `check` |
| publicação 1 | origem: caminho diferente de `.github/workflows/release.yml`, evento diferente de `push` ou outro repositório | `origin-not-release` | `check` |
| publicação 2 | `refs/tags/<tag>` inexistente (conferido antes do script; o passo do YAML que busca a tag tolera a ausência) | `tag-moved` | `check` |
| publicação 3 | `verify-tag.sh` da `main`, com a lista `.github/allowed_signers_tags` da `origin/main`, sai 1 (o `detail` é a linha `Erro:`). Só o 0 aceita; outro status ou `null` (sinal) é erro inesperado | `tag-rejected` | `tag-verify` |
| publicação 4 | nome que não é de pré-versão | `name-not-prerelease` | `tag-verify` |
| publicação 5 | commit da tag diferente do da execução de origem | `tag-moved` | `check` |
| publicação 6 | `verify-tag`, `build` ou `attest` sem sucesso (vale o primeiro) | `tag-job-failed` | `tag-verify`, `tag-build` ou `tag-attest` |
| manual | `retirar` sem `version` | `version-required` | `check` |
| manual | `iniciar` ou `restaurar` com `version` | `version-not-allowed` | `check` |

A conclusão geral da execução de origem **não** é usada, para a medição nunca bloquear (CA-006-28). O nome em `retirar` não é validado aqui: nome desconhecido ou inválido é recusado por `decide` (`not-online`).

### Contrato do `pages-apply.mjs` (G3-a)

```
pages-apply.mjs prepare --operation publish|retire|init|restore --work-dir <d>
                        [--version <tag>] [--commit <sha>] [--build-dir <d>]
                        [--expect <resumo>,<resumo>] [--remote origin] [--base-url <url>] [--margin <s>]
pages-apply.mjs confirm --work-dir <d>
pages-apply.mjs settle  --confirmed <v> --restored <v> --since <v> --max-age <v> --url <url>
```

A janela de cache é o `max-age` lido no ar (600 s na falta); a margem padrão é proposta em 120 s e os testes a zeram.

O `prepare` lê o repositório da proveniência de `GITHUB_REPOSITORY` (ausente: uso incorreto) e confere o commit contra `refs/remotes/<remote>/main` (padrão `refs/remotes/origin/main`; nome completo, para tag ou branch homônima não enganar). `--version`, `--commit`, `--build-dir` e `--expect` vazias ou só com espaços, como o YAML as entrega, valem como ausentes; a falta de opção que a operação exige (`--version` em `publish` e `retire`; `--commit` e `--build-dir` em `publish`) é uso incorreto (2). `--margin`, `--since` e `--max-age` preenchidas com algo que não seja um número finito de zero ou mais também são uso incorreto (2). O `confirm` não recebe outras opções: tira de `plan.json` a operação, o remoto, a margem, o commit base, os resumos, as URLs e os hashes esperados, a raiz observada e o `max-age`.

| Fase | Faz | Saídas (`GITHUB_OUTPUT`; sem a variável, stdout; uma linha por chave) | Muda o remoto |
|---|---|---|---|
| `prepare` | busca o armazenamento; integridade; proveniência; estado no ar; `decide`; monta `<work-dir>/site`, `<work-dir>/store` e `<work-dir>/plan.json` (o que o `confirm` lê) | `decision` (`apply`, `unchanged`, `refused`), `url`, `previous_digest`, `next_digest`, `max_age`, `restored` (`previous` ou `next`, só com `--expect`) | não |
| `confirm` | confere no ar: `state.sha256`, versão publicada (200 e hash) ou retirada (404), raiz igual à observada, `index.html` das demais; envia o armazenamento sobre o commit base, sem forçar (`restore` não envia) | `confirmed=true`, `url`, `gone_since` | sim, só `gh-pages` |
| `settle` | sem `confirmed` nem `restored=next`: `concluded=false`, sem esperar, sai 0. Com um dos dois: espera até `since + max-age` (sem `since`, a partir de agora) e confere o 404; com 404, `concluded=true`, sai 0; sem o 404 confirmado, `concluded=false`, sai 7 (`settle`, `cache-window-incomplete`; o `detail` é o último status ou erro) | `concluded` | não |

Toda saída diferente de 0 e de 2 grava `stage`, `reason` e `detail`.

| Código | Significado |
|---|---|
| 0 | fase concluída (`apply` ou `unchanged`; confirmação; espera) |
| 1 | erro inesperado |
| 2 | uso incorreto |
| 3 | recusa de `decide` (`name-not-prerelease`, `name-bound-to-other-content`, `not-online`) |
| 4 | armazenamento ausente, já existente em `init`, ou corrompido |
| 5 | proveniência não confirmada |
| 6 | estado no ar diverge ou não responde |
| 7 | conferência no ar depois do deploy falhou: `confirm` (`url-check-failed`) ou `settle` sem o 404 (`cache-window-incomplete`) |
| 8 | envio do armazenamento recusado |

Regras por operação:
- `init`: a branch não pode existir; o estado no ar responde 404 ou é o resumo do registro vazio; senão falha. Cria a branch órfã no `confirm`.
- `publish` e `retire`: branch ou registro ausente falha (4). Estado no ar igual ao do armazenamento, tentando até a janela de cache mais uma margem (6).
- `restore`: pula a comparação com o ar; com `--expect`, recusa (4) armazenamento fora dos dois resumos. Manual, sem `--expect`; o resumo da execução diz só o resultado, sem os resumos do registro: a comparação é feita antes do disparo, pelo [runbook](../../docs/runbooks/homologacao.md#restaurar) (decisão do Diretor de 30/11/2026, revisão r1 da 006b; débito [#49](https://github.com/axmbo/sudoku-pwa/issues/49)). Ainda lê o `max-age` e observa a raiz: sem resposta numa das duas leituras, sai 6; resposta sem `max-age` não falha (vale 600 s).
- Prazo da conferência no ar: a janela de cache mais uma margem, porque o CDN pode servir resposta anterior.

### `store-branch.sh`

```
store-branch.sh fetch --dest <d> [--init] [--remote origin]
store-branch.sh push  --src <d> [--base <sha>] [--remote origin]
```

Roda dentro do repositório. `fetch` copia o conteúdo de `gh-pages` para `<d>`, sem `.git`, e imprime `base=<sha>`; com `--init`, exige a branch ausente, imprime `base=` e não cria nada. `push` cria o commit com o conteúdo de `<d>` sobre `--base` (sem `--base`, commit órfão, só no início) e envia só `gh-pages`, sem forçar; com `--base`, a `gh-pages` apagada no remoto faz o envio ser recusado, sem recriar a branch. Nada depende de `.git` entre jobs. Erro em stderr com `Erro:`.

| Código | Significado (mesma numeração do `pages-apply.mjs`) |
|---|---|
| 0 | concluído |
| 1 | erro inesperado, inclusive remoto inacessível |
| 2 | uso incorreto |
| 4 | `fetch`: branch ou `ledger.json` ausente; com `--init`, branch existente |
| 8 | `push`: envio recusado (hook, remoto adiantado, branch já criada ou apagada) |

### Proveniência (R1, lacuna da F2, CA-006-12)
`provenance.mjs` é o dono único: para cada conteúdo distinto, `gh attestation verify` com repositório, `--signer-workflow <repo>/.github/workflows/release.yml`, `--source-ref refs/tags/<tag>`, `--source-digest <commit>`, `--deny-self-hosted-runners` e `--limit` alto (o padrão de 30 pode esconder o atestado certo quando o mesmo arquivo se repete entre versões); e commit alcançável da `origin/main` (neste plano, `origin/main` como referência Git é sempre `refs/remotes/origin/main`: o nome curto pode ser capturado por tag ou branch homônima). Usado pelo `prepare` (arquivos novos e todos os que continuam no ar) e por `verify-published.mjs`. `state.sha256` é gerado aqui e conferido contra o registro, não por atestado. Quando o `gh` recusa, o `detail` do `ProvenanceResult` traz o stderr dele.

### `verify-published.mjs`

```
verify-published.mjs --version <tag> --ledger <arquivo> --repo <dono/repo> --base-url <url> [--main-ref refs/remotes/origin/main]
```

```ts
function runVerifyPublished(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
  deps?: { readonly cwd: string; readonly gh: GhRunner; readonly download: (url: string) => Promise<Uint8Array | null> },
): Promise<number>; // código de saída
```

Baixa cada arquivo da versão listado no registro (`<base-url>/hml/<tag>/<arquivo>`) para diretório temporário, compara o hash, confere a proveniência e exige que uma cópia alterada de um deles seja reprovada. Stdout: uma linha `OK: <arquivo>` por aprovado; falha em stderr: `Erro: <reason>: <arquivo ou -> <detalhe>`. Não grava `GITHUB_OUTPUT` nem altera o repositório.

| Código | Situação | `reason` |
|---|---|---|
| 0 | todos conferidos e cópia alterada reprovada | — |
| 1 | erro inesperado | `unexpected` |
| 2 | uso incorreto | — |
| 3 | versão fora do registro ou retirada | `not-online` |
| 4 | registro ausente ou ilegível | `storage-corrupt` |
| 5 | proveniência: lista vazia, commit fora da `main`, `gh` recusando ou indisponível (o `detail` traz o motivo do `ProvenanceResult`) ou cópia alterada aprovada | `provenance` |
| 6 | download ausente ou hash diferente do registro | `live-state-diverged` |

### Resultado ao Diretor (G3-b)
O YAML só entrega a `report.mjs` o `toJSON(needs)` (`NEEDS_JSON`), a operação, a tag e o arquivo de medição. `toOutcome` converte, testado sem workflow.

```
report.mjs [--operation publish|retire|init|restore] [--version <tag>] [--measurement <measure.json>]
```

- **Entradas:** `NEEDS_JSON` (`{ "<job>": { "result", "outputs" } }`; job ausente vale `skipped`), `GITHUB_EVENT_NAME`, `GITHUB_EVENT_PATH`, `GITHUB_STEP_SUMMARY`. Opção ou entrada vazia ou só com espaços vale como ausente. Sem operação ou tag, deduz do evento (`workflow_run`: `publish` e `head_branch`; manual: `inputs`). Medição ausente ou ilegível: `n/d` na publicação.
- **Saída:** o texto de `renderReport` no resumo (sem a variável, stdout). Não grava `GITHUB_OUTPUT`.
- **Código:** 0 em `published`, `unchanged`, `initialized`, `restored` e `retired`; 1 em `refused`, `failed`, `retire-unfinished` e erro inesperado; 2 uso (argumento desconhecido, `--operation` fora de `publish`, `retire`, `init` e `restore`, `NEEDS_JSON` ausente, ilegível ou de forma errada, como `null` ou entrada de job que não é objeto, operação indeduzível). Medição com JSON válido de forma errada, como `null`, vale como ilegível.

| Ordem | Situação | `Outcome` | Estado no ar |
|---|---|---|---|
| 1 | `check` sem sucesso | recusa ou falha, pelo motivo; etapa e motivo das saídas dele | inalterado |
| 2 | `prepare` sem sucesso | recusa ou falha, com as saídas dele | inalterado; **não confirmado** se o motivo for divergência |
| 3 | `unchanged` | `unchanged` com endereço | inalterado |
| 4 | `deploy` com `confirmed` | `published`, `initialized`, `restored`; retirada: `retired` se `settle` concluiu, senão `retire-unfinished` | aplicado |
| 5 | sem `confirmed`, reversão **com sucesso** e `restored=next` | como a 4 (o armazenamento já tinha sido enviado); só `published` leva a marca "confirmada pela reversão" (`confirmedByRollback`) | aplicado |
| 6 | sem `confirmed`, reversão **com sucesso** e `restored=previous` | falha com etapa e motivo do `deploy` | inalterado |
| 7 | demais casos sem `confirmed`: reversão ausente, pulada, cancelada ou falha, **mesmo com `restored` preenchido** | falha com etapa e motivo do `deploy` | **não confirmado** |

`refused` ou `failed` sai do motivo, porque o código de saída não chega ao `report`: é `refused` com `not-main`, `origin-not-release`, `tag-moved`, `tag-rejected`, `name-not-prerelease`, `name-bound-to-other-content`, `not-online`, `version-required` ou `version-not-allowed`; com qualquer outro é `failed`, inclusive `tag-job-failed` (o `check-request.mjs` sai 3, mas o que houve foi falha de um job da tag). O `url` de `published` e de `unchanged` é a saída `url` do job `prepare`, inclusive na confirmação pela reversão; o `url` do `deploy` e o da reversão não são usados.

`restored` sai do `prepare` da reversão, antes do deploy dela: sozinho não prova o que está no ar. Job sem saída própria: `stage` é o do job e o motivo é `cancelled` (cancelado) ou `unexpected`. Em `retire-unfinished`, o motivo é o do `settle`, com a mesma regra na falta. `skipped` nunca vira sucesso. "Nada novo foi publicado" só aparece com estado inalterado; "estado no ar não confirmado" no outro caso. Retirada aplicada e não concluída nunca diz "não aplicada".

### Medição (G3-c)
```
measure.mjs --report <lhr.json> --out <measure.json>
```

- **Entrada:** um relatório JSON do Lighthouse (proposta: LHCI com uma execução, já que só informa). Métricas (`rows[].metric`): `lcp-ms`, `tbt-ms`, `performance`, `accessibility`, `best-practices`, contra o ADR 0001; notas na escala de 0 a 100.
- **Saída:** `Measurement` em `--out`. Relatório ausente, ilegível, de forma errada (como `null`) ou sem a métrica: `n/d`.
- **Código:** 0 sempre que grava o resultado (`met`, `not-met` ou `n/d`); 1 erro inesperado (não conseguiu gravar); 2 uso.
- `Measurement.status`: `not-met` se alguma métrica medida falha; senão `n/d` se alguma falta; senão `met`.

### Retirada, consulta e repetição
- **Retirar:** Actions → `homologação` → "Run workflow" na `main`, `operacao: retirar`, `version` (funciona no navegador do celular), ou `gh workflow run pages.yml -f operacao=retirar -f version=<tag>`.
- **Consultar:** resumo da execução `homologação <tag>` (ou `gh run list --workflow=pages.yml`), até 90 dias; estado permanente em `ledger.json`. As execuções aparecem sob a `main`, identificadas pelo título.
- **Publicar de novo** (versão retirada ou tentativa que falhou): reexecutar a execução `release` da tag (até 30 dias) ou apagar a tag no remoto e enviá-la de novo.

### CSP (#10)
`<meta>` inalterada, sem `frame-ancestors` (risco aceito). Não há `style` inline em `src/` hoje. **Não existe hoje nenhum listener de violação de CSP**: a T07 o cria, com vermelho provado. A #10 fecha quando esse E2E estiver na `main`.

### Travas dos agentes (T01)
Regras acrescentadas a `permissions.deny` (formato conferido na doc em 29/11/2026; instalada 2.1.278):

| Alvo | Regras `Bash(...)` |
|---|---|
| push de tag | `git push *--tags*`, `git push *--follow-tags*`, `git push *--mirror*`, `git push *refs/tags/*`, `git push * tag *`, `git push * v*`, `git push * :v*`, `git push * +v*` |
| armazenamento | `git push *gh-pages*` |
| merge, workflow, reexecução e release | `gh pr merge *`, `gh workflow run *`, `gh run rerun *`, `gh release *` |
| `gh api`, método | para cada um de `POST`, `PUT`, `PATCH`, `DELETE`: `gh api *-X <M>*`, `gh api *-X<M>*`, `gh api *--method <M>*`, `gh api *--method=<M>*` |
| `gh api`, campos (viram `POST`) | para cada um de `-f`, `-F`, `--field`, `--raw-field`, `--input`: `gh api *repos/* <flag>*`, `gh api *user/* <flag>*`, `gh api <flag>*` |
| GraphQL | `gh api *graphql*mutation*` |

- **Continua liberado:** push de branch (autorização P2), `gh pr` de leitura, criação e label, `gh api` de leitura, inclusive `graphql` com `query`.
- **Efeitos colaterais:** leitura com `-X GET -f` em `repos/` fica barrada (usar parâmetros na URL); resposta em thread de review por `gh api` fica barrada mesmo com aprovação ; os agentes deixam de reexecutar CI, disparar workflow e usar `gh release` (Diretor, 29/11/2026: negar).
- **Contornável, declarado:** `git -C . push`, caminho absoluto do binário, `sh -c`, script em arquivo, `curl` com o token, método em minúsculas, consulta em arquivo (`@arquivo`) e edição do próprio `settings.json`. Não é fronteira de segurança.

## Módulos e fronteiras

| Arquivo | Estado | Papel e importações |
|---|---|---|
| `.claude/settings.json`, `docs/process/conferencia-claude-code.md` | muda | travas e registro da conferência |
| `scripts/ci/release-name.mjs` | novo | puro; sem importações |
| `scripts/build/homolog-plugin.ts` | novo | plugin Vite; importa tipos do Vite e `release-name.mjs` |
| `vite.config.ts`, `src/ui/styles.css` | muda | plugin e `base: './'`; regra `.homolog` |
| `scripts/ci/ledger.mjs` | novo | puro; só `release-name.mjs` |
| `scripts/ci/site.mjs`, `store-branch.sh`, `wait-url.mjs` | novos | `node:` e `ledger.mjs` |
| `scripts/ci/provenance.mjs`, `check-request.mjs`, `verify-published.mjs` | novos | `node:`, `release-name.mjs`, `ledger.mjs`; `verify-published` importa `provenance.mjs`; `gh` por executor injetável |
| `scripts/ci/report.mjs`, `measure.mjs` | novos | `report.mjs` importa `check-request.mjs` (`MANUAL_OPERATIONS`); `measure.mjs` lê o relatório do LHCI |
| `scripts/ci/pages-apply.mjs` | novo | comando sobre os módulos acima |
| `.github/workflows/release.yml`, `pages.yml` | muda/novo | casca fina |
| `package.json` | muda | `@lhci/cli` 0.16.1 fixado (já no ADR 0001) |
| `docs/runbooks/homologacao.md`, `README.md`, `docs/runbooks/assinatura.md` (etapa 7) | novo/muda | passos do Diretor |
| `e2e/homologacao.spec.ts`, servidor estático em `e2e/`, `playwright.config.ts` | novo/muda | site montado com duas versões e escuta de CSP |

Scripts de `scripts/ci/` não têm dependência de npm (rodam sem `npm ci`; `measure.mjs` roda na execução da tag). `src/domain/` não muda. Nenhum componente de `src/ui/` muda.

## Tipos públicos

```ts
type VersionName = string; // validado por isPrereleaseName
type CommitSha = string;
type Digest = string; // SHA-256 em hexadecimal
type FileHashes = Readonly<Record<string, Digest>>; // caminho relativo -> hash

interface PublishedVersion {
  readonly name: VersionName;
  readonly commit: CommitSha;
  readonly state: 'online' | 'retired';
  readonly files: FileHashes;
}
interface Ledger {
  readonly schema: 1;
  readonly versions: readonly PublishedVersion[]; // só publicações confirmadas
}
type Operation =
  | { readonly kind: 'publish'; readonly name: VersionName; readonly commit: CommitSha; readonly files: FileHashes }
  | { readonly kind: 'retire'; readonly name: VersionName };
type Refusal = 'name-not-prerelease' | 'name-bound-to-other-content' | 'not-online';
type Decision =
  | { readonly kind: 'apply'; readonly next: Ledger }
  | { readonly kind: 'unchanged' }
  | { readonly kind: 'refused'; readonly reason: Refusal };

function isPrereleaseName(name: string): boolean;
function emptyLedger(): Ledger; // só a operação init usa
function parseLedger(text: string): Ledger; // ilegível ou malformado lança; ausência é erro de quem lê
function decide(ledger: Ledger, operation: Operation): Decision;

function ledgerDigest(ledger: Ledger): Digest;
function buildNextSite(input: {
  readonly storeDir: string;
  readonly outDir: string;
  readonly operation: Operation;
  readonly next: Ledger;
  readonly buildDir?: string;
}): void;
function assertIntegrity(storeDir: string, ledger: Ledger): void;
function homologationPlugin(version: VersionName): import('vite').Plugin;

type GhRunner = (args: readonly string[]) => { readonly status: number | null; readonly stderr: string };
interface ProvenanceTarget {
  readonly files: readonly string[];
  readonly name: VersionName;
  readonly commit: CommitSha;
}
type ProvenanceResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'no-files' | 'commit-not-on-main' | 'attestation-rejected' | 'gh-unavailable';
      readonly file: string | null;
      readonly detail: string;
    };
function verifyProvenance(
  target: ProvenanceTarget,
  deps: { readonly repo: string; readonly gh: GhRunner; readonly isOnMain: (commit: CommitSha) => boolean },
): ProvenanceResult;

type RunOperation = 'publish' | 'retire' | 'init' | 'restore';
type Stage = 'tag-verify' | 'tag-build' | 'tag-attest' | 'check' | 'prepare' | 'deploy' | 'rollback' | 'settle';
type ReasonCode =
  | Refusal
  | 'not-main' | 'origin-not-release' | 'tag-rejected' | 'tag-moved' | 'tag-job-failed'
  | 'version-required' | 'version-not-allowed'
  | 'storage-missing' | 'storage-exists' | 'storage-corrupt' | 'provenance'
  | 'live-state-diverged' | 'url-check-failed' | 'store-push-rejected'
  | 'cache-window-incomplete' | 'cancelled' | 'unexpected';

interface Measurement {
  readonly status: 'met' | 'not-met' | 'n/d';
  readonly rows: readonly { readonly metric: string; readonly value: number | 'n/d'; readonly met: boolean | 'n/d' }[];
}
interface JobFact {
  readonly result: 'success' | 'failure' | 'cancelled' | 'skipped';
  readonly outputs: Readonly<Record<string, string>>;
}
interface RunFacts {
  readonly operation: RunOperation;
  readonly jobs: Readonly<Record<'check' | 'prepare' | 'deploy' | 'rollback' | 'settle', JobFact>>;
}
type Outcome =
  | { readonly kind: 'published'; readonly url: string; readonly confirmedByRollback: boolean }
  | { readonly kind: 'unchanged'; readonly url: string }
  | { readonly kind: 'retired' }
  | { readonly kind: 'retire-unfinished'; readonly reason: ReasonCode }
  | { readonly kind: 'initialized' | 'restored' }
  | {
      readonly kind: 'refused' | 'failed';
      readonly stage: Stage;
      readonly reason: ReasonCode;
      readonly detail: string;
      readonly live: 'unchanged' | 'unconfirmed';
    };
function toOutcome(facts: RunFacts): Outcome;
function renderReport(version: VersionName | '', outcome: Outcome, measurement?: Measurement): string;
```

Lançam só `parseLedger`, `assertIntegrity` e `buildNextSite`. Sem `operation` (`check` falhou antes), `report.mjs` a deduz do evento (ver "Resultado ao Diretor"). Textos do relatório em pt-BR.

## Estratégia de teste

Camadas: **U** unitário no projeto `repo` do Vitest (`tests/repo/`, com diretórios e repositórios Git temporários); **W** estático sobre o texto dos workflows e do `settings.json` (mesmo projeto); **E** Playwright sobre o site montado e servido localmente; **M** manual do Diretor; **T** só verificável no GitHub com tag real assinada por ele.

| CA | Camada | Observação |
|---|---|---|
| CA-006-01 | U, W, T | `decide` aplica nome novo; `release.yml` conclui e `pages.yml` dispara sem ação dele |
| CA-006-02 | U, W, T | `toOutcome` e `renderReport` por situação; `report` com `always()`; título com a tag |
| CA-006-03 | U, W, T | build com e sem a variável difere só pela identificação; `build` sem outro `ref` |
| CA-006-04 | U, W, T | gatilhos; origem imitada recusada por `check-request`; nenhum outro workflow com escrita; travas dos agentes (apoio) |
| CA-006-05 | U, W, T | `verify-tag` na tag e de novo na `main`; `deploy` depende de `check` |
| CA-006-06 | U, W, M | lista ausente, vazia, assinatura falsa; lista da `main` nas duas verificações; chave de commit (M, T) |
| CA-006-07 | U, W | REL-01; reverificação |
| CA-006-08 | U, W | REL-02; proveniência exige commit na `main` |
| CA-006-09 | U, W | job `build` sem sucesso recusa em `check-request`; sem indução ao vivo |
| CA-006-10 | U, W | `attest` sem sucesso ou atestado recusado falha antes do deploy |
| CA-006-11 | U, W, T | falha fechada antes do deploy; armazenamento intacto; confirmação depois do deploy; reversão; estado final (resposta 16). Reversão real não é induzida |
| CA-006-12 | U, T | `verify-published` com executor injetado; ao vivo aprova os arquivos e reprova cópia alterada |
| CA-006-13 | U, W, T | `Measurement` dentro, fora, parcial e `n/d`, no resumo da tag |
| CA-006-14 | U, T | montagem só em `hml/`; raiz do armazenamento recusada; raiz no ar conferida; M: antes e depois |
| CA-006-15 | E, U | dados plantados (localStorage, sessionStorage, IndexedDB, Cache Storage, cookie) intactos; guarda sem API de armazenamento em `src/` |
| CA-006-16 | E, T | requisições na própria origem, sem violação de CSP; T: rede no domínio real |
| CA-006-17 | E, M, T | toque emulado; M no Android de referência |
| CA-006-18 | E, M | jornada só por teclado na subpasta, com foco visível |
| CA-006-19 | E, M, T | árvore acessível igual à do build comum, salvo a identificação; M com TalkBack |
| CA-006-20 | U, E | duas versões, pastas distintas, a anterior mantida |
| CA-006-21 | U, T | `unchanged` não regrava; demais versões conferidas no ar; T: segunda publicação |
| CA-006-22 | U, W, E, T | decisão, pasta removida, 404, janela de cache; E: recarregar dá 404; T no celular |
| CA-006-23 | U | demais pastas idênticas e conferidas no ar |
| CA-006-24 | U, W | `not-online` e falhas com motivo; retirada não concluída |
| CA-006-25 | U | outro commit recusado, no ar ou retirada |
| CA-006-26 | U | falha não grava o registro; repetir aplica |
| CA-006-27 | U, W | tabela de nomes; nome conferido após a assinatura, nas duas execuções |
| CA-006-28 | U, W | medição fora das dependências obrigatórias; falha vira `n/d` |
| CA-006-29 | E, M, T | abre sem credencial; environment sem revisor; janela anônima |
| CA-006-30 | U, E | `meta robots` só no build de homologação |
| CA-006-31 | U, E | texto e tag visíveis sem rolar; não cobre grade nem controles em 320 px e texto a 200% |
| CA-006-32 | E, M | texto na árvore acessível, sem parada de Tab nem `aria-live`; M com TalkBack |
| CA-006-33 | E | dados plantados antes da primeira abertura não são usados |
| CA-006-34 | E | dados de outra versão intactos |
| CA-006-35 | U, T | retirada com o mesmo commit volta a `online`; T opcional |
| CA-006-36 | U | nome nunca confirmado aceita outro commit |

CA-006-15 e 34 falam de a versão gravar "os próprios dados": o jogo de hoje não grava nada, então o E2E prova que usá-lo não altera dados plantados. A guarda estática faz a B-06 tratar o isolamento antes de gravar.

### Verificações só no GitHub (runbook, antes da spec fechar)
Use nomes de prova (`v0.0.0-prova.N`): nome publicado fica preso. A assinatura `sk` no CI já foi provada em 23/11/2026. Defeito achado vira correção por PR; em `release.yml`, exige tag nova.

| # | Verificação | Esperado | Se falhar |
|---|---|---|---|
| P1 (H1) | depois de `iniciar` e antes da primeira tag, com autorização do Diretor, workflow descartável numa branch `spike/*` tenta o deploy (a) sem environment, (b) com outro nome de environment, (c) com `github-pages` | os três recusados | `restaurar`, parar e levar ao Diretor: a garantia "só a `main`" não existe |
| P2 (H2) | retirada disparada durante uma publicação | fica na fila e roda depois do fim, incluída a espera | levar a correção por PR |
| P3 | disparo de `pages.yml` por tag recusada, tag aceita e reexecução | roda nos três, com a tag no título | idem |
| P4 | atestado com tag anotada: `source-ref`, `source-digest`, permissão e `--limit` | conferência aprova | idem |
| P5 | segunda publicação | primeira versão igual; deploy substitui o site como suposto | idem |
| P6 | cache na retirada, raiz, rede no domínio, Android, TalkBack, janela anônima | roteiro do runbook | idem |

## Pendências do Diretor antes da primeira tag (depois do merge da parte que publica)

**Domínio**, nesta ordem (docs de 29/11/2026, fontes no ADR 0009):
1. Conta → Settings → Pages → "Add a domain": `axmbo.dev` (se ainda não verificado); criar o `TXT` `_github-pages-challenge-<usuário>.axmbo.dev` com o valor mostrado; "Verify"; **manter** o registro. Cobre `sudoku.axmbo.dev`.
2. Repositório → Settings → Pages → Source: **GitHub Actions**.
3. Mesma tela → Custom domain: `sudoku.axmbo.dev` → Save (**antes** do DNS).
4. No provedor de DNS: `CNAME` de `sudoku` para `axmbo.github.io` (sem o nome do repositório); nenhum curinga. Se o domínio tiver registro CAA, incluir `letsencrypt.org`. Conferir com `dig sudoku.axmbo.dev` (até 24 h).
5. Esperar o certificado e ligar **"Enforce HTTPS"** (pode levar até uma hora ou mais). Sem arquivo `CNAME` no repositório.

**Repositório**
6. Environment `github-pages`: "Selected branches and tags" só com a branch `main` (remover regra de tag se houver); **sem** revisor obrigatório (CA-006-01).
7. Rulesets: `main` (sem push direto nem force push; conferir os filtros do `ci.yml`, #9: check obrigatório pulado por filtro tende a ficar pendente); tags `v*` (criar, mover e apagar só com bypass dele); `gh-pages` (bloquear exclusão e force push; **não** restringir update, que pode barrar o próprio workflow e não distingue branches).
8. `gh auth status`: conferir os direitos do token que os agentes usam.
9. Executar `iniciar` e conferir `https://sudoku.axmbo.dev/hml/state.sha256`.
10. Prova P1.
11. Enviar **uma tag por vez** (`git push origin <tag>`), nunca `--tags` (há uma tag local de teste, `v0.0.0-assinatura-teste`).

Os agentes usam a credencial dele: ruleset com bypass de admin e travas do `settings.json` não os barram de fato. Tag e release continuam sem autorização permanente.

## Texto proposto para o `PROCESSO.md` §7 (M-006; aprovado em 29/11/2026, aplicar na T10)
**Conflito:** a linha `tag` diz "deploy no Pages" para qualquer tag, na própria execução. Substituir a linha por:

| Gatilho | O que roda |
|---|---|
| tag de pré-versão (`vX.Y.Z-marca`) | verificação da assinatura e do nome, build, Lighthouse (informa, não bloqueia) e atestado de proveniência; sem escrita no repositório nem no Pages |
| fim da execução da tag (workflow da `main`) | nova verificação da assinatura, conferência do atestado de cada arquivo, publicação no endereço de homologação da versão (nunca no endereço principal) e resultado ([ADR 0009](docs/adr/0009-homologacao-no-github-pages.md)) |
| manual na `main` | iniciar o armazenamento, retirar uma versão de homologação, restaurar o site |

E trocar "**SemVer** e CHANGELOG gerado dos commits. Release = tag." por "**SemVer** e CHANGELOG gerado dos commits. Release = tag; a publicação no endereço principal e o destino das tags sem marca de pré-versão dependem de spec própria." Exige aprovação do Diretor e registro no CHANGELOG-processo.

## Divisão da spec
São **11 tarefas**, acima do limite de ~8 (`PROCESSO.md` §5). **Dividida pela linha de permissão** (consulta 01, 8.5; Diretor, 29/11/2026): mesma pasta de spec, um PR e uma revisão por parte; o PR da 006a cita a #40 e o da 006b a fecha.

| Parte | Tarefas | CA que fecham nela | Entrega |
|---|---|---|---|
| **006a**, nada com permissão de escrita | T01 a T07 (7) | 15, 20, 30, 31, 33, 34 (6 CA) | travas, identificação, bibliotecas testadas, E2E com escuta de CSP (fecha a #10) |
| **006b**, publicar e retirar | T08 a T11 (4) | 01 a 14, 16 a 19, 21 a 29, 32, 35, 36 (30 CA) | comando, workflows, runbook e provas |

- As tarefas da 006a produzem evidência parcial de CA que só fecham na 006b; os IDs `CA-006-XX` não mudam.
- Nenhuma parte publica sem ter retirada: tudo o que escreve entra junto na 006b.
- Os CA 16, 18 e 32 têm o E2E na 006a, mas fecham na 006b: os passos manuais ou com tag real deles (T11) só rodam com versão publicada.
- Alternativa descartada: não dividir, como exceção ao §5.

## Orçamento de performance
- Jogo: nenhum JS novo; um elemento HTML só na homologação e uma regra CSS no CSS comum; `base` relativa. Tamanho final `n/d`, medir na T02 contra o ADR 0001.
- Lighthouse na tag compara LCP, TBT, performance, acessibilidade e boas práticas com o ADR 0001 e só informa. Resultados `n/d`. Sem envio a armazenamento externo do LHCI.
- CI: a publicação passa a ter duas execuções; a retirada ocupa o runner durante a janela de cache (cerca de 10 min). Tempo da conferência de atestados: `n/d`, cresce com o número de versões no ar.

## Riscos
- Deploy aceito fora do environment (H1, **confirmado** pela prova P1 em 01/12/2026) → risco aceito para a homologação e barreira antes do endereço principal: [ADR 0009, emenda](../../docs/adr/0009-homologacao-no-github-pages.md#emenda-de-01122026-deploy-aceito-fora-do-environment).
- Credencial compartilhada com os agentes → travas contornáveis, rulesets e regra de processo; risco residual declarado no ADR 0009.
- Atestado de uma versão antiga deixar de verificar (API, retenção, limite de requisições, histórico reescrito) → falha fechada, ruleset na `main`, emergência pelo "Unpublish" do Pages.
- Cache do CDN fazer a conferência no ar falhar ou passar por resposta antiga → prazo igual à janela mais margem; prova P5.
- Reversão em retirada devolve a versão ao ar → o resultado diz; a retirada confirmada nunca é revertida.
- `restaurar` manual publica o que estiver no armazenamento (atestado, mas talvez retirado) → o Diretor confere o registro antes; aviso no runbook.
- Origem compartilhada entre versões e endereço principal → guarda estática, E2E de dados e restrições do ADR 0009.
- `@lhci/cli` pode trazer vulnerabilidade `high` e derrubar o `npm run audit` (não conferido) → conferir na T09; se ocorrer, levar ao Diretor, sem afrouxar o gate.
- Tag em commit anterior a esta entrega não gera artefato: `pages.yml` recusa e informa.
- Minutos e teto de CI → não confirmado (ADR 0006).
