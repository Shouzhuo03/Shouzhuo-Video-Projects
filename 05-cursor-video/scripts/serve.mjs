import { createReadStream, realpathSync } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../video', import.meta.url)));
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

async function serve(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  if (path === '/favicon.ico') return response.writeHead(204).end();
  if (path !== '/' && !path.startsWith('/video/')) return response.writeHead(404).end();

  const name = path === '/' ? 'shared/preview.html' : path.slice(7);
  if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-z0-9]+$/.test(name)) {
    return response.writeHead(404).end();
  }
  const type = types[extname(name)];
  if (!type) return response.writeHead(404).end();
  const file = await realpath(resolve(root, name));
  if (!file.startsWith(root + sep)) return response.writeHead(404).end();
  const info = await stat(file);
  if (!info.isFile()) return response.writeHead(404).end();
  response.writeHead(200, {
    'Content-Type': type,
    'Content-Length': info.size,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  });
  if (request.method === 'HEAD') return response.end();
  createReadStream(file).on('error', () => response.destroy()).pipe(response);
}

export async function startServer(port) {
  const server = createServer((request, response) => {
    serve(request, response).catch((error) => {
      const code = error instanceof URIError || error instanceof TypeError ? 400 :
        ['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : 500;
      if (!response.headersSent) response.writeHead(code);
      response.end();
    });
  });
  await new Promise((accept, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', accept);
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.argv[2] ?? 4173);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('端口必须在 1 至 65535 之间。');
  }
  const server = await startServer(port).catch((error) => {
    if (error.code === 'EADDRINUSE' && !process.argv[2]) return startServer(0);
    throw error;
  });
  console.log('打开 http://127.0.0.1:' + server.address().port + '/');
}
