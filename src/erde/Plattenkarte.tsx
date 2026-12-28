import { useCallback } from 'react';
import type { GeoEbene } from '../content/schema';
import { TIEFENSTUFEN, ladeVulkane } from '../geo/ebenen';
import type { Punkt } from '../geo/geodaesie';
import { ladeHoehe, wertBei } from '../geo/raster';
import { Weltbild, type Maler, type Zeichner } from '../karte/Weltbild';
import type { Marke } from '../karte/marke';
import { GRENZART, NAMENSORTE, ladeBewegung, ladePlattenflaechen, ladeTiefbeben, platteBei } from './daten';
import { tempo } from './drehung';

export const VULKANFARBE = '#ff6b4a';
const RAND = 'rgb(7 22 28 / 0.85)';
/** Gedämpftes Relief, damit Linien und Punkte darüber lesbar bleiben */
const grundfarbe = (m: number, hell: number) => { const t = m >= 0 ? Math.min(1, m / 5000) : Math.min(1, -m / 7000), [r, g, b] = m >= 0 ? [66 + 62 * t, 88 + 36 * t, 82 + 34 * t] : [38 - 24 * t, 74 - 38 * t, 88 - 38 * t], k = (v: number) => Math.min(255, Math.max(0, v * hell)) | 0; return (k(r) << 16) | (k(g) << 8) | k(b); };
/** Zähne auf der Seite der oberen Platte, wie in geologischen Karten üblich */
function zaehne(z: Zeichner, p: number[], oben: 1 | 2, abstand: number, g: number) {
  let rest = abstand / 2; z.x.beginPath();
  for (let i = 0; i < p.length - 2; i += 2) {
    const a = z.ort([p[i], p[i + 1]]), b = z.ort([p[i + 2], p[i + 3]]); if (!a || !b) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (!l || l > z.B / 3) continue;
    const u = dx / l, v = dy / l, s = oben === 1 ? 1 : -1; let w = rest;
    for (; w < l; w += abstand) { const x = a[0] + u * w, y = a[1] + v * w; z.x.moveTo(x - u * g, y - v * g); z.x.lineTo(x + v * s * g * 1.7, y - u * s * g * 1.7); z.x.lineTo(x + u * g, y + v * g); }
    rest = w - l;
  }
  z.x.fillStyle = GRENZART[1].farbe; z.x.fill();
}
function pfeil(x: CanvasRenderingContext2D, von: [number, number], u: number, v: number, l: number) {
  const k = 5, bx = von[0] + u * l, by = von[1] + v * l;
  for (const [farbe, d] of [[RAND, 3.6], ['#ffffff', 1.7]] as const) { x.strokeStyle = farbe; x.lineWidth = d; x.lineCap = 'round'; x.beginPath(); x.moveTo(...von); x.lineTo(bx, by); x.moveTo(bx - (u - v * 0.6) * k, by - (v + u * 0.6) * k); x.lineTo(bx, by); x.lineTo(bx - (u + v * 0.6) * k, by - (v - u * 0.6) * k); x.stroke(); }
}
const schrift = (x: CanvasRenderingContext2D, t: string, px: number, py: number, mitte = true) => { x.font = '600 13px "Archivo Variable", sans-serif'; x.textAlign = mitte ? 'center' : 'left'; x.lineJoin = 'round'; x.strokeStyle = RAND; x.lineWidth = 4; x.strokeText(t, px, py); x.fillStyle = '#ffffff'; x.fillText(t, px, py); };

export function Plattenkarte({ ebenen, marken, linie, blick, setzeBlick, onWahl }: { ebenen: readonly GeoEbene[]; marken: Marke[]; /** Verlauf des Schnitts */ linie: [Punkt, Punkt] | null; blick?: Punkt; setzeBlick?: (p: Punkt) => void; onWahl: (p: Punkt) => void }) {
  const wahl = ebenen.join(), spur = linie?.flat().join() ?? '';
  const lade = useCallback(async (): Promise<Maler> => {
    const an = new Set(wahl.split(',')), [hoehe, bewegung, platten, beben, vulkane] = await Promise.all([ladeHoehe(), an.has('grenzen') || an.has('bewegung') ? ladeBewegung() : null, an.has('bewegung') ? ladePlattenflaechen() : null, an.has('beben') ? ladeTiefbeben() : null, an.has('vulkane') ? ladeVulkane() : null]);
    await document.fonts.load('600 13px "Archivo Variable"').catch(() => {});
    const s = spur ? spur.split(',').map(Number) : null, pfeile = platten && bewegung ? [-60, -40, -20, 0, 20, 40, 60].flatMap((lat, z) => { const n = Math.round(18 * Math.cos((lat * Math.PI) / 180)); return Array.from({ length: n }, (_, i) => { const ort: Punkt = [-180 + ((i + (z % 2 ? 0.75 : 0.25)) * 360) / n, lat], p = platteBei(platten, ort), o = p && bewegung.omega[p.id]; return o ? { ort, t: tempo(o, ort) } : null; }).filter((x) => !!x); }) : [];
    return (z) => {
      const { x } = z, klein = z.B < 620;
      z.raster((lon, lat) => { const m = wertBei(hoehe, lon, lat), d = wertBei(hoehe, lon + 0.35, lat - 0.35) - m; return grundfarbe(m, 1 + Math.max(-0.35, Math.min(0.35, -d / 3500))); });
      z.netz();
      if (beben) { const g = klein ? 1.6 : 2.2; for (const { bis, farbe } of TIEFENSTUFEN) { const von = bis === 70 ? -1 : bis === 300 ? 70 : 300; x.beginPath(); for (let i = 0; i < beben.n; i++) { const t = beben.tiefe[i] / 10; if (t <= von || t > bis) continue; const p = z.ort([beben.lon[i] / 100, beben.lat[i] / 100]); if (p) x.rect(p[0] - g / 2, p[1] - g / 2, g, g); } x.fillStyle = farbe; x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1; } }
      if (bewegung && an.has('grenzen')) {
        // Die Farbe wird nach Art gesammelt, die Ränder liegen unter allen Linien
        const nach = GRENZART.map((_, art) => ({ type: 'MultiLineString' as const, coordinates: bewegung.grenzen.filter((g) => g.art === art).map((g) => Array.from({ length: g.p.length / 2 }, (_, i) => [g.p[i * 2], g.p[i * 2 + 1]])) }));
        for (const g of nach) z.linie(g, RAND, klein ? 2.6 : 3.6); nach.forEach((g, art) => z.linie(g, GRENZART[art].farbe, klein ? 1.3 : 1.9));
        for (const g of bewegung.grenzen) if (g.art === 1 && g.oben) zaehne(z, g.p, g.oben, klein ? 9 : 13, klein ? 2 : 3);
      }
      if (vulkane) { const g = klein ? 2.4 : 3.4; x.beginPath(); for (const [, lon, lat] of vulkane) { const p = z.ort([lon, lat]); if (p) { x.moveTo(p[0], p[1] - g * 1.2); x.lineTo(p[0] + g, p[1] + g * 0.8); x.lineTo(p[0] - g, p[1] + g * 0.8); x.closePath(); } } x.strokeStyle = RAND; x.lineWidth = 2; x.stroke(); x.fillStyle = VULKANFARBE; x.fill(); }
      const je = Math.max(0.24, Math.min(0.5, z.B / 2200)); // Bildpunkte je mm im Jahr
      for (const { ort, t } of pfeile) { const p = z.ort(ort), q = z.p([ort[0] + (t.ost * 0.02) / Math.cos((ort[1] * Math.PI) / 180), ort[1] + t.nord * 0.02]); if (!p || !q || t.mm < 1) continue; const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); if (l && l < 40) pfeil(x, p, dx / l, dy / l, t.mm * je); }
      if (pfeile.length) { pfeil(x, [8, z.H - 12], 1, 0, 50 * je); schrift(x, '50 mm im Jahr', 8, z.H - 22, false); }
      if (an.has('grenzen') && !klein) for (const [, kurz, lon, lat] of NAMENSORTE) { const p = z.ort([lon, lat]); if (p && (!z.kugel || Math.hypot(p[0] - z.B / 2, p[1] - z.H / 2) < z.H * 0.38)) schrift(x, kurz, ...p); }
      if (s) { const g = { type: 'LineString' as const, coordinates: [[s[0], s[1]], [s[2], s[3]]] }; z.linie(g, RAND, 5); z.linie(g, '#ffffff', 2.4); }
      return [wahl, spur].join('|');
    };
  }, [wahl, spur]);
  return <Weltbild name="Platten, Erdbeben und Vulkane" lade={lade} marken={marken} zeichen={marken.length > 1 && linie ? 'AB' : ''} onWahl={onWahl} onZeiger={LEER} blick={blick} setzeBlick={setzeBlick} was="Die geologischen Karten" />;
}
const LEER = () => {};
