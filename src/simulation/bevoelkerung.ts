import type { Landwerte } from '../mensch/daten';
import type { Werte } from './modell';

/** Kohorten-Komponenten-Methode in Schritten von fünf Jahren, wie sie auch die Vereinten Nationen verwenden, hier mit vereinfachten Tabellen. */
export const START = 2025, ENDE = 2100, G = 21;
/** 21 Altersgruppen Männer, dann Frauen, in Tausend */
export interface Volk { jahr: number; menschen: number[]; summe: number; /** Kinder je Frau und Lebenserwartung im folgenden Zeitraum */ kinder: number; leben: number; geburten: number; sterbefaelle: number; saldo: number }
export interface Startvolk { name: string; werte: Landwerte }

const summe = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
/**
 * Sterberisiko nach Gompertz und Makeham: ein festes Risiko c plus eines, das mit dem Alter um den Faktor e^b je Jahr wächst.
 * Kindersterblichkeit bis 5, c und b sind je Lebenserwartung an die Projektion 2025 bis 2100 der Vereinten Nationen angepasst (alle Länder).
 */
const TAFEL: [leben: number, q5: number, c: number, b: number][] = [[56.3, 0.0933, 0.005, 0.098], [60.9, 0.0794, 0.003, 0.092], [65.5, 0.0528, 0.0015, 0.09], [70.3, 0.0266, 0.0005, 0.088], [75.2, 0.0119, 0.0005, 0.094], [80.1, 0.0058, 0.0005, 0.104], [85, 0.003, 0.0005, 0.126], [89.2, 0.0015, 0.0005, 0.158], [93.1, 0.0007, 0.0003, 0.16]];
const tafel = (e0: number) => { let i = 1; while (i < TAFEL.length - 1 && TAFEL[i][0] < e0) i++; const u = TAFEL[i - 1], o = TAFEL[i], f = Math.min(1.5, Math.max(-1, (e0 - u[0]) / (o[0] - u[0]))), m = (k: 2 | 3) => Math.max(0, u[k] + Math.min(1, Math.max(0, f)) * (o[k] - u[k])); return { q5: u[1] * (o[1] / u[1]) ** f, c: m(2), b: m(3) }; };
const kurve = ({ q5, c, b }: ReturnType<typeof tafel>, a: number) => { const l = [1]; for (let x = 0; x < 120; x++) { const kind = x === 0 ? q5 * 0.75 : x < 5 ? (q5 * 0.25) / 4 : 0; l.push(l[x] * Math.exp(-Math.min(5, (x < 5 ? 0 : c) + a * Math.exp(b * (x + 0.5)))) * (1 - kind)); } return l; };
const mittel = (l: number[]) => summe(l) - 0.5;
/** Anteil jeder Altersgruppe, der nach fünf Jahren noch lebt, zuerst der Neugeborenen, zuletzt der offenen Gruppe ab 100 */
export function ueberleben(e0: number): number[] {
  const k = tafel(e0); let lo = 1e-10, hi = 0.05; for (let i = 0; i < 60; i++) { const m = Math.sqrt(lo * hi); if (mittel(kurve(k, m)) > e0) lo = m; else hi = m; }
  const l = kurve(k, Math.sqrt(lo * hi)), L = Array.from({ length: 24 }, (_, g) => { let s = 0; for (let x = g * 5; x < g * 5 + 5; x++) s += (l[x] + l[x + 1]) / 2; return s; }), ab = (g: number) => summe(L.slice(g));
  return [L[0] / 5, ...Array.from({ length: 19 }, (_, g) => L[g + 1] / L[g]), ab(20) / ab(19), ab(21) / ab(20)];
}
/** Alter der Menschen, die zu- oder abwandern: überwiegend 15 bis 34 Jahre. Eine Annahme, die für Gastarbeiterstaaten am Golf nicht passt. */
const ZUG = [0.04, 0.04, 0.04, 0.16, 0.32, 0.22, 0.1, 0.05, 0.02, 0.01];
/** Verteilung der Geburten auf die sieben Altersgruppen der Mütter von 15 bis 49: Glockenkurve um das mittlere Alter, breiter bei vielen Kindern */
function muetter(alter: number, kinder: number): number[] { const s = Math.min(7.2, 5 + 0.5 * Math.max(0, kinder - 1)), l = Array.from({ length: 7 }, (_, k) => { let v = 0; for (let x = 15.5 + 5 * k; x < 20 + 5 * k; x++) v += Math.exp(-(((x - alter) / s) ** 2) / 2); return v; }), alle = summe(l); return l.map((v) => v / alle); }
/** Mittel der UN-Reihe über fünf Jahre */
const weg = (l: number[], jahr: number) => { const i = jahr - 1950; return summe(l.slice(i, i + 5)) / 5; };
const JUNGEN = 1.05 / 2.05;

/**
 * Ohne Änderung folgt die Rechnung den Annahmen der Vereinten Nationen für jedes Jahr. Die Regler verschieben diesen Weg:
 * Kinder je Frau bis 2050 auf den vollen Abstand, die Lebenserwartung gleichmäßig bis 2100, die Wanderung sofort.
 */
export function rechneVolk(w: Werte, start: Startvolk): Volk[] {
  const d = start.werte, un = annahmen(start);
  const i0 = START - 1950, aus: Volk[] = []; let m = [...d.pyramide[i0]];
  for (let jahr = START; ; jahr += 5) {
    const mitte = jahr + 2.5, j = Math.min(jahr, ENDE - 5), kinder = Math.max(0, weg(d.kinder, j) + (w.kinder - un.kinder) * Math.min(1, (mitte - START) / 25)), leben = weg(d.leben, j) + (w.leben - un.leben) * Math.min(1, (mitte - START) / 75), alle = summe(m);
    const mehr = leben - weg(d.leben, j), sm = ueberleben(weg(d.lebenMann, j) + mehr), sf = ueberleben(weg(d.lebenFrau, j) + mehr), anteil = muetter(weg(d.mutter, j), kinder), n = Array<number>(2 * G).fill(0);
    for (const [ab, s] of [[0, sm], [G, sf]] as const) { for (let g = 0; g < G - 1; g++) n[ab + g + 1] += m[ab + g] * s[g + 1]; n[ab + G - 1] += m[ab + G - 1] * s[G]; }
    let geburten = 0; for (let k = 0; k < 7; k++) geburten += kinder * anteil[k] * ((m[G + 3 + k] + n[G + 3 + k]) / 2);
    n[0] = geburten * JUNGEN * sm[0]; n[G] = geburten * (1 - JUNGEN) * sf[0]; const sterbefaelle = alle + geburten - summe(n), saldo = ((weg(d.netto1000, j) + w.zuzug - un.zuzug) / 1000) * 5 * alle;
    for (let k = 0; k < ZUG.length; k++) for (const ab of [0, G]) n[ab + k] = Math.max(0, n[ab + k] + (saldo * ZUG[k]) / 2);
    aus.push({ jahr, menschen: m, summe: alle, kinder, leben, geburten: geburten / 5, sterbefaelle: sterbefaelle / 5, saldo: saldo / 5 }); if (jahr >= ENDE) return aus; m = n;
  }
}
/** Annahmen der mittleren Projektion der Vereinten Nationen: Kinder je Frau und Lebenserwartung im Jahr 2100, Wanderung im Mittel bis dahin */
export const annahmen = ({ werte: d }: Startvolk): Werte => ({ kinder: d.kinder[150], leben: d.leben[150], zuzug: summe(d.netto1000.slice(76, 151)) / 75 });
export const anteilAlt = (m: number[]) => ((summe(m.slice(13, G)) + summe(m.slice(G + 13))) / summe(m)) * 100;
/** Länder zur Auswahl. Bei ihnen weicht die Rechnung ohne Änderung bis 2100 um weniger als 10 % von der Projektion der Vereinten Nationen ab. */
export const AUSWAHL = ['DEU', 'FRA', 'ITA', 'POL', 'TUR', 'USA', 'MEX', 'BRA', 'ARG', 'NGA', 'ETH', 'EGY', 'KEN', 'ZAF', 'COD', 'NER', 'IND', 'PAK', 'BGD', 'IDN', 'CHN', 'JPN', 'KOR', 'AUS'];
