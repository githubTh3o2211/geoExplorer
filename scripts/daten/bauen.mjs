// Baut alle Geodaten aus .cache/roh nach geodaten/. Einzelne Schritte: node scripts/daten/bauen.mjs karten klima
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROH, ZWISCHEN, ladeHoehen } from './werkzeug.mjs';

const schritte = process.argv.length > 2 ? process.argv.slice(2) : ['erde', 'karten', 'klima', 'laender', 'meer', 'relief'];
if (!existsSync(join(ROH, 'etopo60s.tif'))) { console.error('Rohdaten fehlen. Zuerst: npm run daten:holen'); process.exit(1); }
mkdirSync(ZWISCHEN, { recursive: true });
// Das Höhenmodell einmal vorab umwandeln, damit die parallelen Schritte es nicht doppelt lesen.
if (schritte.some((s) => ['laender', 'meer', 'relief'].includes(s))) await ladeHoehen();
const codes = await Promise.all(schritte.map((s) => new Promise((ok) => spawn(process.execPath, ['--max-old-space-size=8192', fileURLToPath(new URL(`${s}.mjs`, import.meta.url))], { stdio: 'inherit' }).on('exit', ok))));
process.exitCode = codes.some(Boolean) ? 1 : 0;
