import type { Werte } from './modell';

/**
 * Ein Ozean im Schnitt, vom Zerbrechen eines Kontinents bis zum Zusammenstoß. Kontinent A steht fest, B wandert.
 * Alle Längen in Kilometern, Zeiten in Millionen Jahren. Ein Zentimeter im Jahr sind zehn Kilometer in einer Million Jahren.
 * Das Modell ist reine Kinematik: Aus festen Geschwindigkeiten der Platten folgen Breite, Alter und Lage in geschlossener Form.
 */
export const DAUER = 300, SCHRITT = 2, NACH = 40, BREITESTE = 20000;
/** Nach dem Zusammenstoß bleibt nur ein Teil des Tempos. Bei Indien sank es von rund 15 auf 4 cm im Jahr (Copley u. a. 2010). */
export const BREMSE = 4 / 15;
/** Tiefe der Plattenoberseite unter Vulkanketten (Syracuse und Abers 2006) und Biegeradius (Wu u. a. 2008) */
export const VULKANTIEFE = 105, BIEGUNG = 390, TIEFSTE = 700;
export const KRUSTE = 35, DICKSTE = 70, GUERTEL = 500;

export interface Stueck { /** Weg entlang der abtauchenden Platte vom Graben bis zum oberen und zum unteren Ende */ von: number; bis: number; /** Alter des Meeresbodens beim Abtauchen */ alter: (s: number) => number }
export type Stufe = 'bruch' | 'jung' | 'waechst' | 'graben' | 'gleich' | 'schrumpft' | 'rueckenweg' | 'stoss';
export interface Ozean {
  t: number; stufe: Stufe; breite: number; /** Abstand des Rückens von Kontinent A */ ruecken: number | null; /** Alter des ältesten Bodens und des Bodens am Rand von B */ aeltester: number; amRand: number;
  /** abgetauchte Stücke; ist der Rücken selbst abgetaucht, liegt dazwischen eine Lücke */ stuecke: Stueck[]; spitze: number; beben: number | null; vulkane: boolean;
  neu: number; weg: number; stauchung: number; kruste: number; hebung: number; guertel: number; /** Grund, aus dem das Modell hier endet */ ende?: 'ruecken' | 'breite';
}

/** Tiefe des Meeresbodens in Metern nach dem Abkühlungsmodell GDH1 (Stein und Stein 1992) */
export const meerestiefe = (alter: number) => (alter < 20 ? 2600 + 365 * Math.sqrt(Math.max(0, alter)) : 5651 - 2473 * Math.exp(-0.0278 * alter));
/** Dicke der Lithosphäre in Kilometern: Die Abkühlung dringt mit der Wurzel der Zeit vor, höchstens bis 95 km wie in GDH1 */
export const dicke = (alter: number) => Math.min(95, 11 * Math.sqrt(Math.max(0, alter)));
/** Punkt auf der Oberseite der abtauchenden Platte: erst ein Kreisbogen, dann gerade. x vom Graben weg, y nach unten */
export function lage(s: number, neigung: number): { x: number; y: number; w: number } {
  const w = (neigung * Math.PI) / 180, bogen = BIEGUNG * w; if (s <= bogen) return { x: BIEGUNG * Math.sin(s / BIEGUNG), y: BIEGUNG * (1 - Math.cos(s / BIEGUNG)), w: s / BIEGUNG };
  return { x: BIEGUNG * Math.sin(w) + (s - bogen) * Math.cos(w), y: BIEGUNG * (1 - Math.cos(w)) + (s - bogen) * Math.sin(w), w };
}
/** Weg entlang der Platte bis zu einer Tiefe */
export function wegBis(tiefe: number, neigung: number): number { const w = (neigung * Math.PI) / 180, b = BIEGUNG * (1 - Math.cos(w)); return tiefe <= b ? BIEGUNG * Math.acos(1 - tiefe / BIEGUNG) : BIEGUNG * w + (tiefe - b) / Math.sin(w); }

/** Zeitpunkte, an denen sich etwas Grundlegendes ändert. Unendlich heißt: nie */
export function zeiten(w: Werte) { const v = w.spreizung * 10, a = w.abtauchen * 10, u = v / 2; return { v, a, u, graben: a > 0 ? w.beginn : Infinity, rueckenAmGraben: a > u ? (a * w.beginn) / (a - u) : Infinity, stoss: a > v ? (a * w.beginn) / (a - v) : Infinity }; }
type Zeiten = ReturnType<typeof zeiten>;
const breiteBei = (z: Zeiten, t: number) => (t >= z.stoss ? 0 : z.v * t - z.a * Math.max(0, t - z.graben));
/** Alter des Meeresbodens im Abstand x von Kontinent A */
export function alterBei(z: Zeiten, x: number, t: number): number { return t > z.rueckenAmGraben || x <= z.u * t ? Math.max(0, t - x / z.u) : (x - z.u * t) / z.u; }

export function ozeanBei(w: Werte, t: number): Ozean {
  const z = zeiten(w), breite = breiteBei(z, t), weg = t > z.rueckenAmGraben, stoss = t >= z.stoss, zu = z.a - z.v, stuecke: Stueck[] = [];
  if (t > z.graben) stuecke.push({ von: weg ? z.a * (t - z.rueckenAmGraben) : 0, bis: z.a * (t - z.graben), alter: (s) => { const e = Math.max(z.graben, Math.min(t, z.rueckenAmGraben, t - s / z.a)); return alterBei(z, breiteBei(z, e), e); } });
  // Ist der Rücken abgetaucht, folgt die Platte von A mit dem Tempo, mit dem sich A und B dann noch nähern. Nach dem Zusammenstoß reißt sie ab und sinkt weiter.
  if (weg && zu > 0) stuecke.push({ von: stoss ? zu * (t - z.stoss) : 0, bis: zu * (t - z.rueckenAmGraben), alter: (s) => { const e = Math.max(z.rueckenAmGraben, Math.min(z.stoss, t - s / zu)); return Math.max(0, e - breiteBei(z, e) / z.u); } });
  const amRand = stoss ? 0 : alterBei(z, breite, t), tempo = weg ? zu : z.a, vorn = stuecke.at(-1), spitze = Math.max(0, ...stuecke.map((s) => lage(s.bis, w.neigung).y));
  const beben = vorn && !stoss ? Math.min(TIEFSTE, lage(Math.min(vorn.bis, (tempo * amRand) / 10), w.neigung).y) : null, s100 = wegBis(VULKANTIEFE, w.neigung);
  const stauchung = stoss ? zu * BREMSE * (t - z.stoss) : 0, guertel = Math.max(GUERTEL, (stauchung * KRUSTE) / (DICKSTE - KRUSTE)), kruste = KRUSTE * (1 + stauchung / guertel);
  const stufe: Stufe = t === 0 ? 'bruch' : stoss ? 'stoss' : weg ? 'rueckenweg' : t > z.graben ? (zu > 0 ? 'schrumpft' : zu === 0 ? 'gleich' : 'graben') : breite < 400 ? 'jung' : 'waechst';
  return { t, stufe, breite, ruecken: weg || stoss ? null : z.u * t, aeltester: stoss ? 0 : Math.max(t, amRand), amRand, stuecke, spitze, beben, vulkane: stuecke.some((s) => s.von <= s100 && s.bis >= s100), neu: z.v * Math.min(t, z.rueckenAmGraben), weg: z.v * Math.min(t, z.rueckenAmGraben) - breite, stauchung, kruste, hebung: (kruste - KRUSTE) * (1 - 2.85 / 3.3), guertel };
}
export function rechneOzean(w: Werte): Ozean[] {
  const z = zeiten(w), v: Ozean[] = [], letzte = Math.min(DAUER, z.stoss + NACH);
  for (let t = 0; t <= letzte; t += SCHRITT) {
    // Taucht der Rücken ab, während sich A und B noch voneinander entfernen, entstünde am Rand von B ein neuer Rücken. So weit reicht das Modell nicht.
    if (t > z.rueckenAmGraben && z.a <= z.v) { v.at(-1)!.ende = 'ruecken'; break; }
    const o = ozeanBei(w, t); if (o.breite > BREITESTE) { v.at(-1)!.ende = 'breite'; break; } v.push(o);
  }
  return v;
}
