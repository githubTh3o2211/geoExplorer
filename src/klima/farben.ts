/** Klassen der Klimakarten. `bis` ist die obere Grenze, die letzte Klasse ist nach oben offen. */
export interface Klasse { bis: number; farbe: string }
const k = (g: number[], f: string[]): Klasse[] => f.map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity }));
export type Feld = 't' | 'p' | 'druck';
/** Temperatur: Blau unter, Orange bis Rot über dem Gefrierpunkt, je weiter weg von 0 °C, desto kräftiger */
const TEMPERATUR = k([-40, -30, -20, -10, 0, 5, 10, 15, 20, 25, 30], ['#173a8f', '#2459b8', '#3f7fd6', '#79abe6', '#bdd6f0', '#f3ead9', '#f5d6a6', '#f0b56f', '#e48d48', '#d0602f', '#ad3423', '#7c1420']);
const REGEN = ['#f3ecd2', '#d3e3c1', '#a4d0bb', '#6fb7bb', '#4499b4', '#2f78a6', '#2a568f', '#263672', '#1f1b4d'];
export const FELDER: Record<Feld, { name: string; einheit: string; jahrText: string; klassen: (jahr: boolean) => Klasse[]; quelle: string }> = {
  t: { name: 'Temperatur', einheit: '°C', jahrText: 'Jahresmittel', klassen: () => TEMPERATUR, quelle: 'chelsa' },
  p: { name: 'Niederschlag', einheit: 'mm', jahrText: 'Jahressumme', klassen: (jahr) => (jahr ? k([100, 250, 500, 750, 1000, 1500, 2000, 3000], REGEN) : k([5, 20, 40, 60, 100, 150, 250, 400], REGEN)), quelle: 'chelsa' },
  druck: { name: 'Luftdruck', einheit: 'hPa', jahrText: 'Jahresmittel', klassen: () => k([990, 1000, 1005, 1010, 1015, 1020, 1025], ['#3b2a78', '#5f55a8', '#938dcb', '#c9c6e2', '#f0ebdf', '#efc88f', '#dd9447', '#b0601c']), quelle: 'era5' },
};
export const klasse = (kl: Klasse[], v: number) => { let i = 0; while (v >= kl[i].bis) i++; return i; };
export const klassenText = (kl: Klasse[], i: number, z: (v: number) => string) => (i === 0 ? `unter ${z(kl[0].bis)}` : i === kl.length - 1 ? `ab ${z(kl[i - 1].bis)}` : `${z(kl[i - 1].bis)} bis unter ${z(kl[i].bis)}`);
