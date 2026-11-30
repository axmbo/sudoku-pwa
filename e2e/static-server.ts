import { readFile, stat } from 'node:fs/promises';
import { createServer, type ServerResponse } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

/** Página vazia na origem do site, para plantar e ler dados sem abrir o jogo. */
export const NEUTRAL_PATH = '/__neutra';

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export interface StaticServer {
  readonly origin: string;
  /** Troca o conteúdo servido em `/hml/`, como um deploy novo do site inteiro. */
  deploy(siteDir: string): void;
  close(): Promise<void>;
}

/**
 * Servidor de arquivos estáticos com o desenho do endereço real: `/hml/` vem da raiz do site de
 * homologação e o resto vem do endereço principal. Mesma origem para os dois, como no domínio.
 */
export async function startStaticServer(dirs: {
  readonly principalDir: string;
  readonly siteDir: string;
}): Promise<StaticServer> {
  let { siteDir } = dirs;

  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    if (pathname === NEUTRAL_PATH) {
      send(response, 200, '.html', '<!doctype html><title>neutra</title>');
      return;
    }
    const root = pathname.startsWith('/hml/') ? siteDir : dirs.principalDir;
    serveFile(response, root, pathname).catch(() => {
      send(response, 404, '.html', '<!doctype html><title>404</title><h1>404</h1>');
    });
  });

  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('servidor sem porta');

  return {
    origin: `http://127.0.0.1:${address.port}`,
    deploy(next) {
      siteDir = next;
    },
    close() {
      server.closeAllConnections();
      return new Promise((done, fail) => server.close((error) => (error ? fail(error) : done())));
    },
  };
}

/** Rejeita quando não há arquivo a servir. */
async function serveFile(response: ServerResponse, root: string, pathname: string): Promise<void> {
  const base = resolve(root);
  let file = join(base, decodeURIComponent(pathname));
  if (file !== base && !file.startsWith(`${base}${sep}`)) throw new Error('fora da raiz');
  if ((await stat(file)).isDirectory()) {
    // Como no GitHub Pages: sem a barra final a base relativa apontaria para a pasta de cima.
    if (!pathname.endsWith('/')) {
      response.writeHead(301, { location: `${pathname}/` }).end();
      return;
    }
    file = join(file, 'index.html');
  }
  send(response, 200, extname(file), await readFile(file));
}

function send(
  response: ServerResponse,
  status: number,
  extension: string,
  body: string | Buffer,
): void {
  response
    .writeHead(status, {
      'content-type': CONTENT_TYPES[extension] ?? 'application/octet-stream',
      // O mesmo prazo do GitHub Pages.
      'cache-control': 'max-age=600',
    })
    .end(body);
}
