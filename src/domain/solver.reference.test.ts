import { assert, describe, expect, it, vi } from 'vitest';
import {
  gridFromText,
  REFERENCE_GRIDS,
  type ReferenceGrid,
} from './__arbitraries__/reference-grids';
import { countSolutions, solve } from './solver';

const REFERENCE_TIMEOUT = 30_000;

/** Duas datas bem distantes entre si, em outros anos, meses, dias e horas. */
const OTHER_DATES = ['2001-02-03T04:05:06.007Z', '2038-11-27T23:59:58.999Z'] as const;

/** O critério que o pedido de resolver reforça em cada grade, além do CA-002-21. */
const REINFORCED: Readonly<Record<string, string>> = {
  R1: 'CA-002-05',
  R3: 'CA-002-01',
  R4: 'CA-002-01',
  R7: 'CA-002-08',
  R8: 'CA-002-08',
  R9: 'CA-002-01',
};

const cases = REFERENCE_GRIDS.map((reference) => ({
  ...reference,
  also: REINFORCED[reference.id] === undefined ? '' : ` (reforça ${REINFORCED[reference.id]})`,
}));

/**
 * Faz o pedido com o relógio parado em `date` e com sorte, relógio e rede do ambiente lançando
 * erro. A sabotagem vale só durante a chamada síncrona.
 */
function inHostileEnvironment<T>(date: string, request: () => T): T {
  const forbidden = (what: string) => (): never => {
    throw new Error(`o pedido consultou ${what}`);
  };
  const forbiddenObject = (what: string) => new Proxy({}, { get: forbidden(what) });
  try {
    vi.useFakeTimers({ now: new Date(date), toFake: ['Date'] });
    vi.spyOn(Date, 'now').mockImplementation(forbidden('o relógio (Date.now)'));
    vi.spyOn(Math, 'random').mockImplementation(forbidden('a sorte (Math.random)'));
    vi.stubGlobal('performance', forbiddenObject('o relógio (performance)'));
    vi.stubGlobal('crypto', forbiddenObject('a sorte (crypto)'));
    vi.stubGlobal('fetch', forbidden('a rede (fetch)'));
    return request();
  } finally {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
}

/** A resposta de "resolver" para a grade; recusa falha o teste. */
function solveReference({ text }: ReferenceGrid) {
  const result = solve(gridFromText(text));
  assert(result.ok, 'esperava a grade aceita');
  return result.value;
}

/** A resposta de "contar" para a grade; recusa falha o teste. */
function countReference({ text }: ReferenceGrid) {
  const result = countSolutions(gridFromText(text));
  assert(result.ok, 'esperava a grade aceita');
  return result.value;
}

/** A resposta registrada no formato do solver, sem o esforço. */
function registeredSolve({ solve: { response } }: ReferenceGrid) {
  return response.status === 'solved'
    ? { status: response.status, solution: gridFromText(response.solution) }
    : { status: response.status };
}

describe(
  'grades de referência: respostas e tetos de esforço',
  { timeout: REFERENCE_TIMEOUT },
  () => {
    it.each(cases)(
      'CA-002-21: resolver a $id ($kind) responde o registrado, dentro do teto$also',
      (reference) => {
        const { effort, ...response } = solveReference(reference);
        const { measured, ceiling } = reference.solve;

        expect(response).toStrictEqual(registeredSolve(reference));
        expect(effort).toBeLessThanOrEqual(ceiling);
        expect(ceiling).toBe(Math.ceil((measured * 5) / 4));
      },
    );

    it.each(cases)(
      'CA-002-21: contar a $id ($kind) responde o registrado, dentro do teto',
      (reference) => {
        const { effort, ...response } = countReference(reference);
        const { measured, ceiling } = reference.count;

        expect(response).toStrictEqual({ count: reference.count.response });
        expect(effort).toBeLessThanOrEqual(ceiling);
        expect(ceiling).toBe(Math.ceil((measured * 5) / 4));
      },
    );
  },
);

describe(
  'grades de referência: resposta independente do ambiente',
  { timeout: REFERENCE_TIMEOUT },
  () => {
    it('CA-002-19: a sabotagem vale durante o pedido e é desfeita depois, mesmo com erro', () => {
      const realFetch = Reflect.get(globalThis, 'fetch') as unknown;
      // Por `Reflect`: o lint do domínio barra a leitura direta do relógio e da sorte.
      const read = (owner: object, name: string) => Reflect.get(owner, name) as unknown;
      const call = (owner: object, name: string) => (read(owner, name) as () => number)();
      const clock = () => (Reflect.construct(Date, []) as Date).toISOString();
      const probes: [name: string, probe: () => unknown][] = [
        ['Date.now', () => call(Date, 'now')],
        ['Math.random', () => call(Math, 'random')],
        ['performance', () => read(read(globalThis, 'performance') as object, 'timeOrigin')],
        ['crypto', () => read(read(globalThis, 'crypto') as object, 'randomUUID')],
        ['fetch', () => call(globalThis, 'fetch')],
      ];
      for (const [name, probe] of probes) {
        expect(() => inHostileEnvironment(OTHER_DATES[0], probe), name).toThrow(
          'o pedido consultou',
        );
      }
      for (const date of OTHER_DATES) {
        expect(inHostileEnvironment(date, clock)).toBe(date);
      }
      // Depois dos pedidos, e dos erros, o ambiente volta ao real.
      expect(vi.isFakeTimers()).toBe(false);
      expect(OTHER_DATES).not.toContain(clock());
      expect(call(Date, 'now')).toBeGreaterThan(0);
      expect(call(Math, 'random')).toBeLessThan(1);
      expect(read(read(globalThis, 'performance') as object, 'timeOrigin')).toBeGreaterThan(0);
      expect(read(read(globalThis, 'crypto') as object, 'randomUUID')).toBeTypeOf('function');
      expect(read(globalThis, 'fetch')).toBe(realFetch);
    });

    it.each(cases)(
      'CA-002-19: resolver a $id responde o registrado em outras datas, sem relógio, sorte e rede',
      (reference) => {
        for (const date of OTHER_DATES) {
          const { effort, ...response } = inHostileEnvironment(date, () =>
            solveReference(reference),
          );

          expect(response, date).toStrictEqual(registeredSolve(reference));
          expect(effort, date).toBeLessThanOrEqual(reference.solve.ceiling);
        }
      },
    );

    it.each(cases)(
      'CA-002-19: contar a $id responde o registrado em outras datas, sem relógio, sorte e rede',
      (reference) => {
        for (const date of OTHER_DATES) {
          const { effort, ...response } = inHostileEnvironment(date, () =>
            countReference(reference),
          );

          expect(response, date).toStrictEqual({ count: reference.count.response });
          expect(effort, date).toBeLessThanOrEqual(reference.count.ceiling);
        }
      },
    );
  },
);
