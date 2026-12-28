import { feature } from 'topojson-client';
import { ladePlatten, type PlattenTopo } from '../geo/ebenen';
import { eigenschaften, einmal, entpacke, entrolle16, ladeJson, normLon } from '../geo/raster';
import { entfernung, type Punkt } from '../geo/geodaesie';
import { drehe, imRing, zwischen, type Omega, type Quat } from './drehung';

/** Geländemodelle früherer Zeiten: 1 Grad, Zeile 0 = Nordpol, Spalte 0 = 180° West, alle fünf Millionen Jahre bis vor 540 Millionen Jahren */
export const EB = 360, EH = 181, SCHRITT = 5, AELTESTE = 540;
export const ladeFrueher = (ma: number) => einmal(`erde-${ma}`, async () => entrolle16(await entpacke(`/geo/erde/hoehe/${String(ma).padStart(3, '0')}.dat`), EB));
/** Höhe in Metern, zwischen den vier nächsten Gitterpunkten gemittelt */
export function hoeheFrueher(w: Int16Array, lon: number, lat: number): number {
  const x = normLon(lon) + 180, y = Math.min(180, Math.max(0, 90 - lat)), x0 = Math.floor(x), y0 = Math.min(179, Math.floor(y)), fx = x - x0, fy = y - y0, a = y0 * EB + (x0 % EB), b = y0 * EB + ((x0 + 1) % EB);
  return (w[a] * (1 - fx) + w[b] * fx) * (1 - fy) + (w[a + EB] * (1 - fx) + w[b + EB] * fx) * fy;
}

type Stueck = [platte: number, seit: number, punkte: number[]];
export interface Frueher { schritt: number; zeiten: number; platten: number[]; flaechen: Stueck[]; kuesten: Stueck[]; drehung: Int16Array }
export const ladePlattenFrueher = () => einmal('erde-platten', async (): Promise<Frueher> => { const [p, d] = await Promise.all([ladeJson<Omit<Frueher, 'drehung'>>('erde/platten-frueher.json'), entpacke('/geo/erde/drehung.dat')]); return { ...p, drehung: entrolle16(d, 4 * p.zeiten) }; });
/** Stellung einer Platte vor `ma` Millionen Jahren gegenüber heute */
export function stellung(f: Frueher, platte: number, ma: number): Quat {
  const t = Math.min(f.zeiten - 1, Math.max(0, ma / f.schritt)), k = Math.min(f.zeiten - 2, Math.floor(t)), q = (i: number): Quat => { const o = (platte * f.zeiten + i) * 4, v = f.drehung; return [v[o] / 32767, v[o + 1] / 32767, v[o + 2] / 32767, v[o + 3] / 32767]; };
  return zwischen(q(k), q(k + 1), t - k);
}
/** Auf welcher Platte des Modells liegt der Ort heute, und seit wann gibt es dort Kruste? Bei Überlappung zählt die älteste. */
export function plattenstueck(f: Frueher, [lon, lat]: Punkt): { platte: number; seit: number } | null { let da: Stueck | null = null; for (const s of f.flaechen) if ((!da || s[1] > da[1]) && [0, 360, -360].some((v) => imRing(s[2], lon + v, lat))) da = s; return da && { platte: da[0], seit: da[1] }; }
/** Lage des Orts vor `ma` Millionen Jahren, oder null, wenn seine Kruste damals noch nicht bestand */
export function lageDamals(f: Frueher, ort: Punkt, ma: number): Punkt | null { const s = plattenstueck(f, ort); return s && s.seit >= ma ? drehe(stellung(f, s.platte, ma), ort) : null; }

/** Umgekehrt: Welcher heutige Ort lag damals hier? Null, wo sich Ozeanboden befand, der nicht erhalten ist. */
export function heuteBei(f: Frueher, damals: Punkt, ma: number): Punkt | null {
  const zurueck = new Map<number, Punkt>(); let da: { ort: Punkt; seit: number } | null = null;
  for (const [platte, seit, ring] of f.flaechen) { if (seit < ma || (da && seit <= da.seit)) continue; let p = zurueck.get(platte); if (!p) { const [w, x, y, z] = stellung(f, platte, ma); p = drehe([w, -x, -y, -z], damals); zurueck.set(platte, p); } if ([0, 360, -360].some((v) => imRing(ring, p[0] + v, p[1]))) da = { ort: p, seit }; }
  return da?.ort ?? null;
}

export type Rang = 'aeon' | 'aera' | 'periode' | 'unterperiode' | 'epoche' | 'stufe';
export interface Einheit { id: string; rang: Rang; name: string; von: number; bis: number; ungenau?: number; farbe: string; in: string | null }
export const RANGNAME: Record<Rang, string> = { aeon: 'Äon', aera: 'Ära', periode: 'Periode', unterperiode: 'Unterperiode', epoche: 'Epoche', stufe: 'Stufe' };
export const ladeZeittafel = () => ladeJson<{ stand: string; einheiten: Einheit[] }>('erde/zeittafel.json');
/** Alle Einheiten, in die der Zeitpunkt fällt, von grob nach fein. Genau an einer Grenze zählt die jüngere. */
export const einheitenBei = (alle: Einheit[], ma: number) => (Object.keys(RANGNAME) as Rang[]).flatMap((r) => alle.find((e) => e.rang === r && (ma < e.von || (ma === e.von && ma === 4567)) && ma >= e.bis) ?? []);

/** Plattengrenzen von heute. `v` je Teilstück: Auseinanderdriften (negativ: Annäherung) und Seitenverschiebung nach rechts in mm im Jahr. */
export interface Grenze { a: string; b: string; art: 0 | 1 | 2 | 3; /** obere Platte bei Subduktion: 0 keine, 1 a, 2 b */ oben: 0 | 1 | 2; p: number[]; v: [number, number][] }
export const ladeBewegung = () => ladeJson<{ grenzen: Grenze[]; omega: Record<string, Omega> }>('erde/bewegung.json');
export const GRENZART = [
  { name: 'Platten driften auseinander', kurz: 'Spreizung', farbe: '#5aa9ff' }, { name: 'Eine Platte taucht unter die andere', kurz: 'Subduktion', farbe: '#ff7ac0' },
  { name: 'Platten stoßen zusammen', kurz: 'Kollision', farbe: '#ffffff' }, { name: 'Platten gleiten aneinander vorbei', kurz: 'Transformstörung', farbe: '#4fd6a0' },
] as const;
/** Nächstes Teilstück einer Plattengrenze, Entfernung in Kilometern */
export function naechsteGrenze(grenzen: Grenze[], ort: Punkt): { g: Grenze; v: [number, number]; km: number } {
  let best = Infinity, wo: [Grenze, number] = [grenzen[0], 0]; const c = Math.cos((ort[1] * Math.PI) / 180);
  for (const g of grenzen) for (let i = 0; i < g.v.length; i++) { const x = (((g.p[i * 2] + g.p[i * 2 + 2]) / 2 - ort[0] + 540) % 360) - 180, y = (g.p[i * 2 + 1] + g.p[i * 2 + 3]) / 2 - ort[1], d = Math.hypot(x * c, y); if (d < best) { best = d; wo = [g, i]; } }
  const [g, i] = wo; return { g, v: g.v[i], km: Math.min(entfernung(ort, [g.p[i * 2], g.p[i * 2 + 1]]), entfernung(ort, [g.p[i * 2 + 2], g.p[i * 2 + 3]])) / 1000 };
}

export interface Platte { id: string; name: string; ringe: Float32Array[] }
/** Flächen der heutigen Platten in Länge und Breite. Die Quelle hat sie an 180° und am Pol schon aufgeschnitten. */
export const ladePlattenflaechen = () => einmal('erde-plattenflaechen', async (): Promise<Platte[]> => plattenAus(await ladePlatten()));
export const plattenAus = (t: PlattenTopo): Platte[] => feature(t, t.objects.platten).features.map((f) => ({ ...eigenschaften<{ id: string; name: string }>(f), ringe: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []).map((p) => Float32Array.from(p[0].flat())) }));
export const platteBei = (alle: Platte[], [lon, lat]: Punkt) => alle.find((p) => p.ringe.some((r) => imRing(r, lon, lat))) ?? null;
/** Wo die Karte die Namen der großen Platten schreibt */
export const NAMENSORTE: [id: string, kurz: string, lon: number, lat: number][] = [['PA', 'Pazifische Platte', -150, 8], ['NA', 'Nordamerikanische', -98, 50], ['SA', 'Südamerikanische', -54, -14], ['AF', 'Afrikanische', 12, 8], ['EU', 'Eurasische', 62, 56], ['AU', 'Australische', 128, -27], ['AN', 'Antarktische', 60, -72], ['NZ', 'Nazca', -90, -18], ['IN', 'Indische', 78, 20], ['AR', 'Arabische', 47, 23], ['PS', 'Philippinensee', 134, 21], ['SO', 'Somalia', 52, -12], ['CA', 'Karibische', -73, 15.5], ['CO', 'Cocos', -95, 7]];

/** Beben ab Magnitude 5,5 seit 1980, als Spalten */
export interface Tiefbeben { n: number; lon: Int16Array; lat: Int16Array; tiefe: Int16Array; mag: Int16Array; tag: Int16Array }
export const ladeTiefbeben = () => einmal('erde-beben', async (): Promise<Tiefbeben> => { const b = await entpacke('/geo/erde/beben-tief.dat'), n = b.length / 10, w = entrolle16(b, n), s = (k: number) => w.subarray(k * n, (k + 1) * n); return { n, lon: s(0), lat: s(1), tiefe: s(2), mag: s(3), tag: s(4) }; });
