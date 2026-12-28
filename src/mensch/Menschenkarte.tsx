import { useCallback, useMemo } from 'react';
import { mesh } from 'topojson-client';
import { ladeLaender, type Land } from '../content/laender';
import type { Punkt } from '../geo/geodaesie';
import { flaechenVon, ladeStaatenFein, ladeStaatenGrob } from '../geo/staaten';
import { beschrifte } from '../karte/beschrifte';
import { MEERFARBE, OHNE, RAND, Weltbild, matt, rgb, type Ausschnitt, type Maler } from '../karte/Weltbild';
import { klasse, type Klasse } from '../klima/farben';
import { dichteAus, dichteRoh, ladeDichte, ladeKartendaten, ladeLandwerte, ladeStaedte, type Landfeld } from './daten';

export type Menschenfeld = 'dichte' | Landfeld;
const k = (g: number[], f: string[]): Klasse[] => f.map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity }));
export const MENSCHENFELDER: Record<Menschenfeld, { name: string; /** steht über der Legende */ legende: string; /** folgt auf einen einzelnen Wert */ einheit: string; klassen: Klasse[] }> = {
  dichte: { name: 'Bevölkerungsdichte', einheit: 'Einwohner je km²', legende: 'Einwohner je km²', klassen: k([1, 5, 25, 100, 500, 2500], ['#33474d', '#3d6672', '#3f8b8f', '#6fb28a', '#c8cf6a', '#f6c04a', '#fff3c4']) },
  median: { name: 'Mittleres Alter', einheit: 'Jahre', legende: 'Mittleres Alter in Jahren', klassen: k([20, 25, 30, 35, 40, 45], ['#f6d66b', '#d9c274', '#a9b283', '#7a9d93', '#5686a0', '#4668a3', '#4a4a94']) },
  kinder: { name: 'Kinder je Frau', einheit: 'Kinder', legende: 'Kinder je Frau', klassen: k([1.5, 2.1, 3, 4, 5, 6], ['#4a4a94', '#4a78a6', '#66a3a5', '#a5be86', '#ddc766', '#e79a45', '#d0602f']) },
  netto: { name: 'Zu- und Abwanderung', einheit: 'je 1000 Einwohner im Jahr', legende: 'Zuwanderung minus Abwanderung je 1000 Einwohner im Jahr', klassen: k([-10, -3, -1, 1, 3, 10], ['#a8431f', '#d97a45', '#ecc09c', '#8f9b98', '#a4c9e4', '#4f97d4', '#1f5da6']) },
};
export const HER = '#7fd6e6', HIN = '#ffab5c', STADT = '#ffffff';
export type Wege = 'her' | 'hin' | null;
export const radius = (tausend: number, B: number) => Math.sqrt(tausend / 1000) * (B < 620 ? 1.25 : 2.3);
/** Rahmen eines Landes mit etwas Rand, nie kleiner als sechs Grad */
export function landrahmen([w, s, o, n]: Land['rahmen']): Ausschnitt { const b = Math.max(6, (o - w) * 1.1), h = Math.max(4, (n - s) * 1.1), x = (w + o) / 2, y = (s + n) / 2; return [x - Math.min(180, b / 2), Math.max(-89, y - h / 2), x + Math.min(180, b / 2), Math.min(89, y + h / 2)]; }

/** Bevölkerungskarte: Dichte im Raster oder Kennzahl je Land, dazu Städte, Wanderungswege und das gewählte Land groß */
export function Menschenkarte({ feld, jahr, land, nah, staedte, wege, onWahl, onZeiger }: { feld: Menschenfeld; jahr: number; land: Land | null; nah: boolean; staedte: boolean; wege: Wege; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const ausschnitt = useMemo(() => (nah && land ? landrahmen(land.rahmen) : undefined), [nah, land]);
  const lade = useCallback(async (): Promise<Maler> => {
    const [topo, dichte, werte, orte, l, alle] = await Promise.all([nah ? ladeStaatenFein() : ladeStaatenGrob(), feld === 'dichte' ? ladeDichte(jahr) : null, feld === 'dichte' ? null : ladeKartendaten(), staedte ? ladeStaedte() : null, wege && land ? ladeLandwerte(land.id) : null, wege ? ladeLaender() : null]);
    const kl = MENSCHENFELDER[feld].klassen, blass = (f: number) => (wege ? matt(f, 0.5) : f), farben = kl.map((x) => blass(rgb(x.farbe))), hex = (f: number) => `#${f.toString(16).padStart(6, '0')}`, innen = mesh(topo, topo.objects.staaten, (a, z) => a !== z), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z), flaechen = flaechenVon(topo), eigen = land && flaechen.find((f) => f.properties.id === land.id);
    const tafel = dichte && Uint32Array.from({ length: 256 }, (_, v) => { const d = dichteAus(v); return d === null ? MEERFARBE : farben[klasse(kl, d)]; }), j = werte?.jahre.indexOf(jahr) ?? -1, sj = orte ? orte.jahre.indexOf(jahr) : -1;
    const ort = new Map(alle?.laender.map((x) => [x.id, x.punkt])), strom = l?.wanderung && (wege === 'her' ? l.wanderung.von : l.wanderung.nach).slice(0, 10).filter((s) => ort.has(s[0])), dicke = strom?.length ? Math.sqrt(strom[0][2]) : 1;
    await document.fonts.load('600 13px "Archivo Variable"').catch(() => {});
    return (z) => {
      z.raster(dichte && tafel ? (lon, lat) => tafel[dichteRoh(dichte, lon, lat)] : () => MEERFARBE);
      if (werte) for (const f of flaechen) { const v = werte[feld as Landfeld][f.properties.id]?.[j]; z.flaeche(f, hex(v === null || v === undefined ? blass(OHNE) : farben[klasse(kl, v)])); }
      z.linie(innen, dichte ? 'rgb(255 255 255 / 0.22)' : 'rgb(7 22 28 / 0.5)', nah ? 1.1 : 0.6); z.linie(kueste, RAND, 0.8); z.netz(); if (eigen) z.linie(eigen, '#ffffff', nah ? 2 : 1.5);
      const { x } = z; x.lineCap = 'round';
      if (strom && land) for (const [id, , n] of [...strom].reverse()) { const g = { type: 'LineString' as const, coordinates: [ort.get(id)!, land.punkt] }, d = Math.max(1, (Math.sqrt(n) / dicke) * (z.B < 620 ? 5 : 9)); z.linie(g, RAND, d + 2); z.linie(g, wege === 'her' ? HER : HIN, d); }
      if (strom) beschrifte(z, strom.slice(0, z.B < 620 ? 3 : 7).map((s) => ({ ort: ort.get(s[0])!, name: alle!.laender.find((q) => q.id === s[0])!.name, farbe: wege === 'her' ? HER : HIN })));
      if (orte && sj >= 0) {
        const da = orte.staedte.filter((s) => s[5][sj] >= (nah ? 750 : 1000) && z.ort([s[2], s[3]])).sort((a, b) => b[5][sj] - a[5][sj]), f = nah ? 2 : 1;
        for (const s of da) { const o = z.ort([s[2], s[3]])!; x.beginPath(); x.arc(o[0], o[1], radius(s[5][sj], z.B) * f, 0, 7); x.fillStyle = 'rgb(255 255 255 / 0.42)'; x.fill(); x.strokeStyle = STADT; x.lineWidth = 1; x.stroke(); }
        if (!wege) beschrifte(z, da.filter((s) => { const o = z.ort([s[2], s[3]])!; return o[0] > 0 && o[0] < z.B && o[1] > 0 && o[1] < z.H; }).slice(0, z.B < 620 ? 4 : 12).map((s) => ({ ort: [s[2], s[3]] as Punkt, name: s[0], farbe: STADT })));
      }
      return [feld, jahr, land?.id, nah && 'nah', staedte && 'staedte', wege].filter(Boolean).join('-');
    };
  }, [feld, jahr, land, nah, staedte, wege]);
  return <Weltbild name={`${MENSCHENFELDER[feld].name} ${jahr}${nah && land ? `, ${land.name}` : ''}`} lade={lade} marken={[]} ausschnitt={ausschnitt} onWahl={onWahl} onZeiger={onZeiger} was="Die Bevölkerungskarten" />;
}
