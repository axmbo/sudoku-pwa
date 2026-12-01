# Sudoku PWA

Sudoku em português, instalável, que funciona sem internet, roda bem em celular modesto e pode ser jogado só com teclado ou leitor de tela. Não coleta nenhum dado do jogador. Código aberto sob a [licença MIT](LICENSE).

> **Estado:** Fase 1. Há uma grade jogável com um puzzle fixo: valores, anotações, desfazer/refazer, destaque de conflitos, vitória, teclado, marcação para leitor de tela (teste manual com TalkBack pendente) e tema escuro. Ainda não há gerador de puzzles, persistência, uso offline nem versão publicada; veja [docs/estado.md](docs/estado.md).

## O que vai ter (MVP)

Níveis de dificuldade medidos por técnica, destaque de conflitos, anotações com desfazer/refazer, timer e estatísticas, desafio diário, ajuda "Como jogar?" e funcionamento offline completo. Detalhes em [docs/produto/visao.md](docs/produto/visao.md).

## Como rodar

Pré-requisito: Node na versão fixada em [.nvmrc](.nvmrc) (recomendado via [nvm](https://github.com/nvm-sh/nvm)).

```bash
nvm use
npm ci
npm run dev      # servidor de desenvolvimento
npm run check    # typecheck + lint + testes (o gate local)
```

Os demais scripts (`build`, `preview`, `test`, `test:prop`, `test:mut`, `e2e`, `lighthouse`, `lint`, `format`, `typecheck`, `audit`) estão no [package.json](package.json).

## Homologação

Cada tag de pré-versão assinada (`vX.Y.Z-marca`) é publicada em `https://sudoku.axmbo.dev/hml/<tag>/`, identificada na tela, e fica no ar até ser retirada. Nenhuma versão foi publicada ainda; o domínio e o repositório foram configurados em 01/12/2026. O GitHub não impede uma publicação feita por fora do processo do projeto: risco aceito para a homologação, com condições ([ADR 0009, emenda](docs/adr/0009-homologacao-no-github-pages.md#emenda-de-01122026-deploy-aceito-fora-do-environment)). Operação, consulta e provas no [runbook de homologação](docs/runbooks/homologacao.md).

## Documentação

| Para | Leia |
|---|---|
| Publicar, retirar ou conferir uma versão de homologação | [docs/runbooks/homologacao.md](docs/runbooks/homologacao.md) |
| Contribuir (pessoas e IAs) | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Entender o processo de engenharia | [PROCESSO.md](PROCESSO.md) |
| Princípios que não mudam | [docs/constituicao.md](docs/constituicao.md) |
| Decisões de arquitetura | [docs/adr/](docs/adr/) |
| Backlog e specs | [docs/produto/backlog.md](docs/produto/backlog.md), [specs/](specs/) |
| Reportar vulnerabilidade | [SECURITY.md](SECURITY.md) |

Este é o único `README.md` do repositório; a documentação de módulos e processos usa nomes próprios em `docs/`.
