import { einmal, entpacke, entrolle16, ladeJson, normLon, type Raster } from '../geo/raster';
import type { Punkt } from '../geo/geodaesie';

export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const OHNE = -32768, KB = 1440, KH = 720, WB = 240, WH = 121;
/** Monat 0 ist das Jahr: Temperatur als Mittel in Zehntelgrad, Niederschlag als Summe in ganzen Millimetern (sonst Zehntelmillimeter) */
export const ladeMonat = (feld: 't' | 'p', monat: number) => einmal(`klima-${feld}-${monat}`, async (): Promise<Raster<Int16Array>> => ({ breite: KB, hoehe: KH, werte: entrolle16(await entpacke(`/geo/klima/monat/${feld}-${String(monat).padStart(2, '0')}.dat`), KB) }));

export interface Wind { druck: Int16Array; u: Int16Array; v: Int16Array }
const N = 12 * WB * WH;
const ladeWindAlle = () => einmal('klima-wind', async () => { const w = entrolle16(await entpacke('/geo/klima/wind.dat'), WB); return { druck: w.subarray(0, N), u: w.subarray(N, 2 * N), v: w.subarray(2 * N, 3 * N) }; });
/** Ein Monat (1 bis 12) oder das Jahresmittel (0). Druck in Zehntelhektopascal, Wind in cm/s. */
export const ladeWind = (monat: number) => einmal(`klima-wind-${monat}`, async (): Promise<Wind> => {
  const a = await ladeWindAlle(), n = WB * WH, nimm = (w: Int16Array) => (monat ? w.subarray((monat - 1) * n, monat * n) : Int16Array.from({ length: n }, (_, i) => { let s = 0; for (let m = 0; m < 12; m++) s += w[m * n + i]; return Math.round(s / 12); }));
  return { druck: nimm(a.druck), u: nimm(a.u), v: nimm(a.v) };
});
/** Zwischen den vier nächsten Gitterpunkten gemittelt. Die Punkte liegen auf 90°, 88,5° und so weiter, beginnend bei 180° West. */
export function feldBei(w: Int16Array, lon: number, lat: number): number {
  const x = (normLon(lon) + 180) / 1.5, y = Math.min(WH - 1, Math.max(0, (90 - lat) / 1.5)), x0 = Math.floor(x), y0 = Math.min(WH - 2, Math.floor(y)), fx = x - x0, fy = y - y0, a = y0 * WB + (x0 % WB), b = y0 * WB + ((x0 + 1) % WB);
  return (w[a] * (1 - fx) + w[b] * fx) * (1 - fy) + (w[a + WB] * (1 - fx) + w[b + WB] * fx) * fy;
}
/** Zelle im 0,25-Grad-Raster */
export const zelle = (lon: number, lat: number) => Math.min(KH - 1, Math.max(0, Math.floor((90 - lat) * 4))) * KB + (Math.floor((normLon(lon) + 180) * 4) % KB);

export interface Klima { t: number[]; p: number[] }
/** Zwölf Monatswerte am Ort in °C und mm, oder null ohne Daten (nördlich von 84°) */
export async function klimaBei([lon, lat]: Punkt): Promise<Klima | null> {
  const i = zelle(lon, lat), lies = async (f: 't' | 'p') => (await Promise.all(MONATE.map((_, m) => ladeMonat(f, m + 1)))).map((r) => r.werte[i]), [t, p] = await Promise.all([lies('t'), lies('p')]);
  return [...t, ...p].includes(OHNE) ? null : { t: t.map((v) => v / 10), p: p.map((v) => v / 10) };
}
export interface Klimareihen { temp: [number, number][]; co2: [number, number][]; oni: [number, number][] }
export const ladeKlimareihen = () => ladeJson<Klimareihen>('klima/reihen.json');
/** Prozent der Landfläche in den Gruppen A bis E je Zeitraum */
export const ladeKlimaanteile = () => ladeJson<Record<string, number[]>>('klima/anteile.json');
