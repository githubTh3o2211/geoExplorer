/** Farbverläufe des Reliefs. Karte und Globus nutzen dieselben Werte. Höhen in Metern. */
type Stufe = [m: number, farbe: string];
export const LAND: Stufe[] = [[0, '#4c7d64'], [150, '#6c9468'], [500, '#a3ab74'], [1000, '#c9b57e'], [2000, '#b98f63'], [3500, '#9c7460'], [5000, '#cfc4bb'], [8000, '#ffffff']];
export const MEER: Stufe[] = [[0, '#4fa3ad'], [150, '#3a8b99'], [1000, '#246a7b'], [3000, '#17505f'], [5000, '#0f3a49'], [7500, '#0a2835'], [11000, '#051720']];
/** Trockengefallener Meeresboden */
export const BODEN: Stufe[] = [[0, '#b9ad86'], [200, '#a09372'], [1500, '#83775f'], [4000, '#655e54'], [7000, '#45444a'], [11000, '#292b33']];
export const EIS: Stufe[] = [[0, '#dce9ee'], [2000, '#eef5f7'], [4500, '#ffffff'], [8000, '#ffffff']];

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function farbeBei(v: Stufe[], m: number): [number, number, number] {
  let i = 0; while (i < v.length - 2 && m > v[i + 1][0]) i++;
  const t = Math.min(1, Math.max(0, (m - v[i][0]) / (v[i + 1][0] - v[i][0]))), a = rgb(v[i][1]), b = rgb(v[i + 1][1]);
  return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as [number, number, number];
}
export const MAX_HOEHE = 8000, MAX_TIEFE = 11000;
/** Vier Zeilen: Land, Meer, trockener Meeresboden, Eis. Die Spalte folgt der Wurzel, damit flache Bereiche mehr Farbstufen bekommen. */
export function farbtafel(breite: number): Uint8Array<ArrayBuffer> {
  const aus = new Uint8Array(breite * 4 * 4);
  [LAND, MEER, BODEN, EIS].forEach((v, z) => { for (let x = 0; x < breite; x++) { const t = x / (breite - 1), [r, g, b] = farbeBei(v, t * t * (z === 0 || z === 3 ? MAX_HOEHE : MAX_TIEFE)); aus.set([r, g, b, 255], (z * breite + x) * 4); } });
  return aus;
}
