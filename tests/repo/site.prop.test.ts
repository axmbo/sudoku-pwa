import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { loadLedger, type LedgerModule, type Operation } from './ledger-contract';
import {
  assemble,
  emptyStore,
  hashesOf,
  loadSite,
  publication,
  readTree,
  removeTempDirs,
  type Published,
  type SiteModule,
  type Tree,
} from './site-contract';

const PROP_TIMEOUT = 30_000;
const NUM_RUNS = 25;

// Poucos nomes e commits, para haver colisão. Um nome é prefixo de outro.
const NAMES = ['v0.1.0-rc.1', 'v0.1.0-rc.10', 'v0.2.0-rc.1'];
const COMMITS = ['a'.repeat(40), `${'a'.repeat(39)}b`];
// Conjuntos de caminhos diferentes: sobra de uma versão em outra aparece.
const BUILDS: Tree[] = [
  { 'index.html': 'um' },
  { 'index.html': 'dois', 'assets/index.js': 'js', 'assets/icons/app.svg': '<svg/>' },
  { 'index.html': 'três', 'assets/index.css': 'css' },
];

interface Step {
  readonly operation: Operation;
  readonly build?: Tree;
}

// O primeiro commit pesa mais: a volta de uma versão retirada exige repetir o commit.
const commit = fc.oneof(
  { weight: 4, arbitrary: fc.constant(COMMITS[0] ?? '') },
  { weight: 1, arbitrary: fc.constant(COMMITS[1] ?? '') },
);

const publishStep: fc.Arbitrary<Step> = fc
  .tuple(fc.constantFrom(...NAMES), commit, fc.constantFrom(...BUILDS))
  .map(([name, commit, build]) => ({ operation: publication(name, commit, build), build }));

const retireStep: fc.Arbitrary<Step> = fc
  .constantFrom(...NAMES)
  .map((name) => ({ operation: { kind: 'retire' as const, name } }));

const steps = fc.array(
  fc.oneof({ weight: 3, arbitrary: publishStep }, { weight: 2, arbitrary: retireStep }),
  { minLength: 1, maxLength: 10 },
);

interface Entry {
  readonly operation: Operation;
  readonly before: Published;
  readonly after: Published;
}

/**
 * Aplica a sequência em disco a partir do armazenamento vazio. Só o que dá `apply` monta o site, e o
 * armazenamento composto é a entrada da montagem seguinte.
 */
function run(site: SiteModule, ledger: LedgerModule, sequence: readonly Step[]): Entry[] {
  let current = emptyStore(site);
  const entries: Entry[] = [];
  for (const { operation, build } of sequence) {
    const decision = ledger.decide(current.ledger, operation);
    if (decision.kind !== 'apply') continue;
    const before = current;
    current = assemble(site, before, operation, decision.next, build);
    entries.push({ operation, before, after: current });
  }
  return entries;
}

const online = ({ ledger }: Published) =>
  ledger.versions.filter((version) => version.state === 'online');

/** O que o passo exercita: a operação e as pastas de versão antes e depois, lidas do disco. */
function situation({ operation, before, after }: Entry): string {
  const folders = ({ out }: Published) =>
    readdirSync(join(out, 'hml')).filter((name) => name !== 'state.sha256').length;
  if (operation.kind === 'retire') {
    return folders(after) === 0 ? 'retira a última' : 'retira com outra no ar';
  }
  const known = before.ledger.versions.some((version) => version.name === operation.name);
  const alone = folders(after) === 1 ? 'sozinha' : 'com outra no ar';
  return `${known ? 'volta' : 'publica'} ${alone}`;
}

async function modules() {
  return { site: await loadSite(), ledger: await loadLedger() };
}

afterEach(removeTempDirs);

describe('montagem do site: propriedades', () => {
  it(
    'CA-006-14: em qualquer sequência, a raiz do site só tem hml/',
    async () => {
      const { site, ledger } = await modules();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { after } of run(site, ledger, sequence)) {
            expect(readdirSync(after.out)).toEqual(['hml']);
          }
          removeTempDirs();
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-21: as pastas são as versões no ar, com os hashes e o resumo do registro',
    async () => {
      const { site, ledger } = await modules();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { after } of run(site, ledger, sequence)) {
            const hml = join(after.out, 'hml');
            const names = online(after).map((version) => version.name);
            expect(readdirSync(hml).sort()).toEqual([...names, 'state.sha256'].sort());
            for (const { name, files } of online(after)) {
              expect(hashesOf(readTree(join(hml, name)))).toEqual(files);
            }
            expect(readFileSync(join(hml, 'state.sha256'), 'utf8')).toBe(
              site.ledgerDigest(after.ledger),
            );
            expect(() => site.assertIntegrity(after.store, after.ledger)).not.toThrow();
          }
          removeTempDirs();
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-23: operar numa versão não muda um byte das outras que continuam no ar',
    async () => {
      const { site, ledger } = await modules();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { operation, before, after } of run(site, ledger, sequence)) {
            for (const { name } of online(before)) {
              if (name === operation.name) continue;
              expect(readTree(join(after.out, 'hml', name))).toEqual(
                readTree(join(before.out, 'hml', name)),
              );
            }
          }
          removeTempDirs();
        }),
        { numRuns: NUM_RUNS },
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-23: o gerador alcança publicação, volta e retirada, com e sem outra no ar',
    async () => {
      const { site, ledger } = await modules();

      const seen = new Set(
        fc
          .sample(steps, { seed: 6006, numRuns: 60 })
          .flatMap((sequence) => run(site, ledger, sequence))
          .map(situation),
      );

      expect([...seen].sort()).toEqual(
        [
          'publica sozinha',
          'publica com outra no ar',
          'volta sozinha',
          'volta com outra no ar',
          'retira com outra no ar',
          'retira a última',
        ].sort(),
      );
    },
    PROP_TIMEOUT,
  );
});
