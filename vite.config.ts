import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { inhaltePlugin, nutzerPlugin } from './content-plugin.ts';

const abs = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** Im Entwicklungsmodus liefert Vite die Geodaten so aus wie backend/server.mjs. */
function geoPlugin(ordner: string): Plugin {
  const typen: Record<string, string> = { '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  return {
    name: 'geodaten',
    configureServer(server) {
      server.middlewares.use('/geo', (req, res) => {
        const datei = resolve(join(ordner, decodeURIComponent((req.url ?? '/').split('?')[0])));
        if (!datei.startsWith(resolve(ordner) + sep) || !existsSync(datei) || !statSync(datei).isFile()) return void res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': typen[extname(datei)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
        createReadStream(datei).pipe(res);
      });
    },
  };
}

export default defineConfig({
  root: abs('.'),
  cacheDir: abs('./.cache/vite'),
  plugins: [react(), inhaltePlugin(abs('./content')), nutzerPlugin(abs('./data/nutzer.json')), geoPlugin(abs('./geodaten'))],
  resolve: { alias: { '@': abs('./src') } },
  // Eigene Ports, damit die anderen Explorer (4173, 4273, 4373, 4473) gleichzeitig laufen können.
  server: { host: '127.0.0.1', port: 5573, watch: { ignored: ['**/.cache/**', '**/data/**', '**/geodaten/**', '**/dist/**'] } },
  // Der Kartenarbeiter von MapLibre ist ein ES-Modul.
  worker: { format: 'es' },
  build: { outDir: abs('./dist'), emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 1200 },
  test: { root: abs('.'), environment: 'node', testTimeout: 30_000, include: ['tests/unit/**/*.test.ts'] },
});
