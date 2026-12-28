import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { aendere, useNutzer, wenigBewegung, type Kartenansicht } from '../app/store';
import { Flagge, jahrText, useDaten, useTitel } from '../components/Bausteine';
import { KLIMASTAENDE, klima, klimazonen, lebensraeume } from '../content';
import { KARTENWERTE, KENNZAHLEN, OHNE_WERT, klasseVon, klassenfarben, wertText } from '../content/kennzahlen';
import { ladeLaender, type Kennzahl, type Land } from '../content/laender';
import { TIEFENSTUFEN, VULKANSTUFEN, tagText } from '../geo/ebenen';
import { flaechenmass, ganz, grob, gross, hoehenText, kurzZahl, strecke, zahl } from '../geo/format';
import { flaeche, gradMinuten, koordinaten, laenge, type Punkt } from '../geo/geodaesie';
import { hoeheBei } from '../geo/hoehenkachel';
import { ladeKlima, wertBei } from '../geo/raster';
import { EBENEN, Kartenwerk, STANDARD, STILE, punktVon, type Ebene, type Flaechenwerte, type Fund, type Stil } from '../karte/Kartenwerk';
import { alsGeoJSON, speichere, type Messart, type Messung } from '../karte/ausfuhr';
import { Legende } from './Globus';

type Modus = 'waehlen' | Messart | 'punkt';
const MODI: [Modus, string][] = [['waehlen', 'Auswählen'], ['strecke', 'Strecke messen'], ['flaeche', 'Fläche messen'], ['punkt', 'Punkt setzen']];
const VERKEHR: { ebene: Ebene; name: string; farbe: string }[] = [{ ebene: 'strassen', name: 'Straße', farbe: '#ffb469' }, { ebene: 'bahnen', name: 'Bahnstrecke', farbe: '#f3f1ff' }, { ebene: 'haefen', name: 'Hafen', farbe: '#5fd0e6' }, { ebene: 'flughaefen', name: 'Flughafen', farbe: '#ffffff' }];
const FEHLT: Record<string, string> = { staaten: 'Die Staatsgrenzen', ...Object.fromEntries(EBENEN.map(([e, n]) => [`ebene-${e}`, `Die Ebene „${n}“`])) };
const START = { lon: 15, lat: 30, zoom: 1.6 };
const liesOrt = (q: URLSearchParams) => { const t = (q.get('ort') ?? '').split(',').map(Number); return t.length === 3 && t.every(Number.isFinite) && Math.abs(t[0]) <= 180 && Math.abs(t[1]) <= 90 ? { lon: t[0], lat: Math.max(-85, Math.min(85, t[1])), zoom: Math.max(0.6, Math.min(10, t[2])) } : null; };
export const hoehenAngabe = (m: number | null) => (m === null ? 'keine Höhe verfügbar' : m === 1 ? 'höchstens 1 m über dem Meeresspiegel' : m === -1 ? 'Wasser, höchstens 1 m tief' : hoehenText(m));

export function flaechenwerte(laender: Land[], k: Kennzahl): Flaechenwerte {
  const farben = klassenfarben(k), klassen = farben.map((farbe) => ({ farbe, ids: [] as string[] }));
  for (const l of laender) { const w = l.werte[k]; if (w) klassen[klasseVon(KENNZAHLEN[k].klassen!, w[1])].ids.push(l.id); }
  return { klassen, sonst: OHNE_WERT };
}

export default function Karte() {
  useTitel('Weltkarte');
  const [q, setQ] = useSearchParams(), behaelter = useRef<HTMLDivElement>(null), werk = useRef<Kartenwerk | null>(null), [bereit, setBereit] = useState(false), [fehler, setFehler] = useState('');
  const { daten } = useDaten(ladeLaender), { ansichten, punkte, ruhig } = useNutzer(), land = useMemo(() => new Map(daten?.laender.map((l) => [l.id, l])), [daten]);
  const stil = (q.get('stil') ?? 'relief') in STILE ? ((q.get('stil') ?? 'relief') as Stil) : 'relief', wert = KARTENWERTE.find((k) => k === q.get('wert')) ?? null, stand = KLIMASTAENDE.find((k) => k.id === q.get('klima')) ?? KLIMASTAENDE[3], kugel = q.get('kugel') === '1', landId = q.get('land');
  const ebenen = useMemo(() => new Set((q.has('ebenen') ? q.get('ebenen')!.split(',') : STANDARD).filter((e): e is Ebene => EBENEN.some((x) => x[0] === e))), [q]);
  const [modus, setModus] = useState<Modus>('waehlen'), [messung, setMessung] = useState<Messung | null>(null), [gelaende, setGelaende] = useState(false), [zeiger, setZeiger] = useState<{ p: Punkt; m: number | null } | null>(null), [wahl, setWahl] = useState<{ p: Punkt; m: number | null; funde: Fund[]; zone: number } | null>(null), [region, setRegion] = useState<string | null>(null), [name, setName] = useState(''), [meldung, setMeldung] = useState('');
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  const schalte = (e: Ebene) => { const n = new Set(ebenen); if (!n.delete(e)) n.add(e); setze({ ebenen: [...n].join(',') }); };
  const lage = useRef({ modus, stand: stand.id, setze }); lage.current = { modus, stand: stand.id, setze };

  // Karte aufbauen. Alles Weitere läuft über die Wirkungen darunter.
  useEffect(() => {
    let w: Kartenwerk; const zeit = { n: 0 };
    try { w = new Kartenwerk({ behaelter: behaelter.current!, ansicht: liesOrt(new URLSearchParams(location.search)) ?? START, ruhig: wenigBewegung(), onFehler: (was) => setFehler(`${FEHLT[was] ?? was} ließ sich nicht laden. Prüfe, ob der lokale Server läuft.`) }); }
    catch (e) { console.error(e); setFehler('Die Karte braucht WebGL 2. Dieser Browser stellt es gerade nicht bereit.'); return; }
    werk.current = w; void w.bereit.then(() => { if (werk.current === w) setBereit(true); });
    const klick = async (p: Punkt, x: number, y: number) => {
      const { modus: art, stand: s } = lage.current;
      if (art === 'strecke' || art === 'flaeche') return setMessung((m) => ({ art, punkte: [...(m?.art === art ? m.punkte : []), p] }));
      if (art === 'punkt') return aendere((n) => (n.punkte.length >= 500 ? {} : { punkte: [...n.punkte, { id: crypto.randomUUID(), name: `Punkt ${n.punkte.length + 1}`, lon: p[0], lat: p[1] }] }));
      const funde = await w.finde(p, x, y).catch(() => [] as Fund[]), staat = funde.find((f) => f.art === 'staat')?.eig.id as string | undefined, reg = funde.find((f) => f.art === 'region')?.eig.id as string | undefined;
      const [m, r] = await Promise.all([hoeheBei(p).catch(() => null), ladeKlima(s).catch(() => null)]); if (werk.current !== w) return;
      setWahl({ p, m, funde, zone: r ? wertBei(r, ...p) : 0 }); setRegion(reg ?? null); lage.current.setze({ land: staat ?? null });
    };
    w.karte.on('click', (e) => void klick(punktVon(e.lngLat), e.point.x, e.point.y));
    w.karte.on('mousemove', (e) => { const n = ++zeit.n, p = punktVon(e.lngLat); hoeheBei(p).then((m) => { if (n === zeit.n && werk.current === w) setZeiger({ p, m }); }, () => {}); });
    w.karte.on('mouseout', () => { zeit.n++; setZeiger(null); });
    const c = w.karte.getCanvas(); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const m = w.karte.getCenter(), b = c.getBoundingClientRect(); void klick(punktVon(m), b.width / 2, b.height / 2); } });
    w.karte.on('idle', () => { if (w.vollstaendig) behaelter.current?.setAttribute('data-bereit', 'ja'); });
    const kasten = behaelter.current; return () => { kasten?.removeAttribute('data-bereit'); werk.current = null; setBereit(false); w.schliesse(); };
  }, [ruhig]);

  const ortText = q.get('ort'), ortName = q.get('name'), erstes = useRef(true);
  useEffect(() => { const z = liesOrt(new URLSearchParams({ ort: ortText ?? '' })); if (z && !erstes.current) werk.current?.gehe(z); erstes.current = false; }, [ortText]);
  const ebenenText = [...ebenen].sort().join(',');
  useEffect(() => { void werk.current?.setzeEbenen(new Set(ebenenText.split(',').filter(Boolean) as Ebene[])); }, [ebenenText, ruhig]);
  useEffect(() => { werk.current?.setzeStil(stil); }, [stil, ruhig]);
  useEffect(() => { werk.current?.setzeWerte(wert && daten ? flaechenwerte(daten.laender, wert) : null); }, [wert, daten, ruhig]);
  useEffect(() => { werk.current?.setzeKugel(kugel); }, [kugel, ruhig]);
  useEffect(() => { if (gelaende) werk.current?.setzeGelaende(true); return () => { if (gelaende) werk.current?.setzeGelaende(false); }; }, [gelaende, ruhig]);
  useEffect(() => { if (ebenen.has('klima')) werk.current?.setzeKlima(stand.id).catch(() => setFehler('Die Klimakarte ließ sich nicht laden. Prüfe, ob der lokale Server läuft.')); }, [ebenen, stand.id, ruhig]);
  useEffect(() => { void werk.current?.setzeRegionen(ebenen.has('regionen') ? landId : null); }, [ebenen, landId, ruhig]);
  useEffect(() => { werk.current?.waehle(region ? { art: 'region', id: region } : landId ? { art: 'staat', id: landId } : null).catch(() => {}); }, [landId, region, ruhig]);
  useEffect(() => { werk.current?.setzeMessung(messung); }, [messung, ruhig]);
  const gesucht = useMemo(() => { const z = ortName !== null && liesOrt(new URLSearchParams({ ort: ortText ?? '' })); return z ? { id: 'gesucht', name: ortName, lon: z.lon, lat: z.lat } : null; }, [ortText, ortName]);
  useEffect(() => { werk.current?.setzePunkte(gesucht ? [...punkte, gesucht] : punkte); }, [punkte, gesucht, ruhig]);
  useEffect(() => { const c = behaelter.current; if (c) c.dataset.modus = modus; }, [modus]);

  const waehleModus = (m: Modus) => { setModus(m); if (m === 'strecke' || m === 'flaeche') setMessung({ art: m, punkte: [] }); };
  const sichern = (e: FormEvent) => { e.preventDefault(); const w = werk.current; if (!w) return; const n = name.trim() || `Ansicht ${ansichten.length + 1}`, a: Kartenansicht = { name: n, ...w.ansicht(), kugel, stil, ebenen: [...ebenen], wert: wert ?? '' }; aendere((x) => ({ ansichten: [...x.ansichten.filter((y) => y.name !== n), a] })); setName(''); setMeldung(`„${n}“ gespeichert.`); };
  const oeffne = (a: Kartenansicht) => { setze({ stil: a.stil === 'relief' ? null : a.stil, ebenen: a.ebenen.join(','), wert: a.wert || null, kugel: a.kugel ? '1' : null, ort: null, name: null }); setGelaende(a.neigung > 1); setTimeout(() => werk.current?.gehe(a), 60); };
  const alsBild = async () => { const w = werk.current; if (!w) return; const c = beschriftet(await w.bild(), wert); c.toBlob((b) => { if (b) { speichere(b, 'geography-explorer-karte.png'); setMeldung('Kartenbild gespeichert.'); } }, 'image/png'); };
  const alsDaten = async () => { const f = alsGeoJSON(punkte, messung?.punkte.length ? messung : null), u = werk.current && (region ? await werk.current.umriss({ art: 'region', id: region }) : landId ? await werk.current.umriss({ art: 'staat', id: landId }) : []); f.features.push(...(u ?? [])); speichere(new Blob([JSON.stringify(f, null, 1)], { type: 'application/geo+json' }), 'geography-explorer.geojson'); setMeldung(`${f.features.length} ${f.features.length === 1 ? 'Objekt' : 'Objekte'} als GeoJSON gespeichert.`); };
  const exportierbar = punkte.length > 0 || !!messung?.punkte.length || !!landId, info = wert && KENNZAHLEN[wert], gewaehlt = landId ? land.get(landId) : undefined, zone = wahl && klima.get(wahl.zone);

  return (
    <div className="seite breit">
      <div className="karten-titel"><h1>Weltkarte</h1><p className="leise">Ziehen verschiebt, Mausrad oder zwei Finger zoomen, die rechte Maustaste dreht und neigt. Ein Klick wählt aus.</p></div>
      <div className="buehne gross">
        <div className="buehne-bild">
          <div ref={behaelter} className="karten-flaeche" />
          <span className="karten-mitte" aria-hidden="true" />
          {!bereit && !fehler && <p className="karten-lade" role="status">Karte wird geladen …</p>}
          <div className="ansichten" role="group" aria-label="Werkzeug">{MODI.map(([m, n]) => <button key={m} type="button" className="knopf klein" aria-pressed={modus === m} onClick={() => waehleModus(m)}>{n}</button>)}</div>
          <div className="werkzeuge oben-rechts"><button type="button" className="knopf klein" aria-label="Vergrößern" onClick={() => werk.current?.karte.zoomIn()}>+</button><button type="button" className="knopf klein" aria-label="Verkleinern" onClick={() => werk.current?.karte.zoomOut()}>−</button><button type="button" className="knopf klein" onClick={() => { setGelaende(false); werk.current?.gehe({ ...START, drehung: 0, neigung: 0 }); }}>Ganze Erde</button></div>
          <output className="lesezeile">{zeiger ? `${koordinaten(zeiger.p)}: ${hoehenAngabe(zeiger.m)}` : 'Zeiger auf die Karte halten, um Höhe und Koordinaten zu lesen'}</output>
        </div>
        <aside className="pult" aria-label="Einstellungen der Karte" tabIndex={0}>
          {fehler && <p role="alert">{fehler}</p>}
          {messung && (modus === 'strecke' || modus === 'flaeche') && <Messen m={messung} setze={setMessung} fertig={() => { setModus('waehlen'); setMessung(null); }} />}
          {modus === 'punkt' && <p>Klicke auf die Karte, um einen Punkt zu setzen. Du findest ihn unten unter „Meine Punkte“.</p>}
          {(wahl || gewaehlt) && modus === 'waehlen' && (
            <section className="auswahl erst" aria-live="polite">
              {gewaehlt ? <h2><Flagge land={gewaehlt} /> {gewaehlt.name}</h2> : wahl && <h2>{wahl.funde.some((f) => f.art === 'staat') ? 'Gebiet ohne eigene Seite' : 'Kein Staatsgebiet'}</h2>}
              {gewaehlt && <p>{[gewaehlt.hauptstadt[0] && `Hauptstadt ${gewaehlt.hauptstadt.map((h) => h.name).join(', ')}`, gewaehlt.werte.bev && `${gross(gewaehlt.werte.bev[1])} Einwohner (${gewaehlt.werte.bev[0]})`].filter(Boolean).join('. ')}</p>}
              {gewaehlt && wert && <p><strong>{info!.name}:</strong> {gewaehlt.werte[wert] ? `${wertText(wert, gewaehlt.werte[wert][1])} (${jahrText(gewaehlt.werte[wert][0])})` : 'kein Wert'}</p>}
              {wahl?.funde.filter((f) => f.art !== 'staat').map((f, i) => <FundZeile key={i} f={f} />)}
              {wahl && <dl className="fakten eng"><dt>Koordinaten</dt><dd>{gradMinuten(wahl.p[1], 'breite')}, {gradMinuten(wahl.p[0], 'laenge')}</dd><dt>Höhe</dt><dd>{hoehenAngabe(wahl.m)}</dd>{zone && <><dt>Klima</dt><dd><i className="farbfeld" style={{ background: zone.farbe }} aria-hidden="true" /> {zone.name} ({zone.code})</dd></>}</dl>}
              <div className="reihe">{gewaehlt && <Link className="knopf klein" to={`/land/${gewaehlt.id}`}>Länderseite öffnen</Link>}<button type="button" className="knopf klein" onClick={() => { setWahl(null); setRegion(null); setze({ land: null }); }}>Auswahl aufheben</button></div>
            </section>
          )}
          <div className="regler"><label htmlFor="stil">Kartenbild</label><select id="stil" value={stil} onChange={(e) => setze({ stil: e.target.value === 'relief' ? null : e.target.value })}>{Object.entries(STILE).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
          <div className="regler"><label htmlFor="wert">Länder einfärben nach</label><select id="wert" value={wert ?? ''} onChange={(e) => setze({ wert: e.target.value || null })}><option value="">nichts</option>{KARTENWERTE.map((k) => <option key={k} value={k}>{KENNZAHLEN[k].name}</option>)}</select></div>
          {wert && <Klassen k={wert} laender={daten?.laender ?? []} />}
          <label className="schalter"><input type="checkbox" checked={kugel} onChange={() => setze({ kugel: kugel ? null : '1' })} />Als Kugel zeigen</label>
          <label className="schalter"><input type="checkbox" checked={gelaende} onChange={() => setGelaende(!gelaende)} /><span>Gelände räumlich zeigen<small className="leise"> (6-fach überhöht)</small></span></label>
          <fieldset className="ebenen"><legend>Ebenen</legend>{EBENEN.map(([e, n]) => <label key={e} className="schalter"><input type="checkbox" checked={ebenen.has(e)} onChange={() => schalte(e)} />{n}</label>)}</fieldset>
          {ebenen.has('regionen') && !landId && <p>Verwaltungsgrenzen erscheinen für das gewählte Land. Klicke dafür ein Land an.</p>}
          {ebenen.has('klima') && <><div className="regler"><label htmlFor="stand">Zeitraum der Klimazonen</label><select id="stand" value={stand.id} onChange={(e) => setze({ klima: e.target.value })}>{KLIMASTAENDE.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select>{stand.projektion && <small>Projektion aus Klimamodellen unter der Annahme dieses Ausstoßes, keine Vorhersage.</small>}</div><details><summary>Farben der Klimazonen</summary><Legende titel="" zeilen={klimazonen.map((k) => ({ name: `${k.code}: ${k.name}`, farbe: k.farbe }))} /></details></>}
          {ebenen.has('lebensraeume') && <details><summary>Farben der Lebensräume</summary><Legende titel="" zeilen={lebensraeume} /></details>}
          {(['strassen', 'bahnen', 'haefen', 'flughaefen'] as const).some((e) => ebenen.has(e)) && <Legende titel="Verkehr" zeilen={VERKEHR.filter((v) => ebenen.has(v.ebene))} text="Beim Heranzoomen erscheinen auch kleinere Strecken, Häfen und Flughäfen." />}
          {ebenen.has('beben') && <Legende titel="Tiefe der Erdbeben" zeilen={TIEFENSTUFEN} text="Magnitude ab 6,5. Je größer der Punkt, desto stärker." />}
          {ebenen.has('vulkane') && <Legende titel="Vulkane" zeilen={VULKANSTUFEN} />}
          <section className="auswahl"><h2>Meine Punkte</h2>
            {punkte.length ? <ul className="eigenliste">{punkte.map((p) => <li key={p.id}><input value={p.name} aria-label={`Name von ${p.name}`} maxLength={80} onChange={(e) => aendere((n) => ({ punkte: n.punkte.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)) }))} /><button type="button" className="knopf klein" aria-label={`Zu ${p.name} gehen`} onClick={() => werk.current?.gehe({ lon: p.lon, lat: p.lat, zoom: 5 })}>Zeigen</button><button type="button" className="knopf klein" aria-label={`${p.name} löschen`} onClick={() => aendere((n) => ({ punkte: n.punkte.filter((x) => x.id !== p.id) }))}>×</button></li>)}</ul> : <p className="leise">Noch keine. Wähle oben „Punkt setzen“ und klicke auf die Karte.</p>}
          </section>
          <section className="auswahl"><h2>Meine Ansichten</h2>
            <form className="reihe" onSubmit={sichern}><input className="feld" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Name der Ansicht" aria-label="Name der Ansicht" /><button type="submit" className="knopf klein">Speichern</button></form>
            {ansichten.length > 0 && <ul className="eigenliste">{ansichten.map((a) => <li key={a.name}><span>{a.name}</span><button type="button" className="knopf klein" aria-label={`${a.name} öffnen`} onClick={() => oeffne(a)}>Öffnen</button><button type="button" className="knopf klein" aria-label={`${a.name} löschen`} onClick={() => aendere((n) => ({ ansichten: n.ansichten.filter((x) => x.name !== a.name) }))}>×</button></li>)}</ul>}
          </section>
          <section className="auswahl"><h2>Exportieren</h2>
            <div className="reihe"><button type="button" className="knopf klein" onClick={() => void alsBild()}>Kartenbild (PNG)</button><button type="button" className="knopf klein" disabled={!exportierbar} onClick={() => void alsDaten()}>Daten (GeoJSON)</button></div>
            <p className="leise">GeoJSON enthält deine Punkte, die Messung und den Umriss des gewählten Gebiets.</p><p role="status">{meldung}</p>
          </section>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Grenzen und Orte: <Link to="/quellen#natural-earth">Natural Earth</Link> in der Fassung „DEU“, <Link to="/quellen#umstritten">mehr zu umstrittenen Gebieten</Link>. Relief: <Link to="/quellen#etopo">ETOPO 2022</Link>, Land unter dem Meeresspiegel erscheint in der Farbe des tiefsten Lands. {ebenen.has('klima') && <><Link to="/quellen#koeppen">Klimazonen</Link>. </>}{ebenen.has('lebensraeume') && <><Link to="/quellen#oekoregionen">Lebensräume</Link> ohne Eingriffe des Menschen. </>}{ebenen.has('platten') && <><Link to="/quellen#platten">Plattengrenzen</Link>. </>}{ebenen.has('beben') && <><Link to="/quellen#usgs">Erdbeben</Link>. </>}{ebenen.has('vulkane') && <><Link to="/quellen#ncei-vulkane">Vulkane</Link>. </>}{!kugel && 'Die flache Karte vergrößert Gebiete nahe den Polen stark, Messungen rechnen trotzdem auf dem Ellipsoid. '}{(ebenen.has('strassen') || ebenen.has('bahnen')) && 'Straßen und Bahnen sind eine Auswahl großer Strecken und nicht überall gleich vollständig. '}Schutzgebiete und Geologie fehlen noch, Landnutzung zeigt die Seite <Link to="/leben?feld=acker">Lebensräume</Link>.</span></p>
      </div>
    </div>
  );
}

function Messen({ m, setze, fertig }: { m: Messung; setze: (m: Messung) => void; fertig: () => void }) {
  const f = m.art === 'flaeche' ? flaeche(m.punkte) : null, l = m.art === 'strecke' ? laenge(m.punkte) : 0, n = m.punkte.length;
  return (
    <section className="auswahl erst" aria-live="polite">
      <h2>{m.art === 'strecke' ? 'Strecke' : 'Fläche'}</h2>
      {m.art === 'strecke' ? <p className="messwert">{strecke(l)}</p> : <p className="messwert">{n > 2 ? flaechenmass(f!.m2) : '0 m²'}</p>}
      {n > 2 && f && <p>Umfang {strecke(f.umfang)}</p>}
      <p className="leise">{n < (m.art === 'strecke' ? 2 : 3) ? `Klicke auf die Karte. ${m.art === 'strecke' ? 'Zwei Punkte ergeben eine Strecke.' : 'Drei Punkte ergeben eine Fläche.'}` : 'Kürzeste Verbindungen auf dem Ellipsoid WGS84, ohne Berg und Tal.'}{m.art === 'flaeche' && n > 3 && ' Die Kanten dürfen sich nicht kreuzen.'}</p>
      <div className="reihe"><button type="button" className="knopf klein" disabled={!n} onClick={() => setze({ ...m, punkte: m.punkte.slice(0, -1) })}>Letzten Punkt entfernen</button><button type="button" className="knopf klein" onClick={fertig}>Messung beenden</button></div>
    </section>
  );
}
function FundZeile({ f: { art, eig } }: { f: Fund }) {
  if (art === 'ort') return <p><strong>{eig.name}</strong>{Number(eig.einwohner) > 0 && `, Ballungsraum rund ${grob(Number(eig.einwohner))} Einwohner`}</p>;
  if (art === 'gipfel') return <p><strong>{eig.name}</strong>, {ganz(Number(eig.m))} m</p>;
  if (art === 'vulkan') return <p><strong>Vulkan {eig.name}</strong>{eig.m !== null && `, ${ganz(Number(eig.m))} m`}. Letzter bekannter Ausbruch: {eig.ausbruch}.</p>;
  if (art === 'beben') return <p><strong>Erdbeben, Magnitude {zahl(Number(eig.mag))}</strong> am {tagText(Number(eig.tag))}, Tiefe {eig.tiefe} km. <span className="leise" lang="en">{eig.ort}</span></p>;
  if (art === 'umstritten') return <p><strong>Umstritten: {eig.name}.</strong> {eig.text}</p>;
  if (art === 'region') return <p><strong>{eig.name}</strong>{eig.typ && eig.typ !== 'null' && `, ${eig.typ}`}, rund {ganz(Number(eig.km2))} km²</p>;
  if (art === 'lebensraum') return <p>Natürlicher Lebensraum: <strong>{lebensraeume.find((l) => l.nr === Number(eig.biom))?.name}</strong></p>;
  if (art === 'hafen') return <p><strong>Hafen {eig.name}</strong></p>;
  if (art === 'flughafen') return <p><strong>{/flughafen|airport|air base|airfield/i.test(String(eig.name)) ? eig.name : `Flughafen ${eig.name}`}</strong>{eig.kuerzel && ` (${eig.kuerzel})`}</p>;
  if (art === 'landschaft') return <p><strong>{eig.name}</strong> ({eig.art})</p>;
  return <p>{eig.name}</p>;
}
const grenzText = (g: number[], i: number) => (i === 0 ? `unter ${kurzZahl(g[0])}` : i === g.length ? `ab ${kurzZahl(g.at(-1)!)}` : `${kurzZahl(g[i - 1])} bis unter ${kurzZahl(g[i])}`);
function Klassen({ k, laender }: { k: Kennzahl; laender: Land[] }) {
  const i = KENNZAHLEN[k], g = i.klassen!, farben = klassenfarben(k), jahre = laender.flatMap((l) => (l.werte[k]?.[0] ? [l.werte[k][0]] : [])).sort((a, b) => a - b), h = [...new Set(jahre)].sort((a, b) => jahre.filter((x) => x === b).length - jahre.filter((x) => x === a).length)[0];
  return <><Legende titel={i.einheit} zeilen={[...farben.map((farbe, n) => ({ farbe, name: grenzText(g, n) })), { farbe: OHNE_WERT, name: 'kein Wert' }]} /><p className="leise">{i.erklaerung}{h ? (jahre[0] === jahre.at(-1) ? ` Alle Werte gelten für ${h}.` : ` Die meisten Werte gelten für ${h}, einzelne sind älter (ab ${jahre[0]}).`) : ''}</p></>;
}
/** Setzt Legende und Quellen unter das Kartenbild. Ohne sie wäre eine weitergegebene Karte nicht zu verstehen. */
function beschriftet(karte: HTMLCanvasElement, k: Kennzahl | null): HTMLCanvasElement {
  const f = devicePixelRatio || 1, b = karte.width / f, g = k ? KENNZAHLEN[k].klassen! : [], farben = k ? [...klassenfarben(k), OHNE_WERT] : [], namen = k ? [...farben.slice(0, -1).map((_, i) => grenzText(g, i)), 'kein Wert'] : [], mass = document.createElement('canvas').getContext('2d')!; mass.font = '13px "Archivo Variable", sans-serif';
  const felder: { x: number; z: number; i: number }[] = []; let x = 16, z = 0; namen.forEach((n, i) => { const w = 24 + mass.measureText(n).width + 18; if (x + w > b - 10) { x = 16; z++; } felder.push({ x, z, i }); x += w; });
  const kopf = k ? 34 + (z + 1) * 22 : 6, fuss = b < 700 ? 50 : 32, c = document.createElement('canvas'); c.width = karte.width; c.height = karte.height + (kopf + fuss) * f; const t = c.getContext('2d')!; t.fillStyle = '#07161c'; t.fillRect(0, 0, c.width, c.height); t.drawImage(karte, 0, 0); t.setTransform(f, 0, 0, f, 0, karte.height); t.textBaseline = 'middle';
  if (k) { t.font = '600 14px "Archivo Variable", sans-serif'; t.fillStyle = '#ecf1ec'; t.fillText(`${KENNZAHLEN[k].name}, ${KENNZAHLEN[k].einheit}`, 16, 20, b - 32); t.font = '13px "Archivo Variable", sans-serif'; for (const { x: fx, z: fz, i } of felder) { const y = 44 + fz * 22; t.fillStyle = farben[i]; t.fillRect(fx, y - 7, 14, 14); t.fillStyle = '#ecf1ec'; t.fillText(namen[i], fx + 21, y); } }
  t.font = '12px "Archivo Variable", sans-serif'; t.fillStyle = '#a9c0c2'; const zeilen = ['Geography Explorer. Karte: Natural Earth, Relief: NOAA ETOPO 2022', `${k ? (k === 'hdi' ? 'Werte: UNDP (CC BY 3.0 IGO). ' : 'Werte: Weltbank (CC BY 4.0), World Factbook. ') : ''}Weitere Ebenen siehe Quellen der Anwendung`];
  if (b < 700) zeilen.forEach((s, i) => t.fillText(s, 16, kopf + 14 + i * 18, b - 32)); else t.fillText(`${zeilen[0]}. ${zeilen[1]}`, 16, kopf + 14, b - 32);
  return c;
}
