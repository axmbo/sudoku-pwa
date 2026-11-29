import { assert, describe, expect, it } from 'vitest';
import {
  byName,
  deepFreeze,
  loadLedger,
  type Decision,
  type FileHashes,
  type Ledger,
  type Operation,
  type PublishedVersion,
} from './ledger-contract';

const COMMIT_A = 'a'.repeat(40);
// Difere de COMMIT_A só no último caractere.
const COMMIT_B = `${'a'.repeat(39)}b`;
const FILES_A: FileHashes = { 'index.html': '1'.repeat(64), 'assets/index-a.js': '2'.repeat(64) };
const FILES_B: FileHashes = { 'index.html': '3'.repeat(64), 'assets/index-b.js': '4'.repeat(64) };

const ONLINE = 'v0.1.0-rc.1';
const RETIRED = 'v0.1.0-rc.2';
const OTHER = 'v0.2.0-rc.1';
// Nunca publicado, e começa pelo nome de uma versão no ar.
const NEW = 'v0.1.0-rc.10';

function sample(): Ledger {
  return {
    schema: 1,
    versions: [
      { name: ONLINE, commit: COMMIT_A, state: 'online', files: { ...FILES_A } },
      { name: RETIRED, commit: COMMIT_A, state: 'retired', files: { ...FILES_A } },
      { name: OTHER, commit: COMMIT_B, state: 'online', files: { ...FILES_B } },
    ],
  };
}

function publish(name: string, commit: string, files: FileHashes = FILES_A): Operation {
  return { kind: 'publish', name, commit, files };
}

function retire(name: string): Operation {
  return { kind: 'retire', name };
}

function refused(reason: string) {
  return { kind: 'refused', reason };
}

async function decide(ledger: Ledger, operation: Operation): Promise<Decision> {
  const module = await loadLedger();
  return module.decide(ledger, operation);
}

/** O próximo registro de uma decisão `apply`; outra decisão falha o teste. */
async function applied(ledger: Ledger, operation: Operation): Promise<Ledger> {
  const decision = await decide(ledger, operation);
  assert(decision.kind === 'apply', `esperava apply, veio ${JSON.stringify(decision)}`);
  return decision.next;
}

/** O que se espera do próximo registro: o anterior com uma única versão trocada ou acrescentada. */
function expectOnlyChange(next: Ledger, before: Ledger, changed: PublishedVersion): void {
  const expected = byName(before).set(changed.name, changed);
  expect(next.schema).toBe(1);
  expect(next.versions).toHaveLength(expected.size);
  expect(byName(next)).toEqual(expected);
}

describe('registro de publicações: decide', () => {
  it('CA-006-01: nome nunca publicado dá apply, com a versão no ar', async () => {
    const entry: PublishedVersion = {
      name: NEW,
      commit: COMMIT_B,
      state: 'online',
      files: FILES_B,
    };

    const first = await applied({ schema: 1, versions: [] }, publish(NEW, COMMIT_B, FILES_B));
    expect(first).toEqual({ schema: 1, versions: [entry] });

    const another = await applied(sample(), publish(NEW, COMMIT_B, FILES_B));
    expectOnlyChange(another, sample(), entry);
  });

  it('CA-006-20: nome novo ganha entrada própria, mesmo com o commit de outra versão', async () => {
    const next = await applied(sample(), publish(NEW, COMMIT_A, FILES_A));

    expectOnlyChange(next, sample(), {
      name: NEW,
      commit: COMMIT_A,
      state: 'online',
      files: FILES_A,
    });
  });

  it('CA-006-23: publicar outra versão deixa as demais iguais no next', async () => {
    const next = await applied(sample(), publish(NEW, COMMIT_B, FILES_B));

    const others = byName(next);
    expect(others.delete(NEW)).toBe(true);
    expect(others).toEqual(byName(sample()));
  });

  it('CA-006-23: retirar muda só o estado da versão citada', async () => {
    const next = await applied(sample(), retire(ONLINE));

    expectOnlyChange(next, sample(), {
      name: ONLINE,
      commit: COMMIT_A,
      state: 'retired',
      files: FILES_A,
    });
  });

  it('CA-006-21: o mesmo commit no ar dá unchanged, ainda que os hashes difiram', async () => {
    expect(await decide(sample(), publish(ONLINE, COMMIT_A, FILES_A))).toEqual({
      kind: 'unchanged',
    });
    expect(await decide(sample(), publish(ONLINE, COMMIT_A, FILES_B))).toEqual({
      kind: 'unchanged',
    });
  });

  it.each([
    ['no ar', ONLINE],
    ['retirada', RETIRED],
  ])(
    'CA-006-25: outro commit em versão %s é recusado com name-bound-to-other-content',
    async (_state, name) => {
      const expected = refused('name-bound-to-other-content');

      expect(await decide(sample(), publish(name, COMMIT_B, FILES_B))).toEqual(expected);
      // O nome está preso ao commit: hashes iguais aos registrados não bastam.
      expect(await decide(sample(), publish(name, COMMIT_B, FILES_A))).toEqual(expected);
    },
  );

  it.each(['v0.1.0', '0.1.0-rc.1', 'v0.1.0-rc/1', 'v0.1.0-rc.1\n', ''])(
    'CA-006-27: publicar %j é recusado com name-not-prerelease',
    async (name) => {
      const expected = refused('name-not-prerelease');

      expect(await decide({ schema: 1, versions: [] }, publish(name, COMMIT_A))).toEqual(expected);
      expect(await decide(sample(), publish(name, COMMIT_A))).toEqual(expected);
    },
  );

  it.each([
    ['desconhecido', 'v9.9.9-rc.1'],
    ['desconhecido que começa pelo de uma versão no ar', NEW],
    ['já retirado', RETIRED],
    // O nome não é validado na retirada (plano 006): inválido é só um nome que não está no ar.
    ['inválido', 'v0.1.0'],
  ])('CA-006-24: retirar nome %s é recusado com not-online', async (_case, name) => {
    expect(await decide(sample(), retire(name))).toEqual(refused('not-online'));
  });

  it('CA-006-24: retirar no registro vazio, ou duas vezes a mesma versão, dá not-online', async () => {
    expect(await decide({ schema: 1, versions: [] }, retire(ONLINE))).toEqual(
      refused('not-online'),
    );

    const next = await applied(sample(), retire(ONLINE));
    expect(await decide(next, retire(ONLINE))).toEqual(refused('not-online'));
  });

  it('CA-006-35: versão retirada volta a online com o mesmo commit e os hashes do novo build', async () => {
    const next = await applied(sample(), publish(RETIRED, COMMIT_A, FILES_B));

    expectOnlyChange(next, sample(), {
      name: RETIRED,
      commit: COMMIT_A,
      state: 'online',
      files: FILES_B,
    });
  });

  it('CA-006-11: decide não altera a entrada congelada', async () => {
    const cases: readonly (readonly [Operation, string])[] = [
      [publish(NEW, COMMIT_B, FILES_B), 'apply'],
      [publish(RETIRED, COMMIT_A, FILES_B), 'apply'],
      [retire(ONLINE), 'apply'],
      [publish(ONLINE, COMMIT_A), 'unchanged'],
      [publish('v0.1.0', COMMIT_A), 'name-not-prerelease'],
      [publish(ONLINE, COMMIT_B), 'name-bound-to-other-content'],
      [retire(RETIRED), 'not-online'],
    ];
    const ledger = deepFreeze(sample());

    for (const [operation, outcome] of cases) {
      const snapshot = structuredClone(operation);
      const decision = await decide(ledger, deepFreeze(operation));

      expect(decision.kind === 'refused' ? decision.reason : decision.kind).toBe(outcome);
      expect(operation).toEqual(snapshot);
      expect(ledger).toEqual(sample());
    }
  });

  it('CA-006-26: decidir de novo sobre o registro não gravado dá o mesmo apply', async () => {
    const ledger = sample();

    for (const operation of [publish(NEW, COMMIT_B, FILES_B), retire(ONLINE)]) {
      const first = await applied(ledger, operation);
      const second = await applied(ledger, operation);

      expect(second).toEqual(first);
      expect(second).not.toEqual(sample());
    }
  });

  it('CA-006-36: nome nunca confirmado aceita outro commit', async () => {
    const ledger = sample();
    await applied(ledger, publish(NEW, COMMIT_A, FILES_A));

    const next = await applied(ledger, publish(NEW, COMMIT_B, FILES_B));

    expectOnlyChange(next, sample(), {
      name: NEW,
      commit: COMMIT_B,
      state: 'online',
      files: FILES_B,
    });
  });
});

const FIRST: PublishedVersion = { name: ONLINE, commit: COMMIT_A, state: 'online', files: FILES_A };
const SECOND: PublishedVersion = {
  name: RETIRED,
  commit: COMMIT_B,
  state: 'retired',
  files: FILES_B,
};

function ledgerText(...versions: readonly unknown[]): string {
  return JSON.stringify({ schema: 1, versions });
}

/** Registro válido na primeira versão e com o defeito só na segunda. */
function withSecond(change: Record<string, unknown>): string {
  return ledgerText(FIRST, { ...SECOND, ...change });
}

const VALID_TEXT = ledgerText(FIRST, SECOND);

const REFUSED_TEXTS: readonly (readonly [string, string, RegExp])[] = [
  ['texto vazio', '', /registro vazio/],
  ['texto só com espaços', ' \n\t \r\n', /registro vazio/],
  ['null', 'null', /registro nulo/],
  ['null entre espaços', ' null\n', /registro nulo/],
  ['texto que não é JSON', 'registro', /JSON ilegível/],
  ['JSON truncado', VALID_TEXT.slice(0, -1), /JSON ilegível/],
  ['schema 2', JSON.stringify({ schema: 2, versions: [] }), /schema desconhecido/],
  ['schema em texto', JSON.stringify({ schema: '1', versions: [] }), /schema desconhecido/],
  ['sem schema', JSON.stringify({ versions: [] }), /schema desconhecido|campo ausente.*\bschema\b/],
  ['sem versions', JSON.stringify({ schema: 1 }), /campo ausente.*\bversions\b/],
  ['versão sem name', withSecond({ name: undefined }), /campo ausente.*\bname\b/],
  ['versão sem commit', withSecond({ commit: undefined }), /campo ausente.*\bcommit\b/],
  ['versão sem state', withSecond({ state: undefined }), /campo ausente.*\bstate\b/],
  ['versão sem files', withSecond({ files: undefined }), /campo ausente.*\bfiles\b/],
  ['nome repetido', ledgerText(FIRST, SECOND, { ...SECOND, name: FIRST.name }), /nome repetido/],
  ['nome de versão final', withSecond({ name: 'v0.1.0' }), /não é de pré-versão/],
  ['nome com barra', withSecond({ name: 'v0.1.0-rc/1' }), /não é de pré-versão/],
  ['estado removed', withSecond({ state: 'removed' }), /estado desconhecido/],
  ['estado com outra caixa', withSecond({ state: 'Online' }), /estado desconhecido/],
];

describe('registro de publicações: emptyLedger e parseLedger', () => {
  it('CA-006-21: emptyLedger é o registro sem versões e passa por parseLedger', async () => {
    const { emptyLedger, parseLedger } = await loadLedger();

    expect(emptyLedger()).toEqual({ schema: 1, versions: [] });
    expect(parseLedger(JSON.stringify(emptyLedger()))).toEqual({ schema: 1, versions: [] });
  });

  it('CA-006-11: parseLedger devolve o registro válido, com versão no ar e retirada', async () => {
    const { parseLedger } = await loadLedger();

    expect(parseLedger(VALID_TEXT)).toEqual({ schema: 1, versions: [FIRST, SECOND] });
  });

  it.each(REFUSED_TEXTS)('CA-006-11: parseLedger recusa %s', async (_case, text, reason) => {
    const { parseLedger } = await loadLedger();
    // Controle positivo: a recusa vem do defeito, não de um parseLedger que lança sempre.
    expect(parseLedger(VALID_TEXT)).toEqual({ schema: 1, versions: [FIRST, SECOND] });

    expect(() => parseLedger(text)).toThrow(reason);
  });
});
