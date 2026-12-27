import { geoContains } from 'd3-geo';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Punkt } from './geodaesie';
import { einmal, ladeJson } from './raster';

export type StaatenTopo = Topology<{ staaten: GeometryCollection<{ id: string; name: string; farbe: number }> }>;
export type Staatsflaeche = Feature<Polygon | MultiPolygon, { id: string; name: string; farbe: number }>;
export type Rahmen = [west: number, sued: number, ost: number, nord: number];

export const ladeStaatenGrob = () => ladeJson<StaatenTopo>('karten/staaten-grob.json');
/** Für die genaue Karte. Etwa fünfmal so groß wie die grobe Fassung. */
export const ladeStaatenFein = () => ladeJson<StaatenTopo>('karten/staaten.json');
export const flaechenVon = (t: StaatenTopo) => (feature(t, t.objects.staaten) as FeatureCollection<Polygon | MultiPolygon, Staatsflaeche['properties']>).features;

export function rahmenVon(f: Feature<Polygon | MultiPolygon>): Rahmen {
  const r: Rahmen = [180, 90, -180, -90];
  for (const p of f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) for (const [x, y] of p[0]) { r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); }
  return r;
}
/** Liefert eine Funktion, die zu einem Ort das Kürzel des Staats oder Gebiets nennt. Der Rahmen sortiert vor, das spart die meisten genauen Prüfungen. */
export function staatSuche(flaechen: Feature<Polygon | MultiPolygon, { id: string }>[]): (p: Punkt) => string | null {
  const l = flaechen.map((f) => ({ f, r: rahmenVon(f) }));
  return ([lon, lat]) => l.find(({ f, r }) => lat >= r[1] && lat <= r[3] && lon >= r[0] && lon <= r[2] && geoContains(f, [lon, lat]))?.f.properties.id ?? null;
}
/** Ortssuche in den genauen Umrissen, für Klicks auf der Karte */
export const ladeStaatSucheFein = () => einmal('staat-suche-fein', async () => staatSuche(flaechenVon(await ladeStaatenFein())));
export const ladeStaatSuche = () => einmal('staat-suche', async () => staatSuche(flaechenVon(await ladeStaatenGrob())));
