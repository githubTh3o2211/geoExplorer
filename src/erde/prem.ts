/**
 * Aufbau der Erde nach PREM (Dziewonski und Anderson 1981). Dichte in g/cm³ und Wellengeschwindigkeiten in km/s als Polynome in x = r / 6371 km.
 * Zwischen 80 und 220 km Tiefe beschreibt das Modell richtungsabhängige Geschwindigkeiten. Hier steht die gleichwertige Fassung ohne Richtung.
 */
export const ERDRADIUS = 6371, G = 6.6743e-11;
type P = readonly number[];
interface Lage { bis: number; rho: P; vp: P; vs: P }
const LAGEN: Lage[] = [
  { bis: 1221.5, rho: [13.0885, 0, -8.8381], vp: [11.2622, 0, -6.364], vs: [3.6678, 0, -4.4475] },
  { bis: 3480, rho: [12.5815, -1.2638, -3.6426, -5.5281], vp: [11.0487, -4.0362, 4.8023, -13.5732], vs: [0] },
  { bis: 3630, rho: [7.9565, -6.4761, 5.5283, -3.0807], vp: [15.3891, -5.3181, 5.5242, -2.5514], vs: [6.9254, 1.4672, -2.0834, 0.9783] },
  { bis: 5600, rho: [7.9565, -6.4761, 5.5283, -3.0807], vp: [24.952, -40.4673, 51.4832, -26.6419], vs: [11.1671, -13.7818, 17.4575, -9.2777] },
  { bis: 5701, rho: [7.9565, -6.4761, 5.5283, -3.0807], vp: [29.2766, -23.6027, 5.5242, -2.5514], vs: [22.3459, -17.2473, -2.0834, 0.9783] },
  { bis: 5771, rho: [5.3197, -1.4836], vp: [19.0957, -9.8672], vs: [9.9839, -4.9324] },
  { bis: 5971, rho: [11.2494, -8.0298], vp: [39.7027, -32.6166], vs: [22.3512, -18.5856] },
  { bis: 6151, rho: [7.1089, -3.8045], vp: [20.3926, -12.2569], vs: [8.9496, -4.4597] },
  { bis: 6346.6, rho: [2.691, 0.6924], vp: [4.1875, 3.9382], vs: [2.1519, 2.3481] },
  { bis: 6356, rho: [2.9], vp: [6.8], vs: [3.9] }, { bis: 6368, rho: [2.6], vp: [5.8], vs: [3.2] }, { bis: 6371, rho: [1.02], vp: [1.45], vs: [0] },
];
const poly = (p: P, x: number) => p.reduceRight((s, c) => s * x + c, 0);
/** `von` und `bis` als Tiefe in Kilometern */
export const SCHICHTEN = [
  { id: 'kruste', name: 'Erdkruste', von: 0, bis: 24.4, farbe: '#b98f63', text: 'Feste Gesteinshülle. Das Modell setzt weltweit 24 km an, darin 3 km Ozean. Tatsächlich ist sie unter Ozeanen rund 5 bis 10 km dick, unter hohen Gebirgen bis etwa 70 km.' },
  { id: 'oberer', name: 'Oberer Erdmantel', von: 24.4, bis: 400, farbe: '#7d9b5a', text: 'Festes Gestein aus Peridotit. Der oberste Teil bildet mit der Kruste die starre Lithosphäre. Darunter ist das Gestein so heiß, dass es über lange Zeiträume fließt.' },
  { id: 'uebergang', name: 'Übergangszone', von: 400, bis: 670, farbe: '#4f8f86', text: 'Unter steigendem Druck lagern sich die Atome des Minerals Olivin dichter zusammen. Deshalb springen Dichte und Wellengeschwindigkeit. Die tiefsten Beben enden nahe der Unterkante.' },
  { id: 'unterer', name: 'Unterer Erdmantel', von: 670, bis: 2891, farbe: '#a5583a', text: 'Mehr als die Hälfte des Erdvolumens. Auch dieser Teil ist fest und fließt trotzdem, um wenige Zentimeter im Jahr.' },
  { id: 'aussen', name: 'Äußerer Erdkern', von: 2891, bis: 5149.5, farbe: '#e58a35', text: 'Flüssiges Eisen mit Nickel und leichteren Elementen. Scherwellen kommen hier nicht hindurch, daran hat man erkannt, dass er flüssig ist. Seine Strömungen erzeugen das Magnetfeld der Erde.' },
  { id: 'innen', name: 'Innerer Erdkern', von: 5149.5, bis: 6371, farbe: '#ffd76a', text: 'Fest, obwohl er so heiß ist wie die Oberfläche der Sonne. Der hohe Druck hält das Eisen zusammen.' },
] as const;
/** Genau an einer Grenze zählt die tiefere Schicht, wie in `zustand` */
export const schichtBei = (tiefe: number) => SCHICHTEN.find((s) => tiefe < s.bis) ?? SCHICHTEN[5];
const lageBei = (r: number) => LAGEN.find((l) => r <= l.bis) ?? LAGEN[11];

const N = 6371; // Schritte von 1 km
/** Masse, Schwerkraft und Druck folgen aus der Dichte allein, durch Aufsummieren von innen und von außen. */
const summen = (() => {
  const masse = new Float64Array(N + 1), g = new Float64Array(N + 1), druck = new Float64Array(N + 1); let traegheit = 0;
  const rho = (r: number) => poly(lageBei(r).rho, r / ERDRADIUS) * 1000;
  for (let i = 1; i <= N; i++) { const r = (i - 0.5) * 1000, dm = 4 * Math.PI * r * r * rho(i - 0.5) * 1000; masse[i] = masse[i - 1] + dm; traegheit += (2 / 3) * dm * r * r; g[i] = (G * masse[i]) / (i * 1000) ** 2; }
  for (let i = N; i > 0; i--) druck[i - 1] = druck[i] + (rho(i - 0.5) * (g[i] + g[i - 1]) * 1000) / 2;
  return { masse, g, druck, traegheit };
})();
export const ERDMASSE = summen.masse[N], TRAEGHEITSFAKTOR = summen.traegheit / (summen.masse[N] * (N * 1000) ** 2);
export interface Zustand { /** g/cm³ */ dichte: number; /** km/s */ vp: number; vs: number; /** m/s² */ schwere: number; /** Gigapascal */ druck: number }
export function zustand(tiefe: number): Zustand { const r = Math.min(ERDRADIUS, Math.max(0, ERDRADIUS - tiefe)), l = lageBei(r), x = r / ERDRADIUS, i = Math.min(N - 1, Math.floor(r)), t = r - i, z = (a: Float64Array) => a[i] + (a[i + 1] - a[i]) * t; return { dichte: poly(l.rho, x), vp: poly(l.vp, x), vs: poly(l.vs, x), schwere: z(summen.g), druck: z(summen.druck) / 1e9 }; }
