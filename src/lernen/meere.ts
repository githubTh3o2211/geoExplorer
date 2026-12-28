import type { Punkt } from '../geo/geodaesie';

export const OZEANE: Record<string, { name: string; ort: Punkt }> = { pazifik: { name: 'Pazifischer Ozean', ort: [-150, 0] }, atlantik: { name: 'Atlantischer Ozean', ort: [-35, 5] }, indik: { name: 'Indischer Ozean', ort: [78, -22] }, arktis: { name: 'Arktischer Ozean', ort: [-170, 80] }, suedmeer: { name: 'Südlicher Ozean', ort: [20, -64] } };
/** Grenzen zwischen den Ozeanen als Länge je Breite. Über Land dürfen sie grob sein, dort fragt niemand nach dem Ozean. */
const AMERIKA: Punkt[] = [[-67, -60], [-68, -55], [-70, -20], [-75, 0], [-77.3, 8], [-79.7, 9.1], [-85, 11.5], [-90, 15], [-95, 17.5], [-105, 25], [-110, 40], [-125, 66]];
const SUNDA: Punkt[] = [[147, -60], [147, -38], [142.5, -20], [142.5, -10.5], [127, -9], [113, -8], [105.6, -6.5], [103.5, 0], [100, 7], [99, 25], [99, 66]];
const AFRIKA = 20;
function laengeBei(l: Punkt[], lat: number): number { if (lat <= l[0][1]) return l[0][0]; for (let i = 1; i < l.length; i++) if (lat <= l[i][1]) { const t = (lat - l[i - 1][1]) / (l[i][1] - l[i - 1][1]); return l[i - 1][0] + t * (l[i][0] - l[i - 1][0]); } return l.at(-1)![0]; }
/** Ozean zu einem Ort im Meer. Nebenmeere zählen zu ihrem Ozean, der Südliche Ozean beginnt bei 60 Grad Süd. */
export function ozeanBei([lon, lat]: Punkt): string {
  if (lat < -60) return 'suedmeer'; if (lat > 66) return 'arktis';
  const w = laengeBei(AMERIKA, lat), o = laengeBei(SUNDA, lat); if (lon < w || lon >= o) return 'pazifik';
  // Nördlich von Afrika gehören Mittelmeer und Schwarzes Meer zum Atlantik, Rotes Meer und Golf zum Indischen Ozean.
  return lon < AFRIKA || (lat > 30.5 && lon < 47) ? 'atlantik' : 'indik';
}
