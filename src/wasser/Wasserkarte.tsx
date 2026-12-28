import { useCallback, useMemo } from 'react';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { MultiPolygon } from 'geojson';
import type { Punkt } from '../geo/geodaesie';
import { eigenschaften, ladeJson } from '../geo/raster';
import { ladeStaatenFein, ladeStaatenGrob } from '../geo/staaten';
import type { Ort } from '../geo/suche';
import { klasse, type Klasse } from '../klima/farben';
import { beschrifte } from '../karte/beschrifte';
import type { Marke } from '../karte/marke';
import { Weltbild, rgb, type Maler } from '../karte/Weltbild';
import { gebietRoh, ladeWasser, rahmen, type Wasser, type Wasserweg } from './daten';

export type Wasserfeld = 'ozean' | 'abfluss' | 'grund' | 'see' | 'eis';
const k = (g: number[], f: string[]): Klasse[] => f.map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity }));
/** Reihenfolge wie `ozeane` in config/flussgebiete.yaml */
export const OZEANFARBEN = ['#d55181', '#9085e9', '#3987e5', '#199e70', '#c98500'];
export const WASSERFELDER: Record<Wasserfeld, { name: string; einheit: string; klassen: Klasse[] }> = {
  ozean: { name: 'Welches Meer das Wasser erreicht', einheit: '', klassen: [] },
  abfluss: { name: 'Abfluss aus dem Gebiet', einheit: 'mm im Jahr', klassen: k([10, 50, 200, 500, 1000, 2000], ['#8a6a3f', '#c4a36b', '#e9dcb8', '#a9d3cf', '#5ea7bd', '#2f74a6', '#1f4486']) },
  grund: { name: 'Tiefe des Grundwassers', einheit: 'Meter unter der Oberfläche', klassen: k([0.5, 1, 2, 4, 8], ['#1f4486', '#3f83b3', '#83bfc6', '#d8e3c0', '#d9b26c', '#97643a']) },
  see: { name: 'Anteil der Seen', einheit: '% der Fläche', klassen: k([0.5, 2, 5, 15, 40], ['#5c6b64', '#a9c9c4', '#7db3c4', '#4d8fb8', '#2f689f', '#1f3f7c']) },
  eis: { name: 'Anteil der Gletscher', einheit: '% der Fläche', klassen: k([1, 5, 20, 50], ['#5c6b64', '#8fb0b8', '#a9d0df', '#cfe8f2', '#ffffff']) },
};
const MEERFARBE = 0x0d2b36, OHNE = 0x3b4745, FLUSS = 'rgb(6 28 40 / 0.78)', RAND = 'rgb(7 22 28 / 0.9)', matt = (f: number, a = 0.62) => { const [r, g, b] = [f >> 16, (f >> 8) & 255, f & 255].map((v, i) => Math.round(v * a + [30, 44, 48][i] * (1 - a))); return (r << 16) | (g << 8) | b; };
type Umriss = Topology<{ gebiete: GeometryCollection<{ nr: number }> }>;
/** Farbe je Teilgebiet */
export const gebietsfarben = (w: Wasser, feld: Wasserfeld) => { const { t } = w, kl = WASSERFELDER[feld].klassen, farben = kl.map((x) => rgb(x.farbe)); return t.ab.map((_, g) => { if (feld === 'ozean') return rgb(OZEANFARBEN[t.ozean[t.haupt[g]]]); const v = t[feld][g]; return v === null ? OHNE : farben[klasse(kl, v)]; }); };

/** Karte der Flussgebiete. `nah` zeigt nur das Gebiet des Weges, mit den Umrissen seiner Teilgebiete. */
export function Wasserkarte({ feld, weg, nah, wasser, marken, onWahl, onZeiger }: { feld: Wasserfeld; weg: Wasserweg | null; nah: boolean; wasser: Wasser | null; marken: Marke[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const gezoomt = nah && !!weg && !!wasser, haupt = weg?.haupt ?? -1, ausschnitt = useMemo(() => (gezoomt ? rahmen(wasser, haupt) : undefined), [gezoomt, wasser, haupt]);
  const lade = useCallback(async (): Promise<Maler> => {
    const [w, topo, umrisse, genau, orte] = await Promise.all([ladeWasser(), ladeStaatenGrob(), gezoomt ? ladeJson<Umriss>('wasser/umrisse.json') : null, gezoomt ? ladeStaatenFein() : null, gezoomt ? ladeJson<Ort[]>('karten/orte.json') : null]), h = w.t.haupt, farben = gebietsfarben(w, feld), blass = haupt < 0 ? farben : farben.map((f, g) => (h[g] === haupt ? f : matt(f))), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z);
    const teile = umrisse?.objects.gebiete.geometries.filter((g) => h[eigenschaften(g).nr] === haupt) ?? [], innen = umrisse && mesh(umrisse, { type: 'GeometryCollection', geometries: teile } as GeometryCollection<{ nr: number }>, (a, b) => a !== b), aussen = umrisse && mesh(umrisse, { type: 'GeometryCollection', geometries: teile } as GeometryCollection<{ nr: number }>, (a, b) => a === b);
    const laender = genau && feature(genau, genau.objects.staaten), grenzen = genau && mesh(genau, genau.objects.staaten);
    // Die größten Städte im Gebiet helfen beim Zurechtfinden. Reihenfolge der Datei: wichtigste zuerst.
    const staedte = orte?.filter((o) => { const g = gebietRoh(w.raster, o[1], o[2]); return g >= 0 && h[g] === haupt; }).sort((a, b) => b[3] - a[3]).slice(0, 9).map((o) => ({ ort: [o[1], o[2]] as Punkt, name: o[0], farbe: '#ffffff' })) ?? [];
    await document.fonts.load('600 13px "Archivo Variable"').catch(() => {});
    return (z) => {
      z.raster((lon, lat) => { if (gezoomt) return MEERFARBE; const g = gebietRoh(w.raster, lon, lat); return g < 0 ? (lat < -60 ? OHNE : MEERFARBE) : blass[g]; });
      if (laender) z.flaeche(laender, '#3b4745');
      if (umrisse) { for (const g of teile) z.flaeche(feature(umrisse, g) as unknown as { type: 'Feature'; properties: null; geometry: MultiPolygon }, `#${farben[eigenschaften(g).nr].toString(16).padStart(6, '0')}`); z.linie(innen!, 'rgb(7 22 28 / 0.28)', 0.6); z.linie(grenzen!, 'rgb(255 255 255 / 0.38)', 0.8); }
      if (!gezoomt) z.linie(kueste, RAND, 0.7); z.netz();
      // Linienbreite wächst mit der Wurzel des Abflusses, auf der Weltkarte nur große Flüsse
      const { x } = z, ab = gezoomt ? 0 : z.B < 620 ? 1500 : 400, stufen = new Map<number, Punkt[][]>(); x.lineJoin = x.lineCap = 'round';
      w.t.q.forEach((q, g) => { if (gezoomt ? h[g] !== haupt : q < ab) return; const d = gezoomt ? Math.max(0.7, Math.min(5, Math.sqrt(q) / 16)) : Math.max(0.5, Math.min(3.2, Math.sqrt(q) / 60)), s = Math.round(d * 4) / 4, l = stufen.get(s); if (l) l.push(w.lauf(g)); else stufen.set(s, [w.lauf(g)]); });
      for (const [d, l] of stufen) z.linie({ type: 'MultiLineString', coordinates: l.filter((q) => q.length > 1) }, FLUSS, d);
      if (aussen) z.linie(aussen, '#ffffff', 1.6);
      if (weg) { const l = { type: 'LineString' as const, coordinates: weg.linie.slice(1) }, zubringer = { type: 'LineString' as const, coordinates: weg.linie.slice(0, 2) }; z.linie(l, RAND, 6); z.linie(l, '#ffffff', 3); x.setLineDash([3, 5]); z.linie(zubringer, '#ffffff', 2); x.setLineDash([]); const e = z.ort(weg.linie.at(-1)!); if (e) { x.beginPath(); x.arc(e[0], e[1], 5, 0, 7); x.fillStyle = '#f4b942'; x.fill(); x.strokeStyle = RAND; x.lineWidth = 2; x.stroke(); } }
      if (gezoomt) beschrifte(z, z.B < 620 ? staedte.slice(0, 4) : staedte);
      return `${feld}${weg ? `-${weg.start}` : ''}${gezoomt ? '-nah' : ''}`;
    };
  }, [feld, weg, gezoomt, haupt]);
  return <Weltbild name={gezoomt ? `Flussgebiet, ${WASSERFELDER[feld].name}` : WASSERFELDER[feld].name} lade={lade} marken={marken} zeichen="" ausschnitt={ausschnitt} onWahl={onWahl} onZeiger={onZeiger} was="Die Flussgebiete" />;
}
