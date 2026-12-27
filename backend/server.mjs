import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleProgress } from './progress-api.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const dist = join(root, 'dist'), geo = join(root, 'geodaten');
const dataFile = process.env.GEOGRAPHY_DATA_FILE ?? join(root, 'data', 'nutzer.json');
const port = Number(process.env.PORT ?? 4573);
const host = process.env.HOST ?? '127.0.0.1';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mjs': 'text/javascript; charset=utf-8', '.dat': 'application/octet-stream',
};

const server = createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (path === '/api/nutzer') return handleProgress(req, res, dataFile);
  if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();

  // Geodaten liegen außerhalb von dist, damit sie nicht bei jedem Bauen kopiert werden.
  const basis = path.startsWith('/geo/') ? geo : dist;
  let file = resolve(join(basis, basis === geo ? path.slice(4) : path));
  if (file !== basis && !file.startsWith(basis + sep)) return void res.writeHead(403).end();
  let info = await stat(file).catch(() => null);
  if (!info?.isFile()) {
    if (extname(path)) return void res.writeHead(404).end('Nicht gefunden');
    file = join(dist, 'index.html'); // Seitenadressen verwaltet die Anwendung selbst
    info = await stat(file).catch(() => null);
    if (!info) return void res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Bitte zuerst "npm run build" ausführen.');
  }
  res.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Content-Length': info.size,
    // no-store: Der Browser legt so keine Kopie in seinem Festplatten-Cache auf C: ab.
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    // Der Browser darf nur mit diesem Server sprechen. Fremde Adressen sind damit technisch gesperrt.
    'Content-Security-Policy': "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  });
  if (req.method === 'HEAD') return void res.end();
  createReadStream(file).pipe(res);
});

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} ist belegt. Anderen Port wählen: $env:PORT=4580; npm start` : e.message);
  process.exit(1);
});
server.listen(port, host, () => console.log(`Geography Explorer läuft: http://localhost:${port}\nEinstellungen und Karten: ${dataFile}`));
