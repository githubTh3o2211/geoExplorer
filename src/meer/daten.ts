import type { Punkt } from '../geo/geodaesie';
import { einmal, entpacke, entrolle16, ladeJson, normLon } from '../geo/raster';

/** Atlas: 1 Grad, Zeile 0 = Norden, Spalte 0 = 180° West, Hundertstel. Strömung: 0,5 Grad von 85° Nord bis 73° Süd in cm/s. Namen: 0,25 Grad. */
export const AB = 360, AH = 180, SB = 720, SH = 316, OHNE = -32768;
const zwei = (m: number) => String(m).padStart(2, '0'), lade16 = (n: string, b: number) => einmal(`meer-${n}`, async () => entrolle16(await entpacke(`/geo/meer/${n}.dat`), b));
/** Oberflächentemperatur, Monat 0 ist das Jahresmittel */
export const ladeTemperatur = (monat: number) => lade16(`t-${zwei(monat)}`, AB);
export const ladeSalz = () => lade16('salz', AB);
export const ladeStrom = (monat: number) => lade16(`strom-${zwei(monat)}`, SB);
export interface Meerinfos { tiefen: number[]; namen: string[]; spiegel: [number, number][]; boden: number[]; mittlereTiefe: number; tiefste: number; anteil: number }
export const ladeInfos = () => ladeJson<Meerinfos>('meer/infos.json');
export const ladeNamen = () => lade16('namen', 1440);
export const ladeProfile = () => lade16('profil', AB);

/** Mittel der vier nächsten Zellen, die einen Wert haben. Null, wenn keine einen hat. */
function mittel(w: Int16Array, x: number, y: number, b: number, h: number, ab = 0): number | null {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; let s = 0, g = 0;
  for (let j = 0; j < 2; j++) { const z = y0 + j; if (z < 0 || z >= h) continue; for (let i = 0; i < 2; i++) { const v = w[ab + z * b + ((x0 + i + b) % b)], k = (i ? fx : 1 - fx) * (j ? fy : 1 - fy); if (v !== OHNE) { s += v * k; g += k; } } }
  return g > 1e-6 ? s / g : null;
}
/** Wert des Atlas am Ort in °C oder Gramm Salz je Kilogramm. `stufe` ist die Nummer der Tiefe im Profil. */
export const atlasBei = (w: Int16Array, lon: number, lat: number, stufe = 0): number | null => { const v = mittel(w, normLon(lon) + 179.5, 89.5 - lat, AB, AH, stufe * AB * AH); return v === null ? null : v / 100; };
/** Strömung am Ort in m/s nach Osten und Norden. Null an Land und wo zu wenige Bojen trieben. */
export function stromBei(w: Int16Array, lon: number, lat: number): [number, number] | null {
  const x = (normLon(lon) + 180) * 2, y = (85 - lat) * 2, zx = Math.floor(x) % SB, zy = Math.floor(y); if (zy < 0 || zy >= SH || w[zy * SB + zx] === OHNE) return null;
  const u = mittel(w, x - 0.5, y - 0.5, SB, SH), v = mittel(w, x - 0.5, y - 0.5, SB, SH, SB * SH); return u === null || v === null ? null : [u / 100, v / 100];
}
export const tempoUndRichtung = ([u, v]: [number, number]) => ({ cm: Math.hypot(u, v) * 100, richtung: ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360 });
export const nameBei = (raster: Int16Array, namen: string[], [lon, lat]: Punkt) => namen[raster[Math.min(719, Math.max(0, Math.floor((90 - lat) * 4))) * 1440 + (Math.floor((normLon(lon) + 180) * 4) % 1440)]] ?? '';
/** Tiefenprofil aus der Zelle, in der der Ort liegt, nicht gemittelt mit Nachbarn: Sonst mischten sich Tiefsee und Schelf. */
export function profilBei(w: Int16Array, tiefen: number[], [lon, lat]: Punkt): { tiefe: number; t: number; s: number }[] {
  const i = Math.min(AH - 1, Math.max(0, Math.floor(90 - lat))) * AB + (Math.floor(normLon(lon) + 180) % AB), n = AB * AH, k = tiefen.length;
  return tiefen.flatMap((tiefe, j) => { const t = w[j * n + i], s = w[(k + j) * n + i]; return t === OHNE || s === OHNE ? [] : [{ tiefe, t: t / 100, s: s / 100 }]; });
}
