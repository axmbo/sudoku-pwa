# Notas 006 — Publicação de homologação

Decisões e descobertas durante a execução. Curto: uma linha por item, com data e tarefa. O `curador-pdca` resume no `RESUMO.md` ao fechar.

- 29/11 · planejar · [consulta 01](consulta-01.md) (`consultor`; G4 e julgamento): escalou ao Diretor, que seguiu o parecer nos itens 8.1 a 8.4; a divisão (8.5) decidida depois → plano revisão 2 e [ADR 0009](../../docs/adr/0009-homologacao-no-github-pages.md).
- 29/11 · planejar · Diretor: publicação só pela `main`, com atestado de cada arquivo; revoga, para a publicação, o risco aceito em 22/11 (`verify-tag.sh` e `release.yml` vindos do commit da tag) → plano, "Publicação e operações" e "Proveniência".
- 29/11 · planejar · Diretor: domínio `sudoku.axmbo.dev` → plano, "Hospedagem e endereço" e "Pendências do Diretor antes da primeira tag".
- 29/11 · planejar · Diretor: CA-006-11 vale como estado final → nota do CA e resposta 16 da [spec](spec.md).
- 29/11 · planejar · Diretor: CSP sem `frame-ancestors` aceita; a [#10](https://github.com/axmbo/sudoku-pwa/issues/10) fecha quando o E2E com a escuta de violação estiver na `main` → plano, "CSP"; T07.
- 29/11 · planejar · Diretor: travas dos agentes no `.claude/settings.json` fazem parte da 006 → T01.
- 29/11 · planejar · o plano não traz a assinatura de `wait-url.mjs`: a T04 a define pelos testes e a T08 a consome → manifestos da T04 e da T08.
- 29/11 · planejar · Diretor: spec dividida em 006a (T01 a T07, sem permissão de escrita) e 006b (T08 a T11), na mesma pasta; só a issue #40 (006a cita, 006b fecha) → `tasks.md`.
- 29/11 · planejar · Diretor: escritas por `gh api` negadas (não `ask`), e também `gh workflow run`, `gh run rerun` e `gh release` → T01; efeito: ele responde threads de review e reexecuta CI.
- 29/11 · planejar · Diretor: aprovou o ADR 0009 e o plano, com os cinco limites (sem garantia contra a credencial dele; "só a `main`" depende da prova P1; origem compartilhada; falha de atestado para publicar e retirar; retirada não confere o atestado do que remove).
- 29/11 · planejar · Diretor: aprovou o texto do `PROCESSO.md` §7 (M-006), a aplicar na T10.
- 29/11 · planejar · Orquestrador: o `curador-pdca` rodou depois das decisões que mudavam as tarefas (ordem diferente da skill, para não estimar duas vezes).
- 29/11 · analisar · A2: o `report` decide `refused`/`failed` pelo `reason` (`tag-job-failed` é `failed`, CA-006-09 e 10) e o `url` vem do `prepare` → plano, "Resultado ao Diretor"; T06, T10.
- 29/11 · analisar · A3: `prepare` lê `GITHUB_REPOSITORY` e usa `<remote>/main`; `confirm` tira tudo de `plan.json`, inclusive operação, remoto e margem → plano, "Contrato do `pages-apply.mjs`"; T08.
- 29/11 · analisar · A4: a T10 cria o `pages.yml` só com a publicação; a T11 acrescenta o disparo manual e o job `settle` → T10, T11.
- 29/11 · analisar · A8: `inputs.version` vazia vale como ausente; na recusa do `gh`, o `detail` da proveniência traz o stderr dele → plano; T05, T08.
- 29/11 · analisar · N4: `outDir` de `buildNextSite` é a raiz do site; o `ledger.json` é gravado pelo `pages-apply.mjs` (no E2E, pelo próprio teste) → plano, "Hospedagem e endereço"; T07, T08.
- 29/11 · analisar · `--version` vazia ou só com espaços vale como ausente no `pages-apply.mjs`; ausente em `publish` ou `retire` sai 2 → plano, "Contrato do `pages-apply.mjs`"; T08.
- 29/11 · analisar · r2 (B1, C1): vazio ou só com espaços vale como ausente também em `inputs.version`, no `report.mjs` e em `--commit`, `--build-dir` e `--expect` do `pages-apply.mjs` → plano; T05, T06, T08.
- 29/11 · T01 · lacunas das travas, fora do plano (devsecops; exigem novo RED; decisão do Diretor, pendência 4 do estado): `git push *:v*`, `git push *"v*` e `git push *'v*` (tag por outra forma); `gh api` com flag de campo em `orgs/` e `gists`; negar `gh workflow enable`, `gh secret set` e `gh repo delete` → [fatos 14 a 16](../../docs/process/conferencia-claude-code.md).
- 29/11 · T01 · passo Manual pendente do Diretor (sessão nova, comandos inofensivos; pendência 3 do estado): o comportamento na 2.1.278 instalada ainda não está confirmado; a doc oficial consultada cita até a 2.1.326.
- 29/11 · T02 · aviso novo do `vite build`: o import sem extensão em `vite.config.ts` não é aceito pelo `configLoader` 'native', futuro padrão do Vite; o build funciona. Correção provável, não testada: importar com `.ts` e ligar `allowImportingTsExtensions` no `tsconfig.json`. Fica fora dos arquivos da T02 e não foi feita (decisão do Orquestrador: não acrescentar escopo); o Diretor decide se vira débito (pendência 5 do estado).
- 29/11 · T02 · a mensagem de `HOMOLOG_VERSION` vazia foi fixada pelo teste, pois spec e plano não a definem.
- 29/11 · T02 · base `./` passou a valer em todo build (não só no de homologação); o E2E local passou 38/38. O layout de `.homolog` fica para a T07.
- 29/11 · T03 · a) retirar nome inválido dá `not-online` (plan.md linha 77, fora do manifesto da T03) → segundo vermelho 26faa38.
- 29/11 · T03 · b) "texto vazio ou só com espaços e `null`" foi lido como entrada de `parseLedger`; a ordem de `versions` é livre (a versão alterada vai para o fim).
- 29/11 · T03 · c) lacunas de `parseLedger` sem teste, executadas pelo Orquestrador: `versions: ""` é aceita; `versions` `{}`, `null` ou `[null]` lançam TypeError sem mensagem própria; `commit: ""` e `files: null` são aceitos. `decide` também não valida `commit` nem `files` → decisão do Diretor (pendência 6 do estado).
- 29/11 · T03 · d) o hook de pre-commit respondeu "No affected test files found" no commit do dev (3a85aea), apesar dos 51 testes (hipótese não conferida: `import()` dinâmico em `tests/repo/ledger-contract.ts`).
- 29/11 · T03 · Diretor: corrigir as lacunas de leitura do registro (item c) antes da T04 → T03b (M-031), só em `parseLedger`; `decide` não muda.
- 29/11 · T03b · a) `state` objeto sem conversão (`{"toString": null}`) ainda lança TypeError ao montar a mensagem de "estado desconhecido" (executado pelo Orquestrador; o registro é recusado, falta só a mensagem própria; fora da lista da T03b) → decisão do Diretor (pendência 6 do estado).
- 29/11 · T03b · b) o hook de pre-commit voltou a responder "No affected test files found" em 5ea45dc e b52d7e4, o que confirma o item d da T03 (causa não investigada).
- 29/11 · T04 · RED: 47d4980, f689c52 e 8185e5c (86 testes novos, todos falham: `site.mjs`, `wait-url.mjs` e `store-branch.sh` não existem). A assinatura de `wait-url.mjs`, que o plano não traz, ficou fixada pelos testes. Para o `dev`: o primeiro commit GREEN com TypeScript precisa trazer `site.mjs` e `wait-url.mjs` juntos (o pre-commit roda `tsc` no projeto todo).
- 29/11 · T04 · Diretor: antes do GREEN, T04b (M-031) com 5 pontos sem teste: `store-branch.sh` sai 1 com remoto inacessível, sai 2 em uso incorreto e aceita `--remote` (já no plano); `gh-pages` apagada no remoto faz o `push` sair 8 sem recriar, e `buildNextSite` confere o build contra `operation.files` (novos, plano ajustado). Um só GREEN para T04 e T04b.
