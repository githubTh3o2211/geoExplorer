import type { Aufgabentext } from '../content/schema';
import { suchform } from '../geo/format';
import type { Punkt } from '../geo/geodaesie';
import type { Klima } from '../klima/daten';
import type { Form } from './gelaende';

/** Bildungsstufen: 1 Grundschule bis 4 Universität */
export type Bildung = 1 | 2 | 3 | 4;
export const BILDUNG: Record<Bildung, string> = { 1: 'Grundschule', 2: 'Weiterführende Schule', 3: 'Oberstufe', 4: 'Universität' };
export type Bereich = 'welt' | 'deutschland' | 'europa' | 'asien' | 'afrika' | 'nordamerika' | 'suedamerika' | 'ozeanien';
export type Bild = { art: 'flagge' | 'umriss'; land: string } | { art: 'klima'; klima: Klima } | { art: 'punkt'; ort: Punkt } | { art: 'form'; form: Form; alle: Form[]; bereich: Bereich };
export interface Antwort { text: string; richtig?: boolean; /** Warum diese Antwort stimmt oder nicht */ warum?: string }
export type Ziel = { land: string } | { ort: Punkt; km: number } | { erdteil: string } | { ozean: string } | { /** Fluss oder Gebirge */ form: Form; /** alle, die auf dieser Karte vorkommen */ alle: Form[]; km: number };
interface Kern { /** `quiz.schluessel`, daraus lässt sich die Aufgabe wieder bauen */ id: string; stufe: Bildung; frage: string; bild?: Bild; erklaerung: string; mehr?: { text: string; pfad: string } }
export type Aufgabe = Kern & (
  | { art: 'wahl'; antworten: Antwort[] }
  | { art: 'zuordnung'; paare: [string, string][]; /** rechte Seite gemischt */ auswahl: string[] }
  | { art: 'folge'; von: string; bis: string; richtig: string[]; gemischt: string[] }
  | { art: 'zahl'; loesung: number; toleranz: number; einheit: string }
  | { art: 'text'; loesungen: string[] }
  | { art: 'karte'; ziel: Ziel; bereich: Bereich });

/** Zufallszahlen mit Startwert, damit Tests und Wiederholungen dasselbe ergeben */
export function zufall(saat: number) {
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function mische<T>(liste: readonly T[], r: () => number): T[] { const l = [...liste]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
/** Gemischt, aber nie zufällig schon richtig */
export function verdreht<T>(liste: readonly T[], r: () => number): T[] { const l = mische(liste, r); return l.length > 1 && l.every((x, i) => x === liste[i]) ? [...l.slice(1), l[0]] : l; }

/** Macht aus einer geschriebenen Aufgabe eine gestellte */
export function stelle(t: Aufgabentext, modul: string, mehr: Aufgabe['mehr'], r: () => number): Aufgabe {
  const kern: Kern = { id: `${modul}.${t.id}`, stufe: t.stufe, frage: t.frage, erklaerung: t.erklaerung, mehr };
  if (t.art === 'wahl') return { ...kern, art: 'wahl', antworten: mische(t.antworten, r) };
  if (t.art === 'zuordnung') return { ...kern, art: 'zuordnung', paare: mische(t.paare, r), auswahl: mische([...new Set(t.paare.map((p) => p[1]))], r) };
  if (t.art === 'folge') return { ...kern, art: 'folge', von: t.von, bis: t.bis, richtig: t.reihe, gemischt: verdreht(t.reihe, r) };
  if (t.art === 'zahl') return { ...kern, art: 'zahl', loesung: t.loesung, toleranz: t.toleranz, einheit: t.einheit };
  return { ...kern, art: 'karte', ziel: 'land' in t.ziel ? { land: t.ziel.land } : { ort: t.ziel.ort, km: t.ziel.km }, bereich: t.bereich ?? 'welt' };
}

/** Liest „1.234,5“, „1234.5“ und „−3“. Ein einzelner Punkt vor genau drei Ziffern gilt als Tausenderpunkt. */
export function liesZahl(s: string): number | null {
  const t = s.trim().replace(/[\s\u00a0]/g, '').replace(/^[−–]/, '-'); if (!/^-?[\d.,]*\d[\d.,]*$/.test(t)) return null;
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '') : t); return Number.isFinite(n) ? n : null;
}
/** Kleine Tippfehler zählen nicht: ab fünf Buchstaben darf einer falsch sein, ab neun zwei. */
export function textStimmt(eingabe: string, loesungen: string[]): boolean {
  const e = suchform(eingabe).replace(/[,.]/g, ''); if (!e) return false;
  return loesungen.some((l) => { const z = suchform(l).replace(/[,.]/g, ''); return abstand(e, z) <= (z.length >= 9 ? 2 : z.length >= 5 ? 1 : 0); });
}
function abstand(a: string, b: string): number {
  let vor = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const z = [i]; for (let j = 1; j <= b.length; j++) z[j] = Math.min(vor[j] + 1, z[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); vor = z; }
  return vor[b.length];
}

// --- Wiederholung nach dem Karteikasten: Richtig Gelöstes rückt ein Fach weiter und kommt später wieder, Falsches beginnt von vorn.
/** Tage bis zur nächsten Wiederholung je Fach */
export const PAUSE = [0, 1, 3, 7, 21, 60];
/** Ab diesem Fach gilt eine Aufgabe als sicher gekonnt: mindestens dreimal an verschiedenen Tagen gelöst */
export const SICHER = 3;
export type Kartei = [fach: number, faellig: number, richtig: number, falsch: number];
/** Tag seit 1970 nach der Uhr dieses Rechners */
export const heute = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
export function naechste(alt: Kartei | undefined, richtig: boolean, tag: number): Kartei {
  const [f, faellig, r, x] = alt ?? [0, tag, 0, 0]; if (!richtig) return [0, tag, r, x + 1];
  // Wer am selben Tag noch einmal übt, rückt nicht weiter vor.
  const fach = alt && f > 0 && faellig > tag ? f : Math.min(PAUSE.length - 1, f + 1); return [fach, alt && f > 0 && faellig > tag ? faellig : tag + PAUSE[fach], r + 1, x];
}
/** Zuerst Neues und Fälliges, dann der Rest. Innerhalb der Gruppen gemischt. */
export function reihe(ids: string[], kartei: Record<string, Kartei>, tag: number, r: () => number): string[] {
  const rang = (id: string) => { const k = kartei[id]; return !k || k[1] <= tag ? 0 : 1; }; return mische(ids, r).sort((a, b) => rang(a) - rang(b));
}
export const faellige = (kartei: Record<string, Kartei>, tag: number) => Object.entries(kartei).filter(([, k]) => k[1] <= tag).sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1]).map(([id]) => id);
