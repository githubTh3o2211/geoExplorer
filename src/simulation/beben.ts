import { ERDRADIUS, zustand } from '../erde/prem';

export type Welle = 'p' | 's';
/** Weg eines Wellenstrahls: Zeit in s, Winkel vom Bebenherd in rad, Abstand vom Erdmittelpunkt in km */
export interface Strahl { t: number[]; w: number[]; r: number[]; /** kommt an der Oberfläche an */ an: boolean; /** tiefste erreichte Schicht, dazu ob er an einer Grenze zurückgeworfen wurde */ zweig: string }
export interface Wellenbild { p: Strahl[]; s: Strahl[] }

/** Schalen, in denen die Geschwindigkeit als v = a · r^b verläuft. Dafür gibt es eine exakte Lösung für Weg und Laufzeit. */
interface Schale { oben: number; unten: number; eo: number; eu: number; k: number; zone: number }
const GRENZEN = [6371, 6356, 6346.6, 6151, 5971, 5771, 5701, 5600, 3630, 3480, 1221.5, 0], EPS = 1e-6;
/** Die 3 km Wasser von PREM sind weggelassen und durch Kruste ersetzt, denn Messgeräte stehen meist an Land. */
const tempo = (r: number, w: Welle) => { const z = zustand(ERDRADIUS - Math.min(r, 6367.9)); return w === 'p' ? z.vp : z.vs; };
const zone = (r: number) => (r > 3480 ? 0 : r > 1221.5 ? 1 : 2);
const schalen = (w: Welle, herd: number) => {
  const kanten = new Set<number>([herd]); for (let i = 1; i < GRENZEN.length; i++) { const [o, u] = [GRENZEN[i - 1], GRENZEN[i]], n = Math.max(1, Math.ceil((o - u) / 40)); for (let k = 0; k <= n; k++) kanten.add(o - ((o - u) * k) / n); }
  const l = [...kanten].sort((a, b) => b - a), aus: Schale[] = [];
  for (let i = 1; i < l.length; i++) { const oben = l[i - 1], unten = Math.max(l[i], 1), vo = tempo(oben - EPS, w), vu = tempo(unten + EPS, w); if (!(vo > 0 && vu > 0)) { aus.push({ oben, unten, eo: 0, eu: 0, k: 0, zone: zone((oben + unten) / 2) }); continue; } aus.push({ oben, unten, eo: oben / vo, eu: unten / vu, k: Math.log(oben / unten) / Math.log(oben / vo / (unten / vu)), zone: zone((oben + unten) / 2) }); }
  return aus;
};
const wurzel = (e: number, p: number) => Math.sqrt(Math.max(0, e * e - p * p)), bogen = (e: number, p: number) => Math.acos(Math.min(1, p / e));

/** Verfolgt einen Strahl mit dem Strahlparameter p = r · sin(i) / v, der nach dem Brechungsgesetz auf dem ganzen Weg gleich bleibt. */
function verfolge(l: Schale[], start: number, p: number, abwaerts: boolean): Strahl {
  const t = [0], w = [0], r = [l[start]?.oben ?? ERDRADIUS]; let zeit = 0, winkel = 0, tief = 0, geworfen = false;
  const gehe = (dt: number, dw: number, rr: number) => { zeit += dt; winkel += dw; t.push(zeit); w.push(winkel); r.push(rr); };
  // In einer Schale gilt mit η = r / v: Winkel = k · arccos(p / η), Zeit = k · √(η² − p²), jeweils als Differenz der Ränder.
  const quer = (s: Schale) => [s.k * (wurzel(s.eo, p) - wurzel(s.eu, p)), s.k * (bogen(s.eo, p) - bogen(s.eu, p))];
  let i = start;
  if (abwaerts) {
    for (; i < l.length; i++) {
      const s = l[i]; if (s.eo === 0) return { t, w, r, an: false, zweig: 'endet' };
      if (s.eo <= p) { geworfen = true; break; }
      tief = Math.max(tief, s.zone);
      if (s.eu < p) { const dt = s.k * wurzel(s.eo, p), dw = s.k * bogen(s.eo, p), um = s.oben * (p / s.eo) ** s.k, n = 4; // Umkehr innerhalb der Schale, mit Zwischenpunkten für das Bild
        for (let j = 1; j <= 2 * n; j++) { const f = j <= n ? 1 - j / n : j / n - 1, e = p + (s.eo - p) * f * f, a = j <= n ? 1 : -1, zt = dt - a * s.k * wurzel(e, p), zw = dw - a * s.k * bogen(e, p); t.push(zeit + zt); w.push(winkel + zw); r.push(Math.max(um, s.oben * (e / s.eo) ** s.k)); }
        zeit += 2 * dt; winkel += 2 * dw; break; }
      if (i === l.length - 1) { const [dt, dw] = quer(s); gehe(dt, dw + (Math.PI - 2 * (winkel + dw)) / 2, 0); gehe(dt, winkel, s.oben); winkel = Math.PI - (w[w.length - 3] ?? 0); w[w.length - 1] = winkel; break; }
      const [dt, dw] = quer(s); gehe(dt, dw, s.unten);
    }
    i--;
  } else i = start - 1;
  for (; i >= 0; i--) { const s = l[i]; if (s.eu < p || s.eo < p) return { t, w, r, an: false, zweig: 'gefangen' }; const [dt, dw] = quer(s); gehe(dt, dw, s.oben); }
  return { t, w, r, an: true, zweig: `${tief}${geworfen ? 'g' : ''}${abwaerts ? '' : 'auf'}` };
}
/** Startwinkel gegen die Senkrechte in Grad. Steile Strahlen liegen dichter, weil ein kleiner Winkel im Kern viel ausmacht. */
const WINKEL = [...Array.from({ length: 600 }, (_, i) => 0.025 + i * 0.05), ...Array.from({ length: 480 }, (_, i) => 30.0625 + i * 0.125), ...Array.from({ length: 180 }, (_, i) => 90.25 + i * 0.5)];
/** Strahlen in alle Richtungen von einem Herd in `tiefe` km */
export function strahlen(tiefe: number, art: Welle): Strahl[] {
  const herd = ERDRADIUS - tiefe, l = schalen(art, herd), start = l.findIndex((s) => s.oben <= herd + EPS), e = l[start].eo, aus: Strahl[] = [];
  for (const grad of WINKEL) { const winkel = (grad * Math.PI) / 180, auf = winkel > Math.PI / 2; if (auf && tiefe < 0.5) break; aus.push(verfolge(l, start, e * Math.sin(winkel), !auf)); }
  return aus;
}
export const wellenbild = (tiefe: number): Wellenbild => ({ p: strahlen(tiefe, 'p'), s: strahlen(tiefe, 's') });

/** Früheste Ankunft in s an einer Station in `grad` Entfernung, null im Schatten. Zwischen zwei Strahlen wird nur auf demselben Zweig gemittelt. */
export function ankunft(l: Strahl[], grad: number): { zeit: number; zweig: string } | null {
  const ziel = (grad * Math.PI) / 180; let best: { zeit: number; zweig: string } | null = null;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i]; if (!a.an || !b.an || a.zweig !== b.zweig) continue; const wa = a.w.at(-1)!, wb = b.w.at(-1)!; if (Math.abs(wa - wb) > 0.25 || (wa - ziel) * (wb - ziel) > 0) continue;
    const f = wa === wb ? 0 : (ziel - wa) / (wb - wa), zeit = a.t.at(-1)! + f * (b.t.at(-1)! - a.t.at(-1)!); if (!best || zeit < best.zeit) best = { zeit, zweig: a.zweig };
  }
  return best;
}
/** Ort eines Strahls zur Zeit t, null vor dem Start und nach der Ankunft */
export function stelle(s: Strahl, t: number): [winkel: number, radius: number] | null {
  if (t > s.t.at(-1)!) return null; let a = 0, b = s.t.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s.t[m] <= t) a = m; else b = m; }
  const f = s.t[b] === s.t[a] ? 0 : (t - s.t[a]) / (s.t[b] - s.t[a]); return [s.w[a] + f * (s.w[b] - s.w[a]), s.r[a] + f * (s.r[b] - s.r[a])];
}
