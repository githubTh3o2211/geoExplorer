import type { Werte } from './modell';

/**
 * Anstieg des Meeresspiegels aus fünf Beiträgen, in Metern gegenüber dem Mittel von 1995 bis 2014. Ein Jahr je Schritt.
 * Ausdehnung: Energie im Meer mal 0,113 m je 10²⁴ J (Weltklimabericht 2021, Kapitel 9). Das Meer hat zwei Schichten wie beim Treibhauseffekt.
 * Gletscher: dS/dt = β · (T − T₀) · (1 − S/V)^n nach Wigley und Raper (2005), Werte aus BRICK 0.2 (Wong u. a. 2017).
 * Grönland: Rate wächst gerade mit der Erwärmung, angepasst an die Mittelwerte des Weltklimaberichts für 2100. Antarktis: Beitrag bis 2100 als Annahme.
 */
export const START = 2020, ENDE = 2200, BASIS = 2005, C_OBEN = 8, C_TIEF = 100, GAMMA = 0.7;
/** 1 W · Jahr / m² über die ganze Erdoberfläche, in 10²⁴ J */
const YJ = (5.1e14 * 365.25 * 86400) / 1e24;
export const JE_YJ = 0.113;
const GLETSCHER = { beta: 0.00082, t0: -0.15, v: 0.4, n: 0.78 }, GROENLAND = { je: 0.00067, ab: 0.65 }, ANTARKTIS_HEUTE = 0.0003, LANDWASSER = 0.0003;
/** Erwärmung gegenüber 1850 bis 1900, geglättet: Weltklimabericht 2021, dazu die Messreihe der Klimaseite für die letzten Jahre */
const BISHER: [jahr: number, grad: number][] = [[1850, 0], [1900, 0], [1940, 0.25], [1975, 0.3], [2005, 0.85], [2015, 1.09], [2025, 1.35]];
const zwischen = (p: [number, number][], j: number) => { const k = p.findIndex((x) => x[0] >= j); if (k < 0) return p.at(-1)![1]; if (k === 0) return p[0][1]; const [a, u] = p[k - 1], [b, v] = p[k]; return u + ((v - u) * (j - a)) / (b - a); };
export const HEUTE = BISHER.at(-1)!;
/** Temperaturverlauf aus Stützpunkten nach heute */
export const pfad = (danach: [number, number][]) => (j: number) => zwischen([...BISHER, ...danach], j);
export interface Anstieg { jahr: number; temp: number; ausdehnung: number; gletscher: number; groenland: number; antarktis: number; landwasser: number; summe: number; /** Bewegung des Landes, positiv nach oben */ land: number; /** Anstieg an der Küste */ vorOrt: number }
export function rechneAnstieg(temp: (jahr: number) => number, antarktis2100: number, landMm = 0, ende = ENDE): Anstieg[] {
  let tief = 0, eis = 0, gron = 0; const roh: { j: number; a: number; g: number; n: number }[] = [];
  for (let j = 1850; j <= ende; j++) {
    roh.push({ j, a: (C_OBEN * temp(j) + C_TIEF * tief) * YJ * JE_YJ, g: eis, n: gron });
    const t = temp(j + 0.5); for (let k = 0; k < 10; k++) tief += (0.1 * GAMMA * (temp(j + (k + 0.5) / 10) - tief)) / C_TIEF;
    if (j >= 1900) eis += GLETSCHER.beta * Math.max(0, t - GLETSCHER.t0) * Math.max(0, 1 - eis / GLETSCHER.v) ** GLETSCHER.n;
    gron += GROENLAND.je * Math.max(0, t - GROENLAND.ab);
  }
  const null0 = roh[BASIS - 1850], a2 = (antarktis2100 - ANTARKTIS_HEUTE * 95) / 95 ** 2;
  return roh.filter((r) => r.j >= 1900).map((r) => {
    const s = r.j - BASIS, bis = Math.min(s, 95), antarktis = ANTARKTIS_HEUTE * s + (s > 0 ? a2 * bis * bis + 2 * a2 * 95 * (s - bis) : 0), b = { ausdehnung: r.a - null0.a, gletscher: r.g - null0.g, groenland: r.n - null0.n, antarktis, landwasser: LANDWASSER * s };
    const summe = b.ausdehnung + b.gletscher + b.groenland + b.antarktis + b.landwasser, land = (landMm * (r.j - START)) / 1000; return { jahr: r.j, temp: temp(r.j), ...b, summe, land, vorOrt: summe - land };
  });
}
export const temperatur = (w: Werte) => pfad([[w.jahr, w.ziel]]);
export const rechneMeeresspiegel = (w: Werte): Anstieg[] => rechneAnstieg(temperatur(w), w.antarktis / 100, w.land).filter((z) => z.jahr >= START && (z.jahr - START) % 2 === 0);
