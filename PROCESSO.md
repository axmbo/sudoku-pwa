# Processo de engenharia — Sudoku PWA

Fonte única do processo (versão **v0.21**, ver [CHANGELOG-processo](docs/process/CHANGELOG-processo.md)). Agentes, skills, `CLAUDE.md` e `CONTRIBUTING.md` detalham ou resumem e apontam para cá; não copiam. Mudança neste arquivo só via PDCA (seção 9) com aprovação do Diretor.

## 1. Papéis

| Papel | Quem | Responsabilidade |
|---|---|---|
| Diretor | humano | aprova escopo, specs, ADRs, mudanças de processo, merge e cada release (tag assinada) |
| Orquestrador / Tech Lead | sessão principal do Claude Code | coordena, estima, mede, decide dentro da sua autoridade; não escreve código de produção, exceto integração trivial |
| `produto-ux` | agente | `spec.md`: histórias, CA em Dado/Quando/Então, UX e acessibilidade como requisito |
| `arquiteto` | agente | `plan.md`, ADRs, fronteiras de módulos, tipos públicos, orçamento de performance |
| `eng-testes` | agente | plano de testes e testes **antes** do código (vermelho) |
| `dev` | agente | implementa até o verde e refatora; **não edita testes** |
| `revisor` | agente, só leitura | revisão do diff, rastreabilidade CA↔teste, deriva spec×código, segurança |
| `qa-auditor` | agente | E2E, axe, Lighthouse, offline, orçamento de performance; relata números |
| `devsecops` | agente, raro | plataforma, pipelines, segurança, assinatura, `SECURITY.md` |
| `curador-pdca` | agente | contexto (`estado.md`, manifestos, podas) e PDCA (métricas, retro, melhorias) |
| `consultor` | agente, só leitura, `opus` | segunda opinião independente ao Orquestrador, sob demanda; só consultivo |

Definições em [.claude/agents/](.claude/agents/). Princípios: quem implementa não revisa; quem revisa não edita código; o mínimo de agentes que cobre os ângulos. `curador-pdca` nasceu da fusão de `curador-contexto` + `analista-pdca` (volume inicial baixo, mesmos dados); o PDCA separa se ele estourar o orçamento.

**Interação com o Diretor (M-011).**

- **Pergunta só com tudo parado.** Enquanto houver subagente rodando, o Orquestrador manda só status curto, sem pergunta. Decisões vão ao Diretor quando todas as threads terminaram ou estão bloqueadas esperando por ele.
- **Só decisão de Diretor sobe:** escopo, prioridade, aprovação (spec, ADR, processo, merge, release) ou algo caro de desfazer. Detalhe que tem padrão sensato na spec, no plano ou nas regras, o Orquestrador decide e registra em `notas.md`.
- **Relatório gerencial.** Cada decisão chega com contexto, opções, recomendação e custo de desfazer, de modo que o Diretor decida sem abrir arquivo.
- **Pergunta complexa vai uma por vez**, para o Diretor poder pedir esclarecimento antes de decidir.
- **Retomar e seguir:** `/clear` e depois `/prosseguir`, que lê a etapa em `estado.md` e a executa (skill `prosseguir`).

**Faixas de decisão (M-034, alternativa B; piloto na spec 003, do `/especificar` à retro).** Fora do piloto vale a M-011 acima; durante ele, este bloco substitui o item "Só decisão de Diretor sobe". Dono único das faixas, da lista reservada, das autorizações permanentes e do registro.

- **Faixa 1:** o Orquestrador decide, registra e mostra no relatório da etapa. **Faixa 3:** o Diretor decide; questão técnica leva o parecer do `consultor` quando houver gatilho (G1 a G4 ou de julgamento). **Faixa 2 (candidata):** sem consulta nova; o Orquestrador decide, registra e mostra no relatório da etapa, marcada como candidata para medir o volume.
- **Reservado ao Diretor (faixa 3):** escopo, prioridade, ordem das specs, item de backlog e divisão de spec; comportamento visível ao jogador e mudança de spec ou CA; o que toca princípio da constituição ou o orçamento do ADR 0001; aprovar spec, ADR e mudança de processo (`PROCESSO.md`, `CLAUDE.md`, constituição, skills, agentes, settings, hooks); merge, tag, release e publicação; exceção a regra de ouro ou do processo, inclusive pular TDD fora da lista fechada; regra de parada que manda levar ao Diretor (spec, plano, ADR ou decisão dele); aceitar meta não atingida da spec ou do plano; afrouxar gate ou guardrail (limite, timeout, cobertura, mutação, tirar teste da rodada, workflow de CI); rebaixar severidade de achado blocker ou major do `revisor`, ou ignorar achado de revisão de qualquer severidade; dependência nova ou troca de versão fora do Renovate; chaves, credenciais e permissões; ação `[CRÍTICO]` ou externa que escreve (GitHub ou terceiros: push, PR, issue, label, comentário) sem autorização permanente; criar issue e aceitar minor como débito; responder achado de review externa no PR (Copilot ou outra) e comentar em PR; gasto pago e conta em serviço de terceiro; trocar para branch existente, ou criar outra estando fora da `main` (`git-fluxo`); escalada da 4ª rodada (G1) e consulta sem conclusão; pausar ou retomar por orçamento; rever decisão já tomada por ele.
- **Autorizações permanentes** (uso não é decisão; cada uma o Diretor aprova à parte): **P1** (concedida em 29/11/2026; vale desde então, com ou sem piloto) `git fetch --prune` ao atualizar a `main` e `git gone` após merge, só sem commit `+` no `git cherry -v main <branch>`; com `+`, relatar. **P2** (concedida em 29/11/2026; mesma vigência) push sem `--force` da branch de trabalho e abertura de PR nos passos em que a skill já manda (hoje, `revisar` 7 e `retro` 6). **P3** (concedida em 29/11/2026; mesma vigência) pôr e retirar a label `full-ci` como as skills mandam. Nunca permanentes: merge, tag, release, comentário em PR.
- **Critérios, em ordem (vale o primeiro que casar; na dúvida, a faixa mais alta):**
  1. Está na lista reservada → faixa 3.
  2. Todas: (a) efeito só no repositório local ou no scratchpad; (b) desfaz por `git revert` dos próprios commits, sem afetar outra tarefa nem tipo público; (c) não muda spec, CA, ADR, regra, tipo público nem meta, limite ou teto escrito no plano; (d) padrão escrito que aponta a opção (regra, spec, plano ou decisão do Diretor, com `arquivo:linha`; decisão anterior do Orquestrador não é padrão) → faixa 1.
  3. Cara de desfazer com mais de um caminho, ou de preferência (produto, UX, prazo, gasto, fornecedor) → faixa 3. Acrescentar tarefa ao plano ou levar tarefa acima do pessimista de `metrics.csv` é gasto e prazo.
  4. Técnica, com 2 ou mais alternativas plausíveis sem padrão escrito que escolha → faixa 2 (candidata). O que não casar com nenhum dos critérios de 1 a 4 → faixa 3.
  - **Encadeamento:** a segunda decisão sobre o mesmo limite, meta ou teto na mesma spec sobe uma faixa.
- **Registro** (uma linha por decisão sem o Diretor, incluída toda candidata a faixa 2, em `notas.md` da spec; fora de spec, `docs/process/decisoes.md`): `DD/MM · D-NN · faixa N · decidido: … · por: … · motivo: … · padrão: <arquivo:linha> (obrigatório na faixa 1) · reverter: … · antes subiria: sim (cita a M-011 ou a regra de parada) / não · marca: concorda / faria diferente / n/d`. O relatório da etapa lista as linhas; o campo `marca` nasce `n/d` e o Orquestrador o preenche quando o Diretor responder se decidiria de outro jeito (silêncio não é acordo).
- **Conferência:** o `revisor` cobra linha de registro para toda mudança **de decisão** (alternativa, limite, escopo, config de teste ou CI) em `plan.md`, `tasks.md` ou configuração, salvo a ditada por spec ou plano aprovado ou por decisão registrada do Diretor; status, medidas e redação ficam fora. Sem a linha, **major**.

**Escalonamento ao consultor (M-028).** Capacidade de raciocínio sob demanda, não etapa obrigatória.

- **Quando:** só com gatilho citado: os objetivos G1 a G4, disparados nas skills de etapa, ou um de julgamento. A lista, as exclusões e o procedimento são da skill `consulta` (dona única).
- **Como:** dossiê em arquivo (`consulta-NN.md`, template em `specs/_templates/`); o `consultor` devolve o parecer e o Orquestrador o grava no mesmo arquivo, com a decisão. No máximo **uma** rodada de esclarecimento; sem conclusão, o tema vai ao Diretor com as duas posições.
- **Autoridade:** o Consultor não aprova, não altera requisito, documento ou código, não autoriza mudança de processo, merge ou release, nem revoga decisão do Diretor. O Orquestrador não é obrigado a seguir o parecer, mas registra o motivo quando o contraria. Concordância entre os dois não substitui aprovação do Diretor.
- **Fronteiras:** o `arquiteto` é autor de plano e ADR; o `revisor` dá o parecer de gate sobre o diff; o `consultor` responde a uma pergunta. Ele não revisa o diff nem escreve ADR no lugar deles; pode avaliar uma proposta deles quando houver gatilho.

**Modelos:** Orquestrador (sessão principal) em `sonnet`, pelo `model` de `.claude/settings.json` (o `/model` da sessão sobrescreve). Agentes em `sonnet` por padrão; o `consultor` em `opus` com esforço `high`. `opus` num especialista continua possível por tarefa, com a justificativa registrada na tarefa ou no ADR, quando o próprio artefato pede mais capacidade (candidatos: ADR de plataforma/ameaças, revisão do gerador/solver); quando falta julgamento, use o `consultor`. `haiku` para consolidação mecânica. O PDCA compara a qualidade dos achados e o custo por modelo.

## 2. Regras de ouro

As regras de ouro vivem em [CLAUDE.md](CLAUDE.md) (camada L0, carregada em toda sessão e em todo subagente próprio). Elas só mudam com aprovação explícita do Diretor.

## 3. Hierarquia da fonte da verdade (SDD)

SDD com equivalente próprio e enxuto, não o GitHub Spec Kit ([ADR 0002](docs/adr/0002-sdd-proprio.md)).

```
docs/constituicao.md        princípios imutáveis
docs/produto/visao.md       visão, personas, escopo do MVP
docs/produto/backlog.md     itens priorizados
docs/adr/NNNN-*.md          decisões de arquitetura
specs/NNN-<slug>/
  spec.md    O QUÊ e POR QUÊ; CA com ID (CA-NNN-01); fora de escopo. Sem tecnologia.
  plan.md    COMO: módulos, tipos públicos, ADRs, riscos, estratégia de teste
  tasks.md   tarefas atômicas, cada uma com CA cobertos, testes, arquivos e MANIFESTO
  notas.md   decisões e descobertas da execução (curto)
  consulta-NN.md  dossiê, parecer do consultor e decisão (quando houver)
  RESUMO.md  ≤ 20 linhas, ao arquivar
docs/estado.md              snapshot vivo (≤ 40 linhas)
docs/process/decisoes.md    decisões sem o Diretor fora de spec (§1, faixas)
```

Templates em [specs/_templates/](specs/_templates/); procedimento na skill `sdd`.

**Fluxo:** especificar (`produto-ux`) → clarificar (perguntas numeradas ao Diretor) → Diretor aprova a spec → planejar + tarefas (`arquiteto` + `eng-testes`) → analisar consistência (`revisor`: spec × plan × tasks, todo CA coberto) → implementar (`eng-testes` → `dev`, tarefa a tarefa).

- **Rastreabilidade:** todo CA tem ao menos um teste que cita o ID no nome ou na descrição. O `revisor` bloqueia CA sem teste e teste sem CA.
- **Deriva:** ao fim do ciclo, o `revisor` confere se código e spec dizem a mesma coisa. Deriva é **major**.
- **Spec antes de código.** Mudou o requisito: muda a spec primeiro.

## 4. Gestão de contexto

Camadas: **L0** `CLAUDE.md` (sempre); **L1** `docs/estado.md` + `docs/constituicao.md` (início de sessão; o hook `SessionStart` injeta o `estado.md`); **L2** spec/plan da feature ativa; **L3** manifesto da tarefa. Ninguém sobe de camada sem motivo declarado no retorno.

- **Orçamento de manifesto por subagente: 15 mil tokens**, sem contar L0, prompt do agente e skills (o PDCA ajusta).
- **Manifesto por tarefa:** lista fechada de caminhos (com seção/linhas quando possível), montada pelo `curador-pdca` antes da tarefa. Leitura fora do manifesto exige justificativa e é contada em `leituras_fora_manifesto`.
- **Handoff por arquivo:** `estado.md` é atualizado ao fim de cada tarefa e sessão; uma sessão nova retoma lendo só L0 + L1.
- **Limpar > compactar:** entre tarefas independentes, `/clear` + `/prosseguir` (ou `/retomar` para só ver o estado). Compactar só no meio de tarefa longa.
- **Arquivamento:** spec concluída ganha `RESUMO.md` e vai para `specs/_arquivo/`. ADR superado é marcado, não apagado.
- **Higiene e limites:** `CLAUDE.md` ≤ 80 linhas; agente ≤ 40 linhas de corpo; skill ≤ 80 linhas; `estado.md` ≤ 40 linhas. O `curador-pdca` mede a cada ciclo e propõe podas.
- **Estado × regra:** estado (`estado.md`, `notas.md`) diz onde estamos; regra (este arquivo, `CLAUDE.md`, skills, agentes, constituição) diz como trabalhamos. Nunca no mesmo arquivo.

Procedimento na skill `gestao-contexto`.

## 5. Ciclo de trabalho (um item de backlog = uma spec = um ciclo)

```
PLAN   fluxo SDD; Diretor aprova a spec; curador monta manifestos;
       Orquestrador estima tokens e minutos por agente (otimista/provável/pessimista)
DO     por tarefa: eng-testes (vermelho) → dev (verde) → dev (refatora);
       curador atualiza estado.md; /clear + /prosseguir para a próxima tarefa
CHECK  npm run check → revisor (diff + CA↔teste + deriva) → qa-auditor (se tocar UI/PWA)
       loop de revisão até o critério de saída
ACT    curador-pdca registra métricas, retro e melhorias; arquiva a spec;
       Diretor aprova; lições aprovadas viram regra (seção 9); commit
```

Spec com mais de ~8 tarefas é dividida.

### Gates (máquina antes de modelo)

Nada vai para revisão por LLM antes de `npm run check` verde (typecheck + lint + testes).

### Loop de revisão

- Severidades: **blocker**, **major**, **minor**, **nit**.
- **Critério de saída: 0 blocker, 0 major, ≤ 3 minor** (os minors aceitos viram issues `débito`). Nits não bloqueiam.
- Máximo de **3 rodadas reprovadas** por parte (as que não atingem o critério de saída, no loop ou no PR; rodada aprovada não conta); a 3ª reprovada aciona o `consultor` (G1) e, na 4ª, parar e escalar ao Diretor com o resumo do impasse e o parecer.
- Cada rodada revisa só o que mudou desde a anterior.
- **Toda correção é revisada no PR, sempre.** Toda mudança enviada depois de aberto o PR (achado de revisão de qualquer origem ou severidade, CI vermelho ou defeito visto pelo autor; em código, teste, documento ou corpo do PR) passa por nova revisão do `revisor`, só do delta, antes do merge, também quando o achado é atendido em parte. Só o Diretor decide ignorar achado; revisão ignorada por inteiro, sem mudança, não pede outra, e ignorar não muda o critério de saída. Correção feita antes de o PR existir é revisada com ele, sem dispensar a rodada do loop que o critério de saída exigir. Registrar a própria revisão (parecer, métricas, estado) não é correção, salvo quando é a mudança que atende a um achado.

Checklist e formato do parecer na skill `revisao`.

## 6. Testes

Quantidade por risco, não por número bruto. Metas iniciais (o PDCA ajusta):

| Camada | Cobre | Meta |
|---|---|---|
| Unitários (domínio) | regras, solver, gerador, dificuldade, undo, serialização | ≥ 90% de branches em `src/domain/` |
| Property-based (fast-check) | puzzle gerado tem solução única; solver devolve grade válida; serializar∘desserializar = id; undo∘do = id; mesma seed ⇒ mesmo puzzle | ≥ 1 propriedade por invariante |
| Mutation (Stryker) | qualidade real dos testes do domínio | ≥ 70% em `src/domain/`; incremental no PR |
| Componentes/integração | teclado/toque, anotações, conflitos, persistência | fluxos principais |
| E2E (Playwright) | novo jogo, jogar até vencer, retomar, offline, instalar/atualizar SW | 5–8 cenários |
| Acessibilidade | axe em todas as telas, só teclado, leitor de tela na grade | 0 violações sérias/críticas |
| Performance/PWA | Lighthouse (perf, a11y, best-practices) + checagens PWA próprias (manifest, SW, E2E offline) | orçamento do [ADR 0001](docs/adr/0001-stack-e-ferramentas.md) |

E2E só para jornadas, nunca para regra de negócio. Teste instável é **major**.

### TDD (padrão) e isenções

- Não fazer TDD exige isenção declarada na tarefa: `tdd: isento — <motivo>`. **Lista fechada:** spike descartável (branch `spike/*`, nunca mergeada), configuração de build/CI, ajuste puramente visual/CSS, código gerado e teste de invariante sobre estado existente sem código de produção novo (o vermelho é provado uma vez e descrito no corpo do commit). A isenção vale por tarefa, nunca pontual dentro de tarefa `tdd: sim`. O `revisor` valida o motivo.
- **Motivo do vermelho.** O teste falha por asserção. Única exceção: o primeiro teste de um símbolo novo (função, tipo ou módulo que ainda não existe) pode falhar porque o símbolo não existe (`is not a function`, módulo não encontrado ou erro de tipo). O corpo do commit `test` declara essa exceção e cola a falha. Não há stub antes do teste: o primeiro GREEN do `dev` cria o símbolo. O pre-commit aceita esse vermelho: num commit só de testes, o `tsc` passa se todos os erros forem de símbolo inexistente (TS2305, TS2307, TS2339, TS2724) e falha em qualquer outro.
- **Vias do commit `test`.** **7a:** o teste falha pelo comportamento vizinho ao que a tarefa muda (ou pelo símbolo novo); é o padrão e o único que vale sem declaração. **7b:** o teste nasce verde e serve só para matar mutante ou cobrir estado que a API ainda não alcança (ex.: `Game` montado à mão); exige declarar "via 7b" na tarefa em `tasks.md` (campo do template) e o motivo no corpo do commit. Teste verde sem declaração, em tarefa `tdd: sim`, é **major** (R1-02 da 004).
- **Defeito e GREEN.** Defeito achado no REFACTOR ou na revisão pede um vermelho antes da correção; comportamento novo nunca entra em commit `refactor`. O GREEN não implementa o ciclo seguinte.
- **Guardrails**, do mais barato ao mais caro:
  1. **Ordem dos commits:** `test(...)` com o teste falhando antes de `feat(...)`/`fix(...)`. Script de CI, só no PR e só nas tarefas não isentas (lidas de `tasks.md`), roda os testes no commit de teste esperando falha.
  2. **Separação de papéis:** o hook `PreToolUse` do agente `dev` bloqueia edição de `*.test.*`/`*.spec.*`, `*.snap` e dos diretórios `e2e/`, `tests/`, `__arbitraries__/` e `__snapshots__/`; alteração de teste volta à `eng-testes` com justificativa. O hook é um script Node testado (`scripts/hooks/`) que **falha fechado**: entrada ilegível, `node` ausente ou script que não carrega bloqueiam. Mudança na definição do agente só vale em sessão nova do Claude Code. **Limitação:** cobre só as ferramentas de edição de arquivo (Edit, Write, NotebookEdit), não escrita pelo Bash; essa brecha é coberta pelos guardrails 1 e 5.
  3. **Cobertura do diff** em `src/domain/`.
  4. **Mutation testing:** mutante sobrevivente em código novo do domínio é **major**.
  5. **Revisão** CA ↔ teste ↔ código.
- **Rebase merge** no PR (histórico linear sem squash), para preservar a evidência vermelho→verde ([ADR 0006](docs/adr/0006-plataforma-versionamento-ci.md)).

### BDD leve

CA em **Dado / Quando / Então** com ID; o nome do teste cita o ID; os E2E são as jornadas Gherkin principais. Sem Cucumber.

Procedimento na skill `tdd-dominio`.

## 7. Git e plataforma

GitHub + Renovate ([ADR 0006](docs/adr/0006-plataforma-versionamento-ci.md)).

- **Rastreabilidade:** 1 spec = 1 issue = 1 branch = 1 PR. Branch `<tipo>/NNN-slug` (ex.: `feat/001-tabuleiro`) ou `<tipo>/slug` sem issue. O PR fecha a issue e aponta para `specs/NNN-*/`.
- **Conventional Commits** com escopo; tipo em inglês, descrição em português. Validados por commitlint (hook local e CI). Commits feitos por IA levam trailer `Co-Authored-By`.
- **Trunk-based**, branches com vida ≤ 1 ciclo. `main` protegida: sem push direto, checks obrigatórios, histórico linear, **0 aprovações obrigatórias** (o merge do Diretor é a revisão humana).
- **Assinatura:** commits assinados com chave SSH em software, dedicada (não exigida na `main`); tags de release assinadas com chave em hardware do Diretor, e o pipeline recusa tag não assinada ou fora da lista permitida. A assinatura de commit atesta origem, não revisão. Runbook em `docs/runbooks/assinatura.md` (passo 6 da Fase 0).
- **Guardrail de chaves:** nenhum agente lê, copia, gera ou move chave privada, nem pede passphrase. O Diretor executa os comandos com chave privada. `.claude/settings.json` nega `~/.ssh/**`, `~/.gnupg/**` e `**/.env*`.
- **SemVer** e CHANGELOG gerado dos commits. Release = tag; a publicação no endereço principal e o destino das tags sem marca de pré-versão dependem de spec própria.
- **Issues** com templates (bug, feature/spec, débito) e labels de severidade iguais às da revisão.

Procedimento na skill `git-fluxo`.

### Pipelines econômicos

| Gatilho | O que roda |
|---|---|
| pre-commit local | formatação, lint, typecheck e testes do que mudou, mais o projeto `repo` inteiro quando o commit toca script de produção em `scripts/`, inclusive `.sh` (M-036); os testes rodam sem as variáveis de repositório que o git entrega ao hook; em commit só de testes (fase RED), os testes não rodam e o typecheck tolera apenas erro de símbolo inexistente (ver §6, "Motivo do vermelho") |
| push em branch | `check`: typecheck + lint + unitários + property-based, com cache |
| PR para `main` | o acima + cobertura do diff + ordem TDD + E2E em 1 navegador + axe + CodeQL + segredos e dependências + orçamento determinístico (tamanho do bundle e do Worker, teto de nós da geração) |
| agendado ou label `full-ci` | mutation completo, E2E em matriz, Lighthouse CI, tempo real de geração, auditoria de dependências |
| tag de pré-versão (`vX.Y.Z-marca`) | verificação da assinatura e do nome, build, Lighthouse (informa, não bloqueia) e atestado de proveniência; sem escrita no repositório nem no Pages |
| fim da execução da tag (workflow da `main`) | nova verificação da assinatura, conferência do atestado de cada arquivo, publicação no endereço de homologação da versão (nunca no endereço principal) e resultado ([ADR 0009](docs/adr/0009-homologacao-no-github-pages.md)) |
| manual na `main` | iniciar o armazenamento, retirar uma versão de homologação, restaurar o site |

Filtros de caminho (só `docs/` não roda testes), cancelamento de execuções antigas da mesma branch, timeouts curtos, cache agressivo. A lógica fica em `scripts/ci/*` e `npm run`; o workflow é casca fina.

### Segurança do produto

CSP restritiva, sem scripts de terceiros, dependências mínimas e fixadas, Renovate, atualização do Service Worker sem quebrar jogos salvos, nenhum dado pessoal coletado. Ver [SECURITY.md](SECURITY.md).

## 8. Estimativas e métricas

- Antes de cada ciclo, a estimativa (faixa otimista/provável/pessimista de tokens e minutos, por agente) vai para [metrics.csv](docs/process/metrics.csv); depois, o real.
- Definições das colunas e coleta do real (log jsonl da sessão): [metricas.md](docs/process/metricas.md). Nunca inventar métrica: sem número, `n/d`.
- Meta de calibração: erro médio de tokens < 30% após 5 ciclos.

Procedimento na skill `pdca`.

## 9. PDCA do processo

- **Todo ciclo:** retro (≤ 10 linhas) em `docs/process/retro/ciclo-NN.md`: o que funcionou, o que custou caro, 1–3 ações.
- **A cada 3 ciclos:** revisão estrutural da equipe (custo por achado útil, troca de modelo, fundir/dividir agentes, tamanho de `CLAUDE.md`/agentes, checklist que pode virar lint, qualidade dos manifestos, templates que ninguém lê).
- **Ciclo de vida de uma regra:** lição (retro) → candidata em [melhorias.md](docs/process/melhorias.md) → aprovada pelo Diretor → promovida ao lugar mais barato que a garante: (1) lint/teste/hook, (2) skill, (3) arquivo de agente, (4) `CLAUDE.md` → registrada no [CHANGELOG-processo](docs/process/CHANGELOG-processo.md) com versão.
- Regra sem uso em 5 ciclos é candidata a remoção. Regra duplicada em dois lugares é defeito: um dono, os outros apontam.
- O `curador-pdca` é dono da organização desses arquivos e do conteúdo das lições.
