import type { Tierart } from '../content/schema';
import type { Punkt } from '../geo/geodaesie';
import { einmal, entpacke, entrolle16, ladeJson, NB, nummerBei } from '../geo/raster';

type Spanne = [wenig: number, mitte: number, viel: number];
export interface Biomwerte {
  /** km², Zahl der Ökoregionen */
  flaeche: number; regionen: number;
  /** Jahresmittel der Temperatur in °C und Jahresniederschlag in mm: Ein Zehntel der Fläche liegt darunter, die Hälfte, neun Zehntel */
  t: Spanne; p: Spanne;
  /** Heimische Baumarten in einer mittleren Ökoregion */
  baum: number | null;
  /** Klimaraum: Temperatur ab, Niederschlag ab, Fläche in km². Felder von 1 Grad und 100 mm */
  klima: [t: number, p: number, km2: number][];
  /** Anteil von Acker, bewirtschafteter Weide und Siedlung in %, je Jahr */
  genutzt: (number | null)[];
}
export type Nutzung = 'acker' | 'weide';
export interface Regionen {
  /** Je Ökoregion: englischer Name, Biom 0 bis 14, Reich 0 bis 7 (−1 = keins), Stufe 1 bis 4 (0 = keine), Fläche in km², heimische Baumarten */
  name: string[]; biom: number[]; reich: number[]; schutz: number[]; flaeche: number[]; baum: (number | null)[];
  biome: Biomwerte[]; jahre: number[]; /** Millionen km² je Jahr */ welt: Record<Nutzung | 'stadt', number[]>;
}
export interface Leben { t: Regionen; raster: Int16Array }
/** Reihenfolge wie in scripts/daten/leben.mjs */
export const REICHE = [
  { name: 'Paläarktis', satz: 'Europa, Nordafrika, Nord- und Mittelasien', farbe: '#3987e5' }, { name: 'Nearktis', satz: 'Nordamerika bis zum Hochland von Mexiko', farbe: '#d95926' }, { name: 'Neotropis', satz: 'Süd- und Mittelamerika, Karibik', farbe: '#199e70' }, { name: 'Afrotropis', satz: 'Afrika südlich der Sahara, Madagaskar', farbe: '#c98500' },
  { name: 'Indomalaya', satz: 'Süd- und Südostasien', farbe: '#d55181' }, { name: 'Australasien', satz: 'Australien, Neuguinea, Neuseeland und Ostindonesien', farbe: '#9085e9' }, { name: 'Ozeanien', satz: 'Inseln des Pazifiks', farbe: '#6fc3d0' }, { name: 'Antarktis', satz: 'Antarktis und umliegende Inseln', farbe: '#b9c4c9' },
];
export const SCHUTZSTUFEN = [
  { name: 'Hälfte ist geschützt', farbe: '#2f9e5e' }, { name: 'Hälfte ist noch erreichbar', farbe: '#a9c46c' }, { name: 'Hälfte nur mit Wiederherstellung', farbe: '#e0a63a' }, { name: 'Höchstens ein Fünftel ist übrig', farbe: '#d0573e' },
];
export const ladeLeben = () => einmal('leben', async (): Promise<Leben> => {
  const [t, r] = await Promise.all([ladeJson<Regionen>('leben/regionen.json'), entpacke('/geo/leben/regionen.dat')]);
  return { t, raster: entrolle16(r, NB) };
});
/** Ökoregion am Ort, −1 im Meer und auf Seen */
export const regionBei = (l: Leben, o: Punkt) => nummerBei(l.raster, o);

const LB = 1440, LH = 720;
export const NUTZUNGEN: Nutzung[] = ['acker', 'weide'];
/** Anteil einer Nutzung je Viertelgradzelle in halben Prozent, 255 = ohne Wert */
export const ladeNutzung = (jahr: number) => einmal(`nutzung-${jahr}`, async () => { const b = await entpacke(`/geo/leben/nutzung-${jahr}.dat`), n = LB * LH; if (b.length !== n * NUTZUNGEN.length) throw new Error(`Landnutzung ${jahr}: unerwartete Größe`); return Object.fromEntries(NUTZUNGEN.map((g, i) => [g, b.subarray(i * n, (i + 1) * n)])) as Record<Nutzung, Uint8Array>; });
export const anteilBei = (w: Uint8Array, [lon, lat]: Punkt) => { const v = w[Math.min(LH - 1, Math.max(0, Math.floor((90 - lat) * 4))) * LB + (Math.floor((lon + 180) * 4) % LB)]; return v === 255 ? null : v / 2; };

export type Fund = [lon: number, lat: number, anzahl: number];
export const ladeFunde = () => ladeJson<Record<string, Fund[]>>('leben/arten.json');
const drin = (k: readonly (readonly [number, number, number, number])[] | undefined, [x, y]: readonly number[]) => !!k?.some(([w, s, o, n]) => x >= w && x <= o && y >= s && y <= n);
/** Trennt Funde nach Herkunft. `fremd` geht vor. Funde außerhalb aller Kästen fallen weg, meist sind es Zoos oder falsche Angaben. */
export function trenneFunde(art: Pick<Tierart, 'heimat' | 'fremd'>, funde: Fund[]) { const heimat: Fund[] = [], fremd: Fund[] = []; let weg = 0; for (const f of funde) if (drin(art.fremd, f) && !(art.fremd!.some((k) => k[0] === -180 && k[2] === 180) && drin(art.heimat, f))) fremd.push(f); else if (drin(art.heimat, f)) heimat.push(f); else weg++; return { heimat, fremd, weg }; }
/** Welche Lebensräume unter einem Jahresklima vorkommen, der häufigste zuerst, Anteile in % */
export function biomeBei(t: Regionen, grad: number, mm: number): [biom: number, prozent: number][] {
  const T = Math.floor(grad), P = Math.floor(mm / 100) * 100, l = t.biome.map((b, i): [number, number] => [i, b.klima.find((k) => k[0] === T && k[1] === P)?.[2] ?? 0]).filter((x) => x[1] > 0), s = l.reduce((a, x) => a + x[1], 0);
  return l.map(([i, v]): [number, number] => [i, (v / s) * 100]).sort((a, b) => b[1] - a[1]);
}
