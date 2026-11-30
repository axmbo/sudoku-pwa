# Tarefas 006 — Publicação de homologação

- **Spec:** [spec.md](spec.md) · **Plano:** [plan.md](plan.md)
- **Autores:** `arquiteto` + `eng-testes` · **Análise de consistência:** ok em 29/11/2026, r2 ([analise.md](analise.md))
- **Estado:** revisão 3, corrigida pela [análise r1](analise.md), com manifestos e estimativas. [ADR 0009](../../docs/adr/0009-homologacao-no-github-pages.md) aceito e divisão aprovada pelo Diretor em 29/11/2026; os 4 achados menores da r2 foram corrigidos em seguida.

**Divisão** (plano, "Divisão da spec"; um PR e uma revisão por parte): **006a**, nada com permissão de escrita, T01 a T07; **006b**, publicar e retirar, T08 a T11, com a T08b. Ordem: T01 primeiro; T02; T03; T03b (acrescentada pelo Diretor em 29/11/2026, M-031); T04 e T05 depois de T03b (T05 também usa T02); T04b (acrescentada pelo Diretor em 29/11/2026, M-031) entre o RED e o GREEN da T04, com um só GREEN para as duas; T04c (idem, M-031) depois desse GREEN; T05b (idem, M-031) depois da T05 e antes da T06; T06 depois de T03; T06b (acrescentada pelo Diretor em 29/11/2026, M-031) entre o RED e o GREEN da T06, com um só GREEN para as duas; T07 depois de T02, T04, T04b e T04c. Na 006b: T08 (depois de T04 e T05), T08b (acrescentada pelo Diretor em 30/11/2026, M-031) depois da T08 e antes da T09, T09 (depois de T02 e T06), T10 (depois de T06, T08 e T09), T11. Nenhuma tarefa cria tag, faz push de tag, publica ou muda configuração do GitHub.

**CA por parte, pela coluna de testes:** a 006a fecha sozinha 15, 20, 30, 31, 33 e 34 (a T11 ainda confere o 20 e o 30 no endereço real). Os CA 16, 18 e 32 têm na 006a só o E2E; o passo manual ou com tag real deles é da T11, então fecham na 006b. Total: 006a, 6 CA; 006b, 30.

Regras para os testes de todas as tarefas:

- Nome do teste começa com o CA (`CA-006-XX: ...`).
- Nada de gerar chave nem assinar. O Git desta máquina assina commit e tag por padrão: todo teste que rode Git, direto ou por script, usa `GIT_CONFIG_GLOBAL=/dev/null` e `GIT_CONFIG_NOSYSTEM=1`, com repositórios e remotos só em diretório temporário.
- Recusa e falha conferem o código de saída exato e a mensagem própria (ou `toThrow(/motivo/)`). `status !== 0` e `toThrow()` sem argumento passam com o script ou a função ausentes e não valem.
- Asserção negativa ("não publica", "não contém", "não depende de") só depois de afirmar que o alvo existe (arquivo, job, saída). Teste estático afirma `existsSync` antes de ler.
- Propriedade fast-check: `PROP_TIMEOUT`, seed registrada ao reproduzir falha e gerador provado por mutante manual (`PROCESSO.md` §6).
- Verificação marcada **manual** (Diretor) ou **tag real** não é automatizada e não conta como coberta pelo `npm run check`.
- Em tarefa `tdd: sim`, caso que já passa hoje (comando liberado, regra existente, build comum) fica no mesmo `it` de uma asserção que falha; sozinho nasceria verde sem via 7b.
- Nenhum teste chama o GitHub nem o domínio real: `gh` por executor injetado ou binário falso no `PATH`, e o site no ar por servidor local.

## 006a — nada com permissão de escrita

## T01 — Travas dos agentes

- **CA cobertos:** CA-006-04 (apoio). Entra por decisão do Diretor de 29/11/2026 (travas como parte da spec 006; `notas.md`).
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/agent-guards.test.ts` (CA-006-04) — lê `.claude/settings.json` e aplica a semântica documentada do curinga (`*` vale qualquer texto; ` *` final único também casa o comando sem argumento). Tabela de **negados**: push de tag por nome, `tag <nome>`, `refs/tags/`, `:v...`, `+v...`, `--tags`, `--follow-tags`, `--mirror`, push e exclusão da `gh-pages`, `gh pr merge` com e sem argumento, `gh workflow run`, `gh run rerun`, `gh release` com e sem argumento, `gh api` com cada método de escrita nas quatro formas, com o endpoint antes e depois da flag, com cada flag de campo em `repos/` e em `user/` (com aspas e barra inicial) e com a flag antes do endpoint, e `graphql` com `mutation`. Tabela de **liberados**: `git push -u origin feat/006-homologacao`, push de branch `docs/x`, `git fetch --prune`, `git tag -l`, `gh pr view`, `gh pr create`, `gh pr edit --add-label full-ci`, `gh run list`, `gh run view`, `gh workflow list`, `gh api repos/o/r/pulls --paginate`, `gh api -X GET search/issues`, `gh api graphql -f query=...` de leitura. As regras `deny` que já existem continuam presentes.
  - **Manual** (sessão nova, Claude Code 2.1.278), com comandos inofensivos se a trava falhar: `git push --dry-run origin refs/tags/inexistente`, `gh pr merge --help`, `gh api -X DELETE repos/<o>/<r>/inexistente` negados; um `gh api` de leitura passa. Resultado em `notas.md`.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `.claude/settings.json`, `docs/process/conferencia-claude-code.md` (fatos do formato das regras de Bash e do que elas não pegam)
- **Manifesto de contexto** (lista fechada; ~5,1 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L45-48`
  - `specs/006-homologacao/plan.md#L208-222`
  - `.claude/settings.json`
  - `docs/process/conferencia-claude-code.md`
  - `tests/repo/consultor.test.ts`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 45/82/205 mil (3/8/24 min); `devsecops` 60/84/210 mil (4/8/24 min); fechamento 90/120/155 mil. ctx inicial ~5,1 mil.
- **Agentes:** `eng-testes` → `devsecops`

## T02 — Nome de pré-versão e identificação no build

- **CA cobertos:** CA-006-03, 27, 30, 31, 32
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/release-name.test.ts` — CA-006-27: tabela de aceitos e recusados (`v0.1.0`, zero à esquerda, marca vazia, `+metadado`, barra, quebra de linha no fim, sem `v`); o comando sai 0 no aceito e 1 no recusado, com o nome e o motivo "não é de pré-versão" no stderr.
  - `tests/repo/homolog-plugin.test.ts` — CA-006-30: com a variável há um `meta robots` `noindex, nofollow`; sem ela, nenhum. CA-006-31: `header.homolog` com "Homologação" e o nome igual ao informado, antes de `#app`. CA-006-32: texto real no HTML, sem `aria-hidden`, `aria-live`, `role` de região viva, `tabindex` nem `autofocus`. CA-006-27: nome inválido falha o build com o motivo. CA-006-30: `HOMOLOG_VERSION` presente e vazia falha o build com motivo próprio (build real pelo `vite.config.ts`, em diretório temporário). Os testes definem ou removem a variável explicitamente, sem herdar a do ambiente.
  - Mesmo arquivo, CA-006-03: `vite build` real, com e sem `HOMOLOG_VERSION`, em dois diretórios temporários (nunca `dist/`, timeout próprio): mesma lista de arquivos; JS e CSS byte a byte iguais; o `index.html` difere só pelas duas inserções; **nos dois** builds, todo `src` e `href` de asset começa por `./`, com pelo menos um JS e um CSS conferidos.
  - Mesmo arquivo, CA-006-31 (regra CSS, para não haver isenção pontual): `.homolog` usa `--color-text` e `--color-bg` e não declara `position` `fixed`, `absolute` ou `sticky`. Layout e sobreposição na T07.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/release-name.mjs`, `scripts/build/homolog-plugin.ts`, `vite.config.ts`, `src/ui/styles.css` (regra `.homolog`; visual, conferido no E2E da T07)
- **Manifesto de contexto** (lista fechada; ~5,5 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L41-44`, `#L76-79`, `#L146-149`, `#L173-180`, `#L194-201`
  - `specs/006-homologacao/plan.md#L15-19`, `#L224-250`, `#L271`, `#L285`
  - `vite.config.ts`, `index.html`, `vitest.config.ts`, `tsconfig.json`
  - `src/ui/theme.css#L1-31` (definição de `--color-text` e `--color-bg`), `src/ui/styles.css#L1-60` (uso)
  - `tests/repo/hook-dev.test.ts`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 105/259/518 mil (7/26/60 min); `dev` 53/101/228 mil (4/10/26 min); fechamento 90/120/155 mil. ctx inicial ~5,5 mil.
- **Agentes:** `eng-testes` → `dev`

## T03 — Registro de publicações (decisão pura)

- **CA cobertos:** CA-006-01, 11, 20, 21, 23, 24, 25, 26, 27, 35, 36
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/ledger.test.ts`: nome novo dá `apply` (CA-006-01, 20); outras versões iguais no `next` (CA-006-23); mesmo commit no ar dá `unchanged` (CA-006-21); outro commit recusa com `name-bound-to-other-content`, no ar ou retirada (CA-006-25); nome inválido recusa com `name-not-prerelease` (CA-006-27); retirar nome desconhecido ou já retirado recusa com `not-online` (CA-006-24); retirada com o mesmo commit volta a `online` (CA-006-35); `decide` não altera a entrada congelada (CA-006-11); decidir de novo sobre o registro não gravado dá `apply` (CA-006-26), também com outro commit em nome nunca confirmado (CA-006-36).
  - Mesmo arquivo, `parseLedger` (CA-006-11): JSON ilegível, schema desconhecido, nome repetido ou inválido, estado desconhecido, campo ausente, texto vazio ou só com espaços e `null` lançam com mensagem própria. CA-006-21: `emptyLedger()` é `{ schema: 1, versions: [] }` e passa por `parseLedger(JSON.stringify(...))`.
  - `tests/repo/ledger.prop.test.ts` (fast-check, sequências de operações com poucos nomes e commits, para haver colisão; confirmar = adotar o `next`): o commit de um nome nunca muda (CA-006-25); operar num nome não altera os outros (CA-006-23); nenhum nome some e retirada só volta por publicação dele (CA-006-21, 35); decisão não confirmada não muda a seguinte (CA-006-26, 36); `parseLedger(JSON.stringify(l))` devolve `l` (CA-006-21). Um caso prova que o gerador alcança `apply`, `unchanged` e as três recusas.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/ledger.mjs`
- **Manifesto de contexto** (lista fechada; ~4,6 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L33-36`, `#L49-56`, `#L76-91`, `#L100-123`
  - `specs/006-homologacao/plan.md#L244-274`
  - `scripts/ci/release-name.mjs`
  - `vitest.config.ts`, `tsconfig.json`
  - `src/domain/solver.prop.test.ts#L1-20` (convenção de `PROP_TIMEOUT`)
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 105/259/1034 mil (7/26/119 min); `dev` 53/101/402 mil (4/10/46 min); fechamento 90/120/155 mil. ctx inicial ~4,6 mil.
- **Agentes:** `eng-testes` → `dev`

## T03b — Leitura do registro recusa conteúdo malformado

- **CA cobertos:** CA-006-11. Entra por decisão do Diretor de 29/11/2026 (lacunas achadas no fechamento da T03; `notas.md`).
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/ledger.test.ts` (CA-006-11): `parseLedger` lança com mensagem própria, nunca `TypeError`, em: `versions` que não é lista (texto, inclusive vazio, número, objeto, `null`); item que não é objeto (`null`, texto, número, lista); `name` ou `commit` que não é texto; `commit` vazio ou só com espaços; `files` que não é objeto (`null`, lista, texto); valor de `files` que não é texto ou é vazio ou só com espaços. Os casos e as propriedades da T03 continuam passando.
  - Fora do escopo, sem caso: `decide` (não muda), formato de SHA, `files: {}` e campos extras.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/ledger.mjs`
- **Manifesto de contexto** (lista fechada; ~8,3 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L100-105`
  - `specs/006-homologacao/plan.md#L244-274`
  - `scripts/ci/ledger.mjs`, `scripts/ci/release-name.mjs`
  - `tests/repo/ledger.test.ts`, `tests/repo/ledger-contract.ts`
  - `vitest.config.ts`, `tsconfig.json`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 75/100/200 mil (5/10/23 min); `dev` 40/55/110 mil (3/6/13 min); fechamento 90/120/155 mil. ctx inicial ~8,3 mil.
- **Agentes:** `eng-testes` → `dev`

## T04 — Montagem do site, armazenamento e conferência no ar

- **CA cobertos:** CA-006-11, 14, 20, 21, 22, 23
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/site.test.ts`: a montagem não cria nem altera nada fora de `hml/`, ao publicar e retirar, e `assertIntegrity` lança com arquivo na raiz do armazenamento ou fora de `hml/` (CA-006-14); versões no ar idênticas depois de publicar outra e de retirar (CA-006-20, 21, 23); retirada remove a pasta (CA-006-22); montar não altera o armazenamento e erro no meio da cópia lança com o motivo e não deixa saída utilizável (CA-006-11); `assertIntegrity` lança com arquivo alterado, faltando, sobrando, pasta de versão não listada ou retirada e `state.sha256` ausente ou diferente do registro (CA-006-11); link simbólico ou entrada não regular (FIFO, com timeout) lança no armazenamento (`assertIntegrity`) e no build de entrada (`buildNextSite`) (CA-006-11). Cada fixture recusada difere de uma aceita no mesmo teste só pelo defeito (o link aponta para bytes iguais aos esperados), para a recusa não vir do hash. A montagem grava `hml/state.sha256` igual a `ledgerDigest(next)`, inclusive depois da última retirada, e o site continua não vazio (CA-006-22); `ledgerDigest` é igual para registros iguais com outra ordem de chaves e muda quando muda estado, commit ou hash (CA-006-11).
  - `tests/repo/site.prop.test.ts` (fast-check, sequências publicar/retirar em disco, `numRuns` baixo): pastas em `hml/` = versões no ar, com os hashes do registro, `state.sha256` = `ledgerDigest` do registro e nada fora de `hml/` (CA-006-14, 21, 23).
  - `tests/repo/store-branch.test.ts` (remoto local): cria a branch órfã, sem ancestral comum com a `main`, **só no modo de início**, e recusa o início se ela já existir; fora dele, branch ou `ledger.json` ausente sai com erro próprio e nada é criado (CA-006-21). Commita sem identidade global no ambiente; preparar não muda o remoto (nem no início) e só o envio muda, só em `gh-pages`; envio recusado por hook do remoto ou por remoto adiantado em relação ao commit base sai com erro próprio, sem forçar, remoto inalterado (CA-006-11).
  - `tests/repo/wait-url.test.ts` (busca e relógio injetados, sem rede): publicação exige 200 com o hash, e 200 com hash antigo até o prazo falha (CA-006-11). Retirada (CA-006-22): exige 404, e 200 persistente, 500 ou erro de rede não contam; só conclui depois da janela do `max-age` lido antes da remoção (600 s na falta), contada a partir do primeiro 404, com 404 conferido de novo no fim, e 200 nessa conferência não conclui; sem o instante inicial, conta a partir de agora; instante já vencido não espera, mas confere o 404. Estado no ar (CA-006-11, 21): resumo igual passa; resposta antiga que se atualiza dentro do prazo passa; 404 no início passa; diferente até o prazo, 404 fora do início, 500 e erro de rede falham com o motivo. Raiz (CA-006-14): 200 com o mesmo hash e 404 antes e depois passam; status ou hash diferente do observado falha. `index.html` das outras versões (CA-006-21, 23): igual ao registro passa; diferente ou ausente falha.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/site.mjs`, `scripts/ci/store-branch.sh`, `scripts/ci/wait-url.mjs`
- **Manifesto de contexto** (lista fechada; ~7,0 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L49-56`, `#L100-115`, `#L150-153`
  - `specs/006-homologacao/plan.md#L8-13`, `#L79-135`, `#L244-284` (o plano não traz a assinatura de `wait-url.mjs`)
  - `scripts/ci/ledger.mjs`
  - `tests/repo/verify-tag.test.ts#L1-48` (repositório temporário)
  - `src/domain/solver.prop.test.ts#L1-20` (convenção de `PROP_TIMEOUT`)
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 107/261/1043 mil (7/26/120 min); `dev` 55/103/411 mil (4/10/47 min); fechamento 90/120/155 mil. ctx inicial ~7,0 mil.
- **Agentes:** `eng-testes` → `dev`

## T04b — Armazenamento e montagem falham fechados

- **CA cobertos:** CA-006-11, 21. Entra por decisão do Diretor de 29/11/2026, depois do RED da T04 e antes do GREEN (M-031; `notas.md`).
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/store-branch.test.ts`: remoto inacessível sai 1 com `Erro:`, no `fetch` (com e sem `--init`, nunca tratado como branch ausente, sem `base=` no stdout) e no `push` (CA-006-11, 21); uso incorreto sai 2 (sem comando, comando ou opção desconhecidos, opção sem valor, `--dest` ou `--src` ausente), remoto inalterado (CA-006-11); `--remote` com outro nome é o remoto usado no `fetch` e no `push`, sem tocar o `origin` (CA-006-11, 21); `push --base` com a `gh-pages` apagada no remoto sai 8 e não a recria (CA-006-11).
  - `tests/repo/site.test.ts` (CA-006-11): na publicação, `buildNextSite` lança quando o `buildDir` não bate com os hashes de `operation.files` (arquivo alterado, faltando ou sobrando), com o motivo e o caminho, sem deixar `outDir` utilizável.
  - Os casos da T04 não mudam.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/store-branch.sh`, `scripts/ci/site.mjs`. **Um só GREEN** do `dev` cobre T04 e T04b.
- **Manifesto de contexto** (lista fechada; ~10 mil tokens sem L0, estimado pelos bytes):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L100-105`, `#L150-153`
  - `specs/006-homologacao/plan.md#L8-13`, `#L119-134`, `#L244-285`
  - `tests/repo/store-branch.test.ts`, `tests/repo/site-contract.ts`
  - `tests/repo/site.test.ts#L141-270`, `#L446-504`
  - `vitest.config.ts`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 75/100/200 mil (5/10/23 min); o `dev` e o fechamento são os da T04. ctx inicial ~10 mil.
- **Agentes:** `eng-testes` → `dev` (o GREEN da T04)

## T04c — Recusa do envio quando a `gh-pages` muda durante o envio

- **CA cobertos:** CA-006-11. Entra por decisão do Diretor de 29/11/2026, depois do GREEN da T04 e da T04b (M-031; `notas.md`): o `pre-push` temporário do `store-branch.sh` (`321d846`) não tinha teste.
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/store-branch.test.ts` (CA-006-11): com um `git` falso no `PATH` que altera o remoto temporário entre a conferência e o envio e repassa o resto ao `git` real, `push --base` sai 8 com `envio recusado` quando a `gh-pages` é **apagada** (e não é recriada) e quando é **recuada** para um commit anterior (e fica nele). Cada caso prova que a alteração aconteceu depois da conferência.
- **via 7b para mutantes:** sim — o comportamento já existe no código; o teste nasce verde e o vermelho é provado contra uma cópia do script sem o `pre-push`, no scratchpad, descrito no commit.
- **Arquivos a criar/alterar:** `tests/repo/store-branch.test.ts`
- **Manifesto de contexto** (lista fechada; ~7 mil tokens sem L0, estimado pelos bytes):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/plan.md#L119-134`
  - `scripts/ci/store-branch.sh`
  - `tests/repo/store-branch.test.ts#L1-130` e os casos de recusa do envio
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 70/90/180 mil (5/9/21 min); o fechamento é o da T04. ctx inicial ~7 mil.
- **Agentes:** `eng-testes`

## T05 — Conferência do pedido e da proveniência

- **CA cobertos:** CA-006-03, 04, 05, 06, 07, 08, 09, 10, 11, 12, 24, 27, 28
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/provenance.test.ts` (executor do `gh` e ancestralidade injetados): tudo aprovado dá `ok`; `gh attestation verify` é chamado uma vez por conteúdo distinto (dois arquivos de bytes iguais, uma chamada; diferentes, duas), com repositório, `--source-ref` da tag, `--source-digest` do commit, `--signer-workflow` de `release.yml`, `--deny-self-hosted-runners` e `--limit` maior que 30, conferidos argumento a argumento (CA-006-10, 12); reprova com o `reason` exato em: commit fora da `main` (`commit-not-on-main`, CA-006-08), `gh` recusando (`attestation-rejected`), `gh` indisponível ou sem status (`gh-unavailable`) e lista vazia (`no-files`, `file` nulo) (CA-006-10); com uma reprovação no meio de aprovações, o conjunto reprova e `file` é o reprovado (CA-006-10); com o `gh` recusando com stderr próprio, o `detail` o contém (CA-006-10).
  - `tests/repo/check-request.test.ts` (evento e lista de jobs em fixtures, Git real temporário). Cada recusa de publicação ou de ref confere código 3, `reason`, `stage` e, na recusa da tag, o texto próprio do `Erro:` no `detail`: ref diferente da `main` (`not-main`) e origem com outro caminho de workflow, outro evento ou outro repositório (`origin-not-release`) (CA-006-04); tag leve ou sem assinatura (05), assinatura falsa e lista ausente ou vazia (06), nome divergente (07) e commit fora da `main` (08), todas `tag-rejected`; a lista usada é a da `origin/main`, mesmo com outra no commit da tag, provado pelo conteúdo do arquivo que o executor injetado recebe (CA-006-06); `verify-tag.sh` é chamado antes do nome, provado com executor injetado, e nome sem marca dá `name-not-prerelease` (CA-006-27); commit da tag diferente do da execução ou tag apagada dá `tag-moved` (CA-006-03, 11); `verify-tag`, `build` ou `attest` sem sucesso dá `tag-job-failed` com a etapa do primeiro (CA-006-09, 10). Precedência, com dois defeitos juntos: origem imitada e tag sem assinatura dá a origem (04); tag sem assinatura e job falho dá a tag (05); nome sem marca e job `verify-tag` falho dá o nome (27). Aceitos (código 0, saídas conforme o plano): `measure` falho ou cancelado e execução com conclusão de falha **não** recusam (CA-006-28), sem assinatura real, pela verificação em executor injetado. Manual: `retirar` com `version`, e `iniciar` e `restaurar` sem ela, são aceitos; `retirar` sem `version` (CA-006-24, `version-required`) e `iniciar` ou `restaurar` com ela (CA-006-04, `version-not-allowed`) recusam com código 3, `stage` `check` e motivo gravado. Uso incorreto sai 2. Só o 0 do verificador aceita: executor injetado que devolve 2, 128 ou `null` (sinal) dá código 1, `stage` `check`, `reason` `unexpected` e nenhuma saída `commit` (CA-006-05, 06). `inputs.version` vazia ou só com espaços vale como ausente (um caso com cada): `iniciar` e `restaurar` são aceitos e `retirar` recusa com `version-required` (CA-006-04, 24). `inputs.version` com quebra de linha sai numa linha só, com espaço, sem criar chave (CA-006-24).
  - `tests/repo/verify-published.test.ts` (CA-006-12; `gh` por executor injetado ou falso no `PATH`, download injetado ou de servidor local): lista os arquivos pelo registro; passa (código 0) só com todos os arquivos conferidos e a cópia alterada reprovada; confere a proveniência como o `provenance.mjs` (mesmos argumentos no executor); reprova, com o código exato e o motivo, citando o arquivo quando houver, em: bytes diferentes do hash do registro, download ausente, `gh` recusando (origem simulada) ou indisponível, commit fora da `main`, versão fora do registro e lista de arquivos vazia; se o executor aprovar a cópia alterada, a conferência inteira falha. Códigos e `reason` conforme a tabela do plano, inclusive versão **retirada** no registro (3, `not-online`), registro ausente ou ilegível (4, `storage-corrupt`), argumento desconhecido ou obrigatório ausente (2) e erro inesperado, como download que lança (1, `unexpected`). A recusa real de outra origem é só tag real.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/provenance.mjs`, `scripts/ci/check-request.mjs`, `scripts/ci/verify-published.mjs`
- **Manifesto de contexto** (lista fechada; ~8,8 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L41-48`, `#L60-79`, `#L92-104`, `#L116-119`, `#L127-130`, `#L135-138`
  - `specs/006-homologacao/plan.md#L49-78`, `#L93-99`, `#L136-164`, `#L287-314`
  - `scripts/ci/verify-tag.sh`, `scripts/ci/release-name.mjs`, `scripts/ci/ledger.mjs`
  - `tests/repo/verify-tag.test.ts#L1-48`, `#L105-130` (assinatura falsa)
  - `vitest.config.ts`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 109/263/525 mil (7/26/61 min); `dev` 57/105/235 mil (4/10/27 min); fechamento 90/120/155 mil. ctx inicial ~8,8 mil.
- **Agentes:** `eng-testes` → `dev`

## T05b — Guardas da conferência: referência da `main`, ordem das recusas e entrada ilegível

- **CA cobertos:** CA-006-04, 06, 08, 09, 12, 27. Entra por decisão do Diretor de 29/11/2026, depois do GREEN da T05 (M-031; `notas.md`): comportamento de `cbc6a9f` e `198077a` sem teste.
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/check-request.test.ts`, referência (CA-006-06, 08): com uma tag e, em outro caso, uma branch local chamadas `origin/main` apontando para um commit fora da `main`, o pedido continua conferido contra `refs/remotes/origin/main`: commit fora da `main` é recusado (3, `tag-rejected`, `tag-verify`) e a lista de assinantes usada é a de `refs/remotes/origin/main`.
  - `tests/repo/verify-published.test.ts`, referência (CA-006-12): sem `--main-ref`, nas mesmas duas armadilhas, versão cujo commit está fora da `main` reprova com o código e o motivo `commit-not-on-main`.
  - `tests/repo/check-request.test.ts`, ordem (CA-006-04, 27), com dois defeitos juntos: ref diferente da `main` e origem imitada dá `not-main`; nome sem marca e commit da tag diferente do da execução dá `name-not-prerelease`.
  - `tests/repo/check-request.test.ts`, entrada ilegível (CA-006-04, 09): evento ilegível e, na publicação, lista de jobs ilegível saem 1, `stage` `check`, `reason` `unexpected`, sem saída `commit`.
- **via 7b para mutantes:** sim — o comportamento já existe no código; os testes nascem verdes e o vermelho de cada grupo é provado contra uma cópia do script sem a proteção, no scratchpad, descrito no commit.
- **Arquivos a criar/alterar:** `tests/repo/check-request.test.ts`, `tests/repo/verify-published.test.ts` (e `tests/repo/git-fixture.ts`, se a armadilha pedir apoio). O `plan.md` já foi corrigido junto com esta seção.
- **Manifesto de contexto** (lista fechada; ~12 mil tokens sem L0, estimado pelos bytes):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/plan.md#L49-78`, `#L91`, `#L136-142`
  - `scripts/ci/check-request.mjs`, `scripts/ci/verify-published.mjs#L195-256`
  - `tests/repo/git-fixture.ts`
  - `tests/repo/check-request.test.ts#L1-232`, `#L427-512`, `#L633-680`
  - `tests/repo/verify-published.test.ts#L1-150` e o caso de `commit-not-on-main` (perto da linha 272)
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 75/100/200 mil (5/10/23 min); fechamento 90/120/155 mil. ctx inicial ~12 mil.
- **Agentes:** `eng-testes`

## T06 — Relatório e medição

- **CA cobertos:** CA-006-02, 09, 10, 11, 13, 22, 24, 25, 27, 28
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/report.test.ts`: sucesso e `unchanged` com tag e endereço, sem "nada novo foi publicado" (CA-006-02); recusa e falha com etapa, motivo e a frase (CA-006-02, 11), inclusive montagem (CA-006-09), atestado (CA-006-10), nome publicado com outro conteúdo (CA-006-25) e nome que não é de pré-versão (CA-006-27); estado não confirmado diz "estado no ar não confirmado" e nunca a frase (CA-006-11); retirada concluída (CA-006-22) ou não, com motivo (CA-006-24); medição no resumo da tag, e publicação sem medição mostra `n/d` (CA-006-13).
  - Mesmo arquivo, `toOutcome`: um caso por linha da tabela "Resultado ao Diretor" do plano; a primeira situação que casa dá a etapa; `skipped` nunca vira sucesso; cancelado sem saída vira `cancelled`; divergência no `prepare` dá estado não confirmado; reversão com sucesso e `restored=next` dá publicação confirmada pela reversão, ou, na retirada, concluída ou `retire-unfinished` (inclusive com `settle` falho ou cancelado), e nunca "não aplicada" (CA-006-22); reversão com sucesso e `restored=previous` dá falha com estado inalterado; reversão falha, pulada ou cancelada dá não confirmado, **mesmo com `restored` preenchido** (resposta 16 da spec; linha 7 da tabela) (CA-006-02, 09, 10, 11, 24). O comando lê `NEEDS_JSON`, sai 0 em `published`, `unchanged`, `initialized`, `restored` e `retired` e 1 nos demais, com o texto do resultado conferido; sem a operação (o `check` falhou antes), deduz `publish` do evento `workflow_run` (CA-006-02). Argumento desconhecido, `NEEDS_JSON` ausente ou ilegível e operação indeduzível saem 2 (CA-006-02). `--operation` e `--version` só com espaços valem como ausentes e são deduzidas do evento (CA-006-02).
  - Mesmo arquivo, sem código de saída nas entradas: cada motivo de recusa listado no plano dá `refused`; `tag-job-failed`, `provenance`, `storage-corrupt` e `unexpected` dão `failed` (CA-006-02, 09, 10, 11, 24, 25, 27). O `url` de `published`, também quando confirmada pela reversão, e o de `unchanged` vêm do `prepare`, com valores diferentes no `deploy` e na reversão (CA-006-02).
  - `tests/repo/report.prop.test.ts` (fast-check sobre `RunFacts`: resultado de cada job, operação e saídas `decision`, `confirmed`, `restored` e `concluded`): sucesso só com `check` e `prepare` bem-sucedidos e `unchanged`, `confirmed` do `deploy` ou reversão bem-sucedida com `restored=next`; `check` sem sucesso nunca altera o estado (CA-006-02); "nada novo foi publicado" aparece se e somente se o resultado é recusa ou falha com estado inalterado; com `check` e `prepare` bem-sucedidos, `apply`, sem `confirmed` e sem reversão bem-sucedida, o estado é não confirmado (CA-006-11). Um caso prova que o gerador alcança todo `kind` e os dois valores de `live`.
  - `tests/repo/measure.test.ts` (fixtures no formato do relatório do Lighthouse): cada métrica contra o ADR 0001 no limite e logo além dele: LCP 2500 ms, TBT 200 ms, performance 90, acessibilidade 100, boas práticas 95 (CA-006-13); relatório ausente, ilegível ou sem a métrica vira `n/d`, nunca `met`; uma falha com outra ausente dá `not-met`, e todas as presentes dentro com uma ausente dá `n/d`; abaixo do orçamento ou `n/d`, o comando sai 0 e grava o resultado (CA-006-28).
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/report.mjs`, `scripts/ci/measure.mjs`
- **Manifesto de contexto** (lista fechada; ~6,3 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L37-40`, `#L76-83`, `#L92-104`, `#L108-111`, `#L116-119`, `#L131-138`, `#L235`
  - `specs/006-homologacao/plan.md#L93-99`, `#L33`, `#L59`, `#L165-199`, `#L265`, `#L306-343`
  - `docs/adr/0001-stack-e-ferramentas.md#L34-49`
  - `vitest.config.ts`
  - `src/domain/solver.prop.test.ts#L1-20` (convenção de `PROP_TIMEOUT`)
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 106/260/519 mil (7/26/60 min); `dev` 54/102/229 mil (4/10/26 min); fechamento 90/120/155 mil. ctx inicial ~6,3 mil.
- **Agentes:** `eng-testes` → `dev`

## T06b — Guardas do relatório e da medição: códigos de saída e entradas de forma errada

- **CA cobertos:** CA-006-02, 11, 13, 28. Entra por decisão do Diretor de 29/11/2026, entre o RED e o GREEN da T06 (M-031; `notas.md`): comportamento do contrato sem teste. Um só GREEN atende T06 e T06b.
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/measure.test.ts`, saídas (CA-006-13, 28): argumento desconhecido, `--report` ausente e `--out` ausente saem 2; `--out` que não pode ser gravado sai 1; relatório com JSON válido de forma errada (`null`, lista, número) sai 0 e grava `n/d`.
  - `tests/repo/report.test.ts`, erro inesperado (CA-006-02): resumo que não pode ser gravado (`GITHUB_STEP_SUMMARY` apontando para um diretório) sai 1, com resultado que sairia 0.
  - Mesmo arquivo, forma errada (CA-006-02, 11): `NEEDS_JSON` `null`, lista, número e entrada de job que não é objeto saem 2, sem resumo; medição com JSON válido de forma errada (`null`, `{}`, linhas que não são lista) aparece como `n/d`, nunca como dentro do orçamento, e não muda o código.
  - Mesmo arquivo, operação inválida (CA-006-02): `--operation` fora de `publish`, `retire`, `init` e `restore` sai 2, mesmo com evento que permitiria deduzir.
- **via 7b para mutantes:** não — os scripts não existem; todos os testes nascem vermelhos.
- **Arquivos a criar/alterar:** `tests/repo/report.test.ts`, `tests/repo/measure.test.ts` (e `tests/repo/report-contract.ts`, se preciso). O `plan.md` já foi corrigido junto com esta seção.
- **Manifesto de contexto** (lista fechada; ~11 mil tokens sem L0, estimado pelos bytes):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/plan.md#L165-199`
  - `tests/repo/report-contract.ts`, `tests/repo/measure.test.ts`
  - `tests/repo/report.test.ts#L1-66`, `#L564-881`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 75/118/236 mil (5/12/27 min); fechamento junto com o da T06. ctx inicial ~11 mil.
- **Agentes:** `eng-testes`

## T07 — E2E do site montado

- **CA cobertos:** CA-006-15, 16, 17, 18, 19, 20, 22, 29, 30, 31, 32, 33, 34
- **tdd:** isento — teste de invariante sobre estado existente sem código de produção novo (o vermelho é provado uma vez e descrito no commit); `playwright.config.ts` é configuração de build/CI
- **Testes esperados:**
  - `e2e/homologacao.spec.ts`: duas versões montadas pelos scripts reais (armazenamento da segunda composto como no plano) e um build comum, servidos como arquivos estáticos. Jornadas: primeira abertura com dados plantados (localStorage, sessionStorage, IndexedDB, Cache Storage, cookie), conferidos como presentes antes, igual à de um contexto limpo (CA-006-33); jogar nas duas versões sem alterar os dados plantados do principal e da outra (CA-006-15, 34); só `GET` de arquivos do site na própria origem, nada gravado no aparelho e zero `securitypolicyviolation`, ouvido desde antes da carga (CA-006-16); toque emulado (CA-006-17) e só teclado, com foco visível, sem parada na identificação (CA-006-18, 32); árvore acessível igual à do build comum salvo a identificação e axe sem sérias ou críticas (CA-006-19, 32); duas pastas abrem, cada uma com o próprio nome (CA-006-20); abre direto, sem tela de acesso, e com `noindex` (CA-006-29, 30); identificação visível sem rolar e sem sobrepor grade ou controles em 320 px, normal e com texto a 200% (`TEXT_200` de `e2e/a11y.spec.ts`; estilo injetado violaria a CSP) (CA-006-31); pasta removida e recarga dá 404, a outra segue (CA-006-22).
  - A escuta de `securitypolicyviolation` **não existe hoje**: nasce aqui, e é ela que permite fechar a #10 depois do merge. Controle positivo em toda execução: depois de exigir zero violações e conferir as requisições, o teste provoca uma (imagem de origem externa, barrada pela CSP) e exige que a escuta a registre (CA-006-16).
  - `tests/repo/storage-guard.test.ts` (CA-006-15, 33, 34): varre `src/` e `index.html`, fora os testes, atrás de `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `document.cookie`, `cookieStore`, `navigator.storage` e `serviceWorker`; afirma que varreu arquivos.
  - Vermelho provado uma vez, em cópias no scratchpad, descrito no commit: build sem a variável (30 a 32); identificação fixa sobre a grade (31); código que lê, grava e apaga armazenamento (15, 33, 34 e a guarda); requisição a terceiro (16); recurso que viola a CSP, acusado pela escuta (16, #10); controle sem teclado (18); controle sem nome acessível só na homologação (19); as duas pastas com o mesmo build (20); pasta não removida (22); controle que ignora toque (17); tela de acesso na frente do jogo (29).
  - Limites: o jogo não grava nada hoje, então 15, 33 e 34 passam por ausência de escrita. CA-006-29 aqui é local (real: manual); 17 e 19 reais só no Android; cache do 22 só com tag real. Se um E2E falhar por defeito, abrir tarefa de correção com vermelho próprio (`PROCESSO.md` §6).
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `e2e/homologacao.spec.ts`, servidor estático em `e2e/`, `tests/repo/storage-guard.test.ts`, `playwright.config.ts`
- **Manifesto de contexto** (lista fechada; ~10,8 mil tokens sem L0):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L49-52`, `#L108-111`, `#L142-149`, `#L154-201`
  - `specs/006-homologacao/plan.md#L13`, `#L205-206`, `#L276-285`, `#L347-391`
  - `playwright.config.ts`, `e2e/helpers.ts`, `e2e/fumaca.spec.ts`, `e2e/a11y.spec.ts#L176-200` (`TEXT_200`)
  - `scripts/ci/site.mjs`, `scripts/ci/ledger.mjs`, `scripts/build/homolog-plugin.ts`
  - `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/main.tsx`, `src/ui/styles.css#L1-60` e a regra `.homolog`
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 111/265/662 mil (8/26/76 min); fechamento 90/120/155 mil. ctx inicial ~10,8 mil.
- **Agentes:** `eng-testes`

## 006b — publicar e retirar

## T08 — Comando de publicação (`pages-apply.mjs`)

- **CA cobertos:** CA-006-08, 10, 11, 12, 14, 21, 22, 23, 24, 25, 26, 35, 36. Escopo ampliado por decisão do Diretor de 30/11/2026: [#42](https://github.com/axmbo/sudoku-pwa/issues/42) e [#43](https://github.com/axmbo/sudoku-pwa/issues/43) (M-031; `notas.md`).
- **tdd:** sim
- **Testes esperados:**
  - `tests/repo/pages-apply.test.ts` (comando real sobre remoto local, copiado para pasta sem `node_modules`): recusa sai com o motivo, sem saída de site e sem mudar o remoto (CA-006-24, 25); `unchanged` informa a URL e não grava (CA-006-21); preparado e não confirmado deixa o remoto igual, e a nova execução aplica, com o mesmo ou outro commit (CA-006-11, 26, 36); depois de recusa ou falha, a retirada segue retirada (CA-006-11); retirada confirmada e republicada volta com a mesma pasta (CA-006-35).
  - Contrato (`gh` falso no `PATH`, servidor local com `cache-control` de `max-age` 0 ou 1 em **toda** resposta, inclusive 404, senão a falha espera 600 s; margem zero; processo assíncrono para o servidor responder): um caso por código de saída de 0 a 8, com o `reason` exato; todo código diferente de 0 e 2 grava `stage`, `reason` e `detail` em `GITHUB_OUTPUT` temporário. Nos aceitos, o `gh` falso registrou as chamadas esperadas. Casos: `prepare` não muda o remoto (CA-006-11); falta de branch ou de registro sai 4 em publicar, retirar e restaurar (CA-006-21); `init` passa com 404 ou resumo vazio no ar, sem criar a branch no `prepare` e criando no `confirm`, sai 4 com branch existente e 6 com estado no ar de um registro não vazio (CA-006-21); estado no ar divergente sai 6 sem montar (CA-006-11); proveniência recusada de arquivo novo sai 5 (CA-006-10) e commit fora da `origin/main`, com Git real, sai 5 (CA-006-08); com proveniência recusada de versão antiga, publicar sai 5, retirar **outra** versão sai 5 (CA-006-24) e a retirada **dessa** versão passa (CA-006-22, 23); `restore` com arquivo recusado sai 5 (CA-006-10); `confirm` só envia depois de conferir no ar, conferência falha sai 7 com remoto igual e envio recusado sai 8 (CA-006-11); `confirm` de retirada confirmada grava `confirmed` e `gone_since` (CA-006-22); raiz alterada sai 7 (CA-006-14); `restore --expect` devolve `previous` ou `next`, sai 4 com terceiro resumo, não compara com o ar e não envia (CA-006-11). Uso incorreto sai 2 e erro inesperado sai 1, remoto inalterado (CA-006-11).
  - Ambiente e arquivos: `prepare` sem `GITHUB_REPOSITORY` sai 2, e o `gh` falso recebe o repositório dela (CA-006-10); `confirm`, só com `--work-dir`, usa o remoto e a margem do `prepare` (`--remote` com outro nome recebe o envio; a falha de conferência não espera a margem padrão) (CA-006-11, 21); o `ledger.json` enviado é o `next` (no `init`, o vazio, com o `state.sha256` dele) e o `site/` do armazenamento é igual a `<work-dir>/site` (CA-006-21); recusa de proveniência com stderr de várias linhas no `gh` falso grava `detail` numa linha só, com espaço, sem criar chave (CA-006-10). `--version`, `--commit`, `--build-dir` e `--expect` vazias ou só com espaços valem como ausentes: `init` e `restore` com elas saem 0, como sem as opções (`restore` sem a saída `restored`) (CA-006-11, 21), e sai 2, remoto inalterado, o `publish` sem uma de `--version`, `--commit` ou `--build-dir` e o `retire` sem `--version` (CA-006-11, 24).
  - `settle` (CA-006-22): sem `confirmed` nem `restored=next`, `concluded=false` sem esperar, sai 0; com qualquer um dos dois e 404, conclui; com a URL ainda em 200, nunca `concluded=true`, sai 7 com `stage` `settle` e `reason` `cache-window-incomplete`; valores vazios, como o YAML os entrega, não viram erro de uso nem encurtam a janela (sem `--since`, o tempo decorrido é de pelo menos `max-age`; só limite inferior).
  - `tests/repo/verify-published.test.ts` (CA-006-12; #42), vermelho próprio: na cópia alterada, falha do `gh` por motivo que não seja atestado recusado (rede, limite, autenticação) não conta como recusa e reprova a conferência. A forma (pela mensagem do `gh` ou reconferindo um original) a tarefa decide.
  - `tests/repo/wait-url.test.ts` (CA-006-11, 21, 23; #43), vermelho próprio: cada requisição tem limite de tempo, e o prazo é único para o conjunto de versões.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `scripts/ci/pages-apply.mjs`, `scripts/ci/verify-published.mjs` (#42), `scripts/ci/provenance.mjs` (#42, se a forma pedir), `scripts/ci/wait-url.mjs` (#43)
- **Manifesto de contexto** (lista fechada por agente, sem L0, a ~4 caracteres por token: `eng-testes` ~13,5 mil; `dev` ~10,7 mil, sem contar os testes novos da tarefa):
  - Os dois:
    - `CLAUDE.md` (L0, automático)
    - `docs/estado.md#L5`, `#L8`
    - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
    - `specs/006-homologacao/spec.md#L53-56`, `#L72-75`, `#L80-91`, `#L96-123`, `#L127-130`, `#L150-153`
    - `specs/006-homologacao/plan.md#L13`, `#L79-138`, `#L306-314`
    - `specs/006-homologacao/notas.md#L42-43`, `#L49-50`, `#L53-54`, `#L65`, `#L67` (avisos para esta tarefa)
    - `specs/006-homologacao/revisao-r1.md#L13-14` (minors 1 e 2), `#L16-17` (nits 4 e 5)
    - `package.json#L11-25` (`scripts`; não ler o `package-lock.json`), `tsconfig.json`, `vitest.config.ts`
    - `scripts/ci/ledger.mjs#L6-54`, `#L116-134`; `scripts/ci/site.mjs#L14-81`; `scripts/ci/store-branch.sh#L1-6` (a interface está no plano)
    - Definição de `testes_novos`: testes do projeto depois da tarefa menos os de antes (total, não arquivos)
  - Só `eng-testes`:
    - `PROCESSO.md#L144-149` (TDD, §6)
    - `scripts/ci/wait-url.mjs#L16-17`, `#L120-155`; `scripts/ci/provenance.mjs#L30-73`; `scripts/ci/verify-published.mjs#L32-41`, `#L152-173`
    - `tests/repo/git-fixture.ts#L8-16`, `#L46-67`, `#L81-92`; `tests/repo/site-contract.ts#L37-66`, `#L83-118`
    - `tests/repo/store-branch.test.ts#L65-103`, `#L127-135` (remoto local)
    - `tests/repo/verify-published.test.ts#L27-145` (carga e fixtures), `#L195-216` (casos da cópia alterada), `#L388-451` (servidor local e `gh` falso)
    - `tests/repo/wait-url.test.ts#L1-107` (contrato, servidor e relógio falsos), `#L332-365` (`index.html` das versões)
  - Só `dev`:
    - `scripts/ci/wait-url.mjs`, `scripts/ci/provenance.mjs`
    - `scripts/ci/verify-published.mjs#L1-12`, `#L32-54`, `#L94-173`, `#L222-239`
    - os testes novos ou alterados no RED desta tarefa
- **Estimativa** (tokens reabertos em 30/11/2026, M-031; minutos pela M-038; otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 186/271/541 mil (1,9/5,9/19,2 min); `dev` 131/212/477 mil (3,5/8,4/11,2 min); fechamento 90/120/155 mil (1,4/1,7/2,4 min). ctx inicial ~13,5 mil (`eng-testes`) e ~10,7 mil (`dev`).
- **Agentes:** `eng-testes` → `dev`

## T08b — Guardas do `pages-apply.mjs` que protegem o site no ar

- **CA cobertos:** CA-006-11, 14, 21, 22. Entra por decisão do Diretor de 30/11/2026, depois do GREEN da T08 (M-031; `notas.md`): "T08b enxuta", só os quatro grupos abaixo. As demais lacunas da T08 ficam registradas nas notas, sem teste.
- **tdd:** sim
- **Testes esperados** (todos em `tests/repo/pages-apply.test.ts`):
  - Padrões (CA-006-21 a URL, CA-006-11 a margem), sem `--base-url` ou sem `--margin`: um módulo carregado por `node --import`, passado no argv só ao comando (não por `NODE_OPTIONS`), troca o `fetch` por um falso em memória, que registra as URLs, falha em endereço fora de `https://sudoku.axmbo.dev/` e **nunca** chama o `fetch` original (substitui, só aqui, o servidor local das regras; exceção autorizada pelo Diretor em 30/11/2026); para a margem, o mesmo módulo simula o relógio (`Date.now` e `setTimeout`). `publish` sem `--base-url` só pede URLs sob a base padrão e informa `url` = `https://sudoku.axmbo.dev/hml/<tag>/`; `prepare` sem `--margin`, com `max-age=0` e estado divergente, sai 6 (`live-state-diverged`) depois de 120 s simulados (mais de 110, no máximo 120), sem esperar o tempo real.
  - Segundos inválidos (CA-006-11, 22): `--margin` no `prepare`, `--since` e `--max-age` no `settle`, cada um com um valor não numérico e um negativo, saem 2 com `Uso:` e "não é um número de segundos", sem mudar o remoto nem gravar saída. Usar a forma `--opção=valor`: em argumentos separados, o `parseArgs` recusa o `-1` como ambíguo e o teste passaria sem a guarda.
  - `restore` sem resposta (CA-006-11, 14): conexão derrubada só em `hml/state.sha256` (a leitura do `max-age`) e, noutro caso, só na raiz: sai 6 (`live-state-diverged`), sem `<work-dir>/site` e com o remoto igual. Resposta sem o cabeçalho `max-age` não é falha (vale 600 s) e fica fora do caso.
  - `confirm` (CA-006-11): publicação com um arquivo que não é o `index.html` alterado depois do deploy (um caso para cada um dos outros arquivos do build) sai 7 (`url-check-failed`), cita a URL do arquivo no `detail`, não grava `confirmed` e não envia. Os casos atuais só alteram o `index.html`, que o `waitOnline` confere de novo.
- **via 7b para mutantes:** sim — o comportamento já existe no código; os testes nascem verdes e o vermelho de cada grupo é provado contra uma cópia do script sem a proteção (outra URL base, outra margem, sem a guarda de segundos, `restore` sem a falha de leitura, `confirm` sem conferir cada arquivo), no scratchpad, descrito no commit.
- **Arquivos a criar/alterar:** `tests/repo/pages-apply.test.ts` (e um módulo de apoio em `tests/repo/`, se o `fetch` falso pedir). Sem código de produção; se um caso falhar contra o código atual, parar e relatar. O `plan.md` já foi corrigido junto com esta seção.
- **Manifesto de contexto** (lista fechada; 9,1 mil tokens sem L0, a ~4 caracteres por token):
  - `CLAUDE.md` (L0, automático)
  - `docs/estado.md#L8`
  - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
  - `specs/006-homologacao/spec.md#L53-56`, `#L100-104`, `#L108-111`, `#L150-153`
  - `specs/006-homologacao/plan.md#L10`, `#L89-117`
  - `scripts/ci/pages-apply.mjs#L1-12`, `#L63-65`, `#L92-99`, `#L165-206`, `#L260-302`, `#L441-465`, `#L472-532`
  - `scripts/ci/wait-url.mjs#L30-40`, `#L107-114`, `#L150-185`
  - `tests/repo/pages-apply.test.ts#L34-105`, `#L158-197`, `#L275-411`, `#L822-847`, `#L979-1004`, `#L1064-1121`
  - `tests/repo/site-contract.ts#L37-66`, `#L89-95`; `tests/repo/git-fixture.ts#L8-16`
  - `PROCESSO.md#L144-149` (TDD, §6)
  - `package.json#L11-25` (`scripts`; não ler o `package-lock.json`), `tsconfig.json`, `vitest.config.ts`
  - Definição de `testes_novos`: testes do projeto depois da tarefa menos os de antes (total, não arquivos)
- **Estimativa** (otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 71/132/264 mil (1,9/5,3/7,4 min); fechamento 80/92/122 mil (1,4/1,7/2,4 min). ctx inicial ~9,1 mil.
- **Agentes:** `eng-testes`

## T09 — Execução da tag (`release.yml`)

- **CA cobertos:** CA-006-01, 03, 04, 05, 06, 07, 08, 09, 10, 13, 27, 28
- **tdd:** isento — configuração de build/CI; os casos novos de `verify-tag.test.ts` são teste de invariante sobre estado existente sem código de produção novo (vermelho provado uma vez)
- **Testes esperados:**
  - `tests/repo/release-workflow.test.ts` (estático, sobre o texto, sem dependência nova; escrito antes do YAML): gatilho só em tags `v*`, nome `release`, e nenhum outro workflow com `contents`, `pages`, `id-token` ou `attestations` em `write` nem `write-all` (o `security-events: write` do CodeQL fica) (CA-006-04); em `release.yml`, escrita só `id-token` e `attestations`, só no job `attest`; sem `contents: write`, `pages` nem environment (CA-006-04); cadeia `verify-tag` → `build` → `attest`, sem `if:` com `always()`, `failure()` ou `cancelled()` nem `continue-on-error` nesses três (CA-006-01, 05, 09, 10); nome conferido em passo posterior à assinatura (CA-006-27); lista vinda da `main` (CA-006-06); `build` sem outro `ref` e com `HOMOLOG_VERSION` igual à tag, por `env` (CA-006-03); `measure` existe, está fora das dependências diretas e indiretas de `attest`, tolera falha no job e nos passos, com tempo do passo menor que o do job, e envia o resultado como artefato (CA-006-13, 28); atestado sobre todos os arquivos do artefato (CA-006-10); actions por SHA; nenhuma expressão de evento dentro de `run:`; todo job que roda `node` ou script de `scripts/ci/` que chama Node tem, antes, `actions/setup-node` com `node-version-file: .nvmrc` e sem `node-version`: em Node antigo, o comando guardado por `import.meta.main` sairia 0 sem conferir (CA-006-27; Diretor, 30/11/2026).
  - `tests/repo/verify-tag.test.ts`: citar CA-006-05 (REL-04, sem assinatura), 06 (REL-04, lista ausente e vazia), 07 (REL-01) e 08 (REL-02), sem mudar o que os REL verificam. Caso novo CA-006-06: assinatura falsa com lista **não vazia** sai 1 com "assinatura ... inválida ou de chave fora do allowed_signers" (hoje não existe). Nasce verde: provar o vermelho contra cópia do script sem o `verify-tag` final, no scratchpad, e descrever no commit.
  - Fora do automatizado: assinatura válida de chave não listada e aceitação de tag válida (manual e tag real); falha de montagem e de atestado não são induzidas ao vivo (CA-006-09, 10 só por teste estático e unitário).
  - Conferências sem teste: `npm run audit` com `@lhci/cli`; permissões exigidas por `actions/attest` na versão fixada; uma rodada local do LHCI com `measure.mjs` sobre o relatório real, sem `n/d` indevido (o `n/d` esconderia campo lido errado; sem navegador, fica para a tag real). Campo divergente não se corrige nesta tarefa isenta: volta ao Orquestrador para ciclo próprio, com vermelho em `tests/repo/measure.test.ts` (`PROCESSO.md` §6).
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `.github/workflows/release.yml`, `package.json`, `package-lock.json` (`@lhci/cli` 0.16.1), configuração do LHCI
- **Manifesto de contexto** (lista fechada por agente, sem L0, a ~4 caracteres por token: `eng-testes` ~8,0 mil; `devsecops` ~7,2 mil, sem contar os testes novos da tarefa):
  - Os dois:
    - `CLAUDE.md` (L0, automático)
    - `docs/estado.md#L5`, `#L8`
    - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
    - `specs/006-homologacao/spec.md#L33-36`, `#L41-48`, `#L60-79`, `#L92-99`, `#L131-138`
    - `specs/006-homologacao/plan.md#L15-30` (nome, build e jobs de `release.yml`), `#L60` (jobs sem `name`), `#L190-198` (medição)
    - `specs/006-homologacao/notas.md#L79` e `specs/006-homologacao/revisao-r1.md#L25-27` (`setup-node` e `import.meta.main`)
    - `.github/workflows/release.yml`, `.github/workflows/codeql.yml`
    - `scripts/ci/release-name.mjs`, `tsconfig.json` (`package-lock.json` não se lê)
    - Definição de `testes_novos`: testes do projeto depois da tarefa menos os de antes (total, não arquivos)
  - Só `eng-testes`:
    - `PROCESSO.md#L144-149` (TDD, §6)
    - `package.json#L11-25` (`scripts`), `vitest.config.ts`
    - `.github/workflows/ci.yml#L22-43`, `.github/workflows/mutation.yml#L15-22` (permissões e `setup-node` dos outros workflows)
    - `scripts/ci/verify-tag.sh`; `scripts/ci/measure.mjs#L1-3`, `#L96-141` (uso e códigos de saída)
    - `tests/repo/verify-tag.test.ts`; `tests/repo/git-fixture.ts#L10-16`, `#L46-54`, `#L81-92`; `tests/repo/site-contract.ts#L48-50`
  - Só `devsecops`:
    - `PROCESSO.md#L178-188` (pipelines; a linha `tag` só muda na T10, aqui vale o plano); `docs/adr/0006-plataforma-versionamento-ci.md#L58-61`
    - `specs/006-homologacao/plan.md#L137` (proveniência), `#L237-238`, `#L242`, `#L449`, `#L460`; `specs/006-homologacao/notas.md#L28` (base `./`)
    - `package.json`, `vite.config.ts`, `.gitignore`, `.prettierignore`, `eslint.config.mjs#L7-20`
    - `.github/workflows/ci.yml#L22-43`, `#L81-87` (actions já fixadas por SHA)
    - `scripts/ci/verify-tag.sh#L1-15` (uso), `scripts/ci/measure.mjs`
    - `tests/repo/release-workflow.test.ts` (do RED); `tests/repo/verify-tag.test.ts#L62-75` (REL-03, que o YAML mantém; linhas de antes do RED)
- **Estimativa** (pela M-038, 30/11/2026; otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 92/141/353 mil (1,9/6,7/19,2 min); `devsecops` 94/101/253 mil (4,9 min nas três faixas: um só real na camada); fechamento 80/92/122 mil (1,4/1,7/2,4 min). ctx inicial ~8,0 mil (`eng-testes`) e ~7,2 mil (`devsecops`).
- **Agentes:** `eng-testes` → `devsecops`

## T10 — Publicação a partir da `main` (`pages.yml`)

- **CA cobertos:** CA-006-01, 02, 04, 05, 06, 07, 08, 09, 10, 11, 13, 21, 26, 28, 29
- **tdd:** isento — configuração de build/CI
- **Testes esperados:** `tests/repo/pages-workflow.test.ts` (estático, antes do YAML, mesmas regras da T09), com ajuste pela `eng-testes` da exceção de escrita do teste de CA-006-04 para incluir `pages.yml`. Esta tarefa cria os jobs `check`, `prepare`, `deploy`, `rollback` e `report`, só com `workflow_run`; `workflow_dispatch`, o caminho manual do `check` e do `prepare`, o `run-name` manual e o job `settle` são da T11:
  - gatilho `workflow_run` de `release`, `types: [completed]`, sem filtro de branch nem `if` pela conclusão (CA-006-01, 02), e sem gatilho `push`, `pull_request` ou `schedule` (CA-006-04);
  - concorrência no nível do workflow, `group: pages`, `cancel-in-progress: false`, `queue: max`, e nenhum workflow reutilizável (CA-006-11, 21);
  - cadeia `check` → `prepare` → `deploy`, sem função de estado nem `continue-on-error` nos três; `deploy` só com `decision == apply` (CA-006-05, 09, 10, 11);
  - permissões de cada job criado aqui iguais à tabela do plano; `contents: write` só no `deploy`; `github-pages` só em `deploy` e `rollback` (CA-006-04, 29);
  - nenhum `npm ci`, `npm install` ou cache; checkout sem `ref` alternativo; nenhum passo executa arquivo do artefato; nenhuma expressão `github.event` ou `inputs` dentro de `run:`; actions por SHA (CA-006-04, 06, 11);
  - `check` busca a tag anotada e a lista de jobs da execução de origem, com histórico completo, e roda o `check-request.mjs` (T05), que repete na `main` a verificação da tag, inclusive a do nome gravado; a lista de chaves é lida por ele da `origin/main`, e o YAML não passa outra; a lista de jobs é pedida com `filter=latest` explícito, só a última tentativa (nit 6 da r1; D-04); `prepare` e `rollback` com histórico completo (CA-006-06, 07, 08, 10);
  - `confirm` depois do deploy; `rollback` com a condição do plano, `restore --expect` e artefato de outro nome (CA-006-11, 26);
  - todo job de `pages.yml` que roda `node` ou script de `scripts/ci/` que chama Node tem, antes, `actions/setup-node` por SHA com `node-version-file: .nvmrc`, sem `node-version`, com o mesmo motivo da T09 (CA-006-05, 06; Diretor, 30/11/2026);
  - `report` com `always()`, dependente de todos os jobs criados aqui, com `NEEDS_JSON` e a medição baixada da execução de origem; cada job expõe em `outputs` o que o `report.mjs` lê (o `url` vem do `prepare`); `run-name` com a tag (CA-006-02, 13, 28).
  - Fora do automatizado: falha e reversão reais não são induzidas; revisor do environment é configuração do GitHub (CA-006-29, manual).
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `.github/workflows/pages.yml`; `PROCESSO.md` §7 (texto do plano, aprovado em 29/11/2026) e `docs/process/CHANGELOG-processo.md`
- **Manifesto de contexto** (lista fechada por agente, sem L0, a ~4 caracteres por token: `eng-testes` ~11,7 mil; `devsecops` ~9,4 mil, sem contar os testes novos da tarefa):
  - Os dois:
    - `CLAUDE.md` (L0, automático)
    - `docs/estado.md#L5`, `#L8`
    - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
    - `specs/006-homologacao/spec.md#L33-40`, `#L45-48`, `#L53-56`, `#L60-75`, `#L84-87`, `#L92-104`, `#L131-138`, `#L142-145`
    - `specs/006-homologacao/plan.md#L32-117` (jobs de `pages.yml`; uso de `check-request.mjs` e `pages-apply.mjs`), `#L165-198` (uso de `report.mjs` e `measure.mjs`), `#L242` (scripts sem dependência de npm)
    - `specs/006-homologacao/notas.md#L19` (só publicação), `#L56` (`report.mjs` importa `check-request.mjs`), `#L65` e `#L79` (r1), `#L74` (`stage` no `restore`), `#L91` (artefato `measure`)
    - `specs/006-homologacao/revisao-r1.md#L18` (nit 6, jobs repetidos), `#L27` (`setup-node` e `import.meta.main`); `scripts/ci/check-request.mjs#L190-207` (como lê a lista de jobs)
    - `.github/workflows/release.yml` (nomes de jobs e artefatos, SHAs já fixados), `package.json#L11-25` (`scripts`)
    - Os scripts que o YAML chama não se leem além disso: o uso está no plano
    - Definição de `testes_novos`: testes do projeto depois da tarefa menos os de antes (total, não arquivos)
  - Só `eng-testes`:
    - `PROCESSO.md#L144-149` (TDD, §6); `specs/006-homologacao/tasks.md#L361` (regras do teste estático da T09)
    - `tests/repo/release-workflow.test.ts#L1-183` (leitura do YAML e CA-006-04, com a exceção de escrita), `#L207-209`, `#L295-301`, `#L318-352` (expressões em `run:`, SHA, `setup-node`)
    - `tsconfig.json`, `vitest.config.ts`
  - Só `devsecops`:
    - `PROCESSO.md#L173`, `#L178-188` (as duas passagens do §7 a trocar); `docs/process/CHANGELOG-processo.md#L1-14`
    - `specs/006-homologacao/plan.md#L119-134` (uso de `store-branch.sh`), `#L423-432` (texto aprovado do §7); `specs/006-homologacao/notas.md#L94` (credenciais, por leitura)
    - `tests/repo/pages-workflow.test.ts` e o que ele importar (do RED)
- **Estimativa** (pela M-038, 30/11/2026; otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 92/145/363 mil (1,9/7,4/19,2 min); `devsecops` 94/131/328 mil (4,9/6,2/7,4 min); fechamento 80/92/122 mil (1,4/1,7/2,4 min). ctx inicial ~11,7 mil (`eng-testes`) e ~9,4 mil (`devsecops`).
- **Agentes:** `eng-testes` → `devsecops`

## T11 — Operações manuais e runbook

- **CA cobertos:** CA-006-02, 04, 11, 12, 14, 16, 17, 18, 19, 22, 23, 24, 32, 35; roteiro das provas com tag real, que também verifica 01, 03, 05, 06, 13, 20, 21, 29 e 30
- **tdd:** isento — configuração de build/CI (a documentação acompanha a tarefa)
- **Testes esperados:**
  - `tests/repo/pages-workflow.test.ts` (casos novos, antes do YAML): `workflow_dispatch` com `operacao` obrigatória, só `retirar`, `iniciar` e `restaurar`, sem opção de republicar (CA-006-04, 35; a volta em si é provada em T03 e T08); entradas chegam ao shell por `env` (CA-006-23, 24); manual passa por `check` com a conferência de ref (CA-006-04); mesma fila e mesmos jobs (CA-006-14, 22); job `settle`, criado aqui, com `always()` só na retirada, sem permissão além de `contents: read`, e `report` dependente dele (CA-006-22); no manual, `check` sem busca de tag nem `--jobs` e `prepare` sem baixar artefato (CA-006-04, 24); `run-name` manual com operação e versão (CA-006-02); `rollback` ausente em `iniciar` e `restaurar`; relatório com motivo (CA-006-02, 24).
  - Roteiro no runbook, **manual do Diretor / tag real** (não automatizado), um passo e resultado esperado por CA: publicar e consultar o resultado (01, 02, 03, 13); merge sem tag não publica (04); tag sem assinatura (05) e assinada com a chave de commit, fora da lista (06); depois dessas recusas, versões no ar e retiradas como estavam (11); proveniência real e cópia alterada (12); raiz antes e depois (14); rede no domínio real (16); Android: toque (17) e TalkBack em pt-BR (19, 32); teclado (18); segunda publicação (20, 21); retirada, 404 no aparelho que já abriu, outras no ar (22, 23); retirada de versão fora do ar (24); janela anônima, sem credencial (29); `noindex` no endereço real (30); volta de retirada, opcional (35). E as provas P1 a P6 do plano, com o que fazer se falharem.
- **via 7b para mutantes:** não
- **Arquivos a criar/alterar:** `.github/workflows/pages.yml`, `docs/runbooks/homologacao.md` (domínio e pendências antes da primeira tag, iniciar, publicar, retirar, consultar, repetir, restaurar com conferência do registro, conferir proveniência, emergência, roteiro e provas), `README.md`, `docs/runbooks/assinatura.md` (etapa 7)
- **Manifesto de contexto** (lista fechada por agente, sem L0, a ~4 caracteres por token: `eng-testes` ~14,5 mil; `devsecops` ~13,6 mil, sem contar os testes novos da tarefa):
  - Os dois:
    - `CLAUDE.md` (L0, automático)
    - `docs/estado.md#L5`, `#L8`
    - `specs/006-homologacao/tasks.md`: "Regras para os testes" e a seção desta tarefa
    - `specs/006-homologacao/spec.md#L37-40`, `#L45-48`, `#L108-123`, `#L150-153` (CA-006-02, 04, 14, 22 a 24, 35)
    - `specs/006-homologacao/plan.md#L32-47` (gatilhos e jobs de `pages.yml`), `#L59-63` (evento e saídas do `check-request.mjs`), `#L79-99` (uso de `pages-apply.mjs`, com o `settle`), `#L181-188` (retirada no relatório)
    - `specs/006-homologacao/notas.md#L19` (analisar: manual e `settle` são desta tarefa), `#L65` (r1: nit 7 é desta tarefa), `#L106` (T10: ajuste do teste antes do YAML e saídas que o `settle` pede)
    - `specs/006-homologacao/revisao-r1.md#L19` (nit 7); `scripts/ci/report.mjs#L194-208` (texto de recusa e falha)
    - `.github/workflows/pages.yml`, `package.json#L11-25` (`scripts`), `tsconfig.json`
    - Os scripts que o YAML chama não se leem além disso: o uso está no plano
    - Definição de `testes_novos`: testes do projeto depois da tarefa menos os de antes (total, não arquivos)
  - Só `eng-testes`:
    - `PROCESSO.md#L144-149` (TDD, §6)
    - `tests/repo/pages-workflow.test.ts#L1-145`, `#L163-207`, `#L216-315`, `#L398-549`, `#L594-633`; `tests/repo/workflow-text.ts#L1-125`
    - `vitest.config.ts`
  - Só `devsecops`:
    - `specs/006-homologacao/spec.md#L33-36`, `#L41-44`, `#L49-56`, `#L60-67`, `#L100-107`, `#L124-134`, `#L142-149`, `#L166-169`, `#L177-192` (demais CA da tarefa e do roteiro)
    - `specs/006-homologacao/plan.md#L64-77` (recusas do pedido), `#L101-117` (códigos de saída e regras por operação), `#L139-163` (`verify-published.mjs`), `#L168-180` (uso do `report.mjs`), `#L200-203` (retirar, consultar, repetir), `#L392-421` (provas e pendências do Diretor), `#L452-461` (riscos e emergência)
    - `specs/006-homologacao/notas.md#L47` (T05: `path` do `release.yml`, prova P3), `#L93` (T09: etapa 7 da assinatura), `#L98` (T10: `filter=latest`, a provar), `#L107` (T10: runbook e provas), `#L108` (T10: risco do `prepare` com muitas versões)
    - `docs/runbooks/assinatura.md#L126-142`, `.github/workflows/release.yml` (nomes dos jobs), `README.md`
    - Do RED: o diff do commit `test` em `tests/repo/` (casos novos e ajustados); o resto dos testes não se lê, salvo falha
- **Estimativa** (pela M-038, 30/11/2026; otimista/provável/pessimista; base em `metrics.csv`): `eng-testes` 92/153/383 mil (1,9/8,1/19,2 min); `devsecops` 94/163/408 mil (4,9/7,4/9,9 min); fechamento 80/92/122 mil (1,4/1,7/2,4 min). ctx inicial ~14,5 mil (`eng-testes`) e ~13,6 mil (`devsecops`).
- **Agentes:** `eng-testes` → `devsecops`
