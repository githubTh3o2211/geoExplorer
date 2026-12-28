import { geoCircle } from 'd3-geo';
import { useCallback } from 'react';
import { mesh } from 'topojson-client';
import type { Punkt } from '../geo/geodaesie';
import { flaechenVon, ladeStaatenFein, ladeStaatenGrob } from '../geo/staaten';
import { MEERFARBE, RAND, Weltbild, type Maler } from '../karte/Weltbild';
import type { Marke } from '../karte/marke';
import type { Bereich } from './aufgaben';
import { BEREICHE } from './quiz';

export interface Loesung { /** gesuchte Länder */ laender?: string[]; /** angeklicktes falsches Land */ falsch?: string | null; ort?: Punkt; km?: number }
const nichts = () => {}, PUNKT = ['?'], ANTWORT = ['', '✓'];
/** Stumme Karte für Suchaufgaben. Nach der Antwort zeigt sie die Lösung. Mit `gradnetz` stehen Längen und Breiten daran. */
export function Aufgabenkarte({ name, bereich, gradnetz, klick, loesung, punkt, onWahl }: { name: string; bereich: Bereich; gradnetz: boolean; klick: Punkt | null; loesung: Loesung | null; /** vorgegebener Punkt */ punkt?: Punkt; onWahl?: (p: Punkt) => void }) {
  const { ausschnitt } = BEREICHE[bereich];
  const lade = useCallback(async (): Promise<Maler> => {
    const topo = await (ausschnitt ? ladeStaatenFein() : ladeStaatenGrob()), alle = flaechenVon(topo), innen = mesh(topo, topo.objects.staaten, (a, b) => a !== b), kueste = mesh(topo, topo.objects.staaten, (a, b) => a === b);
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
  }, [ausschnitt, bereich, gradnetz, loesung]);
  const marken: Marke[] = [...(punkt ? [{ ort: punkt, name: 'markierter Punkt' }] : []), ...(klick ? [{ ort: klick, name: 'deine Antwort' }] : []), ...(klick && loesung?.ort ? [{ ort: loesung.ort, name: 'Lösung' }] : [])];
  return <Weltbild name={name} lade={lade} marken={marken} zeichen={punkt ? PUNKT : ANTWORT} ausschnitt={ausschnitt} onWahl={onWahl ?? nichts} onZeiger={nichts} was="Die Karte" />;
}
