import type { Punkt } from '../geo/geodaesie';

/** Größe eines Kartenblatts in Bildpunkten. Alles, was die Werkstatt zeichnet, rechnet in diesem Maß. */
export const B = 960, H = 720;
export interface Blatt { id: string; name: string; /** im Satz nach „Karte:“ */ titel: string; mitte: Punkt; km: number; /** Stufe der Höhenkacheln */ z: 9 | 11; abstand: number; von: string; nach: string }
export const BLAETTER: Blatt[] = [
  { id: 'saarland', name: 'Ganzes Saarland', titel: 'Saarland', mitte: [6.9, 49.385], km: 84, z: 9, abstand: 100, von: 'Saarbrücken', nach: 'St. Wendel' },
  { id: 'saarschleife', name: 'Saarschleife', titel: 'Die Saarschleife bei Mettlach', mitte: [6.553, 49.502], km: 8, z: 11, abstand: 20, von: 'Orscholz', nach: 'Mettlach' },
  { id: 'schaumberg', name: 'Schaumberg', titel: 'Der Schaumberg bei Tholey', mitte: [7.02, 49.488], km: 9, z: 11, abstand: 20, von: 'Tholey', nach: 'Theley' },
  { id: 'bostalsee', name: 'Bostalsee', titel: 'Der Bostalsee bei Nohfelden', mitte: [7.075, 49.562], km: 9, z: 11, abstand: 20, von: 'Bosen', nach: 'Gonnesweiler' },
  { id: 'saarbruecken', name: 'Saarbrücken', titel: 'Saarbrücken im Saartal', mitte: [6.99, 49.235], km: 12, z: 11, abstand: 20, von: 'Alt-Saarbrücken', nach: 'Sankt Arnual' },
];
export const ABSTAENDE = [10, 20, 50, 100];
/** Höhenstufen wie in einem Schulatlas, von Grün für tiefes nach Braun für hohes Land */
export const STUFEN: [number, string][] = [[-Infinity, '#93bd8b'], [200, '#c0d69a'], [300, '#ece3a6'], [400, '#e3c07f'], [500, '#cd9a63'], [600, '#ab7650']];
export const stufe = (m: number) => { let i = STUFEN.length - 1; while (i > 0 && m < STUFEN[i][0]) i--; return i; };

export const KACHEL = 512, ERDUMFANG = 40075016.686;
/** Mercatorlage zwischen 0 und 1, wie bei Kartenkacheln üblich */
export const zuWelt = ([lon, lat]: Punkt): Punkt => { const s = Math.sin((lat * Math.PI) / 180); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };
export const ausWelt = ([x, y]: Punkt): Punkt => [x * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI];
/** Rechnet zwischen Orten und Bildpunkten eines Blatts um. `m` ist die Strecke in der Natur je Bildpunkt in Blattmitte. */
export function lage(b: Pick<Blatt, 'mitte' | 'km'>) {
  const [cx, cy] = zuWelt(b.mitte), m = (b.km * 1000) / B, s = m / (ERDUMFANG * Math.cos((b.mitte[1] * Math.PI) / 180)), x0 = cx - (B / 2) * s, y0 = cy - (H / 2) * s;
  return { m, s, x0, y0, zuBild: (p: Punkt): Punkt => { const [x, y] = zuWelt(p); return [(x - x0) / s, (y - y0) / s]; }, vonBild: ([x, y]: Punkt): Punkt => ausWelt([x0 + x * s, y0 + y * s]) };
}
/** Kacheln, die ein Blatt mit einem Rand von zwei Punkten bedecken */
export function kachelnFuer(b: Blatt) {
  const { x0, y0, s } = lage(b), n = 2 ** b.z, r = 2 / (n * KACHEL), i = (v: number) => Math.floor(v * n), aus: [number, number][] = [];
  for (let y = i(y0 - r); y <= i(y0 + H * s + r); y++) for (let x = i(x0 - r); x <= i(x0 + B * s + r); x++) aus.push([x, y]);
  return aus;
}
/** Mittelt über die Nachbarn. Das Höhenmodell enthält Baumkronen und Dächer, ohne Glättung zitterten die Höhenlinien. */
export function glaette(h: Float32Array, b: number, runden: number) {
  const hoch = h.length / b; let a = h;
  for (let r = 0; r < runden; r++) { const n = new Float32Array(h.length); for (let y = 0; y < hoch; y++) for (let x = 0; x < b; x++) { let s = 0, k = 0; for (let j = Math.max(0, y - 1); j <= Math.min(hoch - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(b - 1, x + 1); i++) { s += a[j * b + i]; k++; } n[y * b + x] = s / k; } a = n; }
  return a;
}
/** Höhen für jeden Bildpunkt des Blatts, zwischen den Rasterpunkten der Kacheln linear berechnet */
export async function ladeHoehen(b: Blatt, kachel: (z: number, x: number, y: number) => Promise<ArrayLike<number>>): Promise<Float32Array> {
  const liste = kachelnFuer(b), xs = liste.map((k) => k[0]), ys = liste.map((k) => k[1]), kx = Math.min(...xs), ky = Math.min(...ys), breite = (Math.max(...xs) - kx + 1) * KACHEL, hoch = (Math.max(...ys) - ky + 1) * KACHEL, roh = new Float32Array(breite * hoch);
  await Promise.all(liste.map(async ([x, y]) => { const w = await kachel(b.z, x, y); for (let j = 0; j < KACHEL; j++) for (let i = 0; i < KACHEL; i++) { const q = (j * KACHEL + i) * 4; roh[((y - ky) * KACHEL + j) * breite + (x - kx) * KACHEL + i] = w[q] * 256 + w[q + 1] - 32768; } }));
  const g = glaette(roh, breite, b.z === 11 ? 3 : 1), { x0, y0, s } = lage(b), n = 2 ** b.z * KACHEL, aus = new Float32Array(B * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) aus[y * B + x] = zwischen(g, breite, (x0 + (x + 0.5) * s) * n - kx * KACHEL - 0.5, (y0 + (y + 0.5) * s) * n - ky * KACHEL - 0.5);
  return aus;
}
/** Wert zwischen vier Rasterpunkten */
export function zwischen(h: Float32Array, b: number, x: number, y: number) {
  const hoch = h.length / b, x1 = Math.min(b - 2, Math.max(0, Math.floor(x))), y1 = Math.min(hoch - 2, Math.max(0, Math.floor(y))), fx = Math.min(1, Math.max(0, x - x1)), fy = Math.min(1, Math.max(0, y - y1)), i = y1 * b + x1;
  return (h[i] * (1 - fx) + h[i + 1] * fx) * (1 - fy) + (h[i + b] * (1 - fx) + h[i + b + 1] * fx) * fy;
}
/**
 * Höhenlinien nach dem Verfahren der wandernden Quadrate: In jedem Feld des Gitters wird geprüft, zwischen welchen Ecken die gesuchte Höhe liegt.
 * Ergebnis je Höhe: Strecken als x1, y1, x2, y2.
 */
export function hoehenlinien(h: Float32Array, b: number, abstand: number, feld = 4): Map<number, number[]> {
  const hoch = h.length / b, aus = new Map<number, number[]>();
  for (let y = 0; y + feld < hoch; y += feld) for (let x = 0; x + feld < b; x += feld) {
    const i = y * b + x, e = [h[i], h[i + feld], h[i + feld * b + feld], h[i + feld * b]], min = Math.min(...e), max = Math.max(...e);
    for (let m = Math.floor(min / abstand) * abstand + abstand; m <= max; m += abstand) {
      const p: number[] = [];
      for (let k = 0; k < 4; k++) { const a = e[k], c = e[(k + 1) % 4]; if (a < m === c < m) continue; const t = (m - a) / (c - a); p.push(x + feld * [t, 1, 1 - t, 0][k], y + feld * [0, t, 1, 1 - t][k]); }
      if (!p.length) continue; let l = aus.get(m); if (!l) aus.set(m, (l = []));
      // Vier Schnittpunkte bedeuten einen Sattel. Die Mitte entscheidet, welche Ecken zusammengehören.
      if (p.length === 8 && (e[0] + e[1] + e[2] + e[3]) / 4 >= m === e[0] >= m) l.push(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7]); else if (p.length === 8) l.push(p[6], p[7], p[0], p[1], p[2], p[3], p[4], p[5]); else l.push(...p);
    }
  }
  return aus;
}
/** Runde Länge für die Maßstabsleiste, höchstens `platz` Bildpunkte breit */
export function leiste(m: number, platz: number) { const max = m * platz, z = 10 ** Math.floor(Math.log10(max)), wert = [5, 2, 1].map((k) => k * z).find((v) => v <= max)!; return { meter: wert, breite: wert / m }; }
/** Maßstabszahl auf dem Bildschirm. Browser rechnen mit 96 Bildpunkten auf 2,54 cm, die wahre Größe hängt vom Gerät ab. */
export const massstabszahl = (meterJePunkt: number) => Number(((meterJePunkt * 100) / (2.54 / 96)).toPrecision(2));
/** Höhen auf der geraden Linie zwischen zwei Bildpunkten */
export const profil = (h: Float32Array, a: Punkt, z: Punkt, n: number) => Array.from({ length: n + 1 }, (_, i) => zwischen(h, B, a[0] + ((z[0] - a[0]) * i) / n - 0.5, a[1] + ((z[1] - a[1]) * i) / n - 0.5));

export const LAGEN = { linien: 'Höhenlinien', schummer: 'Schummerung', gewaesser: 'Flüsse und Seen', orte: 'Orte und Berge', netz: 'Gradnetz', legende: 'Legende', massstab: 'Maßstabsleiste', nord: 'Nordpfeil' } as const;
export type Lage = keyof typeof LAGEN;
export const ALLE = Object.keys(LAGEN) as Lage[];
export const ARTEN = { hoehen: 'Höhenstufen (physische Karte)', nutzung: 'Bodennutzung (thematische Karte)', ohne: 'Keine Flächenfarben' } as const;
export type Art = keyof typeof ARTEN;
/** Was noch fehlt, damit jemand die Karte ohne Erklärung lesen kann */
export function fehlendes(lagen: Set<Lage>, art: Art): string[] {
  const inhalt = art !== 'ohne' || lagen.has('linien') || lagen.has('gewaesser') || lagen.has('orte');
  return [...(inhalt ? [] : ['Inhalt, etwa Höhen oder Orte']), ...(lagen.has('legende') ? [] : ['Legende']), ...(lagen.has('massstab') ? [] : ['Maßstab']), ...(lagen.has('nord') || lagen.has('netz') ? [] : ['Nordpfeil oder Gradnetz'])];
}
