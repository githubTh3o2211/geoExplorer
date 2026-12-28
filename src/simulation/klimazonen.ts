import type { Werte } from './modell';

/**
 * Energiebilanz der Erde für 36 Breitenbänder von je 5°, getrennt nach Land und Meer, über den Jahreslauf.
 * Aufbau und Größen nach North, Cahalan und Coakley (1981) und Wagner und Eisenman (2015). Leistung in W/m², Wärmespeicher in W·Jahr/(m²·K), Zeit in Jahren ab dem 1. Januar.
 */
export const BAENDER = 36, TAGE = 73, SOLAR = 1361;
export const breite = (b: number) => -87.5 + 5 * b;
const RAD = Math.PI / 180, DT = 1 / TAGE;
/** Landanteil und mittlere Höhe des Lands in m je Band, von Süden nach Norden, aus dem Relief der Anwendung (ETOPO 2022) */
export const LAND = [1, 0.867, 0.757, 0.54, 0.19, 0.003, 0.001, 0.014, 0.025, 0.037, 0.066, 0.159, 0.217, 0.246, 0.237, 0.204, 0.231, 0.241, 0.213, 0.242, 0.235, 0.292, 0.35, 0.403, 0.424, 0.434, 0.487, 0.561, 0.593, 0.546, 0.701, 0.718, 0.349, 0.236, 0.116, 0];
export const HOEHE = [2698, 2193, 2392, 2242, 1526, 566, 218, 294, 528, 597, 395, 443, 634, 683, 763, 787, 535, 413, 468, 518, 467, 490, 544, 807, 1409, 1355, 845, 599, 484, 392, 439, 442, 670, 1134, 773, 0];
const EXZENTRIZITAET = 0.0167, PERIHEL = 283 * RAD, FRUEHLING = 79 / 365;

/** Länge der Erde auf ihrer Bahn, gerechnet ab dem Frühlingspunkt, und Quadrat von mittlerem durch wirklichen Abstand zur Sonne */
function bahn(t: number) {
  const e = EXZENTRIZITAET, m = (l: number) => l - PERIHEL - 2 * e * Math.sin(l - PERIHEL), mittel = m(0) + 2 * Math.PI * (t - FRUEHLING), laenge = mittel + PERIHEL + 2 * e * Math.sin(mittel);
  return { laenge, nah: ((1 + e * Math.cos(laenge - PERIHEL)) / (1 - e * e)) ** 2 };
}
/** Breite in Grad, über der die Sonne mittags im Zenit steht */
export const zenit = (t: number, neigung: number) => Math.asin(Math.sin(neigung * RAD) * Math.sin(bahn(t).laenge)) / RAD;
/** Mittlere Einstrahlung eines Tags am Oberrand der Lufthülle */
export function einstrahlung(lat: number, t: number, neigung: number, solar = SOLAR): number {
  const f = lat * RAD, d = zenit(t, neigung) * RAD, h = Math.acos(Math.max(-1, Math.min(1, -Math.tan(f) * Math.tan(d))));
  return Math.max(0, (solar / Math.PI) * bahn(t).nah * (h * Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.sin(h)));
}
export const PPM = 360, GEFRIER = -1.8;
/** Abstrahlung = A + B · T, bei 360 ppm Kohlendioxid. Alle Werte bis auf NU stehen so bei Wagner und Eisenman, LUFT und BODEN sind die Wärmespeicher der Luftsäule und von 2 m Wasser. NU, der Austausch zwischen Oberfläche und Luft, ist an die gemessenen Temperaturen angepasst. */
export const P = { A: 193, B: 2.1, D: 0.6, NU: 15, LUFT: 0.32, BODEN: 0.27, MEER: 9.8, FREI: 0.7, SCHRAEG: 0.1, EIS: 0.4 };
const EISLEITUNG = 2, SCHMELZ = 9.5, HOEHENSTUFE = 0.0065;
export interface Monat { monat: number; zenit: number; /** je Band */ sonne: number[]; land: number[]; meer: number[]; /** Dicke des Meereises in m */ eis: number[]; schnee: boolean[] }
export type Zone = 'A' | 'C' | 'D' | 'E';
/** Klimagruppe nach Köppen aus zwölf Monatsmitteln, mit denselben Grenzen wie in src/klima/koeppen.ts. Die Trockengruppe B fehlt, weil das Modell keinen Regen kennt. */
export const zone = (t: number[]): Zone => { const k = Math.min(...t); return Math.max(...t) <= 10 ? 'E' : k >= 18 ? 'A' : k > 0 ? 'C' : 'D'; };
/** Gemessenes Jahresmittel je Band, Land und Meer zusammen, 1981 bis 2010 (CHELSA V2.1) */
export const GEMESSEN: (number | null)[] = [-43, -36.2, -33.5, -23.7, -11.1, -2.9, 1.2, 4.3, 7.6, 11.3, 14.9, 17.7, 20.2, 22.3, 23.7, 24.7, 25.5, 25.7, 26, 26.3, 26.5, 25.7, 24.2, 21.5, 17.2, 13.7, 10.5, 6.6, 3.6, 1.2, -3.2, -7.5, -10.4, -13.1, -14.1, null];

export function rechneKlima(w: Werte): { monate: Monat[]; jahre: number; /** Einstrahlung minus Abstrahlung im letzten Jahr */ ueberschuss: number; /** Wärme, die Land, Meer und Luft im letzten Jahr aufgenommen haben */ gespeichert: number } {
  const N = BAENDER, x = Array.from({ length: N }, (_, b) => Math.sin(breite(b) * RAD)), rand = Array.from({ length: N + 1 }, (_, b) => Math.sin((-90 + 5 * b) * RAD)), gewicht = x.map((_, b) => rand[b + 1] - rand[b]);
  const q = Array.from({ length: TAGE }, (_, k) => x.map((_, b) => einstrahlung(breite(b), (k + 0.5) * DT, w.neigung, (SOLAR * w.sonne) / 100))), a = P.A - 5.35 * Math.log(w.co2 / PPM), d = (P.D * w.transport) / 100;
  // Wärmestrom über jeden Bandrand je Grad Unterschied, dazu die Zerlegung des tridiagonalen Systems für die Luft
  const k = rand.map((r, i) => (i === 0 || i === N ? 0 : (d * (1 - r * r)) / (x[i] - x[i - 1]))), unten = x.map((_, b) => (-DT * k[b]) / gewicht[b] / P.LUFT), oben = x.map((_, b) => (-DT * k[b + 1]) / gewicht[b] / P.LUFT), c = Array(N).fill(0) as number[], teiler = Array(N).fill(0) as number[];
  for (let b = 0; b < N; b++) { teiler[b] = 1 - unten[b] - oben[b] - (b ? unten[b] * c[b - 1] : 0); c[b] = oben[b] / teiler[b]; }
  // Beginn: warm. Meer als Wärmeinhalt gegenüber dem Gefrierpunkt, negativ heißt Eis.
  let luft = x.map((s) => 28 - 45 * s * s), land = [...luft], wasser = luft.map((t) => Math.max(0.1, t - GEFRIER) * P.MEER), tMeer = [...luft], alt: number[] = [], jahre = 0, ueberschuss = 0, monate: Monat[] = [];
  const frei = x.map((s) => P.FREI - P.SCHRAEG * s * s);
  const inhalt = () => LAND.reduce((s, f, b) => s + gewicht[b] * 0.5 * (f * P.BODEN * land[b] + (1 - f) * wasser[b] + P.LUFT * luft[b]), 0); let gespeichert = 0;
  for (; jahre < 200; jahre++) {
    const vorher = inhalt();
    const summe = Array.from({ length: 12 }, (_, m): Monat & { n: number } => ({ monat: m, n: 0, zenit: zenit((m + 0.5) / 12, w.neigung), sonne: Array(N).fill(0), land: Array(N).fill(0), meer: Array(N).fill(0), eis: Array(N).fill(0), schnee: Array(N).fill(false) })); ueberschuss = 0;
    for (let s = 0; s < TAGE; s++) {
      const z = summe[Math.min(11, Math.floor(((s + 0.5) / TAGE) * 12))]; z.n++;
      const neu = luft.map((t, b) => {
        const kalt = HOEHENSTUFE * HOEHE[b], boden = land[b] - kalt, weiss = Math.min(1, Math.max(0, -boden / 10)), qb = q[s][b], anL = frei[b] + (P.EIS - frei[b]) * weiss;
        // Land: Gerechnet wird mit der auf Meereshöhe umgerechneten Temperatur, abgestrahlt wird mit der wirklichen.
        const l = (land[b] + (DT / P.BODEN) * (qb * anL - a + P.B * kalt + P.NU * t)) / (1 + (DT / P.BODEN) * (P.B + P.NU));
        let m: number; const eis = wasser[b] < 0, dicke = -wasser[b] / SCHMELZ, anM = eis ? P.EIS : frei[b], rein = qb * anM - a + P.NU * t;
        if (!eis) { m = GEFRIER + wasser[b] / P.MEER; m = (m + (DT / P.MEER) * rein) / (1 + (DT / P.MEER) * (P.B + P.NU)); }
        else { const leit = EISLEITUNG / Math.max(0.05, dicke); m = Math.min(GEFRIER, (rein + leit * GEFRIER) / (P.B + P.NU + leit)); }
        const f = LAND[b], raus = f * (a + P.B * (l - kalt)) + (1 - f) * (a + P.B * m); ueberschuss += gewicht[b] * 0.5 * DT * (qb * (f * anL + (1 - f) * anM) - raus);
        wasser[b] += DT * (rein - (P.B + P.NU) * m); land[b] = l; tMeer[b] = m;
        z.sonne[b] += qb; z.land[b] += l - kalt; z.meer[b] += m; z.eis[b] += Math.max(0, -wasser[b] / SCHMELZ); if (weiss > 0.5) z.schnee[b] = true;
        return t + (DT / P.LUFT) * P.NU * (f * l + (1 - f) * m - t);
      });
      for (let b = 0; b < N; b++) neu[b] = (neu[b] - (b ? unten[b] * neu[b - 1] : 0)) / teiler[b]; for (let b = N - 2; b >= 0; b--) neu[b] -= c[b] * neu[b + 1]; luft = neu;
    }
    monate = summe.map(({ n, ...z }) => ({ ...z, sonne: z.sonne.map((v) => v / n), land: z.land.map((v) => v / n), meer: z.meer.map((v) => v / n), eis: z.eis.map((v) => v / n) }));
    gespeichert = inhalt() - vorher; const stand = [...land, ...tMeer]; if (alt.length && Math.max(...stand.map((v, i) => Math.abs(v - alt[i]))) < 0.005 && Math.abs(ueberschuss) < 0.03) break; alt = stand;
  }
  return { monate, jahre, ueberschuss, gespeichert };
}
export const mittelErde = (l: number[]) => { let s = 0, g = 0; l.forEach((v, b) => { const w = Math.cos(breite(b) * RAD); s += v * w; g += w; }); return s / g; };
/** Jahresmittel je Band, Land und Meer nach ihrer Fläche */
export const jahresmittel = (v: Monat[]) => LAND.map((f, b) => v.reduce((s, m) => s + f * m.land[b] + (1 - f) * m.meer[b], 0) / v.length);
