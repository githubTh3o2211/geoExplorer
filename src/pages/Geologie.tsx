import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { SearchBox } from '../components/SearchBox';
import { geologiethemen } from '../content';
import type { GeoEbene, Geologiethema } from '../content/schema';
import { Erdaufbau } from '../erde/Erdaufbau';
import { Plattenkarte, VULKANFARBE } from '../erde/Plattenkarte';
import { Querschnitt } from '../erde/Querschnitt';
import { GRENZART, ladeBewegung, ladePlattenflaechen, ladeTiefbeben, naechsteGrenze, platteBei } from '../erde/daten';
import { tempo } from '../erde/drehung';
import { SCHNITTE, schnitt } from '../erde/schnitt';
import { TIEFENSTUFEN, ladeVulkane } from '../geo/ebenen';
import { NBSP, ganz, himmelsrichtung, zahl } from '../geo/format';
import { entfernung, koordinaten, type Punkt } from '../geo/geodaesie';
import { ladeHoehe } from '../geo/raster';
import { alsText, liesMarke, type Marke } from '../karte/marke';

const EBENEN: Record<GeoEbene, string> = { grenzen: 'Plattengrenzen', bewegung: 'Bewegung der Platten', beben: 'Erdbeben ab Magnitude 5,5 seit 1980', vulkane: 'Vulkane' };
const ALLE = Object.keys(EBENEN) as GeoEbene[]; // Reihenfolge im Bedienfeld und in der Adresse
const ladeAlles = async () => { const [bewegung, platten, beben, vulkane, hoehe] = await Promise.all([ladeBewegung(), ladePlattenflaechen(), ladeTiefbeben(), ladeVulkane(), ladeHoehe()]); return { ...bewegung, platten, beben, vulkane, hoehe }; };
type Alles = Awaited<ReturnType<typeof ladeAlles>>;
const GRUPPE: Record<Geologiethema['gruppe'], string> = { innen: 'Kräfte aus dem Erdinneren', aussen: 'Kräfte an der Oberfläche', boden: 'Böden' };
export const KUERZESTER = 200, LAENGSTER = 3500;
/** „japan“ oder „140,38;130,42“ */
function liesSchnitt(q: string | null) {
  const bekannt = SCHNITTE.find((s) => s.id === (q ?? 'japan')); if (bekannt) return bekannt;
  const [a, b] = (q ?? '').split(';').map(liesMarke); return a && b ? { id: 'eigen', name: 'von A nach B', a: a.ort, b: b.ort, text: 'Eigene Linie.' } : SCHNITTE[0];
}

export default function Geologie() {
  useTitel('Geologie');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), roh = q.get('ebenen') ?? 'grenzen,beben', ebenen = useMemo(() => ALLE.filter((e) => roh.split(',').includes(e)), [roh]);
  const kugel = q.get('kugel') === '1', ort = q.get('punkt'), punkt = useMemo(() => liesMarke(ort), [ort]), schnittText = q.get('schnitt'), wahl = useMemo(() => liesSchnitt(schnittText), [schnittText]);
  const [blick, setBlick] = useState<Punkt>([140, 20]), [neu, setNeu] = useState<{ a: Punkt | null } | null>(null), [meldung, setMeldung] = useState('');
  const { daten, fehler } = useDaten(ladeAlles);
  const setze = useCallback((w: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(w)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);

  const s = useMemo(() => { try { const x = schnitt(wahl.a, wahl.b); return x.laenge >= KUERZESTER && x.laenge <= LAENGSTER ? x : null; } catch { return null; } }, [wahl]);
  const klick = (p: Punkt) => {
    if (!neu) { setze({ punkt: alsText(p) }); return; }
    if (!neu.a) { setNeu({ a: p }); setMeldung('Punkt A steht. Wähle jetzt Punkt B.'); return; }
    let km = 0; try { km = schnitt(neu.a, p).laenge; } catch { /* gleiche oder gegenüberliegende Punkte zählen als zu kurz */ }
    if (km < KUERZESTER || km > LAENGSTER) { setMeldung(`Die Linie ist ${ganz(km)}${NBSP}km lang. Möglich sind ${ganz(KUERZESTER)} bis ${ganz(LAENGSTER)}${NBSP}km. Wähle Punkt B neu.`); return; }
    setze({ schnitt: `${alsText(neu.a)};${alsText(p)}` }); setNeu(null); setMeldung('Der Schnitt steht unter der Karte.');
  };
  const marken: Marke[] = neu ? (neu.a ? [{ ort: neu.a, name: 'A' }] : []) : s ? [{ ort: wahl.a, name: 'A' }, { ort: wahl.b, name: 'B' }, ...(punkt ? [punkt] : [])] : punkt ? [punkt] : [];
  const zurKarte = () => document.getElementById('plattenkarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const zeige = (z: NonNullable<Geologiethema['zeige']>) => { setNeu(null); setMeldung(''); setze({ ebenen: z.ebenen.join(), ...(z.schnitt && { schnitt: z.schnitt }), ...(z.punkt && { punkt: alsText([z.punkt[0], z.punkt[1]], z.punkt[2]) }) }); if (z.punkt) setBlick([z.punkt[0], z.punkt[1]]); else if (z.schnitt) setBlick(liesSchnitt(z.schnitt).a); if (z.schnitt) document.getElementById('schnitt')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' }); else zurKarte(); };
  return (
    <div className="seite breit">
      <div className="karten-titel" id="plattenkarte"><h1>Geologie</h1><p className="leise">Wo Platten aneinandergrenzen, bebt die Erde. Ein Klick auf die Karte zeigt, wie schnell sich diese Stelle bewegt.</p></div>
      <div className="buehne klima">
        <div className="klima-bild"><Plattenkarte ebenen={ebenen} marken={marken} linie={!neu && s ? [wahl.a, wahl.b] : null} blick={kugel ? blick : undefined} setzeBlick={kugel ? setBlick : undefined} onWahl={klick} />
          {ebenen.some((e) => e !== 'bewegung') && <ul className="legende" aria-label="Zeichenerklärung">
            {ebenen.includes('grenzen') && GRENZART.map((g, i) => <li key={g.kurz}><i className="strich" style={{ background: g.farbe }} aria-hidden="true" />{g.name}{i === 1 && ' (Zähne auf der oberen Platte)'}</li>)}
            {ebenen.includes('beben') && TIEFENSTUFEN.map((t) => <li key={t.name}><i style={{ background: t.farbe }} aria-hidden="true" />Beben {t.name}</li>)}
            {ebenen.includes('vulkane') && <li><i className="dreieck" style={{ background: VULKANFARBE }} aria-hidden="true" />Vulkan</li>}
          </ul>}
        </div>
        <aside className="pult" aria-label="Ebenen und gewählter Ort" tabIndex={0}>
          <fieldset className="ebenen"><legend>Ebenen</legend>{ALLE.map((e) => <label key={e} className="schalter"><input type="checkbox" checked={ebenen.includes(e)} onChange={() => setze({ ebenen: ALLE.filter((x) => (x === e ? !ebenen.includes(e) : ebenen.includes(x))).join() })} />{EBENEN[e]}</label>)}</fieldset>
          <div className="reihe"><button type="button" className="knopf klein" aria-pressed={kugel} onClick={() => setze({ kugel: kugel ? null : '1' })}>Als Globus</button><button type="button" className="knopf klein" aria-pressed={!!neu} onClick={() => { setNeu(neu ? null : { a: null }); setMeldung(neu ? '' : 'Wähle Punkt A auf der Karte.'); }}>{neu ? 'Abbrechen' : 'Eigenen Schnitt ziehen'}</button></div>
          <p className="klima-meldung" role="status">{meldung}</p>
          <div className="auswahl"><h2>{punkt ? punkt.name : 'Ein Ort'}</h2>{punkt ? (daten ? <Ort marke={punkt} daten={daten} /> : <Lade fehler={fehler} was="Plattendaten" />) : <p className="leise">Klick auf die Karte oder suche einen Ort.</p>}<SearchBox schwebend name="Ort auf der Plattenkarte suchen" waehle={(t) => { setze({ punkt: alsText(t.punkt!, t.art === 'Koordinaten' ? '' : t.titel) }); setBlick(t.punkt!); }} /></div>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Plattengrenzen und Bewegungen: <QuellenLink id="platten" kurz="Modell PB2002" />. Es beschreibt das Mittel der letzten Jahrmillionen, nicht die Messung eines einzelnen Jahres. Die Pfeile gelten gegenüber dem Mittel aller Platten. Beben: <QuellenLink id="usgs" kurz="Katalog des USGS" />. Vulkane: <QuellenLink id="ncei-vulkane" kurz="NOAA" />, nur solche mit datiertem Ausbruch in den letzten rund 10.000 Jahren.</span></p>
      </div>

      <section className="abschnitt" id="schnitt" aria-labelledby="schnitt-titel">
        <h2 id="schnitt-titel">Schnitt durch die Erde</h2>
        <p className="vorspann">Von oben sieht man nur, wo es bebt. Im Schnitt wird sichtbar, wie eine Platte in den Mantel sinkt.</p>
        <div className="reihe" role="group" aria-label="Schnitt wählen">{SCHNITTE.map((x) => <button key={x.id} type="button" className="knopf klein" aria-pressed={wahl === x} onClick={() => { setze({ schnitt: x.id }); setBlick(x.a); }}>{x.name}</button>)}<button type="button" className="knopf klein" onClick={() => { setNeu({ a: null }); setMeldung('Wähle Punkt A auf der Karte.'); zurKarte(); }}>Eigene Linie</button></div>
        {wahl.id !== 'eigen' && <p>{wahl.text}</p>}
        {!s ? <p className="hinweis">Diese Linie ist zu kurz oder zu lang. Möglich sind {ganz(KUERZESTER)} bis {ganz(LAENGSTER)}{NBSP}km.</p> : daten ? <Querschnitt name={wahl.name} s={s} hoehe={daten.hoehe} beben={daten.beben} grenzen={daten.grenzen} platten={daten.platten} /> : <Lade fehler={fehler} was="Erdbeben und Höhen" />}
      </section>

      <section className="abschnitt" id="erdaufbau" aria-labelledby="aufbau-titel">
        <h2 id="aufbau-titel">Bis zum Mittelpunkt</h2>
        <p className="vorspann">Kein Bohrloch reicht tiefer als gut zwölf Kilometer. Was darunter liegt, verraten Erdbebenwellen. Zieh den Regler in die Tiefe.</p>
        <Erdaufbau />
        <p className="leise klima-hinweis">Werte aus dem <QuellenLink id="prem" kurz="Referenzmodell PREM" /> von 1981. Es beschreibt eine Erde, die in jeder Richtung gleich aufgebaut ist. Druck und Schwerkraft sind hier aus der Dichte berechnet. Die Diagramme beginnen in 5{NBSP}km Tiefe.</p>
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Geologie verstehen" />
        {(Object.keys(GRUPPE) as (keyof typeof GRUPPE)[]).map((g) => <div key={g} className="themengruppe"><h3>{GRUPPE[g]}</h3>
          <Koerper name={`Themen: ${GRUPPE[g]}`} teile={geologiethemen.filter((t) => t.gruppe === g).map((t) => ({ id: t.id, titel: t.titel, inhalt: <Themenseite thema={t}>{(t.zeige || t.ort || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" onClick={() => zeige(t.zeige!)}>Ansehen: {t.zeige.text}</button>}{t.ort && <Link className="knopf klein" to={`/karte?ort=${t.ort.lon},${t.ort.lat},${t.ort.zoom}&name=${encodeURIComponent(t.ort.name)}`}>Auf der Weltkarte: {t.ort.name}</Link>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} /></div>)}
      </section>
    </div>
  );
}

const mm = (v: number) => `${v < 1 ? 'weniger als 1' : ganz(v)}${NBSP}mm im Jahr`;
function Ort({ marke, daten }: { marke: Marke; daten: Alles }) {
  const { ort } = marke, p = platteBei(daten.platten, ort), o = p && daten.omega[p.id], t = o ? tempo(o, ort) : null, g = naechsteGrenze(daten.grenzen, ort), name = (id: string) => daten.platten.find((x) => x.id === id)?.name ?? id;
  const nah = useMemo(() => { const b = daten.beben; let n = 0, tief = 0, stark = 0; for (let i = 0; i < b.n; i++) { if (Math.abs(b.lat[i] / 100 - ort[1]) > 2.8 || entfernung(ort, [b.lon[i] / 100, b.lat[i] / 100]) > 300_000) continue; n++; tief = Math.max(tief, b.tiefe[i] / 10); stark = Math.max(stark, b.mag[i] / 100); } return { n, tief, stark }; }, [daten, ort]);
  const vulkan = useMemo(() => daten.vulkane.map((v) => ({ name: v[0], km: entfernung(ort, [v[1], v[2]]) / 1000 })).reduce((a, b) => (b.km < a.km ? b : a)), [daten, ort]);
  const [weit, rechts] = g.v, quer = Math.abs(weit) >= 1 ? `${weit > 0 ? 'Die Platten entfernen sich dort um' : 'Die Platten nähern sich dort um'} ${mm(Math.abs(weit))}` : '', seit = Math.abs(rechts) >= 1 ? `${quer ? ' und verschieben sich seitlich um' : 'Die Platten gleiten dort aneinander vorbei, um'} ${mm(Math.abs(rechts))}` : '';
  return (
    <dl className="fakten eng gestapelt">
      {marke.name !== koordinaten(ort) && <><dt>Lage</dt><dd>{koordinaten(ort)}</dd></>}
      <dt>Platte</dt><dd>{p?.name ?? 'keine Angabe'}</dd>
      {t && <><dt>Bewegung</dt><dd>{mm(t.mm)}{t.mm >= 1 && ` nach ${himmelsrichtung(t.richtung)}`}</dd></>}
      <dt>Nächste Plattengrenze</dt><dd>{g.km < 10 ? `unter 10${NBSP}km` : `rund ${ganz(Number(g.km.toPrecision(2)))}${NBSP}km`} entfernt, {GRENZART[g.g.art].kurz}: {name(g.g.a)} und {name(g.g.b)}.{(quer || seit) && ` ${quer}${seit}.`}</dd>
      <dt>Beben im Umkreis von 300{NBSP}km</dt><dd>{nah.n ? `${ganz(nah.n)} seit 1980 ab Magnitude 5,5, das stärkste mit ${zahl(nah.stark)}, das tiefste in ${ganz(nah.tief)}${NBSP}km` : 'keines ab Magnitude 5,5 seit 1980'}</dd>
      <dt>Nächster Vulkan</dt><dd>{vulkan.name}, {vulkan.km < 10 ? `unter 10${NBSP}km` : `${ganz(Number(vulkan.km.toPrecision(2)))}${NBSP}km`} entfernt</dd>
    </dl>
  );
}
