import geodesic from 'geographiclib-geodesic';

/** Strecken und Flächen auf dem Ellipsoid WGS84 (Verfahren von Karney). Genauer als eine Kugelrechnung, die bis etwa 0,5 % abweicht. */
const erde = geodesic.Geodesic.WGS84;
export type Punkt = [lon: number, lat: number];

/** Kürzeste Entfernung in Metern */
export const entfernung = (a: Punkt, b: Punkt) => erde.Inverse(a[1], a[0], b[1], b[0]).s12!;
/** Anfangskurs in Grad, 0 = Nord, im Uhrzeigersinn */
export const kurs = (a: Punkt, b: Punkt) => (erde.Inverse(a[1], a[0], b[1], b[0]).azi1! + 360) % 360;
export const laenge = (p: Punkt[]) => p.slice(1).reduce((s, q, i) => s + entfernung(p[i], q), 0);

export function flaeche(p: Punkt[]): { m2: number; umfang: number } {
  if (p.length < 3) return { m2: 0, umfang: 0 };
  const v = erde.Polygon(false);
  for (const [lon, lat] of p) v.AddPoint(lat, lon);
  const { area, perimeter } = v.Compute(false, true);
  return { m2: Math.abs(area!), umfang: perimeter };
}
/** Stützpunkte der kürzesten Linie. Die Längen laufen über 180° hinaus weiter, damit die Karte keinen Sprung zeichnet. */
export function geodaete(a: Punkt, b: Punkt, schritt = 100_000): Punkt[] {
  const l = erde.InverseLine(a[1], a[0], b[1], b[0]), n = Math.max(1, Math.ceil(l.s13 / schritt)), aus: Punkt[] = [];
  for (let i = 0; i <= n; i++) {
    const q = l.Position((l.s13 * i) / n); let lon = q.lon2!;
    if (aus.length) lon += 360 * Math.round((aus.at(-1)![0] - lon) / 360);
    aus.push([lon, q.lat2!]);
  }
  return aus;
}

const zwei = (n: number) => String(n).padStart(2, '0');
/** 49,4667° → 49° 28′ 00″ N */
export function gradMinuten(wert: number, achse: 'breite' | 'laenge'): string {
  const s = Math.round(Math.abs(wert) * 3600), h = achse === 'breite' ? (wert < 0 ? 'S' : 'N') : wert < 0 ? 'W' : 'O';
  return `${Math.floor(s / 3600)}° ${zwei(Math.floor(s / 60) % 60)}′ ${zwei(s % 60)}″${s ? ` ${h}` : ''}`;
}
const dez = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const breitenText = (lat: number) => `${dez.format(Math.abs(lat))}° ${lat < 0 ? 'S' : 'N'}`;
export const koordinaten = ([lon, lat]: Punkt) => `${breitenText(lat)}, ${dez.format(Math.abs(lon))}° ${lon < 0 ? 'W' : 'O'}`;

/**
 * Liest Koordinaten aus Text. Verstanden werden „49,5 7,1“, „49.5, 7.1“, „49° 28′ N 7° 06′ O“ und „S 33.9 E 18.4“.
 * Ohne Himmelsrichtung gilt: zuerst Breite, dann Länge.
 */
export function liesKoordinaten(text: string): Punkt | null {
  const t = text.trim().replace(/\bOst\b/gi, 'O').replace(/\bNord\b/gi, 'N').replace(/\bSüd\b/gi, 'S').replace(/\bWest\b/gi, 'W');
  const teil = (s: string): { wert: number; r?: string } | null => {
    const r = /[NSOEW]/i.exec(s)?.[0].toUpperCase(), z = (s.match(/-?\d+(?:[.,]\d+)?/g) ?? []).map((x) => Number(x.replace(',', '.')));
    if (!z.length || z.length > 3 || z.slice(1).some((x) => x < 0 || x >= 60) || /[^\d\s.,°′″'"’”NSOEW-]/i.test(s)) return null;
    const v = Math.abs(z[0]) + (z[1] ?? 0) / 60 + (z[2] ?? 0) / 3600;
    return { wert: r === 'S' || r === 'W' || /^\s*-/.test(s) ? -v : v, r };
  };
  let paar: string[] | null = null;
  const mit = /^([^NSOEW]*[NS])[\s,;]*([^NSOEW]*[OEW])$/i.exec(t) ?? /^([NS][^NSOEW]*?)[\s,;]*([OEW][^NSOEW]*)$/i.exec(t) ?? /^([^NSOEW]*[OEW])[\s,;]*([^NSOEW]*[NS])$/i.exec(t);
  if (mit) paar = [mit[1], mit[2]];
  // „49,5“ ist eine Dezimalzahl, kein Paar. „49, 5“ und „49.0,5.0“ sind Paare.
  else if (/^-?\d+,\d+$/.test(t)) return null;
  else if (/^-?\d+(\.\d+)?\s*[,;]\s*-?\d+(\.\d+)?$/.test(t)) paar = t.split(/[,;]/);
  else if (/^-?\d+([.,]\d+)?°?[;\s]+-?\d+([.,]\d+)?°?$/.test(t)) paar = t.split(/[;\s]+/);
  if (!paar) return null;
  let a = teil(paar[0]), b = teil(paar[1]);
  if (!a || !b) return null;
  if (a.r && /[OEW]/.test(a.r)) [a, b] = [b, a];
  return Math.abs(a.wert) <= 90 && Math.abs(b.wert) <= 180 ? [b.wert, a.wert] : null;
}
