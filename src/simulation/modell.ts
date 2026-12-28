import type { ComponentType } from 'react';
import type { Laengsachse, Reihe } from '../components/Linien';

/** Eingestellte Werte eines Modells, je Regler eine Zahl */
export type Werte = Record<string, number>;
export interface Regler { id: string; name: string; min: number; max: number; schritt: number; zeige: (v: number) => string; hilfe?: string }
export interface Messwert { name: string; wert: string; text?: string }
export interface Kurve { titel: string; einheit: string; reihen: Reihe[]; laengs?: Laengsachse; abNull?: boolean; zeige?: (v: number) => string }
export interface Bildteile<Z, D> { verlauf: Z[]; i: number; werte: Werte; daten: D }
/**
 * Ein Modell rechnet aus den Reglerwerten den ganzen Verlauf auf einmal. Die Oberfläche zeigt davon einen Zeitpunkt.
 * So sind Abspielen, Einzelschritte und Zurückspringen für alle Modelle gleich, und jedes lässt sich ohne Browser prüfen.
 */
export interface Modell<Z = unknown, D = unknown> {
  id: string; regler: Regler[]; standard: (d: D) => Werte;
  /** Datensatz, mit dem das Modell beginnt, zum Beispiel ein Land */
  wahl?: { name: string; standard: string; liste: () => Promise<{ id: string; name: string }[]>; lade: (id: string) => Promise<D> };
  rechne: (w: Werte, d: D) => Z[]; zeit: (i: number, v: Z[]) => string; /** Beschreibung des Bilds für Vorleseprogramme */ beschreibung: (v: Z[], i: number, w: Werte, d: D) => string; /** ein Schritt, für die Knöpfe */ schritt: string; /** Millisekunden je Schritt bei einfachem Tempo */ takt: number;
  messwerte: (v: Z[], i: number, w: Werte, d: D) => Messwert[]; kurven: (v: Z[], w: Werte, d: D) => Kurve[]; /** Stelle auf der waagerechten Achse der Kurven, die zum gezeigten Zeitpunkt gehört */ marke: (z: Z, w: Werte) => number; Bild: ComponentType<Bildteile<Z, D>>;
}
/** Liest Reglerwerte aus der Adresse. Was fehlt oder unsinnig ist, kommt unverändert aus der Vorgabe. */
export function liesWerte(regler: Regler[], q: URLSearchParams, standard: Werte): Werte {
  return Object.fromEntries(regler.map((r) => { const roh = q.get(r.id), v = Number(roh); return [r.id, roh !== null && roh !== '' && Number.isFinite(v) ? raste(r, v) : standard[r.id]]; }));
}
export const raste = (r: Regler, v: number) => { const x = r.min + Math.round((Math.min(r.max, Math.max(r.min, v)) - r.min) / r.schritt) * r.schritt; return Number(Math.min(r.max, x).toFixed(6)); };
