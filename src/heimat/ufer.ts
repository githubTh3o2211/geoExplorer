import type { FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';
import { feature } from 'topojson-client';
import type { ladeSaarland } from './daten';

type Saarland = Awaited<ReturnType<typeof ladeSaarland>>;
/** Fläche und Uferlinien eines Sees aus dem Landschaftsmodell */
export function uferVon(t: Saarland, name: string): { ha: number; ringe: Position[][] } {
  const g = (feature(t, t.objects.seen) as FeatureCollection<Polygon | MultiPolygon, Record<string, string | number>>).features.filter((x) => x.properties.name === name); if (!g.length) throw new Error(`See „${name}“ fehlt`);
  return { ha: g.reduce((s, x) => s + Number(x.properties.ha), 0), ringe: g.flatMap((x) => { const f = x.geometry; return f.type === 'Polygon' ? f.coordinates : f.coordinates.flat(); }) };
}
/** Kürzester Abstand eines Ortes zur Uferlinie in Metern. Auf wenigen Kilometern reicht eine ebene Rechnung. */
export function abstandZumUfer([lon, lat]: Position, ringe: Position[][]): number {
  const kx = 111320 * Math.cos((lat * Math.PI) / 180), ky = 111200, p = ringe.map((r) => r.map(([x, y]) => [(x - lon) * kx, (y - lat) * ky])); let min = Infinity;
  for (const r of p) for (let i = 1; i < r.length; i++) { const [ax, ay] = r[i - 1], dx = r[i][0] - ax, dy = r[i][1] - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy)); }
  return min;
}
