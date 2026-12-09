import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const videoRoot = fileURLToPath(new URL('../video', import.meta.url));
const mime = {
  '.css': 'text/css; charset=utf-8',
  '.flac': 'audio/flac',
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

  const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (pathname !== '/' && !pathname.startsWith('/video/')) {
    response.writeHead(404).end();
    return;
  }

  const name = pathname === '/' ? 'shared/preview.html' : pathname.slice('/video/'.length);
  const file = resolve(videoRoot, name);
  const type = mime[extname(file)];
  if (!file.startsWith(videoRoot + sep) || !type) {
    response.writeHead(404).end();
    return;
  }

  const info = await stat(file);
  if (!info.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    'Content-Type': type,
    'Content-Length': info.size,
    'X-Content-Type-Options': 'nosniff',
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file).on('error', () => response.destroy()).pipe(response);
}

export async function startServer(port) {
  const server = createServer((request, response) => {
    serve(request, response).catch((error) => {
      const status = error instanceof URIError ? 400 : error.code === 'ENOENT' ? 404 : 500;
      if (!response.headersSent) response.writeHead(status);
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
  const server = await startServer(port);
  console.log(`打开 http://127.0.0.1:${server.address().port}/`);
}
