import { useCallback, useEffect, useMemo, useState } from 'react';
import { mesh } from 'topojson-client';
import type { Punkt } from '../geo/geodaesie';
import { ladeStaatenGrob } from '../geo/staaten';
import { Stroemung, type Fluss } from '../karte/Stroemung';
import { Weltbild, rgb, type Maler } from '../karte/Weltbild';
import type { Marke } from '../karte/marke';
import { OHNE, feldBei, ladeMonat, ladeWind, zelle, type Wind } from './daten';
import { FELDER, klasse, type Feld } from './farben';

const KEIN_WERT = 0x3a4a50;
export function Klimakarte({ feld, monat, mitWind, marken, onWahl, onZeiger }: { feld: Feld; monat: number; mitWind: boolean; marken: Marke[]; onWahl: (p: Punkt) => void; onZeiger: (p: Punkt | null) => void }) {
  const [wind, setWind] = useState<Wind | null>(null);
  const lade = useCallback(async (): Promise<Maler> => {
    const [topo, w] = await Promise.all([ladeStaatenGrob(), feld === 'druck' ? ladeWind(monat) : ladeMonat(feld, monat)]), kl = FELDER[feld].klassen(monat === 0), farben = kl.map((k) => rgb(k.farbe)), teiler = feld === 'p' && monat === 0 ? 1 : 10;
    const innen = mesh(topo, topo.objects.staaten, (a, z) => a !== z), kueste = mesh(topo, topo.objects.staaten, (a, z) => a === z);
    return (z) => {
      z.raster((lon, lat) => { const v = 'druck' in w ? feldBei(w.druck, lon, lat) : w.werte[zelle(lon, lat)]; return v === OHNE ? KEIN_WERT : farben[klasse(kl, v / teiler)]; });
      z.linie(innen, 'rgb(7 22 28 / 0.35)', 0.6); z.linie(kueste, 'rgb(7 22 28 / 0.9)', 1); z.netz(); return `${feld}-${monat}`;
    };
  }, [feld, monat]);
  useEffect(() => { let an = true; if (!mitWind) { setWind(null); return; } ladeWind(monat).then((w) => { if (an) setWind(w); }, (e: unknown) => console.error(e)); return () => { an = false; }; }, [mitWind, monat]);
  const fluss = useMemo((): Fluss | null => wind && ((lon, lat) => [feldBei(wind.u, lon, lat) / 100, feldBei(wind.v, lon, lat) / 100]), [wind]);
  return <Weltbild name={FELDER[feld].name} lade={lade} marken={marken} onWahl={onWahl} onZeiger={onZeiger} was="Die Klimadaten">{(m) => <Stroemung mass={m} fluss={fluss} grad={0.05} farbe={feld === 'p' ? '#e0246e' : '#0b1c24'} />}</Weltbild>;
}
