/** Drei Anteile, die zusammen 100 ergeben: Landwirtschaft, Industrie und Bau, Dienstleistungen */
export type Dreiteilung = readonly [land: number, industrie: number, dienste: number];
export type Ort = readonly [x: number, y: number];
/**
 * Lage im gleichseitigen Dreieck mit Seitenlänge 1, y nach oben.
 * Ecken: links unten 100 % Landwirtschaft, oben 100 % Industrie, rechts unten 100 % Dienstleistungen.
 */
export function lage([l, i, d]: Dreiteilung): Ort { const s = l + i + d || 1; return [(d + i / 2) / s, ((i / s) * Math.sqrt(3)) / 2]; }
/** Ablesepunkte auf den drei Skalen. Jede Linie läuft parallel zu der Seite, die der 100-%-Ecke des Bereichs gegenüberliegt. */
export function ablesen([l, i, d]: Dreiteilung): [Ort, Ort, Ort] {
  const s = l + i + d || 1, [L, I, D] = [(l / s) * 100, (i / s) * 100, (d / s) * 100];
  return [lage([L, 0, 100 - L]), lage([100 - I, I, 0]), lage([0, 100 - D, D])];
}
