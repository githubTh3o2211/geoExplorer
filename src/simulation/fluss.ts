import type { Werte } from './modell';

/**
 * Längsprofil eines Flusses aus dem Gebirge durch das Vorland. Abtragung nach dem Stromkraftgesetz, dazu Ablagerung der Fracht:
 *   ∂z/∂t = U − K · √A · S + G · Q / A      A = 6,69 · x^(5/3)      Q = ∫ (U − ∂z/∂t) dA
 * Gleichung mit Ablagerung nach Davy und Lague (2009) und Yuan u. a. (2019), gelöst wie dort: Gefälle implizit, Fracht durch Wiederholen.
 * Der Beiwert 6,69 ist das Gesetz von Hack, L = 1,4 · A^0,6 in Meilen, umgerechnet in Meter.
 */
export const DX = 200, NX = 596, X0 = 1000, FRONT = 60_000, RIEGEL = [28_000, 34_000] as const, JAHRE = 5e6, TAKT = 25_000, HEBUNG_VORHER = 0.1, G = 1;
const DT = 5000, K_MITTEL = 4e-6;
export const ort = (i: number) => X0 + i * DX;
/** Einzugsgebiet in m² */
export const gebiet = (x: number) => 6.69 * x ** (5 / 3);
const A = Float64Array.from({ length: NX }, (_, i) => gebiet(ort(i))), DA = A.map((a, i) => (i ? a - A[i - 1] : a));
/** letzte Stützstelle im Gebirge */
export const RAND = (FRONT - X0) / DX;
/** Abtragbarkeit K in 1/Jahr. Jede Stufe weicher verdoppelt sie. */
export const abtragbarkeit = (i: number, w: Werte) => (K_MITTEL * 2 ** (w.gestein - 3)) / (ort(i) >= RIEGEL[0] && ort(i) <= RIEGEL[1] ? w.riegel : 1);
const hebung = (i: number, mm: number) => (i <= RAND ? mm / 1000 : 0);

export interface Fluss { jahr: number; /** Höhe des Flussbetts in m */ hoehe: Float32Array; /** Höhe des Felses darunter in m */ fels: Float32Array; /** Abtragung im Mittel über das Gebirge, mm im Jahr */ abtragung: number; /** Fracht an der Mündung in m³ im Jahr */ fracht: number; /** größte Mächtigkeit der Ablagerungen in m */ schotter: number }

/** Profil im Gleichgewicht: Überall wird genau so viel abgetragen, wie sich hebt. Geschlossene Lösung der Gleichung oben mit ∂z/∂t = 0. */
export function gleichgewicht(mm: number, w: Werte): Float64Array {
  const z = new Float64Array(NX), s = new Float64Array(NX); let q = 0;
  for (let i = 0; i < NX; i++) { s[i] = (hebung(i, mm) + (G * q) / A[i]) / (abtragbarkeit(i, w) * Math.sqrt(A[i])); q += hebung(i, mm) * DA[i]; }
  for (let i = NX - 2; i >= 0; i--) z[i] = z[i + 1] + s[i] * DX;
  return z;
}
/** Ein Zeitschritt. Gibt die Fracht in m³ im Jahr zurück, die jede Stützstelle von oben erreicht, zuletzt die an der Mündung. */
export function schritt(z: Float64Array, u: Float64Array, f: Float64Array, dt: number) {
  const alt = Float64Array.from(z), q = new Float64Array(NX + 1);
  for (let k = 0; k < 60; k++) {
    let rest = 0; for (let i = 0; i < NX; i++) q[i + 1] = q[i] + (u[i] - (z[i] - alt[i]) / dt) * DA[i];
    for (let i = NX - 2; i >= 0; i--) { const neu = (alt[i] + dt * (u[i] + (G * q[i]) / A[i]) + f[i] * dt * z[i + 1]) / (1 + f[i] * dt); rest = Math.max(rest, Math.abs(neu - z[i])); z[i] = neu; }
    if (rest < 1e-3) break;
  }
  for (let i = 0; i < NX; i++) q[i + 1] = q[i] + (u[i] - (z[i] - alt[i]) / dt) * DA[i];
  return q;
}
export function rechneFluss(w: Werte): Fluss[] {
  const z = gleichgewicht(HEBUNG_VORHER, w), fels = Float64Array.from(z), u = Float64Array.from({ length: NX }, (_, i) => hebung(i, w.hebung)), f = Float64Array.from({ length: NX }, (_, i) => (abtragbarkeit(i, w) * Math.sqrt(A[i])) / DX);
  const vorher = HEBUNG_VORHER / 1000 * A[RAND], halte = (jahr: number, rand: number, ende: number): Fluss => { let m = 0; for (let i = 0; i < NX; i++) m = Math.max(m, z[i] - fels[i]); return { jahr, hoehe: Float32Array.from(z), fels: Float32Array.from(fels), abtragung: (rand / A[RAND]) * 1000, fracht: ende, schotter: m }; };
  const aus = [halte(0, vorher, vorher)];
  z[NX - 1] -= w.basis; fels[NX - 1] = z[NX - 1];
  for (let j = TAKT; j <= JAHRE; j += TAKT) { let q = new Float64Array(NX + 1); for (let t = 0; t < TAKT; t += DT) { q = schritt(z, u, f, DT); for (let i = 0; i < NX; i++) fels[i] = Math.min(fels[i] + u[i] * DT, z[i]); } aus.push(halte(j, q[RAND + 1], q[NX - 1])); }
  return aus;
}
