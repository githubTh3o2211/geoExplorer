import type { Klima } from '../klima/daten';
import type { Werte } from './modell';

/**
 * Wasserhaushalt eines Ortes in Monatsschritten nach McCabe und Markstrom (2007, USGS Open-File Report 2007-1088), alle Größen in mm.
 * Der versiegelte Anteil ist ergänzt: Von ihm verdunstet nur, was nach dem Regen als Film und in Pfützen zurückbleibt, der Rest läuft ab.
 */
export const REGEN_AB = 3.3, SCHNEE_BIS = -10, SCHMELZE_MAX = 0.5, DIREKT = 0.05, ABLAUF = 0.5, FILM = 0.15;
const TAGE = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31], RAD = Math.PI / 180;
export interface Ort { name: string; breite: number; klima: Klima }
export interface Monat {
  /** 0 bis 11 */ monat: number; temp: number; regen: number; schnee: number; schmelze: number; /** was Pflanzen und Boden bei reichlich Wasser verdunsten würden */ bedarf: number; verdunstung: number;
  /** läuft sofort an der Oberfläche ab */ direkt: number; /** sickert unter den Wurzelraum */ sickern: number; /** kommt verzögert aus dem Untergrund in den Fluss */ grundabfluss: number;
  /** Vorräte am Monatsende */ boden: number; schneedecke: number; untergrund: number;
}
/** Mittlere Tageslänge in Stunden zur Monatsmitte */
export function tageslaenge(monat: number, breite: number): number { const d = 0.409 * Math.sin((2 * Math.PI * (monat + 0.5)) / 12 - 1.39); return (24 / Math.PI) * Math.acos(Math.max(-1, Math.min(1, -Math.tan(breite * RAD) * Math.tan(d)))); }
/** Verdunstung nach Hamon in mm im Monat, wenn immer genug Wasser da ist */
export const verdunstungsbedarf = (monat: number, temp: number, breite: number) => (13.97 * TAGE[monat] * (tageslaenge(monat, breite) / 12) ** 2 * 4.95 * Math.exp(0.062 * temp)) / 100;
export interface Vorrat { boden: number; schnee: number; untergrund: number }
/** Ein Monat. Ändert die Vorräte in `v`. */
export function monatsschritt(m: number, o: Ort, w: Werte, v: Vorrat): Monat {
  const temp = o.klima.t[m] + w.waerme, p = o.klima.p[m] * (1 + w.regen / 100), kalt = (temp - SCHNEE_BIS) / (REGEN_AB - SCHNEE_BIS), offen = 1 - w.versiegelt / 100;
  const schnee = p * Math.min(1, Math.max(0, 1 - kalt)), regen = p - schnee, vorrat = v.schnee + schnee, schmelze = vorrat * Math.min(SCHMELZE_MAX, Math.max(0, kalt * SCHMELZE_MAX)); v.schnee = vorrat - schmelze;
  const bedarf = verdunstungsbedarf(m, temp, o.breite), nass = regen + schmelze, film = Math.min(nass * FILM, bedarf), sofort = regen * DIREKT, rein = nass - sofort;
  // Auf der offenen Fläche füllt Wasser den Boden, erst der Überschuss sickert tiefer. Je trockener der Boden, desto weniger gibt er ab.
  let gibt: number, sickern = 0; if (rein >= bedarf) { gibt = bedarf; v.boden += rein - bedarf; sickern = Math.max(0, v.boden - w.boden); v.boden -= sickern; } else { const aus = Math.min(v.boden, ((bedarf - rein) * v.boden) / w.boden); gibt = rein + aus; v.boden -= aus; }
  v.untergrund += sickern * offen; const grundabfluss = v.untergrund * ABLAUF; v.untergrund -= grundabfluss;
  return { monat: m, temp, regen, schnee, schmelze, bedarf, verdunstung: gibt * offen + film * (1 - offen), direkt: sofort * offen + (nass - film) * (1 - offen), sickern: sickern * offen, grundabfluss, boden: v.boden, schneedecke: v.schnee, untergrund: v.untergrund };
}
/** Ein Jahr, nachdem sich die Vorräte über viele gleiche Jahre eingespielt haben */
export function rechneJahr(o: Ort, w: Werte): Monat[] {
  const v: Vorrat = { boden: w.boden, schnee: 0, untergrund: 0 }; let jahr: Monat[] = [];
  for (let k = 0; k < 200; k++) { const vorher = { ...v }; jahr = Array.from({ length: 12 }, (_, m) => monatsschritt(m, o, w, v)); if (Math.abs(v.boden - vorher.boden) + Math.abs(v.schnee - vorher.schnee) + Math.abs(v.untergrund - vorher.untergrund) < 1e-6) break; }
  return jahr;
}
export const summe = (j: Monat[], f: (m: Monat) => number) => j.reduce((a, m) => a + f(m), 0);
export const abfluss = (m: Monat) => m.direkt + m.grundabfluss;
export const OHNE_AENDERUNG: Werte = { waerme: 0, regen: 0, versiegelt: 0, boden: 150 };
/** Orte zur Auswahl. Die Klimawerte kommen aus dem Raster der Klimaseite. */
export const ORTE: { id: string; name: string; ort: [lon: number, lat: number] }[] = [
  { id: 'saarbruecken', name: 'Saarbrücken', ort: [7, 49.23] }, { id: 'berlin', name: 'Berlin', ort: [13.4, 52.5] }, { id: 'hamburg', name: 'Hamburg', ort: [10, 53.55] }, { id: 'muenchen', name: 'München', ort: [11.57, 48.14] },
  { id: 'athen', name: 'Athen', ort: [23.73, 38] }, { id: 'moskau', name: 'Moskau', ort: [37.6, 55.75] }, { id: 'jakutsk', name: 'Jakutsk', ort: [129.7, 62] }, { id: 'kairo', name: 'Kairo', ort: [31.25, 30] }, { id: 'niamey', name: 'Niamey', ort: [2.1, 13.5] },
  { id: 'manaus', name: 'Manaus', ort: [-60, -3.1] }, { id: 'mumbai', name: 'Mumbai', ort: [72.88, 19.08] }, { id: 'singapur', name: 'Singapur', ort: [103.8, 1.37] }, { id: 'perth', name: 'Perth', ort: [115.9, -31.95] },
];
