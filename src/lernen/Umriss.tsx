import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoDistance, geoPath } from 'd3-geo';
import type { MultiPolygon, Polygon } from 'geojson';
import { useMemo } from 'react';
import { useDaten } from '../components/Bausteine';
import { NBSP } from '../geo/format';
import { flaechenVon, ladeStaatenFein } from '../geo/staaten';

const B = 420, H = 300, R = 6371;
/** Nur Teile nahe beim größten, sonst schrumpfte Frankreich neben Französisch-Guayana auf einen Punkt. */
export function kernland(g: Polygon | MultiPolygon): MultiPolygon {
  const teile = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((c) => ({ c, a: geoArea({ type: 'Polygon', coordinates: c }), m: geoCentroid({ type: 'Polygon', coordinates: c }) })), haupt = teile.reduce((x, y) => (y.a > x.a ? y : x));
  const weit = Math.max(0.12, Math.sqrt(haupt.a) * 2.2); return { type: 'MultiPolygon', coordinates: teile.filter((t) => geoDistance(t.m, haupt.m) < weit).map((t) => t.c) };
}
/** Umriss eines Landes, flächentreu und mit Norden oben, dazu ein Maßstab */
export function Umriss({ land }: { land: string }) {
  const { daten, fehler } = useDaten(ladeStaatenFein);
  const bild = useMemo(() => {
    const f = daten && flaechenVon(daten).find((x) => x.properties.id === land); if (!f) return null; const k = kernland(f.geometry), m = geoCentroid(k), p = geoAzimuthalEqualArea().rotate([-m[0], -m[1]]).fitExtent([[12, 12], [B - 12, H - 40]], k);
    const roh = (90 * R) / p.scale(), z = 10 ** Math.floor(Math.log10(roh)), km = [5, 2, 1].map((x) => x * z).find((x) => x <= roh)!; return { d: geoPath(p).digits(1)(k) ?? '', km, px: (km / R) * p.scale() };
  }, [daten, land]);
  if (!bild) return <p role={fehler ? 'alert' : 'status'} className="leise">{fehler ? 'Der Umriss ließ sich nicht laden. Prüfe, ob der lokale Server läuft.' : 'Der Umriss wird geladen …'}</p>;
  return <svg className="umriss" viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`Umriss des gesuchten Landes, Maßstab ${bild.km} km`}><path d={bild.d} /><g transform={`translate(12 ${H - 12})`}><path className="massstab" d={`M0-6V0H${bild.px.toFixed(1)}V-6`} /><text x={bild.px + 8} y="1">{bild.km}{NBSP}km</text></g></svg>;
}
