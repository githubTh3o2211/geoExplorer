import { geoCentroid, geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import type { MultiPolygon, Polygon } from 'geojson';
import { useMemo } from 'react';
import { flaechenVon, ladeStaatenGrob, type Rahmen } from '../geo/staaten';
import { useDaten } from './Bausteine';

/** Lässt Teile weiter als `grad` vom Mittelpunkt weg, sonst färbte Frankreich auf der Europa-Kugel auch Französisch-Guayana ein */
const nahe = <F extends { geometry: Polygon | MultiPolygon }>(f: F, mitte: [number, number], grad: number): F => f.geometry.type === 'Polygon' ? f : { ...f, geometry: { ...f.geometry, coordinates: f.geometry.coordinates.filter((c) => geoDistance(geoCentroid({ type: 'Polygon', coordinates: c }), mitte) < (grad * Math.PI) / 180) } };
const G = 420, netz = geoGraticule10();
/** Kleine Kugel, die zeigt, wo etwas liegt. Kleine Länder bekommen zusätzlich einen Ring, sonst wären sie unsichtbar. */
export function Lagekarte({ mitte, gewaehlt, name, rahmen, umkreis = 180 }: { mitte: [number, number]; gewaehlt: Set<string>; name: string; rahmen?: Rahmen; umkreis?: number }) {
  const { daten } = useDaten(ladeStaatenGrob), flaechen = useMemo(() => daten && flaechenVon(daten), [daten]);
  const p = useMemo(() => geoPath(geoOrthographic().rotate([-mitte[0], -mitte[1] * 0.85]).translate([G / 2, G / 2]).scale(G / 2 - 6).clipAngle(90).precision(0.4)).digits(1), [mitte]);
  const spanne = rahmen ? Math.max(rahmen[3] - rahmen[1], Math.min(rahmen[2] - rahmen[0], 360) * Math.cos((mitte[1] * Math.PI) / 180)) : 99, m = geoOrthographic().rotate([-mitte[0], -mitte[1] * 0.85]).translate([G / 2, G / 2]).scale(G / 2 - 6)(mitte)!;
  return (
    <svg className="lagekarte" viewBox={`0 0 ${G} ${G}`} role="img" aria-label={`Lage: ${name} auf der Erdkugel`}>
      <circle cx={G / 2} cy={G / 2} r={G / 2 - 6} className="meer" /><path d={p(netz) ?? ''} className="netz" />
      {flaechen && <><path d={flaechen.filter((f) => !gewaehlt.has(f.properties.id)).map((f) => p(f) ?? '').join('')} className="land" /><path d={flaechen.filter((f) => gewaehlt.has(f.properties.id)).map((f) => p(umkreis < 180 ? nahe(f, mitte, umkreis) : f) ?? '').join('')} className="wahl" /></>}
      {spanne < 5 && <circle cx={m[0]} cy={m[1]} r="13" className="ring" />}
    </svg>
  );
}
