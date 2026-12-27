import type { MultiLineString } from 'geojson';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { feature } from 'topojson-client';
import { wenigBewegung } from '../app/store';
import { Flagge, useDaten, useTitel } from '../components/Bausteine';
import { Pegelregler } from '../components/Pegelregler';
import { KLIMASTAENDE, klima, klimazonen } from '../content';
import { ladeLaender } from '../content/laender';
import { TIEFENSTUFEN, VULKANSTUFEN, bebenGroesse, ladeBeben, ladePlatten, ladeVulkane, tiefenfarbe } from '../geo/ebenen';
import { gross, hoehenText, zahl } from '../geo/format';
import { koordinaten } from '../geo/geodaesie';
import { einmal, ladeHoehe, ladeJson, ladeKlima, ladeSchwelle, wertBei, type Raster } from '../geo/raster';
import { PEGELSTAENDE, meeresAnteil } from '../globus/pegel';
import Reliefglobus from '../globus/Reliefglobus';
import type { Lage, LinienEbene, Name, PunktEbene, Welt } from '../globus/Welt';

const EBENEN = [['grenzen', 'Staatsgrenzen'], ['namen', 'Namen'], ['klima', 'Klimazonen'], ['platten', 'Plattengrenzen'], ['beben', 'Starke Erdbeben seit 1950'], ['vulkane', 'Vulkane'], ['netz', 'Gradnetz']] as const;
type Ebene = (typeof EBENEN)[number][0];
const lade = () => einmal('globus-seite', async () => { const [l, hoehe, schwelle] = await Promise.all([ladeLaender(), ladeHoehe(), ladeSchwelle()]); return { land: new Map(l.laender.map((x) => [x.id, x])), hoehe, anteil: meeresAnteil(schwelle) }; });
const ladeNamen = () => einmal('globus-namen', async (): Promise<Name[]> => {
  const [s, m] = await Promise.all([ladeJson<[string, string, number, number, number][]>('karten/staaten-namen.json'), ladeJson<[string, number, number, number, string][]>('karten/meere.json')]);
  return [...s.map(([, name, lon, lat, rang]) => ({ name, lon, lat, rang })), ...m.filter((x) => x[4] === 'ocean' || x[4] === 'sea').map(([name, lon, lat, rang]) => ({ name, lon, lat, rang: rang + 0.6 }))];
});

export default function Globus() {
  useTitel('Globus');
  const [q, setQ] = useSearchParams(), ebenen = useMemo(() => new Set((q.get('ebenen') ?? 'grenzen,namen').split(',') as Ebene[]), [q]);
  const stand = KLIMASTAENDE.find((k) => k.id === q.get('klima')) ?? KLIMASTAENDE[3];
  const [ueber, setUeber] = useState(20), [dreht, setDreht] = useState(false), [welt, setWelt] = useState<Welt | null>(null), [ort, setOrt] = useState<Lage | null>(null), [wahl, setWahl] = useState<{ id: string | null; ort: Lage } | null>(null);
  const { daten } = useDaten(lade), [klimaRaster, setKlimaRaster] = useState<{ id: string; raster: Raster<Uint8Array> } | null>(null), [linien, setLinien] = useState<Record<string, LinienEbene | null>>({}), [punkte, setPunkte] = useState<Record<string, PunktEbene | null>>({}), [namen, setNamen] = useState<Name[]>(), [fehlt, setFehlt] = useState('');
  const inAdresse = Number(q.get('pegel') ?? 0), [pegel, setPegel] = useState(() => (Number.isFinite(inAdresse) ? Math.min(80, Math.max(-11000, inAdresse)) : 0));
  const setze = useCallback((k: string, v: string | null) => setQ((alt) => { const n = new URLSearchParams(alt); if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  const schalte = (e: Ebene) => { const n = new Set(ebenen); if (!n.delete(e)) n.add(e); setze('ebenen', [...n].filter(Boolean).join(',')); };

  // Beim Ziehen ändert sich der Pegel sehr oft. Browser begrenzen, wie oft die Adresse wechseln darf, deshalb folgt sie erst danach.
  useEffect(() => { if (pegel === inAdresse) return; const t = setTimeout(() => setze('pegel', pegel ? String(pegel) : null), 300); return () => clearTimeout(t); }, [pegel, inAdresse, setze]);

  const mitKlima = ebenen.has('klima');
  useEffect(() => { let an = true; if (mitKlima) ladeKlima(stand.id).then((raster) => { if (an) setKlimaRaster({ id: stand.id, raster }); }, () => { if (an) setFehlt('Die Klimakarte'); }); return () => { an = false; }; }, [mitKlima, stand.id]);
  // Alle Ebenen kommen erst, wenn sie eingeschaltet werden.
  const [mitPlatten, mitBeben, mitVulkane, mitNamen] = (['platten', 'beben', 'vulkane', 'namen'] as const).map((e) => ebenen.has(e));
  useEffect(() => {
    let an = true; const fehler = (was: string) => () => { if (an) setFehlt(was); };
    if (!mitPlatten) setLinien((l) => ({ ...l, platten: null })); else ladePlatten().then((t) => { if (an) setLinien((l) => ({ ...l, platten: { farbe: '#ffb38a', deckkraft: 0.95, linien: feature(t, t.objects.grenzen).features.flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : (f.geometry as MultiLineString).coordinates)) as Lage[][] } })); }, fehler('Die Plattengrenzen'));
    return () => { an = false; };
  }, [mitPlatten]);
  useEffect(() => { let an = true; if (!mitBeben) setPunkte((p) => ({ ...p, beben: null })); else ladeBeben().then((b) => { if (an) setPunkte((p) => ({ ...p, beben: { punkte: b.map(([lon, lat, m, t]) => ({ lon, lat, groesse: bebenGroesse(m), farbe: tiefenfarbe(t) })) } })); }, () => { if (an) setFehlt('Die Erdbeben'); }); return () => { an = false; }; }, [mitBeben]);
  useEffect(() => { let an = true; if (!mitVulkane) setPunkte((p) => ({ ...p, vulkane: null })); else ladeVulkane().then((v) => { if (an) setPunkte((p) => ({ ...p, vulkane: { punkte: v.map((x) => ({ lon: x[1], lat: x[2], groesse: 7, farbe: VULKANSTUFEN[x[5] - 1].farbe })) } })); }, () => { if (an) setFehlt('Die Vulkane'); }); return () => { an = false; }; }, [mitVulkane]);
  useEffect(() => { let an = true; if (mitNamen) ladeNamen().then((n) => { if (an) setNamen(n); }, () => { if (an) setFehlt('Die Namen'); }); return () => { an = false; }; }, [mitNamen]);

  const einstellung = useMemo(() => ({ pegel, ueberhoehung: ueber, netz: ebenen.has('netz'), dreht, namen: mitNamen, klima: mitKlima && klimaRaster?.id === stand.id ? { raster: klimaRaster.raster, farben: klimazonen.map((k) => k.farbe) } : null }), [pegel, ueber, ebenen, dreht, mitNamen, mitKlima, klimaRaster, stand.id]);
  const land = wahl?.id ? daten?.land.get(wahl.id) : undefined, zone = wahl && mitKlima && klimaRaster ? klima.get(wertBei(klimaRaster.raster, ...wahl.ort)) : undefined, stufe = PEGELSTAENDE.find((p) => p.m === pegel);
  return (
    <div className="seite breit">
      <div className="karten-titel"><h1>Globus</h1><p className="leise">Ziehen dreht, Mausrad oder zwei Finger zoomen, ein Klick wählt ein Land. Mit der Tastatur: Pfeile, Plus, Minus und Eingabe.</p></div>
      <div className="buehne gross">
        <div className="buehne-bild">
          <Reliefglobus einstellung={einstellung} grenzen={ebenen.has('grenzen')} wahl={wahl?.id ?? null} linien={linien} punkte={punkte} namen={namen} beschreibung="Drehbarer Globus mit Relief und wählbaren Ebenen" onZeiger={setOrt} onWahl={(id, l) => setWahl({ id, ort: l })} onWelt={setWelt} />
          <div className="werkzeuge"><button type="button" className="knopf klein" onClick={() => welt?.zoome(0.75)} aria-label="Vergrößern">+</button><button type="button" className="knopf klein" onClick={() => welt?.zoome(1.33)} aria-label="Verkleinern">−</button><button type="button" className="knopf klein" onClick={() => welt?.fliege([15, 25], 4.4)}>Ganze Erde</button><button type="button" className="knopf klein" aria-pressed={dreht} disabled={wenigBewegung()} title={wenigBewegung() ? 'Abgeschaltet, weil weniger Bewegung gewählt ist' : undefined} onClick={() => setDreht(!dreht)}>Drehen</button></div>
          <output className="lesezeile">{ort && daten ? `${koordinaten(ort)}: ${hoehenText(wertBei(daten.hoehe, ...ort))}` : 'Zeiger auf den Globus halten, um Höhe und Koordinaten zu lesen'}</output>
        </div>
        <aside className="pult" aria-label="Einstellungen des Globus" tabIndex={0}>
          <Pegelregler pegel={pegel} setze={setPegel} />
          {daten && <p className="leise">{zahl(daten.anteil(pegel) * 100)} % der Erde liegen unter Meer.</p>}
          {stufe && stufe.m !== 0 && <p>{stufe.text}</p>}
          <div className="regler"><label htmlFor="ueber">Überhöhung <output>{ueber === 1 ? 'keine' : `${ueber}-fach`}</output></label><input id="ueber" type="range" min={1} max={60} value={ueber} onChange={(e) => setUeber(Number(e.target.value))} /><small>Ohne Überhöhung wäre selbst der Everest auf diesem Globus nur 0,14 % des Radius hoch.</small></div>
          <fieldset className="ebenen"><legend>Ebenen</legend>{EBENEN.map(([e, n]) => <label key={e} className="schalter"><input type="checkbox" checked={ebenen.has(e)} onChange={() => schalte(e)} />{n}</label>)}</fieldset>
          {fehlt && <p role="alert">{fehlt} ließ sich nicht laden. Prüfe, ob der lokale Server läuft.</p>}
          {mitKlima && <div className="regler"><label htmlFor="stand">Zeitraum der Klimazonen</label><select id="stand" value={stand.id} onChange={(e) => setze('klima', e.target.value)}>{KLIMASTAENDE.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>{stand.projektion && <small>Projektion aus Klimamodellen unter der Annahme dieses Ausstoßes, keine Vorhersage.</small>}</div>}
          {mitBeben && <Legende titel="Tiefe der Erdbeben" zeilen={TIEFENSTUFEN} text="Magnitude ab 6,5. Je größer der Punkt, desto stärker." />}
          {mitVulkane && <Legende titel="Vulkane" zeilen={VULKANSTUFEN} />}
          {wahl && (
            <section className="auswahl" aria-live="polite">
              {land ? <><h2><Flagge land={land} /> {land.name}</h2><p>{[land.hauptstadt[0]?.name && `Hauptstadt ${land.hauptstadt[0].name}`, land.werte.bev && `${gross(land.werte.bev[1])} Einwohner (${land.werte.bev[0]})`].filter(Boolean).join(', ')}</p></> : <h2>{wahl.id ? 'Gebiet ohne eigene Seite' : 'Kein Staatsgebiet'}</h2>}
              <p className="leise">{koordinaten(wahl.ort)}{daten && <>, {hoehenText(wertBei(daten.hoehe, ...wahl.ort))}</>}</p>
              {zone && <p><i className="farbfeld" style={{ background: zone.farbe }} aria-hidden="true" /> {zone.name} ({zone.code}): {zone.kurz}</p>}
              <div className="reihe">{land && <Link className="knopf klein" to={`/land/${land.id}`}>Länderseite öffnen</Link>}<Link className="knopf klein" to={`/karte?ort=${wahl.ort[0].toFixed(3)},${wahl.ort[1].toFixed(3)},5`}>Auf der Karte zeigen</Link><button type="button" className="knopf klein" onClick={() => setWahl(null)}>Auswahl aufheben</button></div>
            </section>
          )}
        </aside>
        <p className="modell"><strong>Was der Globus vereinfacht</strong><span>Höhen sind Mittelwerte über Zellen von rund 10 km, Gipfel erscheinen deshalb niedriger. Meeresspiegel: Der Boden bleibt starr, Eis, Sedimente und die Hebung des Landes sind nicht berücksichtigt. Quellen: <Link to="/quellen#etopo">ETOPO 2022</Link>, <a href="https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-9/" target="_blank" rel="noreferrer">IPCC AR6, Kapitel 9</a>. {mitKlima && <Link to="/quellen#koeppen">Klimazonen</Link>}</span></p>
      </div>
    </div>
  );
}
export const Legende = ({ titel, zeilen, text }: { titel: string; zeilen: { name: string; farbe: string }[]; text?: string }) => <div className="legende-block"><strong>{titel}</strong><ul>{zeilen.map((z) => <li key={z.name}><i style={{ background: z.farbe }} aria-hidden="true" />{z.name}</li>)}</ul>{text && <small>{text}</small>}</div>;
