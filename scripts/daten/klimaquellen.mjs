// Klimatologien holen und gleich verkleinern. Die Originale umfassen über 4 GB, behalten wird nur das Ergebnis in .cache/roh.
//  chelsa/{tas,pr}-MM.i16  1440 × 720 Zellen, Zehntelgrad Celsius und Zehntel-kg/m² (mm), -32768 ohne Wert
//  era5/{name}.f32         12 Monate × 121 Breiten × 240 Längen, Zeile 0 = Norden, Spalte 0 = 0° Länge
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { fromFile } from 'geotiff';
import { ROH } from './werkzeug.mjs';

const CHELSA = 'https://os.zhdk.cloud.switch.ch/chelsav2/GLOBAL/climatologies/1981-2010';
const ERA = 'https://storage.googleapis.com/weatherbench2/datasets/era5-hourly-climatology/1990-2019_6h_240x121_equiangular_with_poles_conservative.zarr';
export const KB = 1440, KH = 720, OHNE = -32768;
const FELDER = { druck: 'mean_sea_level_pressure', u: '10m_u_component_of_wind', v: '10m_v_component_of_wind', sst: 'sea_surface_temperature' };
const teilen = (v, m) => join(ROH, 'chelsa', `${v}-${String(m).padStart(2, '0')}.i16`);
async function versuche(was, tu) { for (let i = 1; ; i++) try { return await tu(); } catch (e) { if (i >= 4) throw new Error(`${was}: ${e.message}`); await new Promise((s) => setTimeout(s, 2000 * i)); } }

/** Mittelt 30 × 30 Bildpunkte zu einer Zelle von 0,25 Grad. Die Karte endet bei 84° Nord, darüber fehlen Werte. */
async function chelsa(v, m) {
  const ziel = teilen(v, m); if (existsSync(ziel)) return;
  const mm = String(m).padStart(2, '0'), roh = `${ziel}.tif`; mkdirSync(join(ROH, 'chelsa'), { recursive: true });
  await versuche(`CHELSA ${v} ${mm}`, async () => { const r = await fetch(`${CHELSA}/${v}/CHELSA_${v}_${mm}_1981-2010_V.2.1.tif`, { signal: AbortSignal.timeout(900_000) }); if (!r.ok) throw new Error(String(r.status)); await pipeline(Readable.fromWeb(r.body), createWriteStream(roh)); });
  const tif = await fromFile(roh), bild = await tif.getImage(), [w, , , n] = bild.getBoundingBox();
  if (bild.getWidth() !== 43200 || bild.getHeight() !== 20880 || Math.abs(w + 180) > 0.001 || Math.abs(n - 84) > 0.001) throw new Error(`Unerwartetes Raster: ${v} ${mm}`);
  const aus = new Int16Array(KB * KH).fill(OHNE);
  for (let z = 0; z < 696; z++) {
    const [d] = await bild.readRasters({ window: [0, z * 30, 43200, z * 30 + 30] });
    for (let s = 0; s < KB; s++) {
      let summe = 0, zahl = 0;
      for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) { const p = d[y * 43200 + s * 30 + x]; if (p < 65535) { summe += p; zahl++; } }
      // Temperatur liegt in Zehntelkelvin vor
      if (zahl) aus[(z + 24) * KB + s] = Math.round(v === 'tas' ? summe / zahl - 2731.5 : Math.min(32767, summe / zahl));
    }
  }
  await tif.close?.(); writeFileSync(`${ziel}.teil`, Buffer.from(aus.buffer)); renameSync(`${ziel}.teil`, ziel); rmSync(roh); console.log('CHELSA', v, mm);
}

/** LZ4-Block ohne Rahmen */
function lz4(q, i, ende, z, o) {
  while (i < ende) {
    const t = q[i++]; let n = t >> 4; if (n === 15) for (let b = 255; b === 255;) n += b = q[i++];
    for (const e = i + n; i < e;) z[o++] = q[i++];
    if (i >= ende) break;
    const ab = q[i] | (q[i + 1] << 8); i += 2; let l = t & 15; if (l === 15) for (let b = 255; b === 255;) l += b = q[i++];
    for (let k = l + 4, p = o - ab; k--;) z[o++] = z[p++];
  }
  return o;
}
/** Blosc 1 mit LZ4, so wie Zarr es schreibt */
export function blosc(b) {
  const flags = b[2], typ = b[3], n = b.readUInt32LE(4), block = b.readUInt32LE(8), aus = new Uint8Array(n);
  if (flags & 2) return aus.set(b.subarray(16, 16 + n)), aus;
  if (flags >> 5 !== 1 || flags & 4) throw new Error('Unbekanntes Blosc-Verfahren');
  for (let k = 0, anzahl = Math.ceil(n / block); k < anzahl; k++) {
    const len = Math.min(block, n - k * block), stroeme = !(flags & 16) && len === block && typ <= 16 && block / typ >= 128 ? typ : 1, je = len / stroeme, z = new Uint8Array(len);
    let i = b.readInt32LE(16 + 4 * k), o = 0;
    for (let s = 0; s < stroeme; s++) { const c = b.readInt32LE(i); i += 4; if (c === je) z.set(b.subarray(i, i + c), o); else if (lz4(b, i, i + c, z, o) !== o + je) throw new Error('Blosc-Block beschädigt'); i += c; o += je; }
    if (flags & 1 && typ > 1) { const m = Math.floor(len / typ); for (let t = 0; t < typ; t++) for (let e = 0; e < m; e++) aus[k * block + e * typ + t] = z[t * m + e]; aus.set(z.subarray(m * typ), k * block + m * typ); } else aus.set(z, k * block);
  }
  return aus;
}
const stueck = (pfad) => versuche(pfad, async () => { const r = await fetch(`${ERA}/${pfad}`, { signal: AbortSignal.timeout(180_000) }); if (!r.ok) throw new Error(String(r.status)); return blosc(Buffer.from(await r.arrayBuffer())).buffer; });
/** Monatsmittel aus der Klimatologie nach Kalendertag und vier Tageszeiten */
async function era(name) {
  const ziel = join(ROH, 'era5', `${name}.f32`); if (existsSync(ziel)) return; mkdirSync(join(ROH, 'era5'), { recursive: true });
  const breiten = new Float64Array(await stueck('latitude/0')), sued = breiten[0] < breiten[breiten.length - 1], tage = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].flatMap((n, m) => Array(n).fill(m));
  if (breiten.length !== 121) throw new Error('Unerwartete Breitenachse');
  const s = new Float64Array(12 * 121 * 240), n = new Uint16Array(s.length);
  for (let t = 0; t < 13; t++) {
    const d = new Float32Array(await stueck(`${FELDER[name]}/0.${t}.0.0`));
    for (let h = 0; h < 4; h++) for (let k = 0; k < 30 && t * 30 + k < 366; k++) for (let x = 0; x < 240; x++) for (let y = 0; y < 121; y++) {
      const w = d[((h * 30 + k) * 240 + x) * 121 + y]; if (!Number.isFinite(w)) continue;
      const i = (tage[t * 30 + k] * 121 + (sued ? 120 - y : y)) * 240 + x; s[i] += w; n[i]++;
    }
  }
  writeFileSync(ziel, Buffer.from(Float32Array.from(s, (w, i) => (n[i] ? w / n[i] : NaN)).buffer)); console.log('ERA5', name);
}

/** Vier Prozesse, denn das Entpacken der großen Karten rechnet lange. */
export async function holeKlima() {
  const codes = await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => spawn(process.execPath, [fileURLToPath(import.meta.url), String(i)], { stdio: 'inherit' }).on('exit', ok))));
  if (codes.some(Boolean)) throw new Error('Die Klimadaten sind unvollständig. Den Befehl einfach noch einmal starten.');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const teil = Number(process.argv[2]), karten = ['tas', 'pr'].flatMap((v) => Array.from({ length: 12 }, (_, m) => [v, m + 1]));
  await era(Object.keys(FELDER)[teil]);
  for (const [i, k] of karten.entries()) if (i % 4 === teil) await chelsa(...k);
}
