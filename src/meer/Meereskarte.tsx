import { useCallback, useEffect, useMemo, useState } from 'react';
import { mesh } from 'topojson-client';
import { stroemungen } from '../content';
import type { Punkt } from '../geo/geodaesie';
import { ladeHoehe, wertBei } from '../geo/raster';
import { ladeStaatenGrob } from '../geo/staaten';
import { MEER, farbeBei } from '../globus/farben';
import { klasse, type Klasse } from '../klima/farben';
import type { Marke } from '../karte/marke';
import { Stroemung, type Fluss } from '../karte/Stroemung';
import { Weltbild, rgb, type Maler, type Zeichner } from '../karte/Weltbild';
import { atlasBei, ladeSalz, ladeStrom, ladeTemperatur, stromBei } from './daten';

export type Meeresfeld = 'temperatur' | 'salz' | 'tiefe';
const k = (g: number[], f: string[]): Klasse[] => f.map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity }));
export const MEERESFELDER: Record<Meeresfeld, { name: string; einheit: string; klassen: Klasse[] }> = {
  temperatur: { name: 'Temperatur an der Oberfläche', einheit: '°C', klassen: k([0, 4, 8, 12, 16, 20, 24, 28], ['#173a8f', '#2459b8', '#3f7fd6', '#79abe6', '#bdd6f0', '#f5d6a6', '#f0b56f', '#d0602f', '#ad3423']) },
  salz: { name: 'Salzgehalt an der Oberfläche', einheit: 'Gramm je Kilogramm', klassen: k([30, 32, 33, 34, 35, 36, 37, 38], ['#f1f0d8', '#d3e6c9', '#abd6c2', '#7dc1bd', '#54a7b5', '#3a8aa8', '#2c6c98', '#264e82', '#1f2f63']) },
  tiefe: { name: 'Wassertiefe', einheit: 'Meter', klassen: [200, 1000, 3000, 5000, 7500, Infinity].map((bis, i) => { const [r, g, b] = farbeBei(MEER, [80, 600, 2000, 4000, 6000, 9000][i]); return { bis, farbe: `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}` }; }) },
};
export const STROMART = { warm: { name: 'warme Strömung', farbe: '#ff9d85' }, kalt: { name: 'kalte Strömung', farbe: '#7cc4ff' }, aequator: { name: 'Strömung am Äquator', farbe: '#ffffff' } } as const;
const LANDFARBE = 0x56645f, KEIN_WERT = 0x2a3438, RAND = 'rgb(7 22 28 / 0.9)';
const tafel = Uint32Array.from({ length: 12000 }, (_, m) => { const [r, g, b] = farbeBei(MEER, m); return (r << 16) | (g << 8) | b; });

/** Namen der Strömungen: Jeder Name weicht aus, bis er weder andere Namen noch Punkte verdeckt. */
function beschrifte(z: Zeichner) {
  const { x } = z, punkte = stroemungen.flatMap((s) => { const p = z.ort(s.ort); return p ? [{ s, p }] : []; }), belegt = punkte.map(({ p }) => [p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5]);
  x.font = '600 13px "Archivo Variable", sans-serif'; x.lineJoin = 'round'; x.textAlign = 'left';
  for (const { s, p } of punkte) { x.beginPath(); x.arc(p[0], p[1], 3.6, 0, 7); x.fillStyle = STROMART[s.art].farbe; x.fill(); x.strokeStyle = RAND; x.lineWidth = 1.5; x.stroke(); }
  for (const { s, p } of punkte) {
    const b = x.measureText(s.name).width, orte = [[8, 4], [-b - 8, 4], [-b / 2, -10], [-b / 2, 19], [8, -9], [8, 17], [-b - 8, -9], [-b - 8, 17]].map(([dx, dy]) => [p[0] + dx, p[1] + dy]);
    const frei = orte.find(([l, u]) => l > 4 && l + b < z.B - 4 && !belegt.some(([l2, o2, r2, u2]) => l < r2 + 2 && l + b > l2 - 2 && u - 11 < u2 && u + 3 > o2)); if (!frei) continue;
    belegt.push([frei[0], frei[1] - 11, frei[0] + b, frei[1] + 3]); x.strokeStyle = RAND; x.lineWidth = 4; x.strokeText(s.name, frei[0], frei[1]); x.fillStyle = '#ffffff'; x.fillText(s.name, frei[0], frei[1]);
  }
}

export function Meereskarte({ feld, monat, strom, marken, onWahl, onZeiger }: { feld: Meeresfeld; monat: number; strom: boolean; marken: Marke[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const [w, setW] = useState<{ monat: number; w: Int16Array } | null>(null);
  const lade = useCallback(async (): Promise<Maler> => {
    const [hoehe, topo, werte] = await Promise.all([ladeHoehe(), ladeStaatenGrob(), feld === 'tiefe' ? null : feld === 'salz' ? ladeSalz() : ladeTemperatur(monat)]), kl = MEERESFELDER[feld].klassen, farben = kl.map((x) => rgb(x.farbe)), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z);
    await document.fonts.load('600 13px "Archivo Variable"').catch(() => {});
    return (z) => {
      z.raster((lon, lat) => {
        const h = wertBei(hoehe, lon, lat); if (h >= 0) return LANDFARBE;
        if (werte) { const v = atlasBei(werte, lon, lat); return v === null ? KEIN_WERT : farben[klasse(kl, v)]; }
        const f = tafel[Math.min(11999, -h)], hell = 1 + Math.max(-0.3, Math.min(0.3, (h - wertBei(hoehe, lon + 0.35, lat - 0.35)) / 3000)), t = (v: number) => Math.min(255, v * hell) | 0; return (t(f >> 16) << 16) | (t((f >> 8) & 255) << 8) | t(f & 255);
      });
      z.linie(kueste, RAND, 0.8); z.netz();
      if (strom && z.B >= 620) beschrifte(z);
      return `${feld}-${feld === 'temperatur' ? monat : 0}${strom ? '-strom' : ''}`;
    };
  }, [feld, monat, strom]);
  useEffect(() => { let an = true; if (!strom) { setW(null); return; } ladeStrom(monat).then((x) => { if (an) setW({ monat, w: x }); }, (e: unknown) => console.error(e)); return () => { an = false; }; }, [strom, monat]);
  // Die Wurzel des Tempos: Der Golfstrom ist zwanzigmal so schnell wie das offene Meer. Ohne Stauchung stünde fast alles still.
  const fluss = useMemo((): Fluss | null => w && ((lon, lat) => { const v = stromBei(w.w, lon, lat); if (!v) return null; const k = Math.sqrt(Math.max(0.01, Math.hypot(...v))); return [v[0] / k, v[1] / k]; }), [w]);
  return <Weltbild name={MEERESFELDER[feld].name} lade={lade} marken={marken} onWahl={onWahl} onZeiger={onZeiger} was="Die Meeresdaten">{(m) => <Stroemung mass={m} fluss={fluss} grad={0.5} farbe={feld === 'tiefe' ? '#e6f3f2' : '#0b1c24'} />}</Weltbild>;
}
