import { useCallback } from 'react';
import { mesh } from 'topojson-client';
import type { MultiLineString } from 'geojson';
import { lebensraeume } from '../content';
import type { Lebensfeld, Tierart } from '../content/schema';
import type { Punkt } from '../geo/geodaesie';
import { ladeJson, nummerRoh } from '../geo/raster';
import { ladeStaatenGrob } from '../geo/staaten';
import type { Marke } from '../karte/marke';
import { MEERFARBE, OHNE, RAND, Weltbild, matt, rgb, type Maler, type Zeichner } from '../karte/Weltbild';
import { klasse, type Klasse } from '../klima/farben';
import { NUTZUNGEN, REICHE, SCHUTZSTUFEN, anteilBei, ladeFunde, ladeLeben, ladeNutzung, trenneFunde, type Fund, type Nutzung, type Regionen } from './daten';

const k = (g: number[], f: string[]): Klasse[] => f.map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity })), P = [1, 10, 25, 50, 75];
export const LEBENSFELD: Record<Lebensfeld, { name: string; einheit: string; klassen: Klasse[] }> = {
  biom: { name: 'Lebensräume', einheit: '', klassen: [] }, reich: { name: 'Reiche der Tier- und Pflanzenwelt', einheit: '', klassen: [] },
  baum: { name: 'Heimische Baumarten', einheit: 'Arten je Ökoregion', klassen: k([25, 50, 100, 250, 500, 1000, 2000], ['#4d5a55', '#4b6d5c', '#4a8262', '#5a9a5f', '#82b259', '#b3c85a', '#dcde6c', '#fbf3a6']) },
  schutz: { name: 'Wie viel Natur übrig ist', einheit: '', klassen: [] },
  acker: { name: 'Ackerland', einheit: '% der Fläche', klassen: k(P, ['#5c6b64', '#8a8550', '#b89a45', '#dfb03c', '#f5cf5a', '#fff0a8']) },
  weide: { name: 'Weideland', einheit: '% der Fläche', klassen: k(P, ['#5c6b64', '#86725c', '#ab7d58', '#cd8c57', '#e8ab74', '#ffd6ab']) },
};
export const istNutzung = (f: Lebensfeld): f is Nutzung => (NUTZUNGEN as string[]).includes(f);
export const HEIMAT = '#ffffff', FREMD = '#ff6fa8', RIFF = '#ff8a73';
export const biomfarbe = (b: number) => lebensraeume.find((l) => l.nr === b)!.farbe;
/** Farbe je Ökoregion für die Karten, die nicht vom Jahr abhängen */
export function regionsfarben(t: Regionen, feld: Exclude<Lebensfeld, Nutzung>): number[] {
  const kl = LEBENSFELD[feld].klassen, eis = rgb(biomfarbe(0));
  return t.biom.map((b, i) => { if (feld === 'biom') return rgb(biomfarbe(b)); if (feld === 'reich') return t.reich[i] < 0 ? OHNE : rgb(REICHE[t.reich[i]].farbe); if (feld === 'schutz') return b ? rgb(SCHUTZSTUFEN[t.schutz[i] - 1].farbe) : eis; const v = t.baum[i]; return v === null ? OHNE : rgb(kl[klasse(kl, v)].farbe); });
}
/** Funde: heimisch als Kreis, eingeführt als Raute, damit die Form auch ohne Farbe zählt */
function zeichneFunde(z: Zeichner, funde: Fund[], fremd: boolean) {
  const { x } = z, r = z.B < 620 ? 1.8 : 2.8; x.fillStyle = fremd ? FREMD : HEIMAT; x.strokeStyle = RAND; x.lineWidth = z.B < 620 ? 0.8 : 1.2;
  for (const f of funde) { const o = z.ort([f[0], f[1]]); if (!o) continue; x.beginPath(); if (fremd) { const d = r * 1.35; x.moveTo(o[0], o[1] - d); x.lineTo(o[0] + d, o[1]); x.lineTo(o[0], o[1] + d); x.lineTo(o[0] - d, o[1]); x.closePath(); } else x.arc(o[0], o[1], r, 0, 7); x.fill(); x.stroke(); }
}

/** `nur` hebt ein Biom hervor, alles andere wird gedämpft. Mit Art tritt die ganze Karte zurück. */
export function Lebenskarte({ feld, jahr, nur, art, riffe, marken, onWahl, onZeiger }: { feld: Lebensfeld; jahr: number; nur: number | null; art: Tierart | null; riffe: boolean; marken: Marke[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const lade = useCallback(async (): Promise<Maler> => {
    const [l, topo, nutzung, funde, riff] = await Promise.all([ladeLeben(), ladeStaatenGrob(), istNutzung(feld) ? ladeNutzung(jahr) : null, art ? ladeFunde() : null, riffe ? ladeJson<MultiLineString>('leben/riffe.json') : null]);
    const kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z), blass = (f: number) => (art ? matt(f, 0.5) : f), daempfe = l.t.biom.map((b) => nur !== null && b !== nur);
    let farbe: (lon: number, lat: number) => number;
    if (nutzung && istNutzung(feld)) { const kl = LEBENSFELD[feld].klassen, f = kl.map((x) => blass(rgb(x.farbe))), m = f.map((x) => matt(x, 0.4)), w = nutzung[feld], ohne = blass(OHNE); farbe = (lon, lat) => { const g = nummerRoh(l.raster, lon, lat); if (g < 0) return MEERFARBE; const v = anteilBei(w, [lon, lat]); return v === null ? ohne : (daempfe[g] ? m : f)[klasse(kl, v)]; }; }
    else { const f = regionsfarben(l.t, feld as Exclude<Lebensfeld, Nutzung>).map((x, g) => blass(daempfe[g] ? matt(x, 0.28) : x)); farbe = (lon, lat) => { const g = nummerRoh(l.raster, lon, lat); return g < 0 ? MEERFARBE : f[g]; }; }
    const teile = art && funde && trenneFunde(art, funde[art.latein] ?? []);
    return (z) => {
      z.raster(farbe); z.linie(kueste, RAND, 0.7); z.netz();
      if (riff) { z.linie(riff, RAND, 3.4); z.linie(riff, RIFF, 2); }
      if (teile) { zeichneFunde(z, teile.heimat, false); zeichneFunde(z, teile.fremd, true); }
      return [feld, istNutzung(feld) && jahr, nur !== null && `nur${nur}`, art?.id, riffe && 'riffe'].filter(Boolean).join('-');
    };
  }, [feld, jahr, nur, art, riffe]);
  return <Weltbild name={art ? `Funde: ${art.name}` : `${LEBENSFELD[feld].name}${istNutzung(feld) ? ` im Jahr ${jahr}` : ''}`} lade={lade} marken={marken} zeichen="" onWahl={onWahl} onZeiger={onZeiger} was="Die Karten der Lebensräume" />;
}
