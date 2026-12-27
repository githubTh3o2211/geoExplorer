import type { Raster } from '../geo/raster';

/** Der Regler läuft von −100 bis 80. Über null ist jeder Schritt ein Meter, darunter zuerst fünf, dann immer mehr, bis zum tiefsten Meeresgrund. */
export const TIEFST = -11000, HOECHST = 80;
export function pegelVon(t: number): number {
  if (t >= 0) return Math.round(t); if (t >= -40) return Math.round(t * 5);
  const u = (-t - 40) / 60; return Math.round((-200 - 600 * u - 10200 * u ** 2.2) / 10) * 10;
}
const TAFEL = Array.from({ length: 101 + HOECHST }, (_, i) => pegelVon(i - 100));
/** Reglerstellung, die dem Pegel am nächsten kommt */
export const reglerVon = (m: number) => TAFEL.reduce((b, v, i) => (Math.abs(v - m) < Math.abs(TAFEL[b] - m) ? i : b), 0) - 100;

/** Zahlen zum heutigen Eisvolumen: IPCC AR6, Kapitel 9. Tiefststand der letzten Kaltzeit: rund −125 bis −134 m, Kapitel 2. */
export const PEGELSTAENDE = [
  { name: 'Letzte Kaltzeit', m: -130, text: 'Vor rund 21 000 Jahren steckte viel Wasser in Eisschilden. Das Meer stand etwa 125 bis 134 m tiefer. Britannien hing an Europa, Asien über die Beringstraße an Amerika. Der Globus zeigt nur das tiefere Meer, nicht die Eisschilde von damals.' },
  { name: 'Heute', m: 0, text: 'Das heutige Meer bedeckt gut 70 % der Erde. Zieh den Regler nach links, dann kommen Schelfe, Rücken und Tiefseegräben zum Vorschein.' },
  { name: 'Alles Eis geschmolzen', m: 66, text: 'Schmölze alles Landeis, stiege das Meer um rund 66 m. Das ist keine Vorhersage: Die großen Eisschilde bräuchten dafür Jahrtausende. Der Globus zeigt nur das höhere Meer, das Eis bleibt eingezeichnet.' },
  { name: 'Ozean abgelassen', m: TIEFST, text: 'Ohne Wasser sieht man, was sonst verborgen ist: den Mittelatlantischen Rücken, die Gräben am Pazifikrand und den steilen Abfall der Schelfe.' },
];

/** Anteil der Erdoberfläche unter Wasser, je Pegelstand. Die Summen werden einmal gebildet, danach ist jede Abfrage ein Nachschlagen. */
export function meeresAnteil(schwelle: Raster<Int16Array>): (pegel: number) => number {
  const summe = new Float64Array(20001); let ganz = 0;
  for (let y = 0; y < schwelle.hoehe; y++) { const g = Math.cos((((y + 0.5) / schwelle.hoehe) * 180 - 90) * (Math.PI / 180)); for (let x = 0; x < schwelle.breite; x++) summe[Math.min(20000, Math.max(0, schwelle.werte[y * schwelle.breite + x] + 11500))] += g; ganz += g * schwelle.breite; }
  for (let i = 1; i < summe.length; i++) summe[i] += summe[i - 1];
  return (pegel) => summe[Math.min(20000, Math.max(0, Math.floor(pegel) + 11500))] / ganz;
}
