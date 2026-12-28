import type { Werte } from './modell';

/**
 * Energiebilanz mit zwei Schichten nach Geoffroy et al. (2013): Atmosphäre mit oberem Ozean, darunter der tiefe Ozean.
 *   C · dT/dt = F − λ · T − γ · (T − T_tief)      C_tief · dT_tief/dt = γ · (T − T_tief)
 */
export const ANTRIEB_2X = 3.93, CO2_VORHER = 280, C_OBEN = 8, C_TIEF = 100, GAMMA = 0.7, JAHRE = 300;
/** W/m²: von Erde und Luft aufgenommene Sonnenstrahlung, im Gleichgewicht gleich der Abstrahlung ins All */
export const SONNE = 240, STEFAN = 5.670374e-8, T_VORHER = 287;
export interface Klimazustand { jahr: number; co2: number; /** W/m² */ antrieb: number; /** °C über dem Ausgangswert */ oben: number; tief: number; /** W/m², mehr hinein als hinaus */ ueberschuss: number }
export const co2Nach = (jahr: number, w: Werte) => { const ziel = w.ende, f = 1 + w.zuwachs / 100; return ziel >= CO2_VORHER ? Math.min(ziel, CO2_VORHER * f ** jahr) : CO2_VORHER; };
export function rechneTreibhaus(w: Werte): Klimazustand[] {
  const lambda = ANTRIEB_2X / w.ecs, aus: Klimazustand[] = [], n = 20, dt = 1 / n; let oben = 0, tief = 0;
  const kraft = (jahr: number) => ANTRIEB_2X * Math.log2(co2Nach(jahr, w) / CO2_VORHER);
  for (let j = 0; j <= JAHRE; j++) {
    aus.push({ jahr: j, co2: co2Nach(j, w), antrieb: kraft(j), oben, tief, ueberschuss: kraft(j) - lambda * oben }); if (j === JAHRE) break;
    for (let k = 0; k < n; k++) { const f = kraft(j + (k + 0.5) * dt), h = GAMMA * (oben - tief); oben += (dt * (f - lambda * oben - h)) / C_OBEN; tief += (dt * h) / C_TIEF; }
  }
  return aus;
}
/** Wärmestrahlung des Bodens in W/m² bei einer mittleren Temperatur von 14 °C plus Erwärmung */
export const bodenstrahlung = (erwaermung: number) => STEFAN * (T_VORHER + erwaermung) ** 4;
