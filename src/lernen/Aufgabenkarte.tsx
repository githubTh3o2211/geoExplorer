import { geoCircle, geoPath } from 'd3-geo';
import { useCallback } from 'react';
import { feature, merge, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Punkt } from '../geo/geodaesie';
import { ladeHoehe, ladeJson, type Raster } from '../geo/raster';
import { flaechenVon, ladeStaatenFein, ladeStaatenGrob } from '../geo/staaten';
import { MEERFARBE, RAND, Weltbild, rgb, type Maler, type Zeichner } from '../karte/Weltbild';
import type { Marke } from '../karte/marke';
import type { Bereich } from './aufgaben';
import type { Form } from './gelaende';
import { BEREICHE } from './quiz';

export interface Loesung { /** gesuchte Länder */ laender?: string[]; /** angeklicktes falsches Land */ falsch?: string | null; ort?: Punkt; km?: number }
const STUFEN = ([[0, '#4f6b5c'], [200, '#63795f'], [500, '#857f5f'], [1000, '#9c8765'], [2000, '#b7a587'], [4500, '#dcd6c8']] as const).map(([m, f]) => [m, rgb(f)] as const);
/** Landfarbe nach der Höhe, zwischen den Rasterzellen geglättet */
function hoehenfarbe(r: Raster<Int16Array>, lon: number, lat: number): number {
  const x = ((lon + 180) / 360) * r.breite - 0.5, y = Math.min(r.hoehe - 1.001, Math.max(0, ((90 - lat) / 180) * r.hoehe - 0.5)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, w = (a: number, b: number) => Math.max(0, r.werte[b * r.breite + ((a + r.breite) % r.breite)]);
  const m = (w(i, j) * (1 - u) + w(i + 1, j) * u) * (1 - v) + (w(i, j + 1) * (1 - u) + w(i + 1, j + 1) * u) * v, k = STUFEN.findIndex(([g]) => g > m); if (k < 0) return STUFEN.at(-1)![1]; if (!k) return STUFEN[0][1];
  const [m0, a] = STUFEN[k - 1], [m1, b] = STUFEN[k], t = (m - m0) / (m1 - m0), misch = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (misch(16) << 16) | (misch(8) << 8) | misch(0);
}
const LOESUNG = '#ffd76a';
function maleForm(z: Zeichner, f: Form) {
  const { x } = z; x.lineCap = 'round'; x.lineJoin = 'round';
  if (f.art === 'fluss') { const g = { type: 'MultiLineString' as const, coordinates: f.linien }; z.linie(g, RAND, 6); z.linie(g, LOESUNG, 3); }
  else if (f.flaeche) { z.flaeche(f.flaeche, 'rgb(255 215 106 / 0.38)'); z.linie(f.flaeche, LOESUNG, 2); }
  else { const a = f.linien[0][0], [p, q] = [z.ort(a), z.ort([a[0], a[1] + f.km / 111.2])]; if (p && q) z.linie({ type: 'MultiLineString', coordinates: f.linien }, 'rgb(255 215 106 / 0.6)', 2 * Math.abs(p[1] - q[1])); }
  x.lineCap = 'butt'; x.lineJoin = 'miter';
}
const nichts = () => {}, PUNKT = ['?'], ANTWORT = ['', '✓'];
/** Stumme Karte für Suchaufgaben. Nach der Antwort zeigt sie die Lösung. Mit `gradnetz` stehen Längen und Breiten daran. */
export function Aufgabenkarte({ name, bereich, gradnetz, klick, loesung, punkt, formen, form, onWahl }: { name: string; bereich: Bereich; gradnetz: boolean; klick: Punkt | null; loesung: Loesung | null; /** vorgegebener Punkt */ punkt?: Punkt; /** Karte mit Höhen und diesen Flüssen */ formen?: Form[]; /** davon markiert */ form?: Form; onWahl?: (p: Punkt) => void }) {
  const { ausschnitt } = BEREICHE[bereich];
  const lade = useCallback(async (): Promise<Maler> => {
    const [topo, hoehe, wasser] = await Promise.all([ausschnitt ? ladeStaatenFein() : ladeStaatenGrob(), formen ? ladeHoehe() : null, formen ? ladeJson<Topology<{ seen: GeometryCollection }>>('karten/gewaesser.json') : null]), alle = flaechenVon(topo), innen = mesh(topo, topo.objects.staaten, (a, b) => a !== b), kueste = mesh(topo, topo.objects.staaten, (a, b) => a === b);
    if (formen && hoehe && wasser) {
      // Wo ein Fluss durch einen See oder Stausee läuft, fehlt die Linie in den Daten. Die Seen schließen diese Lücken.
      const seen = feature(wasser, wasser.objects.seen).features.filter((s) => s.geometry);
      const land = merge(topo, topo.objects.staaten.geometries as Parameters<typeof merge>[1]);
      return (z) => {
        // Erst Höhen überall, dann das Meer darüber: Alles außerhalb der Landflächen wird gefüllt.
        z.raster((lon, lat) => hoehenfarbe(hoehe, lon, lat)); const { x } = z, pfad = geoPath(z.p, x); x.beginPath(); pfad({ type: 'Sphere' }); pfad(land); x.fillStyle = `#${MEERFARBE.toString(16).padStart(6, '0')}`; x.fill('evenodd');
        for (const s of seen) { z.flaeche(s, '#5fa3c9'); if (ausschnitt) z.linie(s, '#5fa3c9', 0.8); } z.linie(innen, 'rgb(7 22 28 / 0.55)', 0.9); z.linie(kueste, RAND, 0.8); z.netz(); z.linie({ type: 'MultiLineString', coordinates: formen.filter((f) => f.art === 'fluss').flatMap((f) => f.linien) }, '#86c5e8', ausschnitt ? 1.5 : 1.1); if (form) maleForm(z, form);
        return `${bereich}-${form ? 'geloest' : 'offen'}`;
      };
    }
    return (z) => {
      z.raster(() => MEERFARBE); for (const f of alle) z.flaeche(f, loesung?.laender?.includes(f.properties.id) ? '#5fbf8f' : loesung?.falsch === f.properties.id ? '#c0563f' : '#5b6f6c');
      z.linie(innen, 'rgb(7 22 28 / 0.75)', ausschnitt ? 1.1 : 0.7); z.linie(kueste, RAND, 0.8); z.netz();
      if (loesung?.ort && loesung.km) { const k = geoCircle().center(loesung.ort).radius(loesung.km / 111.2)(); z.linie(k, '#5fbf8f', 2); }
      if (gradnetz) {
        const { x } = z, schrift = (t: string, p: Punkt) => { const o = z.ort(p); if (!o) return; x.strokeText(t, o[0], o[1]); x.fillText(t, o[0], o[1]); };
        z.linie({ type: 'LineString', coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, 0]) }, 'rgb(245 185 74 / 0.8)', 1.2); z.linie({ type: 'LineString', coordinates: Array.from({ length: 35 }, (_, i) => [0, -85 + i * 5]) }, 'rgb(245 185 74 / 0.8)', 1.2);
        for (const lon of [-150, -120, -90, -60, -30, 30, 60, 90, 120, 150]) z.linie({ type: 'LineString', coordinates: Array.from({ length: 35 }, (_, i) => [lon, -85 + i * 5]) }, 'rgb(236 241 236 / 0.28)', 0.7); for (const lat of [-60, -30, 30, 60]) z.linie({ type: 'LineString', coordinates: Array.from({ length: 73 }, (_, i) => [-180 + i * 5, lat]) }, 'rgb(236 241 236 / 0.28)', 0.7);
        x.font = `${z.B < 620 ? 10 : 13}px "Archivo Variable", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeStyle = '#07161c'; x.lineWidth = 3; x.lineJoin = 'round'; x.fillStyle = '#ecf1ec';
        for (const lon of z.B < 620 ? [-120, -60, 0, 60, 120] : [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150]) schrift(`${Math.abs(lon)}°${lon < 0 ? ' W' : lon ? ' O' : ''}`, [lon, -38]); for (const lat of [-60, -30, 0, 30, 60]) schrift(`${Math.abs(lat)}°${lat < 0 ? ' S' : lat ? ' N' : ''}`, [-168, lat]);
      }
      return `${bereich}-${loesung ? 'geloest' : 'offen'}`;
    };
  }, [ausschnitt, bereich, gradnetz, loesung, formen, form]);
  const marken: Marke[] = [...(punkt ? [{ ort: punkt, name: 'markierter Punkt' }] : []), ...(klick ? [{ ort: klick, name: 'deine Antwort' }] : []), ...(klick && loesung?.ort ? [{ ort: loesung.ort, name: 'Lösung' }] : [])];
  return <Weltbild name={name} lade={lade} marken={marken} zeichen={punkt ? PUNKT : ANTWORT} ausschnitt={ausschnitt} hoch={bereich === 'deutschland'} onWahl={onWahl ?? nichts} onZeiger={nichts} was="Die Karte" />;
}
