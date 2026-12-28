import type { Werte } from './modell';

/**
 * Magma steigt durch einen runden Schlot auf. Gleichmäßige Strömung eines Gemischs aus Schmelze und Wasserdampf wie in Wilson und Head (1981) und Conflow (USGS OFR 00-209).
 * Alle Größen in SI-Einheiten, Oxide in Gewichtsprozent.
 */
export interface Schmelze { SiO2: number; TiO2: number; Al2O3: number; FeO: number; MnO: number; MgO: number; CaO: number; Na2O: number; K2O: number; P2O5: number }
export interface Vulkan { id: string; name: string; jahr: string; gestein: string; schmelze: Schmelze; /** °C */ temp: number; /** Tiefe der Magmakammer in km */ tiefe: number; /** Dichte der Schmelze */ dichte: number; /** Anteil der Kristalle */ kristalle: number; /** Druck der Kammer über dem Gewicht des Gesteins, in Pa */ ueberdruck: number; vorgabe: Werte; /** was beobachtet oder aus Ablagerungen erschlossen wurde */ echt: string }
const MOL = { SiO2: 60.08, TiO2: 79.87, Al2O3: 101.96, FeO: 71.84, MnO: 70.94, MgO: 40.3, CaO: 56.08, Na2O: 61.98, K2O: 94.2, P2O5: 141.94, H2O: 18.02 };
/** Dekadischer Logarithmus der Zähigkeit in Pa·s nach Giordano, Russell und Dingwell (2008). Wasser in Gewichtsprozent, Temperatur in °C */
export function zaehigkeit(s: Schmelze, wasser: number, temp: number): number {
  const summe = Object.values(s).reduce((a, x) => a + x, 0), n = { H2O: wasser / MOL.H2O } as Record<keyof typeof MOL, number>; for (const [k, v] of Object.entries(s)) n[k as keyof Schmelze] = ((v / summe) * (100 - wasser)) / MOL[k as keyof Schmelze];
  const alle = Object.values(n).reduce((a, x) => a + x, 0), m = (k: keyof typeof MOL) => (n[k] / alle) * 100, si = m('SiO2'), ti = m('TiO2'), al = m('Al2O3'), p = m('P2O5'), ca = m('CaO'), mg = m('MgO'), fm = m('FeO') + m('MnO') + mg, na = m('Na2O'), nk = na + m('K2O'), v = m('H2O');
  const b = 159.6 * (si + ti) - 173.3 * al + 72.1 * (m('FeO') + m('MnO') + p) + 75.7 * mg - 39 * ca - 84.1 * (na + v) + 141.5 * (v + Math.log(1 + v)) - 2.43 * (si + ti) * fm - 0.91 * (si + ti + al + p) * (nk + v) + 17.6 * al * nk;
  const c = 2.75 * si + 15.7 * (ti + al) + 8.3 * fm + 10.2 * ca - 12.3 * nk - 99.5 * Math.log(1 + v) + 0.3 * (al + fm + ca - p) * (nk + v);
  return -4.55 + b / (temp + 273.15 - c);
}
const G = 9.81, LUFT = 101325, GAS = 461.5, FELS = 2700, REIBUNG = 0.0025, /** Schermodul der Schmelze mal 0,01 (Papale 1999): Wird sie schneller gedehnt, zerreißt sie wie ein fester Stoff. */ BRUCH = 1e8;
/** Anteil des Wassers, der bei diesem Druck in der Schmelze gelöst bleibt */
export const loeslich = (p: number) => 4.11e-6 * Math.sqrt(p);
export interface Punkt { /** Tiefe unter dem Krater in m */ tiefe: number; druck: number; tempo: number; /** Raumanteil der Gasblasen */ blasen: number; asche: boolean }
export interface Schlot { /** kg je Sekunde */ masse: number; /** m/s am Krater, bei Überdruck nach dem Entspannen */ tempo: number; /** Tiefe in m, in der die Schmelze zerreißt */ bruch: number | null; profil: Punkt[]; eta: number }
interface Rohr { v: Vulkan; wasser: number; verlust: number; radius: number; druck: number }

/** Verfolgt das Gemisch, in dem Kristalle die Schmelze nach Einstein und Roscoe zäher machen, bei gegebenem Massenstrom je Fläche `q` vom Druck der Kammer bis zum Austritt. Gerechnet wird in Schritten des Drucks, dann bleibt es auch dort stabil, wo er steil abfällt. */
function verfolge(r: Rohr, q: number, eta: (w: number) => number, profil?: Punkt[]) {
  const T = r.v.temp + 273.15, w = r.wasser / 100, fest = r.v.kristalle, brei = (1 - fest / 0.6) ** -2.5, raum = (p: number) => { const n = Math.max(0, w - loeslich(p)) * (1 - fest) * (1 - r.verlust / 100), g = (n * GAS * T) / p, f = (1 - n) / r.v.dichte; return { ges: g + f, blasen: g / (g + f) }; };
  let p = r.druck, a = raum(p), weg = 0, bruch: number | null = null; profil?.push({ tiefe: 0, druck: p, tempo: q * a.ges, blasen: a.blasen, asche: false });
  for (;;) {
    const neu = Math.max(LUFT, p * 0.975), b = raum(neu), dehnt = b.ges - a.ges, kraft = p - neu - q * q * dehnt; if (kraft <= 0) return { weg, p, tempo: q * a.ges, bruch, schall: true };
    const mitte = (a.ges + b.ges) / 2, v = q * mitte, e = eta(Math.min(w, loeslich((p + neu) / 2)) * 100), wand = (REIBUNG * v * v) / mitte / r.radius; let dz = kraft / (G / mitte + wand + (bruch === null ? (8 * e * brei * v) / r.radius ** 2 : 0));
    if (bruch === null && (e * q * dehnt) / dz > BRUCH) { bruch = weg; dz = kraft / (G / mitte + wand); }
    weg += dz; p = neu; a = b; profil?.push({ tiefe: weg, druck: p, tempo: q * a.ges, blasen: a.blasen, asche: bruch !== null }); if (p <= LUFT) return { weg, p, tempo: q * a.ges, bruch, schall: false };
  }
}
/** Sucht den Massenstrom, bei dem das Magma genau am Krater ankommt */
export function schlot(v: Vulkan, w: Werte, ueberdruck: number): Schlot {
  const laenge = v.tiefe * 1000, r: Rohr = { v, wasser: w.wasser, verlust: w.verlust, radius: w.schlot / 2, druck: FELS * G * laenge + LUFT + ueberdruck }, tabelle = Array.from({ length: 81 }, (_, i) => 10 ** zaehigkeit(v.schmelze, i / 10, v.temp)), eta = (x: number) => { const k = Math.min(79.999, x * 10), i = Math.floor(k); return tabelle[i] * (tabelle[i + 1] / tabelle[i]) ** (k - i); };
  let klein = -8, gross = 6; for (let i = 0; i < 46; i++) { const m = (klein + gross) / 2; if (verfolge(r, 10 ** m, eta).weg > laenge) klein = m; else gross = m; }
  const q = 10 ** klein, profil: Punkt[] = [], e = verfolge(r, q, eta, profil);
  return { masse: q * Math.PI * r.radius ** 2, tempo: e.tempo + (e.p - LUFT) / q, bruch: e.bruch === null ? null : Math.max(0, laenge - e.bruch), profil: profil.map((x) => ({ ...x, tiefe: Math.max(0, laenge - x.tiefe) })), eta: eta(Math.min(w.wasser, loeslich(r.druck) * 100)) };
}
export type Art = 'stockt' | 'dom' | 'strom' | 'fontaene' | 'explosiv';
export const SCHRITTE = 100;
export interface Ausbruch { /** Sekunden seit Beginn */ t: number; /** geförderte Menge in m³ dichter Schmelze */ menge: number; /** Überdruck, der in der Kammer noch da ist, 0 bis 1 */ rest: number; schlot: Schlot; /** m³ je Sekunde */ rate: number; /** Höhe der Aschesäule oder Fontäne in m */ hoehe: number; art: Art }
/** Höhe einer Aschesäule in Metern aus dem Massenstrom: M = 140 · H^4,14 (Mastin 2014) */
export const saeule = (masse: number) => 1000 * (masse / 140) ** (1 / 4.14);
/** Vulkanexplosivitätsindex aus dem Volumen der lockeren Asche in m³ */
export const vei = (m3: number) => (m3 < 1e4 ? 0 : m3 < 1e6 ? 1 : Math.min(8, Math.floor(Math.log10(m3) + 1e-9) - 4));
/** Frische Asche und Bims sind locker gelagert, rund 500 kg je Kubikmeter */
export const LOCKER = 500;
/** Der Überdruck sinkt im Gleichschritt mit der geförderten Menge, wie in einer elastischen Kammer. Ist er aufgebraucht, endet der Ausbruch. */
export function rechneAusbruch(w: Werte, v: Vulkan): Ausbruch[] {
  const ganz = 10 ** w.menge * 1e9, teil = ganz / SCHRITTE, l: Ausbruch[] = []; let t = 0;
  // Der Schlot wird an elf Stellen gelöst, dazwischen gilt die nächstgelegene. Die Unterschiede sind kleiner als ein Bildpunkt.
  const loesungen = Array.from({ length: 11 }, (_, k) => schlot(v, w, v.ueberdruck * (1 - k / 10)));
  for (let i = 0; i <= SCHRITTE; i++) {
    const s = loesungen[Math.round(i / 10)], x = i / 10, k = Math.min(9, Math.floor(x)), masse = loesungen[k].masse ** (1 - (x - k)) * loesungen[k + 1].masse ** (x - k), rate = masse / v.dichte; if (i) t += teil / Math.sqrt(rate * l[i - 1].rate);
    const oben = 10 ** zaehigkeit(v.schmelze, Math.min(w.wasser, loeslich(LUFT) * 100), v.temp), art: Art = s.bruch !== null ? 'explosiv' : rate < 0.01 ? 'stockt' : oben > 1e6 ? 'dom' : s.tempo > 10 ? 'fontaene' : 'strom';
    l.push({ t, menge: teil * i, rest: 1 - i / SCHRITTE, schlot: { ...s, masse }, rate, art, hoehe: art === 'explosiv' ? saeule(masse) : art === 'fontaene' ? s.tempo ** 2 / (2 * G) : 0 });
  }
  return l;
}
/** Glasanalysen: Kilauea USGS-Datensatz 10.5066/P9LVY7GV (Mittel aus 362 Messungen an Spalte 8), Mount St. Helens Blundy u. a. 2008, Pinatubo Fournelle u. a. 1996, Laacher See Krüger und van den Bogaard 2021 */
export const VULKANE: Vulkan[] = [
  { id: 'kilauea', name: 'Kilauea, Hawaii', jahr: '2018', gestein: 'Basalt', temp: 1145, tiefe: 3, dichte: 2650, kristalle: 0.05, ueberdruck: 1.5e6, vorgabe: { wasser: 0.3, verlust: 0, schlot: 6, menge: 0 }, schmelze: { SiO2: 51.22, TiO2: 3.03, Al2O3: 13.1, FeO: 11.89, MnO: 0.17, MgO: 5.96, CaO: 9.99, Na2O: 2.58, K2O: 0.57, P2O5: 0.3 }, echt: 'rund 1 km³ Lava in gut drei Monaten, 100 bis über 200 m³ in der Sekunde, Fontäne bis 80 m hoch' },
  { id: 'helens', name: 'Mount St. Helens, USA', jahr: '1980', gestein: 'Dazit', temp: 872, tiefe: 7.2, dichte: 2400, kristalle: 0.35, ueberdruck: 5e6, vorgabe: { wasser: 4.6, verlust: 0, schlot: 58, menge: -0.6 }, schmelze: { SiO2: 70.58, TiO2: 0.34, Al2O3: 12.61, FeO: 1.75, MnO: 0.01, MgO: 0.51, CaO: 2.54, Na2O: 5.57, K2O: 1.97, P2O5: 0.09 }, echt: 'rund 19.000 Tonnen in der Sekunde, 200 bis 330 m/s, Asche bis 24 km hoch, neun Stunden lang' },
  { id: 'pinatubo', name: 'Pinatubo, Philippinen', jahr: '1991', gestein: 'Dazit', temp: 780, tiefe: 9, dichte: 2400, kristalle: 0.35, ueberdruck: 5e6, vorgabe: { wasser: 6.4, verlust: 0, schlot: 194, menge: 0.7 }, schmelze: { SiO2: 78.55, TiO2: 0, Al2O3: 12.99, FeO: 0.64, MnO: 0.02, MgO: 0.2, CaO: 1.08, Na2O: 3.57, K2O: 2.6, P2O5: 0 }, echt: 'rund 5 km³ Magma in neun Stunden, Asche 35 bis 40 km hoch' },
  { id: 'laach', name: 'Laacher See, Eifel', jahr: 'vor 13.000 Jahren', gestein: 'Phonolith', temp: 755, tiefe: 5, dichte: 2450, kristalle: 0.05, ueberdruck: 5e6, vorgabe: { wasser: 4.5, verlust: 0, schlot: 126, menge: 0.7 }, schmelze: { SiO2: 60.22, TiO2: 0.51, Al2O3: 20.47, FeO: 2.2, MnO: 0.17, MgO: 0.24, CaO: 1.88, Na2O: 6.82, K2O: 7.45, P2O5: 0 }, echt: 'rund 5 km³ Magma, 300.000 bis 400.000 Tonnen in der Sekunde, 300 bis 350 m/s' },
];
