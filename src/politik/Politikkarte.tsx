import { useCallback, useMemo } from 'react';
import { mesh } from 'topojson-client';
import type { Land } from '../content/laender';
import type { Organisation } from '../content/schema';
import type { Punkt } from '../geo/geodaesie';
import { flaechenVon, ladeStaatenFein, ladeStaatenGrob } from '../geo/staaten';
import { MEERFARBE, RAND, Weltbild, type Maler } from '../karte/Weltbild';
import { landrahmen } from '../mensch/Menschenkarte';
import { SEKTOREN, STATUS, ZONEN, amJahresende, formVon, istBundesstaat, ladeAntarktis, ladeGrenzen, ladeMeer, mitglieder, type Politikfeld } from './daten';

export const FARBEN = { mitglied: '#5fb3a3', neu: '#f7d774', ehemals: '#a0603f', sonst: '#33474c', bund: '#f0a04b', einheit: '#34849c', gebiet: '#33413f', wahl: '#f7d774', land: '#3b4745' };
const JAHRESKARTE: Politikfeld[] = ['bund', 'grenzen'];
export const hatJahre = (f: Politikfeld) => JAHRESKARTE.includes(f);

/** `gebiet`: Gebietscode der historischen Karte, `blick` nur für die Antarktis */
export function Politikkarte({ feld, jahr, bund, laender, land, gebiet, nah, blick, setzeBlick, name, onWahl, onZeiger }: { feld: Politikfeld; jahr: number; bund: Organisation; laender: Land[] | null; land: Land | null; gebiet: string | null; nah: boolean; blick: Punkt; setzeBlick: (p: Punkt) => void; name: string; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const pol = feld === 'antarktis', ausschnitt = useMemo(() => (nah && land && !pol ? landrahmen(land.rahmen) : undefined), [nah, land, pol]), zeit = hatJahre(feld) ? jahr : 0;
  const lade = useCallback(async (): Promise<Maler> => {
    if (!laender) return new Promise(() => {}); // Die Länder kommen gleich, dann beginnt das Laden neu.
    const stand = [feld, feld === 'bund' && bund.id, zeit || null, feld === 'grenzen' ? gebiet : land?.id, nah && !pol && 'nah'].filter(Boolean).join('-');
    if (feld === 'grenzen') {
      const d = await ladeGrenzen(), da = amJahresende(d.gebiete, zeit), w = gebiet ? da.find((g) => g.properties.id === gebiet) : null, haupt = w ? w.properties.herr || Number(w.properties.id) : 0;
      return (z) => {
        z.raster(() => MEERFARBE); for (const g of da) z.flaeche(g, STATUS[g.properties.art].farbe);
        for (const g of da) z.linie(g, 'rgb(7 22 28 / 0.7)', nah ? 1 : 0.6); z.netz();
        if (haupt) for (const g of da) if (g !== w && (g.properties.herr === haupt || Number(g.properties.id) === haupt)) z.linie(g, 'rgb(255 255 255 / 0.65)', 1);
        if (w) z.linie(w, '#ffffff', 2.2); return stand;
      };
    }
    const [topo, meer, pole] = await Promise.all([nah && !pol ? ladeStaatenFein() : ladeStaatenGrob(), feld === 'meer' ? ladeMeer() : null, pol ? ladeAntarktis() : null]), nach = new Map(laender.map((l) => [l.id, l])), m = feld === 'bund' ? mitglieder(bund, laender, zeit) : null;
    const flaechen = flaechenVon(topo), innen = mesh(topo, topo.objects.staaten, (a, z) => a !== z), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z), eigen = land && flaechen.find((f) => f.properties.id === land.id);
    const farbe = (id: string) => { const l = nach.get(id); if (m) return FARBEN[m.get(id)?.lage ?? 'sonst']; if (feld === 'form') return (l && formVon(l)?.farbe) ?? FARBEN.gebiet; if (feld === 'aufbau') return l?.staatsform ? (istBundesstaat(l) ? FARBEN.bund : FARBEN.einheit) : FARBEN.gebiet; return FARBEN.land; };
    return (z) => {
      z.raster(() => MEERFARBE);
      if (meer) for (const f of meer) { const p = f.properties; z.flaeche(f, land && p.art === 'eigen' && p.staaten.includes(land.id) ? FARBEN.wahl : ZONEN[p.art].farbe); }
      if (meer) for (const f of meer) z.linie(f, 'rgb(7 22 28 / 0.55)', 0.6);
      for (const f of flaechen) z.flaeche(f, farbe(f.properties.id));
      if (pole) for (const a of pole.features) { const s = SEKTOREN[a.properties.id]; z.x.globalAlpha = 0.42; z.flaeche(a, s.farbe); z.x.globalAlpha = 1; z.linie(a, s.farbe, a.properties.id === land?.id ? 3 : 1.4); }
      z.linie(innen, 'rgb(7 22 28 / 0.6)', nah ? 1.1 : 0.6); z.linie(kueste, RAND, 0.8); z.netz(); if (eigen && !pol) z.linie(eigen, '#ffffff', nah ? 2 : 1.5);
      if (pole) { const { x } = z; x.font = `600 ${z.B < 620 ? 12 : 15}px "Archivo Variable", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; for (const [id, s] of Object.entries(SEKTOREN)) { const o = z.ort(s.ort), n = id === 'GBR' ? 'Ver. Königreich' : nach.get(id)?.name; if (!o || !n) continue; x.strokeStyle = '#07161c'; x.lineWidth = 4; x.strokeText(n, ...o); x.fillStyle = '#ffffff'; x.fillText(n, ...o); } }
      return stand;
    };
  }, [feld, zeit, bund, laender, land, gebiet, nah, pol]);
  return <Weltbild name={name} lade={lade} marken={[]} ausschnitt={ausschnitt} blick={pol ? blick : undefined} setzeBlick={pol ? setzeBlick : undefined} onWahl={onWahl} onZeiger={onZeiger} was="Die politischen Karten" />;
}
