import type { MultiLineString } from 'geojson';
import { useEffect, useRef, useState } from 'react';
import { mesh } from 'topojson-client';
import { useNutzer, wenigBewegung } from '../app/store';
import { ladeHoehe, ladeMaske, ladeSchwelle } from '../geo/raster';
import { flaechenVon, ladeStaatenGrob } from '../geo/staaten';
import type { Einstellung, Lage, LinienEbene, Name, PunktEbene, Welt } from './Welt';

interface Props {
  einstellung: Partial<Einstellung>; grenzen?: boolean; wahl?: string | null; linien?: Record<string, LinienEbene | null>; punkte?: Record<string, PunktEbene | null>; namen?: Name[];
  start?: Lage; abstand?: number; versatz?: boolean; beschreibung: string; onZeiger?: (l: Lage | null) => void; onWahl?: (id: string | null, l: Lage) => void; onWelt?: (w: Welt | null) => void;
}
/** React-Hülle um den Globus. Lädt Three.js und die Raster erst, wenn sie gebraucht werden. */
export default function Reliefglobus({ einstellung, grenzen = true, wahl = null, linien, punkte, namen, start = [15, 25], abstand = 4.4, versatz = false, beschreibung, onZeiger, onWahl, onWelt }: Props) {
  const leinwand = useRef<HTMLCanvasElement>(null), schrift = useRef<HTMLCanvasElement>(null), [welt, setWelt] = useState<Welt | null>(null), [fehler, setFehler] = useState(''), { ruhig } = useNutzer();
  const rueck = useRef({ onZeiger, onWahl, onWelt }); rueck.current = { onZeiger, onWahl, onWelt };
  useEffect(() => {
    let an = true, w: Welt | undefined;
    Promise.all([import('./Welt'), ladeHoehe(), ladeSchwelle(), ladeMaske(), ladeStaatenGrob()]).then(([{ Welt }, hoehe, schwelle, maske, topo]) => {
      if (!an || !leinwand.current) return;
      w = new Welt({ leinwand: leinwand.current, schrift: schrift.current!, hoehe, schwelle, maske, staaten: flaechenVon(topo), start, abstand, versatz, ruhig: wenigBewegung(), fein: innerWidth > 700 && (navigator.hardwareConcurrency ?? 4) > 3, onZeiger: (l) => rueck.current.onZeiger?.(l), onWahl: (id, l) => rueck.current.onWahl?.(id, l) });
      setWelt(w); rueck.current.onWelt?.(w);
    }).catch((e: unknown) => { console.error(e); if (an) setFehler(e instanceof Error && /WebGL/i.test(e.message) ? 'Der Globus braucht WebGL 2. Dieser Browser stellt es gerade nicht bereit.' : 'Der Globus ließ sich nicht laden. Prüfe, ob der lokale Server läuft und die Geodaten gebaut sind.'); });
    return () => { an = false; w?.schliesse(); setWelt(null); rueck.current.onWelt?.(null); };
    // Startlage und Versatz gelten nur beim Aufbau.
  }, [ruhig]);
  const { pegel, ueberhoehung, netz, dreht, klima, namen: mitNamen } = einstellung;
  useEffect(() => { if (welt) welt.setze({ pegel: pegel ?? 0, ueberhoehung: ueberhoehung ?? 20, netz: !!netz, dreht: !!dreht && !wenigBewegung(), namen: !!mitNamen }); }, [welt, pegel, ueberhoehung, netz, dreht, mitNamen]);
  useEffect(() => { welt?.setze({ klima: klima ?? null }); }, [welt, klima]);
  useEffect(() => { welt?.waehle(wahl); }, [welt, wahl]);
  useEffect(() => { if (namen) welt?.setzeNamen(namen); }, [welt, namen]);
  useEffect(() => { if (!welt) return; let an = true; if (!grenzen) return welt.linien('grenzen', null); void ladeStaatenGrob().then((t) => { if (!an) return; const l = mesh(t, t.objects.staaten, (a, b) => a !== b) as MultiLineString; welt.linien('grenzen', { linien: l.coordinates as Lage[][], farbe: '#f2f4ee', deckkraft: 0.42 }); }); return () => { an = false; }; }, [welt, grenzen]);
  useEffect(() => { if (welt) for (const [k, l] of Object.entries(linien ?? {})) welt.linien(k, l); }, [welt, linien]);
  useEffect(() => { if (welt) for (const [k, p] of Object.entries(punkte ?? {})) welt.punkte(k, p); }, [welt, punkte]);
  return (
    <>
      <canvas ref={leinwand} className="relief" tabIndex={0} role="application" aria-label={beschreibung} />
      <canvas ref={schrift} className="relief-schrift" aria-hidden="true" />
      {fehler ? <p className="meldung" role="alert">{fehler}</p> : !welt && <p className="meldung" role="status">Relief wird geladen …</p>}
    </>
  );
}
