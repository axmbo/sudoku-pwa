# QA — spec 006a (T01 a T07), rodada 1 — 30/11/2026

HEAD: `f7e6240` · Branch: `feat/006-homologacao` · Agente: `qa-auditor`. Orçamento: [ADR 0001](../../docs/adr/0001-stack-e-ferramentas.md).

| Métrica | Valor | Orçamento | OK? |
|---|---|---|---|
| E2E, rodada 1 (`npm run e2e`) | 50/50, 45 s (Playwright 44,0 s) | 0 falhas | sim |
| E2E, rodada 2 (seguida) | 50/50, 39 s (Playwright 38,5 s) | 0 falhas; intermitência é major | sim |
| axe, violações sérias ou críticas | 0 nas duas rodadas (7 chamadas de `seriousViolations`: `e2e/a11y.spec.ts:95,101,108,243,249` e `e2e/homologacao.spec.ts:730,750`; 8 execuções por rodada, porque a da linha 750 roda em laço, nos temas claro e escuro) | 0 | sim |
| JS inicial (gzip) | 11,06 kB (Vite); 10,93 kB com `gzip -9`; 1 chunk, sem import dinâmico | ≤ 60 kB | sim |
| CSS inicial (gzip) | 1,62 kB (Vite) | ≤ 10 kB | sim |
| Chunk do Worker (gzip) | n/d: o build não tem chunk de Worker | ≤ 30 kB | n/d |
| Lighthouse mobile (desempenho, acessibilidade, boas práticas) | n/d: `@lhci/cli` ausente e sem script; nada instalado | ≥ 90 / 100 / ≥ 95 | n/d |
| LCP e TBT | n/d: mesmo motivo | ≤ 2,5 s / ≤ 200 ms | n/d |
| Offline, instalação e atualização do service worker | n/d: `dist/` sem `sw.js` nem manifest; sem E2E de offline | CA-006-22 e ADR 0001 | n/d |
| `git status` depois do E2E e do build | limpo | limpo | sim |

## Observações

- E2E no projeto único `chromium-mobile` (Pixel 7 emulado). Os CA-006-17 e 19 com dispositivo real seguem pendentes, como diz o cabeçalho de `e2e/homologacao.spec.ts`.
- Nenhuma falha reproduzida.
- Aviso do `vite build`: o import sem extensão de `./scripts/build/homolog-plugin` (`vite.config.ts:3`) não é aceito pelo `configLoader: 'native'`. Reproduzir com `. ~/.nvm/nvm.sh && nvm use && npm run build`. Já registrado em [notas](notas.md) (T02).

## Pendências

- Lighthouse (o ADR 0001 pede LHCI) e E2E de service worker: ainda sem ferramenta no projeto.
