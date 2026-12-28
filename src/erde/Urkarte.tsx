import { useCallback } from 'react';
import { useDaten } from '../components/Bausteine';
import type { Punkt } from '../geo/geodaesie';
import { LAND, MEER, farbeBei } from '../globus/farben';
import { Weltbild, type Maler } from '../karte/Weltbild';
import { EB, hoeheFrueher, ladeFrueher, ladePlattenFrueher, lageDamals, stellung, type Frueher } from './daten';
import { drehe } from './drehung';

const TIEFSTE = 12000;
const tafel = Uint32Array.from({ length: 2 * TIEFSTE }, (_, i) => { const m = i - TIEFSTE, [r, g, b] = farbeBei(m >= 0 ? LAND : MEER, Math.abs(m)); return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b); });
/** Helligkeit in Prozent, beleuchtet von Nordwesten */
function schatten(w: Int16Array): Int16Array {
  const s = new Int16Array(w.length), H = w.length / EB;
  for (let y = 0; y < H; y++) for (let x = 0; x < EB; x++) { const z = y * EB, d = w[z + ((x + 1) % EB)] - w[z + ((x + EB - 1) % EB)] + w[Math.min(H - 1, y + 1) * EB + x] - w[Math.max(0, y - 1) * EB + x]; s[z + x] = 100 + Math.max(-26, Math.min(26, d / 70)); }
  return s;
}
/** Heutige Küstenlinien an ihrem damaligen Ort. Linien, deren Kruste es noch nicht gab, fehlen. */
export const kuestenDamals = (f: Frueher, ma: number) => { const q = new Map<number, ReturnType<typeof stellung>>(); return { type: 'MultiLineString' as const, coordinates: f.kuesten.filter((k) => k[1] >= ma).map(([p, , l]) => { let s = q.get(p); if (!s) q.set(p, (s = stellung(f, p, ma))); return Array.from({ length: l.length / 2 }, (_, i) => drehe(s, [l[i * 2], l[i * 2 + 1]])); }) }; };

export function Urkarte({ ma, kuesten, ort, blick, setzeBlick, onWahl, onZeiger }: { ma: number; kuesten: boolean; ort: Punkt | null; blick?: Punkt; setzeBlick?: (p: Punkt) => void; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const lon = ort?.[0], lat = ort?.[1];
  const lade = useCallback(async (): Promise<Maler> => {
    const [w, f] = await Promise.all([ladeFrueher(ma), ladePlattenFrueher()]), hell = schatten(w), linien = kuesten ? kuestenDamals(f, ma) : null, weg: Punkt[] = [];
    if (lon !== undefined && lat !== undefined) for (let t = ma; t >= 0; t -= 5) { const p = lageDamals(f, [lon, lat], t); if (p) weg.push(p); }
    return (z) => {
      z.raster((x, y) => { const f = tafel[TIEFSTE + Math.round(hoeheFrueher(w, x, y))], h = hoeheFrueher(hell, x, y) / 100, k = (v: number) => Math.min(255, v * h) | 0; return (k(f >> 16) << 16) | (k((f >> 8) & 255) << 8) | k(f & 255); });
      z.netz(); if (linien) { z.linie(linien, 'rgb(7 22 28 / 0.45)', 1.6); z.linie(linien, 'rgb(255 255 255 / 0.85)', z.B < 620 ? 0.5 : 0.75); }
      if (weg.length > 1) { z.linie({ type: 'LineString', coordinates: weg }, 'rgb(7 22 28 / 0.8)', 4); z.linie({ type: 'LineString', coordinates: weg }, '#f5b94a', 2); }
      return String(ma);
    };
  }, [ma, kuesten, lon, lat]);
  const { daten } = useFrueher(), da = daten && ort ? lageDamals(daten, ort, ma) : null;
  return <Weltbild name={ma ? `Erde vor ${ma} Millionen Jahren` : 'Erde heute'} lade={lade} marken={da ? [{ ort: da, name: '' }] : []} zeichen="" onWahl={onWahl} onZeiger={onZeiger} blick={blick} setzeBlick={setzeBlick} was="Die Geländemodelle" />;
}
export const useFrueher = () => useDaten(ladePlattenFrueher);
