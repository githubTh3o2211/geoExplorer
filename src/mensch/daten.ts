import type { Punkt } from '../geo/geodaesie';
import { NB, NH, einmal, entpacke, ladeJson } from '../geo/raster';

/** Je Jahr von 1950 bis 2100 ein Wert. Bis 2023 Schätzung, ab 2024 mittlere Projektion der Vereinten Nationen. */
export interface Landwerte {
  /** Tausend */ bev: number[]; median: number[]; kinder: number[]; leben: number[]; /** je 1000 Einwohner */ geburten: number[]; sterbe: number[]; /** Tausend, Zuwanderung minus Abwanderung */ netto: number[]; netto1000: number[]; /** mittleres Alter der Mütter bei der Geburt */ mutter: number[]; lebenMann: number[]; lebenFrau: number[];
  /** 21 Altersgruppen zu fünf Jahren (letzte ab 100), erst Männer, dann Frauen, in Tausend */
  pyramide: number[][];
  /** Menschen, die in einem anderen Land geboren sind, 1990 und 2024 */
  wanderung: { hier: [number, number] | null; fort: [number, number] | null; von: [id: string, a: number, b: number][]; nach: [id: string, a: number, b: number][] } | null;
}
export const VON = 1950, BIS = 2100, LETZTE = 2023, HEUTE = 2025;
export const ladeLand = (id: string) => ladeJson<Landwerte>(`mensch/land/${id}.json`);
export type Landfeld = 'median' | 'kinder' | 'netto';
export type Kartendaten = { jahre: number[] } & Record<Landfeld, Record<string, (number | null)[]>>;
export const ladeKartendaten = () => ladeJson<Kartendaten>('mensch/karte.json');
/** Werte eines Landes, null für Gebiete, zu denen die Vereinten Nationen nichts veröffentlichen */
export const ladeLandwerte = async (id: string) => ((await ladeKartendaten()).median[id] ? ladeLand(id) : null);
export type Stadt = [name: string, land: string, lon: number, lat: number, hauptstadt: 0 | 1, tausend: number[]];
export const ladeStaedte = () => ladeJson<{ jahre: number[]; staedte: Stadt[] }>('mensch/staedte.json');
/** Je Rasterjahr: Menschen, Anteil des Landes ohne Antarktis in %, auf dem die dichteste Hälfte lebt, und Anteil mit weniger als einem Menschen je km² */
export interface Rasterjahr { jahr: number; menschen: number; haelfte: number; leer: number }
export const ladeRasterjahre = () => ladeJson<Rasterjahr[]>('mensch/raster.json');
export const DICHTEJAHRE = [1975, 1985, 1995, 2005, 2015, 2025];
export const ladeDichte = (jahr: number) => einmal(`dichte-${jahr}`, async () => { const b = await entpacke(`/geo/mensch/dichte-${jahr}.dat`); if (b.length !== NB * NH) throw new Error(`Dichte ${jahr}: unerwartete Größe`); return b; });
export const dichteRoh = (r: Uint8Array, lon: number, lat: number) => r[Math.min(NH - 1, Math.max(0, Math.floor((90 - lat) * 10))) * NB + ((Math.floor((lon + 180) * 10) + NB) % NB)];
/** Einwohner je km² aus der gespeicherten Stufe, null für Meer */
export const dichteAus = (v: number) => (v === 255 ? null : v === 0 ? 0 : 0.05 * 2 ** ((v - 1) / 11));
export const dichteBei = (r: Uint8Array, [lon, lat]: Punkt) => dichteAus(dichteRoh(r, lon, lat));

const summe = (l: number[]) => l.reduce((a, b) => a + b, 0);
/** Anteile der unter 15-Jährigen, der 15- bis 64-Jährigen und der Älteren in % */
export function altersanteile(p: number[]): [jung: number, mitte: number, alt: number] { const s = summe(p), t = (a: number, b: number) => ((summe(p.slice(a, b)) + summe(p.slice(a + 21, b + 21))) / s) * 100; return [t(0, 3), t(3, 13), t(13, 21)]; }
/** Balken in % der ganzen Bevölkerung */
export const balken = (p: number[]) => { const s = summe(p); return p.map((v) => (v / s) * 100); };
export const istProjektion = (jahr: number) => jahr > LETZTE;
/** Der Eintrag, der dem gesuchten Jahr am nächsten liegt */
export const naechstes = (jahre: number[], j: number) => jahre.reduce((a, b) => (Math.abs(b - j) < Math.abs(a - j) ? b : a));
