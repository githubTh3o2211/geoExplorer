import type { Feature, FeatureCollection } from 'geojson';
import type { Merkpunkt } from '../app/store';
import { flaeche, geodaete, laenge, type Punkt } from '../geo/geodaesie';

export type Messart = 'strecke' | 'flaeche';
export interface Messung { art: Messart; punkte: Punkt[] }
const rund = (n: number) => Number(n.toFixed(6));

/** Linie oder Ring der Messung mit Stützpunkten auf der Erdkrümmung, damit die Karte die kürzeste Verbindung zeigt und keine gerade. */
export function messLinie({ art, punkte }: Messung): Punkt[] {
  const p = art === 'flaeche' && punkte.length > 2 ? [...punkte, punkte[0]] : punkte, aus: Punkt[] = [];
  for (let i = 1; i < p.length; i++) { const g = geodaete(p[i - 1], p[i]), v = aus.length ? 360 * Math.round((aus.at(-1)![0] - g[0][0]) / 360) : 0; for (const [lon, lat] of aus.length ? g.slice(1) : g) aus.push([lon + v, lat]); }
  return aus;
}
export function messObjekt(m: Messung): Feature | null {
  const l = messLinie(m).map(([a, b]) => [rund(a), rund(b)]); if (l.length < 2) return null;
  if (m.art === 'flaeche' && m.punkte.length > 2) { l[l.length - 1] = l[0]; const f = flaeche(m.punkte); return { type: 'Feature', properties: { art: 'Fläche', quadratmeter: Math.round(f.m2), umfang_m: Math.round(f.umfang) }, geometry: { type: 'Polygon', coordinates: [l] } }; }
  return { type: 'Feature', properties: { art: 'Strecke', meter: Math.round(laenge(m.punkte)) }, geometry: { type: 'LineString', coordinates: l } };
}
export const alsGeoJSON = (punkte: Merkpunkt[], messung: Messung | null): FeatureCollection => ({
  type: 'FeatureCollection',
  features: [...punkte.map((p): Feature => ({ type: 'Feature', properties: { name: p.name }, geometry: { type: 'Point', coordinates: [rund(p.lon), rund(p.lat)] } })), ...(messung ? [messObjekt(messung)].filter((x) => !!x) : [])],
});
/** Bietet eine Datei zum Speichern an. Den Ort bestimmt der Browser. */
export function speichere(inhalt: Blob, name: string) {
  const url = URL.createObjectURL(inhalt), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
