import type { Punkt } from '../geo/geodaesie';
import { wertBei, type Raster } from '../geo/raster';
import type { Grenze, Tiefbeben } from './daten';
import { punkt, vektor } from './drehung';

/** Senkrechter Schnitt durch die Erde entlang des Großkreises von A nach B. Auf der Kugel gerechnet, das reicht für diesen Maßstab. */
const RADIUS = 6371.0088;
type V = [number, number, number];
const kreuz = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], skalar = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export interface Schnitt { laenge: number; bei: (km: number) => Punkt; /** entlang und quer in Kilometern, quer positiv links der Laufrichtung */ lage: (p: Punkt) => { entlang: number; quer: number } }
export function schnitt(a: Punkt, b: Punkt): Schnitt {
  const u = vektor(a), e = vektor(b), roh = kreuz(u, e), l = Math.hypot(...roh); if (l < 1e-9) throw new Error('A und B müssen verschieden sein und dürfen sich nicht genau gegenüberliegen.');
  const n = roh.map((x) => x / l) as V, v = kreuz(n, u);
  return {
    laenge: Math.atan2(l, skalar(u, e)) * RADIUS,
    bei: (km) => { const w = km / RADIUS, c = Math.cos(w), s = Math.sin(w); return punkt([u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s]); },
    lage: (p) => { const q = vektor(p); return { entlang: Math.atan2(skalar(q, v), skalar(q, u)) * RADIUS, quer: Math.asin(Math.max(-1, Math.min(1, skalar(q, n)))) * RADIUS }; },
  };
}
export interface Schnittbeben { km: number; tiefe: number; mag: number; tag: number }
/** Beben, die höchstens `breite` Kilometer neben der Linie liegen */
export function bebenImSchnitt(s: Schnitt, b: Tiefbeben, breite: number): Schnittbeben[] {
  const aus: Schnittbeben[] = [];
  for (let i = 0; i < b.n; i++) { const { entlang, quer } = s.lage([b.lon[i] / 100, b.lat[i] / 100]); if (Math.abs(quer) <= breite && entlang >= 0 && entlang <= s.laenge) aus.push({ km: entlang, tiefe: b.tiefe[i] / 10, mag: b.mag[i] / 100, tag: b.tag[i] }); }
  return aus;
}
export const gelaende = (s: Schnitt, r: Raster<Int16Array>, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const km = (s.laenge * i) / n; return [km, wertBei(r, ...s.bei(km))]; });
/** Stellen, an denen die Linie eine Plattengrenze kreuzt, der Reihe nach. Dicht benachbarte gleiche Kreuzungen zählen einmal. */
export function grenzenImSchnitt(s: Schnitt, grenzen: Grenze[]): { km: number; art: Grenze['art'] }[] {
  const aus: { km: number; art: Grenze['art'] }[] = [];
  for (const g of grenzen) { let vor = s.lage([g.p[0], g.p[1]]); for (let i = 2; i < g.p.length; i += 2) { const j = s.lage([g.p[i], g.p[i + 1]]); if (vor.quer > 0 !== j.quer > 0 && Math.abs(vor.entlang - j.entlang) < 1000) { const km = vor.entlang + ((j.entlang - vor.entlang) * vor.quer) / (vor.quer - j.quer); if (km > 0 && km < s.laenge) aus.push({ km, art: g.art }); } vor = j; } }
  return aus.sort((a, b) => a.km - b.km).filter((g, i, alle) => !i || g.art !== alle[i - 1].art || g.km - alle[i - 1].km > 5);
}
/** Bekannte Schnitte. Die Linien laufen quer zur Plattengrenze. */
export const SCHNITTE: { id: string; name: string; a: Punkt; b: Punkt; text: string }[] = [
  { id: 'japan', name: 'Japan', a: [146.5, 38], b: [129.5, 43], text: 'Die Pazifische Platte sinkt vor Honshu nach Westen ab. Die Beben markieren ihre Lage bis unter das Japanische Meer.' },
  { id: 'tonga', name: 'Tonga', a: [-171, -21.5], b: [177.5, -18.5], text: 'Unter Tonga und Fidschi reihen sich so viele tiefe Beben wie nirgendwo sonst.' },
  { id: 'anden', name: 'Anden', a: [-74, -22], b: [-60, -23.5], text: 'Die Nazca-Platte taucht unter Südamerika. Darüber liegen Atacama, Vulkankette und Altiplano.' },
  { id: 'java', name: 'Java', a: [109.5, -11.5], b: [112, -4], text: 'Die Australische Platte sinkt unter Java ab. Zwischen 200 und 500 Kilometern Tiefe fehlen starke Beben fast ganz, darunter setzen sie wieder ein.' },
  { id: 'himalaya', name: 'Himalaya', a: [82.5, 24], b: [88, 36], text: 'Hier stoßen zwei Kontinente zusammen. Die Beben bleiben überwiegend flach, eine tief abtauchende Zone fehlt.' },
  { id: 'atlantik', name: 'Mittelatlantischer Rücken', a: [-25, -2.5], b: [-4, 2.5], text: 'Am Rücken entsteht neue Kruste. Die Beben sind flach, denn dort ist das Gestein schon in geringer Tiefe heiß und verformbar.' },
];
