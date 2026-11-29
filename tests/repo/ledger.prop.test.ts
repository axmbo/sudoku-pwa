import fc from 'fast-check';
import { assert, describe, expect, it } from 'vitest';
import {
  byName,
  deepFreeze,
  loadLedger,
  type Decision,
  type FileHashes,
  type Ledger,
  type LedgerModule,
  type Operation,
  type PublishedVersion,
} from './ledger-contract';

const PROP_TIMEOUT = 30_000;

// Poucos nomes e commits, para haver colisão. Um nome é prefixo de outro.
const NAMES = ['v0.1.0-rc.1', 'v0.1.0-rc.10', 'v0.2.0-rc.1'];
const INVALID_NAMES = ['v0.1.0', 'v0.2.0-rc/1'];
const COMMITS = ['a'.repeat(40), `${'a'.repeat(39)}b`];
const FILE_SETS: FileHashes[] = [
  { 'index.html': '1'.repeat(64) },
  { 'index.html': '2'.repeat(64), 'assets/index.js': '3'.repeat(64) },
];

interface Step {
  readonly operation: Operation;
  /** Confirmar é adotar o `next` de um `apply`. */
  readonly confirm: boolean;
}

const publishOperation: fc.Arbitrary<Operation> = fc.record(
  {
    kind: fc.constant('publish' as const),
    name: fc.oneof(
      { weight: 8, arbitrary: fc.constantFrom(...NAMES) },
      { weight: 1, arbitrary: fc.constantFrom(...INVALID_NAMES) },
    ),
    commit: fc.constantFrom(...COMMITS),
    files: fc.constantFrom(...FILE_SETS),
  },
  { noNullPrototype: true },
);

const retireOperation: fc.Arbitrary<Operation> = fc.record(
  { kind: fc.constant('retire' as const), name: fc.constantFrom(...NAMES) },
  { noNullPrototype: true },
);

const step: fc.Arbitrary<Step> = fc.record({
  operation: fc.oneof(
    { weight: 3, arbitrary: publishOperation },
    { weight: 2, arbitrary: retireOperation },
  ),
  confirm: fc.oneof(
    { weight: 3, arbitrary: fc.constant(true) },
    { weight: 1, arbitrary: fc.constant(false) },
  ),
});

const steps = fc.array(step, { minLength: 1, maxLength: 30 });

interface Entry extends Step {
  readonly before: Ledger;
  readonly decision: Decision;
  readonly after: Ledger;
}

/** Aplica a sequência a partir do registro vazio; o registro entra congelado em cada decisão. */
function run(module: LedgerModule, sequence: readonly Step[]): Entry[] {
  let ledger = module.emptyLedger();
  return sequence.map(({ operation, confirm }) => {
    const before = deepFreeze(ledger);
    const decision = module.decide(before, operation);
    ledger = confirm && decision.kind === 'apply' ? decision.next : before;
    return { operation, confirm, before, decision, after: ledger };
  });
}

function others(ledger: Ledger, name: string): Map<string, PublishedVersion> {
  const versions = byName(ledger);
  versions.delete(name);
  return versions;
}

const digit = '0123456789abcdef';
const hex = (length: number) =>
  fc.string({ unit: fc.constantFrom(...digit), minLength: length, maxLength: length });
const part = fc.nat({ max: 99 });
const prereleaseName = fc
  .tuple(part, part, part, fc.stringMatching(/^[0-9A-Za-z-]{1,6}(\.[0-9A-Za-z-]{1,4}){0,2}$/))
  .map(([major, minor, patch, mark]) => `v${major}.${minor}.${patch}-${mark}`);

const publishedVersion: fc.Arbitrary<PublishedVersion> = fc.record(
  {
    name: prereleaseName,
    commit: hex(40),
    state: fc.constantFrom('online' as const, 'retired' as const),
    files: fc.dictionary(fc.stringMatching(/^(assets\/)?[a-z0-9-]{1,8}\.(css|html|js)$/), hex(64), {
      minKeys: 1,
      maxKeys: 4,
      noNullPrototype: true,
    }),
  },
  { noNullPrototype: true },
);

const anyLedger: fc.Arbitrary<Ledger> = fc
  .uniqueArray(publishedVersion, { maxLength: 5, selector: (version) => version.name })
  .map((versions) => ({ schema: 1, versions }));

/** O que a decisão exercita, lido só da entrada e da resposta. */
function situation({ before, operation, confirm, decision }: Entry): string {
  const current = byName(before).get(operation.name)?.state ?? 'nova';
  const outcome = decision.kind === 'refused' ? decision.reason : decision.kind;
  const kept = decision.kind === 'apply' && !confirm ? ' não confirmado' : '';
  return `${operation.kind} ${current} ${outcome}${kept}`;
}

describe('registro de publicações: propriedades', () => {
  it(
    'CA-006-25: o commit de um nome nunca muda',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          const bound = new Map<string, string>();
          for (const { before, operation, decision, after } of run(module, sequence)) {
            const known = byName(before).get(operation.name);
            if (operation.kind === 'publish' && known && known.commit !== operation.commit) {
              expect(decision).toEqual({ kind: 'refused', reason: 'name-bound-to-other-content' });
            }
            for (const { name, commit } of after.versions) {
              expect(commit).toBe(bound.get(name) ?? commit);
              bound.set(name, commit);
            }
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-23: operar num nome não altera os outros',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { before, operation, decision } of run(module, sequence)) {
            if (decision.kind !== 'apply') continue;
            const { next } = decision;
            expect(others(next, operation.name)).toEqual(others(before, operation.name));
            expect(next.versions).toHaveLength(byName(next).size);
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-21: nenhum nome some e a versão só sai do ar por retirada dela',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { before, operation, decision } of run(module, sequence)) {
            const known = byName(before).get(operation.name);
            if (operation.kind === 'publish' && known?.state === 'online') {
              expect(decision.kind).not.toBe('apply');
              if (known.commit === operation.commit) {
                expect(decision).toEqual({ kind: 'unchanged' });
              }
            }
            if (operation.kind === 'retire' && known?.state === 'online') {
              assert(decision.kind === 'apply', 'esperava a retirada da versão no ar');
              expect(byName(decision.next).get(operation.name)?.state).toBe('retired');
            }
            if (decision.kind !== 'apply') continue;
            const next = byName(decision.next);
            for (const { name, state } of before.versions) {
              expect(next.has(name)).toBe(true);
              if (state === 'online' && next.get(name)?.state === 'retired') {
                expect(operation).toMatchObject({ kind: 'retire', name });
              }
            }
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-35: versão retirada só volta por publicação dela, com o mesmo commit',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { before, operation, decision } of run(module, sequence)) {
            const known = byName(before).get(operation.name);
            if (
              operation.kind === 'publish' &&
              known?.state === 'retired' &&
              known.commit === operation.commit
            ) {
              assert(decision.kind === 'apply', 'esperava a volta da versão retirada');
              expect(byName(decision.next).get(operation.name)).toEqual({
                name: operation.name,
                commit: operation.commit,
                state: 'online',
                files: operation.files,
              });
            }
            if (decision.kind !== 'apply') continue;
            const next = byName(decision.next);
            for (const { name, commit, state } of before.versions) {
              if (state === 'retired' && next.get(name)?.state !== 'retired') {
                expect(operation).toMatchObject({ kind: 'publish', name, commit });
              }
            }
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-26: decisão não confirmada não muda as seguintes',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          const full = run(module, sequence).filter((entry) => entry.confirm);
          const confirmedOnly = run(
            module,
            sequence.filter((each) => each.confirm),
          );

          expect(confirmedOnly.map((entry) => entry.decision)).toEqual(
            full.map((entry) => entry.decision),
          );
          expect(confirmedOnly.at(-1)?.after).toEqual(full.at(-1)?.after);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-36: nome nunca confirmado é publicado com qualquer commit',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { before, operation, decision } of run(module, sequence)) {
            const { name } = operation;
            if (operation.kind !== 'publish' || !NAMES.includes(name)) continue;
            if (byName(before).has(name)) continue;
            assert(decision.kind === 'apply', `esperava apply, veio ${JSON.stringify(decision)}`);
            expect(byName(decision.next).get(name)).toEqual({
              name,
              commit: operation.commit,
              state: 'online',
              files: operation.files,
            });
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-21: parseLedger(JSON.stringify(l)) devolve l',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(anyLedger, (ledger) => {
          expect(module.parseLedger(JSON.stringify(ledger))).toEqual(ledger);
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-21: todo registro produzido por decide é relido igual por parseLedger',
    async () => {
      const module = await loadLedger();

      fc.assert(
        fc.property(steps, (sequence) => {
          for (const { decision } of run(module, sequence)) {
            if (decision.kind !== 'apply') continue;
            expect(module.parseLedger(JSON.stringify(decision.next))).toEqual(decision.next);
          }
        }),
      );
    },
    PROP_TIMEOUT,
  );

  it(
    'CA-006-25: o gerador alcança apply, unchanged e as três recusas',
    async () => {
      const module = await loadLedger();

      const seen = new Set(
        fc
          .sample(steps, { seed: 6006, numRuns: 100 })
          .flatMap((sequence) => run(module, sequence))
          .map(situation),
      );

      expect([...seen].sort()).toEqual(
        [
          'publish nova apply',
          'publish nova apply não confirmado',
          'publish nova name-not-prerelease',
          'publish online name-bound-to-other-content',
          'publish online unchanged',
          'publish retired apply',
          'publish retired apply não confirmado',
          'publish retired name-bound-to-other-content',
          'retire nova not-online',
          'retire online apply',
          'retire online apply não confirmado',
          'retire retired not-online',
        ].sort(),
      );
    },
    PROP_TIMEOUT,
  );
});
