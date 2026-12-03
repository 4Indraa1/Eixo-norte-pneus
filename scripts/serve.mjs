import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const port = Number(process.env.PROJETO_PNEUS_PORT || 4173);
const host = '127.0.0.1';
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, `http://${host}:${port}`);
  const urlPath = decodeURIComponent(pathname);
  if (extname(urlPath).toLowerCase() === '.php') {
    response.writeHead(501, { 'Content-Type': 'application/json; charset=utf-8' })
      .end(JSON.stringify({ erro: 'Os endpoints PHP precisam ser executados pelo Apache com PHP, como no XAMPP.' }));
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const arquivo = resolve(root, '.' + (urlPath === '/' ? '/index.html' : urlPath));
    if (!arquivo.startsWith(root + sep)) {
      response.writeHead(404).end();
      return;
    }
    const data = await readFile(arquivo);
    response.writeHead(200, {
      'Content-Type': tipos[extname(arquivo)] ?? 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Arquivo não encontrado.');
  }
});

server.listen(port, host, () => console.log(`Local: http://${host}:${port}/`));
