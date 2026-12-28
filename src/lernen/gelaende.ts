import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Gelaendetext } from '../content/schema';
import type { Punkt } from '../geo/geodaesie';

type Flaeche = GeoJSON.Polygon | GeoJSON.MultiPolygon;
/** Fluss als Linien, Gebirge als Fläche oder als Achse mit halber Breite `km` */
export interface Form extends Pick<Gelaendetext, 'id' | 'name' | 'art' | 'stufe' | 'gebiete' | 'satz'> { linien: Punkt[][]; flaeche?: Flaeche; km: number }
export type Gewaesser = Topology<{ fluesse: GeometryCollection<{ name: string | null }> }>;
export type Landschaften = Topology<{ landschaften: GeometryCollection<{ name: string }> }>;

const KM = 111.2, R = Math.PI / 180, breit = (d: number) => (d > 180 ? d - 360 : d < -180 ? d + 360 : d);
const ringe = (f: Flaeche) => (f.type === 'Polygon' ? f.coordinates : f.coordinates.flat()) as Punkt[][];
/** Teile einer Linie, die im Kasten liegen */
function schneide(l: Punkt[], [w, s, o, n]: readonly number[]): Punkt[][] {
  const aus: Punkt[][] = [[]]; for (const p of l) if (p[0] >= w && p[0] <= o && p[1] >= s && p[1] <= n) aus.at(-1)!.push(p); else if (aus.at(-1)!.length) aus.push([]); return aus.filter((x) => x.length > 1);
}
/** Sucht zu jedem Eintrag die Linien oder die Fläche in den Kartendaten */
export function baueFormen(texte: Gelaendetext[], g: Gewaesser, l: Landschaften): Form[] {
  const fluesse = feature(g, g.objects.fluesse).features, berge = feature(l, l.objects.landschaften).features;
  return texte.map(({ karte, kasten, achse, km = 0, ...t }) => {
    if (achse) return { ...t, linien: [achse], km }; const name = karte ?? t.name;
    if (t.art === 'gebirge') { const f = berge.find((x) => x.properties.name === name && (!kasten || geoContains({ type: 'Polygon', coordinates: [[[kasten[0], kasten[1]], [kasten[0], kasten[3]], [kasten[2], kasten[3]], [kasten[2], kasten[1]], [kasten[0], kasten[1]]]] }, ringe(x.geometry as Flaeche)[0][0]))); return { ...t, linien: [], flaeche: f?.geometry as Flaeche | undefined, km }; }
    const linien = fluesse.filter((x) => x.properties.name === name).flatMap(({ geometry: x }) => (x?.type === 'LineString' ? [x.coordinates] : x?.type === 'MultiLineString' ? x.coordinates : []) as Punkt[][]).filter((x) => x.length > 1);
    return { ...t, linien: kasten ? linien.flatMap((x) => schneide(x, kasten)) : linien, km };
  });
}
/** Abstand zu einem Linienzug in km, in der Ebene um den Punkt gerechnet. Genau genug für die Entfernungen eines Klicks. */
function zurLinie([lon, lat]: Punkt, l: Punkt[]): number {
  const c = Math.cos(lat * R) * KM, eben = (q: Punkt) => [breit(q[0] - lon) * c, (q[1] - lat) * KM]; let min = Infinity, a = eben(l[0]);
  for (let i = 1; i < l.length; i++) { const b = eben(l[i]), dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy, t = q ? Math.min(1, Math.max(0, -(a[0] * dx + a[1] * dy) / q)) : 0; min = Math.min(min, Math.hypot(a[0] + t * dx, a[1] + t * dy)); a = b; }
  return min;
}
/** Abstand eines Punktes in km, im Gebirge 0 */
export function abstandZu(f: Form, p: Punkt): number {
  if (f.flaeche) return geoContains(f.flaeche, p) ? 0 : Math.min(...ringe(f.flaeche).map((r) => zurLinie(p, r)));
  return Math.max(0, Math.min(...f.linien.map((l) => zurLinie(p, l))) - f.km);
}
/** Ein Klick zählt, wenn er nah genug liegt und kein anderer Fluss oder kein anderes Gebirge deutlich näher ist. */
export function trifftForm(ziel: Form, alle: Form[], p: Punkt, km: number): { richtig: boolean; km: number; naechste: Form } {
  const d = abstandZu(ziel, p), rest = alle.filter((x) => x.art === ziel.art && x.id !== ziel.id).map((f) => ({ f, d: abstandZu(f, p) })), n = rest.reduce((a, b) => (b.d < a.d ? b : a), { f: ziel, d });
  return { richtig: d <= km && d <= n.d + km / 4, km: d, naechste: n.f };
}
