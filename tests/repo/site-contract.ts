// Contrato da montagem do site (plano 006, "Tipos públicos" e "Hospedagem e endereço") e as
// fixtures em disco comuns aos testes.
import { createHash } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { assert } from 'vitest';
import { loadLedger, type FileHashes, type Ledger, type Operation } from './ledger-contract';

export interface BuildInput {
  readonly storeDir: string;
  readonly outDir: string;
  readonly operation: Operation;
  readonly next: Ledger;
  readonly buildDir?: string;
}

export interface SiteModule {
  ledgerDigest(ledger: Ledger): string;
  buildNextSite(input: BuildInput): void;
  assertIntegrity(storeDir: string, ledger: Ledger): void;
}

export async function loadSite(): Promise<SiteModule> {
  // Importação dentro do caso: sem o módulo, cada teste falha sozinho.
  return await import('../../scripts/ci/site.mjs');
}

/** Caminho relativo -> conteúdo. */
export type Tree = Readonly<Record<string, string>>;

const dirs: string[] = [];

export function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'site-'));
  dirs.push(dir);
  return dir;
}

export function removeTempDirs(): void {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
}

export function sha256(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

export function hashesOf(tree: Tree): FileHashes {
  return Object.fromEntries(Object.entries(tree).map(([path, content]) => [path, sha256(content)]));
}

export function writeTree(dir: string, tree: Tree): void {
  mkdirSync(dir, { recursive: true });
  for (const [path, content] of Object.entries(tree)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }
}

/** Tudo o que há sob `dir`: pastas terminam em `/`, e o que não é arquivo regular é marcado. */
export function snapshot(dir: string, prefix = ''): Record<string, string> {
  const found: Record<string, string> = {};
  for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      found[`${path}/`] = '';
      Object.assign(found, snapshot(dir, `${path}/`));
    } else {
      found[path] = entry.isFile() ? readFileSync(join(dir, path), 'utf8') : '<não regular>';
    }
  }
  return found;
}

/** Só os arquivos sob `dir`. */
export function readTree(dir: string): Tree {
  return Object.fromEntries(Object.entries(snapshot(dir)).filter(([path]) => !path.endsWith('/')));
}

/** Um build mínimo do jogo; a marca distingue o conteúdo de uma versão do de outra. */
export function buildOf(mark: string): Tree {
  return {
    'index.html': `<!doctype html><p>${mark}</p>`,
    'assets/app.js': `console.log('${mark}');`,
    'assets/app.css': `.v::after { content: '${mark}'; }`,
  };
}

export function publication(name: string, commit: string, build: Tree): Operation {
  return { kind: 'publish', name, commit, files: hashesOf(build) };
}

export interface Published {
  /** Armazenamento inteiro: `ledger.json` e `site/`. */
  readonly store: string;
  /** Raiz do site que o originou. */
  readonly out: string;
  readonly ledger: Ledger;
}

/** O armazenamento como o `init` o deixa: registro vazio e o resumo dele. */
export function emptyStore(site: SiteModule): Published {
  const store = join(tempDir(), 'store');
  const ledger: Ledger = { schema: 1, versions: [] };
  writeTree(store, {
    'ledger.json': JSON.stringify(ledger),
    'site/hml/state.sha256': site.ledgerDigest(ledger),
  });
  return { store, out: join(store, 'site'), ledger };
}

/** O registro seguinte, decidido pelo `ledger.mjs`; a operação tem de dar `apply`. */
export async function nextLedger(ledger: Ledger, operation: Operation): Promise<Ledger> {
  const decision = (await loadLedger()).decide(ledger, operation);
  assert(decision.kind === 'apply', `a fixture esperava apply, veio ${JSON.stringify(decision)}`);
  return decision.next;
}

/**
 * Monta o site da operação e compõe o armazenamento da publicação seguinte, como o plano descreve:
 * a nova raiz em `site/` e o registro `next` em `ledger.json`.
 */
export function assemble(
  site: SiteModule,
  current: Published,
  operation: Operation,
  next: Ledger,
  build?: Tree,
): Published {
  const dir = tempDir();
  const out = join(dir, 'out');
  const store = join(dir, 'store');
  const buildDir = join(dir, 'build');
  if (build) writeTree(buildDir, build);

  site.buildNextSite({
    storeDir: current.store,
    outDir: out,
    operation,
    next,
    ...(build ? { buildDir } : {}),
  });

  cpSync(out, join(store, 'site'), { recursive: true });
  writeFileSync(join(store, 'ledger.json'), JSON.stringify(next));
  return { store, out, ledger: next };
}
