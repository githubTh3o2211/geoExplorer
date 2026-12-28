import { laenge, type Punkt } from '../geo/geodaesie';
import { einmal, entpacke, entrolle16, ladeJson } from '../geo/raster';
import type { Ausschnitt } from '../karte/Weltbild';

/** Raster der Teilgebiete: 0,1 Grad, Zeile 0 = Norden. 0 heißt ohne Gebiet, sonst Nummer + 1. */
export const GB = 3600, GH = 1800;
type Zahl = number | null;
export interface Tabelle {
  /** Ozeane nach Nummer, 0 = kein Abfluss zum Weltmeer. `ozean`, `gebiet` und `ziel` gelten für die Mündung jedes Flussgebiets. */
  ozeane: string[]; ozean: Record<string, number>; gebiet: Record<string, string>; ziel: Record<string, ['meer' | 'see' | 'senke', string]>;
  /** Je Teilgebiet: nächstes flussabwärts (−1 = keins), Mündungsgebiet, Fläche mit allem oberhalb in km², Weg bis zur Mündung in km */
  ab: number[]; haupt: number[]; flaeche: number[]; weg: number[];
  /** Abfluss am unteren Ende in m³/s: Jahresmittel, schwächster und stärkster Monat */
  q: number[]; qmin: number[]; qmax: number[];
  /** Abflusshöhe in mm im Jahr, Tiefe des Grundwassers in m, Seen und Gletscher in % der Fläche */
  abfluss: Zahl[]; grund: Zahl[]; see: Zahl[]; eis: Zahl[]; name: string[]; punkte: number[];
}
export interface Wasser { t: Tabelle; raster: Int16Array; /** Hauptlauf jedes Teilgebiets von oben nach unten */ lauf: (g: number) => Punkt[] }
export const baueWasser = (t: Tabelle, raster: Int16Array, p: Int16Array): Wasser => {
  const n = p.length / 2, start = new Uint32Array(t.punkte.length + 1); t.punkte.forEach((k, i) => { start[i + 1] = start[i] + k; });
  return { t, raster, lauf: (g) => Array.from({ length: t.punkte[g] }, (_, i): Punkt => [p[start[g] + i] / 100, p[n + start[g] + i] / 100]) };
};
/** Die Läufe sind als eine Zeile gepackt: erst alle Längen, dann alle Breiten. */
export const ladeWasser = () => einmal('wasser', async () => {
  const [t, r, l] = await Promise.all([ladeJson<Tabelle>('wasser/gebiete.json'), entpacke('/geo/wasser/gebiete.dat'), entpacke('/geo/wasser/laeufe.dat')]);
  return baueWasser(t, entrolle16(r, GB), entrolle16(l, l.length / 4));
});
const zelle = (r: Int16Array, x: number, y: number) => (y < 0 || y >= GH ? -1 : (r[y * GB + ((x + GB) % GB)] & 0xffff) - 1);
export const gebietRoh = (r: Int16Array, lon: number, lat: number) => zelle(r, Math.floor((lon + 180) * 10), Math.floor((90 - lat) * 10));
/** Teilgebiet am Ort. An Küsten zählt auch die Nachbarzelle, weil das Raster dort gröber ist als das Land. −1 im Meer und in der Antarktis. */
export function gebietBei(w: Wasser, [lon, lat]: Punkt): number {
  const x = Math.floor((lon + 180) * 10), y = Math.floor((90 - lat) * 10), g = zelle(w.raster, x, y); if (g >= 0) return g;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const n = zelle(w.raster, x + dx, y + dy); if (n >= 0) return n; }
  return -1;
}
/** Nächste Stelle auf einer Linie: Nummer der Strecke und Punkt */
export function naechste(l: Punkt[], [x, y]: Punkt): [nr: number, ort: Punkt] {
  const c = Math.cos((y * Math.PI) / 180); let b: [number, Punkt] = [0, l[0]], min = Infinity;
  for (let i = 0; i + 1 < l.length; i++) { const [x1, y1] = l[i], dx = (l[i + 1][0] - x1) * c, dy = l[i + 1][1] - y1, n = dx * dx + dy * dy, t = n ? Math.max(0, Math.min(1, ((x - x1) * c * dx + (y - y1) * dy) / n)) : 0, d = ((x - x1) * c - t * dx) ** 2 + (y - y1 - t * dy) ** 2; if (d < min) { min = d; b = [i, [x1 + (l[i + 1][0] - x1) * t, y1 + dy * t]]; } }
  return b;
}
export interface Abschnitt { name: string; /** Abfluss in m³/s am unteren Ende */ q: number; /** Weg bis zur Mündung ab dort in km */ rest: number }
export interface Wasserweg { start: number; haupt: number; linie: Punkt[]; kette: number[]; abschnitte: Abschnitt[]; /** Weg im Flussbett bis zur Mündung in km */ strecke: number }
/** Folgt dem Wasser vom Ort zum Hauptlauf seines Teilgebiets und von dort von Gebiet zu Gebiet bis zur Mündung. */
export function wasserweg(w: Wasser, ort: Punkt): Wasserweg | null {
  const start = gebietBei(w, ort); if (start < 0) return null; const { ab, haupt, name, q, weg } = w.t, linie: Punkt[] = [ort], kette: number[] = [], abschnitte: Abschnitt[] = []; let strecke = weg[start];
  for (let g = start; g >= 0; g = ab[g]) {
    kette.push(g); const l = w.lauf(g); if (l.length) { const [i, p] = naechste(l, linie.at(-1)!); const teil = [p, ...l.slice(i + 1)]; linie.push(...teil); if (g === start) strecke += laenge(teil) / 1000; }
    const v = abschnitte.at(-1), a = { name: name[g], q: q[g], rest: weg[g] }; if (v && v.name === a.name) Object.assign(v, a); else abschnitte.push(a);
  }
  return { start, haupt: haupt[start], linie, kette, abschnitte, strecke };
}
/** Oberste Stelle des längsten Fließwegs im Gebiet */
export function quelle(w: Wasser, muendung: number): Punkt | null {
  const { haupt, weg, punkte } = w.t; let b = muendung; haupt.forEach((h, i) => { if (h === muendung && punkte[i] && weg[i] > weg[b]) b = i; }); return w.lauf(b)[0] ?? null;
}
/** Rahmen eines Flussgebiets mit etwas Rand. Ost kann über 180 liegen, wenn das Gebiet die Datumsgrenze schneidet. */
export function rahmen(w: Wasser, haupt: number): Ausschnitt {
  let west = Infinity, ost = -Infinity, nord = -90, sued = 90, l0: number | null = null; const h = w.t.haupt;
  for (let i = 0; i < w.raster.length; i++) { const g = (w.raster[i] & 0xffff) - 1; if (g < 0 || h[g] !== haupt) continue; const lon = (i % GB) / 10 - 180, lat = 90 - Math.floor(i / GB) / 10; l0 ??= lon; const r = l0 + ((((lon - l0 + 540) % 360) + 360) % 360) - 180; west = Math.min(west, r); ost = Math.max(ost, r + 0.1); nord = Math.max(nord, lat); sued = Math.min(sued, lat - 0.1); }
  if (l0 === null) return [-180, -60, 180, 84]; const mx = (west + ost) / 2, my = (sued + nord) / 2, bx = Math.max(1.5, (ost - west) / 2), by = Math.max(0.8, (nord - sued) / 2); return [mx - bx, Math.max(-60, my - by), mx + bx, Math.min(84, my + by)];
}
/** Was am Ende des Weges steht, zum Beispiel „in die Nordsee“ fehlt bewusst: Der Name steht ohne Artikel nach einem Doppelpunkt. */
export const zielText = (t: Tabelle, haupt: number) => { const [art, name] = t.ziel[haupt]; return art === 'senke' ? name || 'Senke ohne Abfluss' : name || 'Meer'; };
export const gebietName = (t: Tabelle, haupt: number) => t.gebiet[haupt] ?? 'Flussgebiet ohne Namen in den Daten';
