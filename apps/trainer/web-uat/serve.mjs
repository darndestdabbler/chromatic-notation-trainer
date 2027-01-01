// Serves the web export, apps/trainer/dist/, as GitHub Pages serves a site: a folder is its index.html, a page is
// found without its .html (/about is about.html), and anything else is a 404. For the suite app-web-uat.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};
const isFile = (path) => existsSync(path) && statSync(path).isFile();

createServer((request, response) => {
  const path = join(ROOT, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  const file = path.startsWith(ROOT + sep) && [path, `${path}.html`, join(path, 'index.html')].find(isFile);
  if (!file) {
    response.writeHead(404).end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(Number(process.argv[2]), '127.0.0.1');
