// Baut alle Geodaten aus .cache/roh nach geodaten/. Einzelne Schritte: node scripts/daten/bauen.mjs karten klima
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROH, ZWISCHEN, ladeHoehen } from './werkzeug.mjs';

const schritte = process.argv.length > 2 ? process.argv.slice(2) : ['deutschland', 'erde', 'karten', 'klima', 'laender', 'leben', 'meer', 'mensch', 'politik', 'relief', 'wasser', 'wirtschaft'];
if (!existsSync(join(ROH, 'etopo60s.tif'))) { console.error('Rohdaten fehlen. Zuerst: npm run daten:holen'); process.exit(1); }
mkdirSync(ZWISCHEN, { recursive: true });
// Das Höhenmodell einmal vorab umwandeln, damit die parallelen Schritte es nicht doppelt lesen.
if (schritte.some((s) => ['deutschland', 'laender', 'meer', 'relief'].includes(s))) await ladeHoehen();
const starte = (s) => new Promise((ok) => spawn(process.execPath, ['--max-old-space-size=8192', fileURLToPath(new URL(`${s}.mjs`, import.meta.url))], { stdio: 'inherit' }).on('exit', ok));
const codes = await Promise.all(schritte.filter((s) => !['wasser', 'leben', 'mensch', 'politik', 'wirtschaft'].includes(s)).map(starte));
if (schritte.includes('wasser')) codes.push(await starte('wasser')); // braucht die Meeresnamen aus dem Schritt „meer“
if (schritte.includes('leben')) codes.push(await starte('leben')); // braucht die Klimakarten aus dem Schritt „klima“
if (schritte.includes('mensch')) codes.push(await starte('mensch')); // braucht die Länder aus „laender“ und die Landflächen aus „leben“
if (schritte.includes('wirtschaft')) codes.push(await starte('wirtschaft')); // braucht die Länder aus „laender“
if (schritte.includes('politik')) codes.push(await starte('politik')); // braucht die Länder aus „laender“
process.exitCode = codes.some(Boolean) ? 1 : 0;
