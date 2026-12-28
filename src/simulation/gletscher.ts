import type { Werte } from './modell';

/**
 * Talgletscher als Längsschnitt. Eis fließt nach dem Gesetz von Glen in der Flachgletschernäherung, Schnee und Schmelze hängen von der Höhe ab.
 *   ∂H/∂t = ∂/∂x (D · ∂s/∂x) + b      D = 2A/(n+2) · (ρg)ⁿ · H^(n+2) · |∂s/∂x|^(n−1)
 */
export const DX = 100, NX = 260, GIPFEL = 3400, GLEICHGEWICHT = 2900, JAHRE = 300, WARMUNG_BIS = 100;
const GLEN = 2.4e-24, N = 3, RHO_G = 917 * 9.81, SEKUNDEN = 365.25 * 86400, K = ((2 * GLEN) / (N + 2)) * RHO_G ** N * SEKUNDEN;
/** Bilanz je Höhenmeter und größter Zuwachs in m Eis je Jahr */
const BETA = 0.007, B_MAX = 2;
export interface Eis { jahr: number; /** Höhe der Gleichgewichtslinie in m */ linie: number; /** Dicke in m je Stützstelle */ dicke: Float32Array; laenge: number; /** Querschnittsfläche in km² */ flaeche: number; /** Zuwachs minus Schmelze, m Eis je Jahr im Mittel über den Gletscher */ bilanz: number }
export const boden = (i: number, neigung: number) => GIPFEL - i * DX * (neigung / 100);
const zuwachs = (s: number, linie: number) => Math.min(B_MAX, BETA * (s - linie));

/** Rechnet die Dicke um `jahre` weiter und gibt zurück, wie viel Eis netto durch Schnee und Schmelze dazukam (m²). */
export function fliesse(h: Float64Array, neigung: number, linie: (t: number) => number, jahre: number): number {
  const s = new Float64Array(NX), q = new Float64Array(NX + 1); let t = 0, netto = 0;
  while (t < jahre - 1e-9) {
    let dmax = 1; for (let i = 0; i < NX; i++) s[i] = boden(i, neigung) + h[i];
    for (let i = 1; i < NX; i++) { const hm = (h[i] + h[i - 1]) / 2, g = (s[i] - s[i - 1]) / DX, d = K * hm ** (N + 2) * g * g; if (d > dmax) dmax = d; q[i] = -d * g; }
    const dt = Math.min(jahre - t, 0.5, (0.2 * DX * DX) / dmax), e = linie(t);
    for (let i = 0; i < NX; i++) { const alt = h[i], fluss = (dt * (q[i] - q[i + 1])) / DX, neu = Math.max(0, alt + fluss + dt * zuwachs(s[i], e)); netto += (neu - alt - fluss) * DX; h[i] = neu; }
    t += dt;
  }
  return netto;
}
const gleich = new Map<number, Float64Array>();
/** Gletscher im Gleichgewicht mit dem Klima vor der Erwärmung */
export function gleichgewicht(neigung: number): Float64Array {
  let h = gleich.get(neigung); if (h) return h; h = new Float64Array(NX); let alt = -1;
  for (let k = 0; k < 60; k++) { fliesse(h, neigung, () => GLEICHGEWICHT, 50); const v = h.reduce((a, b) => a + b, 0); if (Math.abs(v - alt) < 1e-4 * v) break; alt = v; }
  gleich.set(neigung, h); return h;
}
const messe = (h: Float64Array, neigung: number, jahr: number, linie: number): Eis => { let n = 0, v = 0, b = 0; for (let i = 0; i < NX; i++) if (h[i] > 1) { n++; v += h[i]; b += zuwachs(boden(i, neigung) + h[i], linie); } return { jahr, linie, dicke: Float32Array.from(h), laenge: (n * DX) / 1000, flaeche: (v * DX) / 1e6, bilanz: n ? b / n : 0 }; };
/** Die Erwärmung steigt über hundert Jahre gleichmäßig an und bleibt dann bestehen. */
export const waermeNach = (jahr: number, w: Werte) => w.waerme * Math.min(1, jahr / WARMUNG_BIS);
export function rechneGletscher(w: Werte): Eis[] {
  const h = Float64Array.from(gleichgewicht(w.neigung)), linie = (t: number) => GLEICHGEWICHT + waermeNach(t, w) * w.hub, aus = [messe(h, w.neigung, 0, linie(0))];
  for (let j = 0; j < JAHRE; j += 2) { fliesse(h, w.neigung, (t) => linie(j + t), 2); aus.push(messe(h, w.neigung, j + 2, linie(j + 2))); }
  return aus;
}
