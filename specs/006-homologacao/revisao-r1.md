# Revisão r1 — spec 006 (parte 006a, T01 a T07) — 30/11/2026

Base: `5e4dff1` · Head: `f7e6240` · check: verde (rodado pelo Orquestrador: 71 arquivos, 1860 testes, cobertura 100%)

Veredito: **sai** (0 blocker, 0 major, 3 minor, 8 nit)

## Achados

Todos por leitura do código; nenhum reproduzido.

| # | Sev. | Arquivo:linha | Achado | Sugestão |
|---|---|---|---|---|
| 1 | minor | `scripts/ci/verify-published.mjs:166`; `scripts/ci/provenance.mjs:68-70` | Todo status diferente de 0 e de `null` vira `attestation-rejected`. Cenário: o `gh` aprova os originais e, na cópia alterada, sai 1 por limite de requisições, rede ou autenticação; o comando imprime `OK` e sai 0 sem ter provado que um arquivo alterado é reprovado (CA-006-12). O comentário das linhas 153-154 diz que outra reprovação não conta; o teste (`verify-published.test.ts:202`) só cobre `status: null`. Os originais seguem conferidos (hash e atestado). Item e da T05. | Novo vermelho: só aceitar a recusa com a mensagem de atestado não encontrado, ou reconferir um original depois dela. |
| 2 | minor | `scripts/ci/wait-url.mjs:165`, `:132`, `:145-154` | `fetch` sem `signal`: uma requisição pendurada passa do prazo (vale o limite padrão do cliente HTTP, não conferido; corpo que pinga pode não ter teto). Em `waitOnline`, cada versão ganha o prazo inteiro: com N versões convergindo tarde, o `confirm` chega a N × (janela + margem) e pode estourar o tempo do job, gerando reversão de uma publicação boa. Risco da T04. Falha fechada pelo workflow, desde que o job tenha timeout. | Na T08: `AbortSignal.timeout` por requisição e um prazo único para o conjunto, com vermelho próprio. |
| 3 | minor | `tests/repo/store-branch.test.ts:229` (e `:19`, `:571`); `tests/repo/report.test.ts:618` (`:22`); `tests/repo/measure.test.ts:130` (`:10`); `tests/repo/release-name.test.ts:64` (`:61`) | Esses testes abrem `bash`, `git` ou `node` (o caso de `:571` abre dezenas de processos), sem timeout próprio, e `vitest.config.ts` não define `testTimeout`: valem 5 s. Os limites de 10 e 20 s dos subprocessos nunca chegam a agir. É o padrão de M-016/M-017. `check-request.test.ts:222` e `verify-published.test.ts:157` fazem certo. Instabilidade não observada; se aparecer, é major. | Passar `{ timeout: 20_000 }` ou mais aos `describe`. É config de teste: registrar a decisão. |
| 4 | nit | `scripts/ci/verify-published.mjs:4`, `:34` | O uso mostra `--main-ref origin/main`; copiado, reintroduz o nome curto que a T05b protege. Já em [notas](notas.md) (T05b), para a T08. | Corrigir na T08. |
| 5 | nit | `scripts/ci/verify-published.mjs:134` | Caminho do registro sem percent-encoding: `#` ou `?` trunca a URL. Falha fechada (404 ou hash diferente). Item e da T05; o `--limit 1000` não confirmado também falha fechado e fica para a prova P4. | Codificar cada segmento na T08. |
| 6 | nit | `scripts/ci/check-request.mjs:200` | Job repetido: vale a primeira entrada. Se a T10 pedir os jobs de todas as tentativas, um sucesso antigo encobre falha nova. Os demais itens do b da T05 sem teste (saída padrão sem `GITHUB_OUTPUT`, saída 2 sem saídas, `--jobs` ignorado no manual, falha do `git show`, barras de `--base-url`, `verify-published` sem efeito colateral) não mostraram defeito. | Na T10, fixar o filtro da última tentativa, ou recusar se qualquer entrada do job não for sucesso. |
| 7 | nit | `scripts/ci/report.mjs:194-208` | Retirada recusada ou falha antes do `settle` sai como "pedido recusado/falha ... Nada novo foi publicado", sem dizer que a retirada não foi concluída; só o título da execução informará a operação (CA-006-24, fecha na 006b). | Conferir na T11; se o título não bastar, passar a operação ao texto. |
| 8 | nit | `scripts/ci/report.mjs:160`, `:202` | Nome da tag e `detail` (inclui o nome gravado no objeto da tag e o stderr do `gh`) entram sem escape no Markdown do resumo. Exige poder de enviar tag; o efeito é texto ou link enganoso numa linha. | Pôr valores externos em bloco de código. |
| 9 | nit | `scripts/ci/report.mjs:202`, `:306-313`, `:372-384` | Itens "também sem teste" de T06/T06b: detalhe no texto, arredondamento da nota, `result` desconhecido, `outputs` não objeto, `rows`/`status` inválidos, opção sem valor. Pela leitura, `result` desconhecido não vira sucesso, medição inválida vira `n/d` e opção sem valor sai 2. Nenhum é major; o único que o Diretor precisa ver é o detalhe, sem teste que o guarde. | Aceitar; teste do detalhe se `report.test.ts` for tocado na 006b. |
| 10 | nit | `specs/006-homologacao/plan.md:235` | O plano diz "`report.mjs` sem dependências"; `report.mjs:9` importa `check-request.mjs` desde `9a2d2af` (desvio registrado em [notas](notas.md), T06). | Atualizar o plano antes da T10. |
| 11 | nit | `specs/006-homologacao/plan.md:448` | "Tamanho final `n/d`, medir na T02": não há a medida em `notas.md` nem em `estado.md`. A mudança é uma regra CSS. | Medir ou manter `n/d` explicitamente. |

## Para a 006b (não contado)

- `check-request.mjs:312`, `release-name.mjs:12`, `report.mjs:421`, `measure.mjs:139`, `verify-published.mjs:254`: o comando só roda se `import.meta.main` for verdadeiro. Pelo que o revisor sabe do Node (não conferido), a propriedade existe a partir de 22.18 e 24.2; antes disso o script **sai 0 sem conferir nada**, o que em `release-name.mjs` e `check-request.mjs` é falha aberta. Nenhum workflow os chama ainda e o projeto fixa Node 26.13.1, mas os testes esperados da T09 e da T10 (`tasks.md:318`, `:341-349`) não exigem `setup-node` com `node-version-file`. Recomendação: acrescentar essa asserção antes do RED dessas tarefas.

## Itens já aceitos ou pendentes (severidade na avaliação do revisor)

Nenhum deles é blocker ou major.

- Lacunas das travas da T01 ([notas](notas.md), T01; pendência 4 do estado): as 45 regras batem com o plano; as travas são declaradas contornáveis e o CA-006-04 depende dos gatilhos, não delas. `gh secret set` e `gh repo delete` são os de maior impacto e valem novo vermelho. O passo manual da T01 segue pendente (pendência 3); convém antes do merge.
- Marca de foco ([notas](notas.md), T07 a; pendência 7): minor pré-existente da 005a, fora deste diff (o CSS novo é só `.homolog`). Há indicador na grade, mas ele não distingue foco de seleção; recomendação: issue `débito`.
- `state` objeto em `parseLedger` (`ledger.mjs:93`, pendência 6): nit; o registro é recusado.
- Aviso do `vite build` (`vite.config.ts:3`, pendência 5): nit.
- `concluded=true` com `settle` pulado (`report.mjs:146`; T06, aceito): contraria a letra de `plan.md:188` num caso presumido impossível (job pulado sem saídas, não conferido).
- T07 c e d (espera fixa de 500 ms, CA parciais): declarados; nada a acrescentar.

## Rastreabilidade (CA fechados ou com E2E na 006a)

- CA-006-15: `e2e/homologacao.spec.ts:558`; `tests/repo/storage-guard.test.ts`
- CA-006-16 (E2E): `e2e/homologacao.spec.ts:575` (com controle positivo da CSP)
- CA-006-18 (E2E): `e2e/homologacao.spec.ts:670`
- CA-006-20: `e2e/homologacao.spec.ts:754`; `ledger.test.ts`; `site.test.ts`
- CA-006-30: `homolog-plugin.test.ts:88`, `:165`; `e2e/homologacao.spec.ts:805`
- CA-006-31: `homolog-plugin.test.ts:104`, `:222`; `e2e/homologacao.spec.ts:831`
- CA-006-32 (E2E): `e2e/homologacao.spec.ts:670`, `:715`; `homolog-plugin.test.ts:127`
- CA-006-33: `e2e/homologacao.spec.ts:525`; `storage-guard.test.ts`
- CA-006-34: `e2e/homologacao.spec.ts:558`; `storage-guard.test.ts`
- 15, 33 e 34 passam por ausência de escrita (declarado). Os CA que fecham na 006b têm aqui evidência parcial.
- Órfãos: nenhum teste novo sem CA (busca textual nos títulos; os de `$ca:` em `report.test.ts` expandem o ID).

## TDD, constituição, segurança e deriva

- Ordem `test` antes de `feat`/`fix` conferida por `git log --name-status`: T01, T02, T03, T03b, T04/T04b, T05, T06/T06b. Os commits GREEN e `refactor` não alteram teste.
- T04c e T05b: via 7b declarada na tarefa e vermelho por mutante descrito no corpo. T07: isenção da lista fechada ("teste de invariante sobre estado existente"), vermelho descrito em `b4f06f2`; `playwright.config.ts` não mudou.
- `src/domain/` sem mudança; a mutação usa `related: true`. `package.json` sem mudança (nenhuma dependência nova). CSP inalterada; nenhum terceiro; busca por padrões de chave privada e token não achou segredo.
- Deriva spec × código: nenhuma major achada na 006a. Piloto M-034 não se aplica.

## Notas do Orquestrador

- Mutação completa antes do PR (skill `revisar`, passo 5): nada a mutar, porque nenhum arquivo de `src/domain/` mudou (`git diff --name-only 5e4dff1..f7e6240 -- src/domain` vazio) e a configuração do Stryker só muta `src/domain/`.
- Os minors 1, 2 e 3 foram conferidos por leitura no código; não reproduzidos. Destino deles: decisão do Diretor.
- Leituras fora do manifesto declaradas pelo revisor: `verify-tag.sh` e `release.yml`; `package.json`, `.nvmrc`, `tsconfig.json`, configs do Vitest, Playwright e Stryker, `index.html`; `e2e/helpers.ts` e trecho de `a11y.spec.ts`; `PROCESSO.md` §5-6; busca em `melhorias.md`.
- QA: [qa.md](qa.md).
