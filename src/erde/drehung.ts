import type { Punkt } from '../geo/geodaesie';

/** Drehungen der Erdplatten auf der Kugel als Quaternionen [w, x, y, z]. x zeigt auf 0° N 0° O, y auf 0° N 90° O, z auf den Nordpol. */
export type Quat = readonly [number, number, number, number];
const R = Math.PI / 180;
export const EINS: Quat = [1, 0, 0, 0];
/** Drehung um einen Eulerpol, Winkel in Grad, positiv gegen den Uhrzeigersinn von außen gesehen */
export function umPol(breite: number, laenge: number, winkel: number): Quat { const s = Math.sin((winkel * R) / 2), c = Math.cos(breite * R); return [Math.cos((winkel * R) / 2), s * c * Math.cos(laenge * R), s * c * Math.sin(laenge * R), s * Math.sin(breite * R)]; }
/** Erst b, dann a */
export const mal = (a: Quat, b: Quat): Quat => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
/** Gleichmäßig zwischen zwei Stellungen, auf dem kürzeren Weg */
export function zwischen(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], v = 1; if (d < 0) { d = -d; v = -1; }
  const w = Math.acos(Math.min(1, d)), s = Math.sin(w), p = s < 1e-6 ? 1 - t : Math.sin((1 - t) * w) / s, q = (s < 1e-6 ? t : Math.sin(t * w) / s) * v;
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q];
}
export function dreheVektor([w, x, y, z]: Quat, v: readonly [number, number, number]): [number, number, number] {
  const a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
}
export const vektor = ([lon, lat]: Punkt): [number, number, number] => { const c = Math.cos(lat * R); return [c * Math.cos(lon * R), c * Math.sin(lon * R), Math.sin(lat * R)]; };
export const punkt = ([x, y, z]: readonly [number, number, number]): Punkt => [Math.atan2(y, x) / R, Math.asin(Math.max(-1, Math.min(1, z / Math.hypot(x, y, z)))) / R];
export const drehe = (q: Quat, p: Punkt): Punkt => punkt(dreheVektor(q, vektor(p)));

/** Winkelgeschwindigkeit in Grad je Million Jahre, als Vektor zum Eulerpol */
export type Omega = readonly [number, number, number];
export const omega = (breite: number, laenge: number, grad: number): Omega => { const v = vektor([laenge, breite]); return [v[0] * grad, v[1] * grad, v[2] * grad]; };
export const minus = (a: Omega, b: Omega): Omega => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const RADIUS = 6371.0088;
/** Bewegung am Ort nach Osten und Norden. 1 km je Million Jahre ist 1 mm im Jahr. */
export function tempo(o: Omega, p: Punkt): { ost: number; nord: number; mm: number; richtung: number } {
  const r = vektor(p), v = [o[1] * r[2] - o[2] * r[1], o[2] * r[0] - o[0] * r[2], o[0] * r[1] - o[1] * r[0]].map((x) => x * R * RADIUS), sl = Math.sin(p[0] * R), cl = Math.cos(p[0] * R), sb = Math.sin(p[1] * R), cb = Math.cos(p[1] * R);
  const ost = -sl * v[0] + cl * v[1], nord = -sb * cl * v[0] - sb * sl * v[1] + cb * v[2];
  return { ost, nord, mm: Math.hypot(ost, nord), richtung: (Math.atan2(ost, nord) / R + 360) % 360 };
}

/** Liegt der Punkt im Ring? Gerade-Ungerade-Regel in Länge und Breite. */
export function imRing(ring: ArrayLike<number>, lon: number, lat: number): boolean {
  let drin = false; const n = ring.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const a = ring[i], b = ring[i + 1], c = ring[j], d = ring[j + 1]; if (b > lat !== d > lat && lon < ((c - a) * (lat - b)) / (d - b) + a) drin = !drin; }
  return drin;
}
