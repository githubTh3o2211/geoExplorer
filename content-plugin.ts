import { normalizePath, type Plugin } from 'vite';
import { handleProgress } from './backend/progress-api.mjs';
import { ladeInhalte } from './src/content/laden.ts';

/** Macht aus content/ ein geprüftes JavaScript-Modul. Ein ungültiger Eintrag bricht den Build mit Datei und Grund ab. */
export function inhaltePlugin(ordner: string): Plugin {
  const wurzel = normalizePath(ordner), id = '\0virtual:inhalte';
  return {
    name: 'geografie-inhalte', enforce: 'pre',
    resolveId: (q) => (q === 'virtual:inhalte' ? id : undefined),
    load(q) { if (q === id) return Object.entries(ladeInhalte(ordner)).map(([k, v]) => `export const ${k} = ${JSON.stringify(v)};`).join('\n'); },
    configureServer(server) {
      server.watcher.add(ordner);
      server.watcher.on('all', (_e, datei) => { if (normalizePath(datei).startsWith(wurzel)) { server.moduleGraph.invalidateAll(); server.ws.send({ type: 'full-reload' }); } });
    },
  };
}

/** Im Entwicklungsmodus übernimmt Vite die Speicher-Schnittstelle des Produktionsservers. */
export function nutzerPlugin(datei: string): Plugin {
  return { name: 'geografie-nutzer', configureServer(server) { server.middlewares.use('/api/nutzer', (req, res) => void handleProgress(req, res, datei)); } };
}
