// Strömungen aus der Treibbojen-Klimatologie der NOAA holen und gleich verkleinern: 12 Monate, von 0,25 auf 0,5 Grad gemittelt.
//  strom/MM.f32  U, dann V in m/s, je 316 Breiten × 720 Längen, Zeile 0 = 85° bis 84,5° Nord, Spalte 0 = 180° West, NaN ohne Wert
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROH } from './werkzeug.mjs';

const ERDDAP = 'https://erddap.aoml.noaa.gov/gdp/erddap/griddap/drifter_monthlymeans.dods', LON = 1440, LAT = 632;
export const SB = 720, SH = 316;
/** Antwort im Format DAP 2: Beschreibung als Text, nach „Data:“ zweimal die Anzahl, dann Zahlen in 64 Bit */
async function feld(name, monat) {
  const r = await fetch(`${ERDDAP}?${name}.${name}%5B(${monat})%5D%5B0:${LON - 1}%5D%5B0:${LAT - 1}%5D`, { headers: { 'User-Agent': 'GeographyExplorer-build/0.1' }, signal: AbortSignal.timeout(280_000) }); if (!r.ok) throw new Error(String(r.status));
  const b = Buffer.from(await r.arrayBuffer()), i = b.indexOf('Data:\n') + 6, n = b.readUInt32BE(i); if (i < 6 || n !== LON * LAT || b.length < i + 8 + n * 8) throw new Error('unerwartetes Format');
  return (lon, lat) => b.readDoubleBE(i + 8 + (lon * LAT + lat) * 8); // Breite läuft von Süd nach Nord
}
async function monat(m) {
  const ziel = join(ROH, 'strom', `${String(m).padStart(2, '0')}.f32`); if (existsSync(ziel)) return;
  for (let versuch = 1; ; versuch++) try {
    const aus = new Float32Array(2 * SB * SH);
    for (const [k, name] of ['U', 'V'].entries()) {
      const w = await feld(name, m - 1);
      for (let y = 0; y < SH; y++) for (let x = 0; x < SB; x++) { let s = 0, n = 0; for (const a of [0, 1]) for (const c of [0, 1]) { const v = w(x * 2 + a, LAT - 1 - (y * 2 + c)); if (Number.isFinite(v)) { s += v; n++; } } aus[(k * SH + y) * SB + x] = n ? s / n : NaN; }
    }
    mkdirSync(join(ROH, 'strom'), { recursive: true }); writeFileSync(ziel, Buffer.from(aus.buffer)); console.log('Strömung, Monat', m); return;
  } catch (e) { if (versuch >= 4) throw new Error(`Strömung ${m}: ${e.message}`); await new Promise((s) => setTimeout(s, 3000 * versuch)); }
}
export async function holeMeer() { const offen = Array.from({ length: 12 }, (_, i) => i + 1); await Promise.all([0, 1, 2].map(async () => { for (let m; (m = offen.shift());) await monat(m); })); }
