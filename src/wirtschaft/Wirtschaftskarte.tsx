import { useCallback, useMemo } from 'react';
import { feature, mesh } from 'topojson-client';
import type { FeatureCollection } from 'geojson';
import { folge } from '../content/kennzahlen';
import type { Land } from '../content/laender';
import type { Punkt } from '../geo/geodaesie';
import { flaechenVon, ladeStaatenFein, ladeStaatenGrob } from '../geo/staaten';
import { ladeNetz, ladeOrte } from '../karte/verkehr';
import { MEERFARBE, OHNE, RAND, Weltbild, matt, rgb, type Maler } from '../karte/Weltbild';
import { klasse, type Klasse } from '../klima/farben';
import { landrahmen } from '../mensch/Menschenkarte';
import { AB, ladeKarte, type Wirtschaftsfeld } from './daten';

const k = (g: number[]): Klasse[] => folge(g.length + 1).map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity }));
/** `bis`: letztes Jahr, für das die Quelle genug Länder hat */
export const FELDER: Record<Wirtschaftsfeld, { name: string; legende: string; einheit: string; ab: number; bis: number; klassen: Klasse[] }> = {
  bipp: { name: 'Wirtschaftsleistung je Kopf', legende: 'Bruttoinlandsprodukt je Kopf nach Kaufkraft, in internationalen Dollar', einheit: 'Dollar', ab: 1990, bis: 2025, klassen: k([2500, 5000, 10000, 20000, 40000, 60000]) },
  bauern: { name: 'Arbeit in der Landwirtschaft', legende: 'Beschäftigte in Landwirtschaft, Forst und Fischerei in %', einheit: '% der Beschäftigten', ab: 1991, bis: 2025, klassen: k([2, 5, 15, 30, 50]) },
  energie: { name: 'Energieverbrauch je Kopf', legende: 'Verbrauch von Primärenergie in kWh je Kopf und Tag', einheit: 'kWh je Kopf und Tag', ab: 1990, bis: 2024, klassen: k([10, 25, 50, 100, 150, 250]) },
  fossil: { name: 'Strom aus Kohle, Öl und Gas', legende: 'Anteil an der Stromerzeugung in %', einheit: '% des Stroms', ab: 1990, bis: 2021, klassen: k([10, 30, 50, 70, 90]) },
  handel: { name: 'Außenhandel', legende: 'Ausfuhr und Einfuhr zusammen in % der Wirtschaftsleistung', einheit: '% der Wirtschaftsleistung', ab: 1990, bis: 2025, klassen: k([30, 50, 75, 100, 150]) },
  gaeste: { name: 'Gäste aus dem Ausland', legende: 'Ankünfte im Jahr je 100 Einwohner', einheit: 'Ankünfte je 100 Einwohner', ab: 1995, bis: 2019, klassen: k([5, 20, 50, 100, 300]) },
};
/** So stark bleiben die Länderfarben, wenn das Verkehrsnetz darüber liegt */
export const BLASS = 0.45;
export const WEGE = { strassen: { name: 'Straßen', farbe: '#ff9f4a' }, bahnen: { name: 'Bahnstrecken', farbe: '#e9ddff' }, haefen: { name: 'Häfen', farbe: '#5fd0e6' }, flughaefen: { name: 'Flughäfen', farbe: '#ffffff' } } as const;
export type Weg = keyof typeof WEGE;

/** Kennzahl je Land, darüber auf Wunsch das Verkehrsnetz. Herangeholt zeigt die Karte auch Nebenstrecken und kleinere Häfen. */
export function Wirtschaftskarte({ feld, jahr, land, nah, wege, onWahl, onZeiger }: { feld: Wirtschaftsfeld; jahr: number; land: Land | null; nah: boolean; /** Namen mit Komma, damit der Wert beim Zeichnen gleich bleibt */ wege: string; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const ausschnitt = useMemo(() => (nah && land ? landrahmen(land.rahmen) : undefined), [nah, land]);
  const lade = useCallback(async (): Promise<Maler> => {
    const an = (w: Weg) => wege.split(',').includes(w), [topo, werte, strassen, bahnen, haefen, flughaefen] = await Promise.all([nah ? ladeStaatenFein() : ladeStaatenGrob(), ladeKarte(), an('strassen') ? ladeNetz('strassen') : null, an('bahnen') ? ladeNetz('bahnen') : null, an('haefen') ? ladeOrte('haefen') : null, an('flughaefen') ? ladeOrte('flughaefen') : null]);
    const flaechen = flaechenVon(topo), innen = mesh(topo, topo.objects.staaten, (a, z) => a !== z), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z), eigen = land && flaechen.find((f) => f.properties.id === land.id), kl = FELDER[feld].klassen, blass = (f: number) => (wege ? matt(f, BLASS) : f), hex = (f: number) => `#${f.toString(16).padStart(6, '0')}`;
    const netze = ([['strassen', strassen], ['bahnen', bahnen]] as const).flatMap(([art, t]) => (t ? [{ art, teile: (feature(t, t.objects[art]) as FeatureCollection).features }] : [])), punkte = ([['haefen', haefen], ['flughaefen', flughaefen]] as const).flatMap(([art, l]) => (l ? [{ art, l: l.filter((o) => o[3] <= (nah ? 9 : 4)) }] : []));
    return (z) => {
      z.raster(() => MEERFARBE); for (const f of flaechen) { const v = werte.felder[feld][f.properties.id]?.[jahr - AB]; z.flaeche(f, hex(blass(v === null || v === undefined ? OHNE : rgb(kl[klasse(kl, v)].farbe)))); }
      z.linie(innen, 'rgb(7 22 28 / 0.55)', nah ? 1.1 : 0.6); z.linie(kueste, RAND, 0.8); z.netz();
      for (const { art, teile } of netze) for (const f of [...teile].reverse()) { const neben = f.properties!.rang === 1; if (neben && !nah) continue; z.linie(f as never, WEGE[art].farbe, nah ? (neben ? 0.8 : 1.8) : 0.55); }
      if (eigen) z.linie(eigen, '#ffffff', nah ? 2 : 1.5);
      for (const { art, l } of punkte) for (const [, lon, lat] of l) { const o = z.ort([lon, lat]); if (!o) continue; const { x } = z; x.beginPath(); x.arc(o[0], o[1], nah ? 4 : z.B < 620 ? 1.8 : 2.8, 0, 7); x.fillStyle = WEGE[art].farbe; x.fill(); x.strokeStyle = '#07161c'; x.lineWidth = 1; x.stroke(); }
      return [feld, jahr, land?.id, nah && 'nah', wege].filter(Boolean).join('-');
    };
  }, [feld, jahr, land, nah, wege]);
  return <Weltbild name={`${FELDER[feld].name} ${jahr}${nah && land ? `, ${land.name}` : ''}`} lade={lade} marken={[]} ausschnitt={ausschnitt} onWahl={onWahl} onZeiger={onZeiger} was="Die Wirtschaftskarten" />;
}
