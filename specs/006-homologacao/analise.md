# Análise de consistência r1 — spec 006 — 29/11/2026

Branch `feat/006-homologacao` · commit `855a6a0` · só documentos (sem `npm run check`) · escrito em 29/11/2026 16:19 BRT

**Veredito: nova rodada** — 0 blocker, 1 major, 7 minor, 4 nit.

## Os 5 itens da skill `sdd`

| # | Item | Resultado |
|---|---|---|
| 1 | Todo CA em ≥ 1 tarefa e na estratégia de teste | 36/36 em "CA cobertos" (ou no roteiro) e na tabela do plano; todo CA tem ao menos um teste esperado que o cita. Falhas: camada W do 07 e T do 11 sem teste/passo (A5); contagem 5/31 inconsistente no 20 (A7) |
| 2 | Escopo escondido | Nenhum. Travas, E2E de CSP, `PROCESSO.md` §7, `iniciar`/`restaurar` e `@lhci/cli` têm decisão do Diretor, ADR 0009 ou ADR 0001 |
| 3 | Isenções de TDD | T07, T09, T10 e T11 usam só motivos da lista fechada. O vermelho da T07 está incompleto (A6) |
| 4 | Tipos e interfaces × ADRs e constituição | Sem conflito encontrado com ADR 0001, 0006, 0009, constituição e `notas.md`. Há lacunas de interface (A2, A3) e um comportamento de falha fechada sem teste (A1) |
| 5 | Manifestos | Intervalos de spec, plano, ADR 0001, testes, E2E e runbook conferidos e corretos; arquivos existem ou nascem em tarefa anterior; declarado ≤ 13,2 mil tokens. Falta um trecho na T11 (A4) |

## Achados

| # | Sev. | Arquivo:linha | Achado | Dono | Correção sugerida |
|---|---|---|---|---|---|
| A1 | major | `specs/006-homologacao/tasks.md:119` (regra em `plan.md:68` e `plan.md:60`) | O plano manda: `verify-tag.sh` com código diferente de 0 e 1 é erro inesperado. A T05 só testa aceito, recusa (1) e "uso sai 2"; nada exige que status 2, 128 ou `null` (sinal) **não** aceite. Sob TDD, `if (status === 1) recusa` passa em tudo e publica com a verificação da assinatura quebrada. É a reverificação da `main`, barreira de H2 (CA-006-05/06). A proveniência já tem o caso equivalente (`gh-unavailable`). Severidade acima de "borda não crítica" por ser falha aberta no portão de assinatura | arquiteto + eng-testes | Acrescentar à T05: executor devolve 2, 128 e `null` → código 1, `stage` `check`, `reason` `unexpected`, sem `commit` nas saídas; só 0 aceita |
| A2 | minor | `specs/006-homologacao/plan.md:174` (também `:322`, `:91-92`; `tasks.md:141`) | `toOutcome` precisa separar `refused` de `failed` "(código 3)", mas `RunFacts`/`NEEDS_JSON` não levam código de saída e o `check` não grava `decision`. Também não diz de qual job e saída vem o `url` de `published` (existe em `prepare` e em `confirm`; na reversão o `confirm` é de `restore`). O manifesto da T06 não traz as saídas do `pages-apply.mjs` (`plan.md:89-95`) | arquiteto | Declarar o mapa `reason` → `refused`/`failed` (ou uma saída própria), a origem do `url` e incluir `plan.md#L89-95` na T06 |
| A3 | minor | `specs/006-homologacao/plan.md:80-84` (contra `:295-298`; `tasks.md:190`) | `pages-apply.mjs` precisa de `repo` para `verifyProvenance`, mas não há `--repo` nem variável declarada; `confirm --work-dir` precisa de margem e remoto, e a lista do conteúdo de `plan.json` (`:91`) não os traz. A T08 (testes) e a T10 (YAML) dependem disso | arquiteto | Declarar `GITHUB_REPOSITORY` (ou `--repo`), a ref da `main` usada e o que `plan.json` persiste |
| A4 | minor | `specs/006-homologacao/tasks.md:272` (e `:263`, `:237-243`) | Divisão do `pages.yml` entre T10 e T11 ambígua: a T11 testa `settle`, a T10 testa "permissões iguais à tabela" (que inclui `settle`), e não se diz quem cria o job nem o gatilho manual no `check`. O manifesto da T11 (`plan.md` L30-45 e L108-113) não traz a assinatura nem a linha da fase `settle` (`plan.md:84`, `:93`) | arquiteto | Dizer qual tarefa cria `settle`; somar `plan.md#L77-95` ao manifesto da T11 (cabe no orçamento, estimado) |
| A5 | minor | `specs/006-homologacao/plan.md:353` e `:357` (`tasks.md:211`, `:235-242`, `:264`) | CA-006-07 tem camada W ("reverificação"), mas nenhum teste estático de workflow o cita. CA-006-11 tem camada T, mas o roteiro da T11 não tem passo que o cite | arquiteto + eng-testes | Citar o 07 no teste do `check` na T10 e o 11 num passo do roteiro (ex.: tag recusada, versões no ar inalteradas), ou retirar a camada |
| A6 | minor | `specs/006-homologacao/tasks.md:166` | Isenção "teste de invariante" exige vermelho provado (`PROCESSO.md` §6). A lista não cobre as asserções de CA-006-17 (toque) nem de CA-006-29 (abre sem tela de acesso) | eng-testes | Acrescentar um defeito provocado para cada (ex.: controle que ignora toque; tela de acesso na frente do jogo) |
| A7 | minor | `specs/006-homologacao/tasks.md:9` (`plan.md:433-434`, `:366`) | Pelo critério declarado, CA-006-20 fecha na 006a: camadas U e E (T03, T04, T07), nenhum "CA cobertos" da 006b o inclui e a T11 só o "também verifica", como o 30. Seriam 6 e 30, não 5 e 31. Relacionado: 16 e 18, dados como fechados na 006b, também só aparecem em "também verifica" (`tasks.md:260`), embora o passo manual/tag real deles seja o que os fecha, como o 17, 19 e 32 | arquiteto | Mover o 20 para a 006a (ou dar-lhe camada T e pô-lo na T11) e promover 16 e 18 a "CA cobertos" da T11 |
| A8 | minor | `specs/006-homologacao/tasks.md:119-120` e `:141` (`plan.md:59`, `:72-73`, `:154-157`, `:170`) | Contratos do plano sem teste esperado: `verify-published` códigos 1, 2, 4 e versão **retirada** (só "fora do registro"); `report.mjs` código 2; "quebra de linha em valor vira espaço" no `GITHUB_OUTPUT` (T05 e T08); `inputs.version` vazia no disparo manual, que, se tratada como presente, recusa `iniciar` e `restaurar` | eng-testes | Acrescentar os casos às tarefas T05, T06 e T08 |
| N1 | nit | `specs/006-homologacao/tasks.md:26` | "registrar em `notas.md`" já está feito (`notas.md:10`) | arquiteto | Trocar por referência |
| N2 | nit | `specs/006-homologacao/tasks.md:63` | `--color-text` e `--color-bg` são definidos em `src/ui/theme.css:4-5` (e `:29-30`); `styles.css#L1-60` só os usa | arquiteto | Ajustar a nota do manifesto |
| N3 | nit | `specs/006-homologacao/tasks.md:214` (`:216`, `:224`) | A T09 roda `measure.mjs` sobre relatório real, mas o arquivo não está no manifesto; se um campo estiver errado, a T09 não prevê a correção (pede vermelho próprio) | arquiteto | Incluir no manifesto e dizer o que fazer se divergir |
| N4 | nit | `specs/006-homologacao/plan.md:271-277` (`:11`) | Não diz se `outDir` de `buildNextSite` é `site/` ou o armazenamento inteiro, nem quem grava `ledger.json` (consumido por T07 e T08). A assinatura de `wait-url.mjs` já está anotada em `notas.md:11` | arquiteto | Uma frase no plano |

## Conferido

- Os 36 IDs (01 a 36) na spec, na tabela do plano e nas tarefas; "CA cobertos" × testes esperados em T01 a T11; contagem 5 + 31 = 36 (ver A7).
- Intervalos `#Lx-y` de spec e plano de T01 a T11; `ADR 0001 L34-49`; `verify-tag.test.ts` L1-48 e L105-130; `solver.prop.test.ts` L1-20; `a11y.spec.ts` L176-200; `assinatura.md` L126-142.
- Estado atual afirmado pelo plano: sem `style=` em `src/`; sem escuta de `securitypolicyviolation` em `e2e/`; sem API de armazenamento em `src/` e `index.html`; só o CodeQL tem permissão de escrita nos workflows; `release.yml` só tem `verify-tag`; existe a tag local `v0.0.0-assinatura-teste`; as regras `deny` atuais.
- Ordem e dependências: nenhuma ordem inviável encontrada; arquivos ausentes citados nos manifestos são criados por tarefa anterior.
- Orçamento: medi por caracteres os arquivos existentes (T10 com só o §7 do `PROCESSO.md`; T09 sem o lockfile); os arquivos futuros não são mensuráveis, então os totais declarados ficam como estimativa. Nenhum indício de estouro de 15 mil.

**Não conferido:** `consulta-01.md` (nenhuma decisão precisou dela); a semântica das regras de Bash do Claude Code e os fatos externos do GitHub (documentação, actions, `gh`); `metrics.csv` e as estimativas; os "não confirmados" do ADR 0009; nenhum comando de teste foi rodado.

**Leituras fora do manifesto:** `PROCESSO.md` inteiro (pedidos §6 e §7; §1 e §5 usados para critério de saída e piloto); skill `gestao-contexto` (se L0 entra no orçamento); `src/ui/theme.css` (grep dos tokens); `ci.yml` e `mutation.yml` (permissões); `eslint.config` (trecho, veio no mesmo comando e não foi usado).

## Análise de consistência r2 — spec 006 — 29/11/2026

Branch `feat/006-homologacao` · base `855a6a0` (correções da r1 na árvore de trabalho, sem commit) · só documentos (sem `npm run check`) · escrito em 29/11/2026 16:28 BRT

**Veredito: ok** — 0 blocker, 0 major, 2 minor, 2 nit. Critério de saída atendido. Os 2 minor são de uma linha cada; se não forem corrigidos antes do commit, aceitá-los como débito é decisão do Diretor.

Caminhos relativos a `specs/006-homologacao/`.

### Achados da r1

| # | Sev. r1 | Situação | Onde |
|---|---|---|---|
| A1 | major | resolvido | `tasks.md:119` (2, 128 e `null` dão código 1, sem `commit`); `plan.md:70` |
| A2 | minor | resolvido | `plan.md:186` (mapa `reason` para `refused`/`failed` e origem do `url`); `tasks.md:142`, `:244`; manifesto da T06 com `plan.md#L93-99` |
| A3 | minor | resolvido | `plan.md:91`; `tasks.md:192` |
| A4 | minor | resolvido | `tasks.md:236`, `:240`, `:265`; manifesto da T11 com `plan.md#L79-99` |
| A5 | minor | resolvido | `tasks.md:242` (07 no teste do `check`); `:266` (passo do 11) |
| A6 | minor | resolvido | `tasks.md:167` (defeitos para 17 e 29) |
| A7 | minor | resolvido | `tasks.md:9`, `:262`; `plan.md:439-444` (6 + 30 = 36, conferido contra "CA cobertos") |
| A8 | minor | resolvido | `tasks.md:119`, `:120`, `:141`, `:192`. O contrato novo do `detail`, criado junto, ficou com a falha B2 |
| N1 | nit | resolvido | `tasks.md:26` |
| N2 | nit | resolvido | `tasks.md:63` (`theme.css#L1-31`) |
| N3 | nit | resolvido | `tasks.md:216`, `:226` |
| N4 | nit | resolvido | `plan.md:13`; ver C2 sobre a redação |

### Achados novos ou pendentes

| # | Sev. | Arquivo:linha | Achado | Dono | Correção sugerida |
|---|---|---|---|---|---|
| B1 | minor | `plan.md:91` contra `plan.md:59` e `plan.md:172`; `tasks.md:119` e `:192` | A observação do autor procede e importa pouco, mas importa. `retirar` com `version` só de espaços: o `check` a trata como presente e aceita (código 0); o `prepare` a trata como ausente e sai 2, sem `stage`, `reason` nem `detail`; o relatório mostra `failed`, `prepare`, `unexpected` em vez de `version-required` (CA-006-24). Falha fechada, estado no ar inalterado, por isso não é major. Em `iniciar` e `restaurar`, o `check` recusa com `version-not-allowed`: seguro, só diverge da regra do comando | arquiteto + eng-testes | Mesma regra no `check-request.mjs` (`plan.md:59`: vazia ou só com espaços vale como ausente) e um caso na T05 (`retirar` com espaços dá `version-required`). No `report.mjs` o efeito é só cosmético; alinhar a frase se quiser |
| B2 | minor | `plan.md:137` contra `tasks.md:118`; só `tasks.md:192` o cobre; `notas.md:20` cita "T05, T08" | "Quando o `gh` recusa, o `detail` do `ProvenanceResult` traz o stderr dele" nasce em `provenance.mjs` (T05, 006a), mas a T05 não afirma o `detail`. O único teste é o da T08 (006b), que só altera `pages-apply.mjs` (`tasks.md:195`). Sob TDD, a 006a fecha com qualquer `detail`, e o vermelho da T08 pode exigir mudar arquivo fora da tarefa | eng-testes | Na T05, `provenance.test.ts`: `gh` recusando com stderr próprio devolve `detail` que o contém |
| C1 | nit | `plan.md:91` (`:83-84`); `tasks.md:192` | A regra de valor vazio cobre só `--version` (e o `settle`, em `tasks.md:193`). `--commit`, `--build-dir` e `--expect` vazios, possíveis no caminho manual do YAML, ficam sem definição; o YAML só tem teste estático. Lacuna anterior à r1, exposta pela correção | arquiteto | Dizer que o YAML omite as opções vazias ou que todas valem como ausentes |
| C2 | nit | `plan.md:13` | "com `hml/` e `state.sha256`" pode ser lido como dois itens irmãos; o arquivo é `hml/state.sha256` (`plan.md:11`; `tasks.md:95`) | arquiteto | Escrever "com `hml/`, que contém o `state.sha256`" |

### Conferido / não conferido

**Conferido**

- Delta de `plan.md`, `tasks.md` e `notas.md` inteiro; `spec.md` não mudou.
- Todos os intervalos `plan.md#Lx-y` de T01 a T11, comparando o primeiro e o último trecho com os antigos; intervalos de spec alterados (T10 `#L60-75`, T11 `#L100-134`) e `theme.css#L1-31`. O `#L452-461` da T11 deixa de fora a última linha de "Riscos" (`plan.md:462`), como já ocorria antes da correção e sem efeito na tarefa.
- "CA cobertos" das 11 tarefas: 006a fecha 15, 20, 30, 31, 33 e 34 (6); 006b, 30; sem sobreposição; roteiro da T11 cobre os CA das duas listas dela.
- Orçamento: declarado de 4,6 a 14,2 mil sem L0, abaixo de 15 mil; nos arquivos existentes, a variação medida (caracteres/4) acompanha a declarada. T11 é a mais justa (cerca de 8,4 mil medidos; o resto é estimativa de arquivos futuros).
- Ordem T09, T10, T11: `settle` e o disparo manual nascem na T11, e o teste de permissões da T10 vale só para os jobs criados nela. O caso "`report` dependente de todos os jobs criados aqui" (`tasks.md:244`) terá de aceitar o `settle` na T11, que já altera o mesmo arquivo de teste: sem achado.
- Compatibilidade: `tag-job-failed` como `failed` atende CA-006-02, 09 e 10; as recusas por assinatura, linha principal e nome vêm antes na precedência (`plan.md:70-73`) e continuam `refused`. Os motivos de recusa de `plan.md:186` batem com `check-request.mjs` e `decide`. Nenhum conflito encontrado com o ADR 0009 nem com as decisões do Diretor em `notas.md`.

**Não conferido:** `consulta-01.md`; `metrics.csv` e estimativas; tamanho dos arquivos ainda inexistentes; se o GitHub apara espaços das entradas de `workflow_dispatch`; fatos externos (actions, `gh`, regras de Bash); nenhum teste rodado.

**Leituras fora do manifesto:** `spec.md` inteira; `plan.md` inteiro (para conferir intervalos); ADR 0009; `PROCESSO.md` §1 e §5 e linhas de isenção do §6; `src/ui/theme.css` (início); tamanhos de arquivos citados nos manifestos (medição por script no scratchpad).

### Depois da r2

B1, B2, C1 e C2 corrigidos pelo `arquiteto` antes do commit; o Orquestrador conferiu o diff do plano, as notas e as asserções novas nas tarefas, sem nova rodada do `revisor` (o veredito já era ok). Os trechos citados na coluna Arquivo:linha da r2 são os de antes dessa correção.
