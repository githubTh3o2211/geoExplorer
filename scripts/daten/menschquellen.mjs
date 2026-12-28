// Daten für das Modul Bevölkerung: Einwohnerraster, Altersaufbau, Städte, Wanderung.
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fromFile } from 'geotiff';
import { roh } from './werkzeug.mjs';

/** Offener Spiegel der Gemeinsamen Forschungsstelle der EU, Verzeichnis unter https://registry.opendata.aws/ghs-pop/ */
const GHS = (j) => `https://jrc-ghsl.s3.amazonaws.com/ghs-pop/r2023a/4326/30asec/${j}/GHS_POP_E${j}_GLOBE_R2023A_4326_30ss_V1_0.tif`;
export const BEVJAHRE = [1975, 1985, 1995, 2005, 2015, 2025];
export const EB = 3600, EH = 1800;
const KOPF = { 'user-agent': 'GeographyExplorer-build/0.1' };
async function lade(url, ziel) { for (let i = 1; ; i++) try { const r = await fetch(url, { headers: KOPF, signal: AbortSignal.timeout(900_000) }); if (!r.ok) throw new Error(`Antwort ${r.status}`); await pipeline(Readable.fromWeb(r.body), createWriteStream(ziel)); return; } catch (e) { if (i >= 4) throw new Error(`${url}: ${e.message}`); await new Promise((s) => setTimeout(s, 3000 * i)); } }
/** Summiert Einwohner aus Zellen von 30 Bogensekunden in Zellen von 0,1 Grad. Das Original (400 MB) wird danach gelöscht. */
async function einwohner(jahr) {
  const ziel = roh(`mensch/einwohner-${jahr}.bin`); if (existsSync(ziel)) return; const tif = roh(`mensch/ghs-${jahr}.tif`); if (!existsSync(tif)) { await lade(GHS(jahr), `${tif}.teil`); renameSync(`${tif}.teil`, tif); }
  const datei = await fromFile(tif), b = await datei.getImage(), B = b.getWidth(), H = b.getHeight(), [x0, y0] = b.getOrigin(), [dx, dy] = b.getResolution(), ohne = b.getGDALNoData(), aus = new Float64Array(EB * EH), S = b.getTileHeight() * 2; let summe = 0;
  const spalte = Int32Array.from({ length: B }, (_, x) => { const s = Math.floor((x0 + (x + 0.5) * dx + 180) * 10); return ((s % EB) + EB) % EB; });
  for (let y = 0; y < H; y += S) { const h = Math.min(S, H - y), [w] = await b.readRasters({ window: [0, y, B, y + h] }); for (let r = 0; r < h; r++) { const z = Math.min(EH - 1, Math.max(0, Math.floor((90 - (y0 + (y + r + 0.5) * dy)) * 10))) * EB; for (let x = 0; x < B; x++) { const v = w[r * B + x]; if (v > 0 && v !== ohne) { aus[z + spalte[x]] += v; summe += v; } } } }
  await datei.close(); writeFileSync(ziel, Buffer.from(Float32Array.from(aus).buffer)); rmSync(tif); console.log('Einwohner', jahr, Math.round(summe / 1e6), 'Millionen');
}
export async function holeMensch() { mkdirSync(roh('mensch'), { recursive: true }); for (const j of BEVJAHRE) await einwohner(j); }
if (process.argv[1]?.endsWith('menschquellen.mjs')) await holeMensch();
