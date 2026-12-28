import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { wenigBewegung } from '../app/store';
import { Koerper, Lade, QuellenLink, Stufenwahl, Themenseite, useDaten, useTitel } from '../components/Bausteine';
import { Linien, type Laengsachse } from '../components/Linien';
import { SearchBox } from '../components/SearchBox';
import { wasserthemen } from '../content';
import type { Wasserthema } from '../content/schema';
import { NBSP, ganz, grob, zahl } from '../geo/format';
import { koordinaten, type Punkt } from '../geo/geodaesie';
import { alsText, liesMarke } from '../karte/marke';
import { klassenText } from '../klima/farben';
import { Kreislauf, Vorraete } from '../wasser/Kreislauf';
import { gebietBei, gebietName, ladeWasser, quelle, wasserweg, zielText, type Wasser as Daten, type Wasserweg } from '../wasser/daten';
import { OZEANFARBEN, WASSERFELDER, Wasserkarte, type Wasserfeld } from '../wasser/Wasserkarte';

const STANDARD = '7.09,49.56,Bostalsee', KM: Laengsachse = { kopf: 'Strecke', achse: (v) => `${ganz(v)} km`, wert: (v) => `nach ${ganz(v)}${NBSP}km`, luecke: Infinity };
const menge = (q: number) => `${q < 1 ? 'unter 1' : zahl(Number(q.toPrecision(3)))}${NBSP}m³/s`, km = (v: number) => `${ganz(v < 100 ? Math.round(v) : Math.round(v / 10) * 10)}${NBSP}km`, prozent = (v: number | null) => (v === null ? 'kein Wert' : v > 0 && v < 1 ? `unter 1${NBSP}%` : `${ganz(v)}${NBSP}%`);
const groesste = (w: Daten) => Object.keys(w.t.gebiet).map(Number).sort((a, b) => w.t.flaeche[b] - w.t.flaeche[a]);

export default function Wasser() {
  useTitel('Wasser an Land');
  const [q, setQ] = useSearchParams(), { hash } = useLocation(), feld = ((q.get('feld') ?? '') in WASSERFELDER ? q.get('feld') : 'ozean') as Wasserfeld, ortText = q.get('ort') ?? STANDARD, marke = useMemo(() => liesMarke(ortText), [ortText]), nah = q.get('nah') === '1';
  const { daten, fehler } = useDaten(ladeWasser), weg = useMemo(() => (daten && marke ? wasserweg(daten, marke.ort) : null), [daten, marke]), [wert, setWert] = useState(''), [meldung, setMeldung] = useState('');
  const setze = useCallback((neu: Record<string, string | null>) => setQ((alt) => { const n = new URLSearchParams(alt); for (const [k, v] of Object.entries(neu)) if (v === null) n.delete(k); else n.set(k, v); return n; }, { replace: true }), [setQ]);
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  const liste = useMemo(() => (daten ? groesste(daten) : []), [daten]);
  const waehle = (o: Punkt, name = '') => { if (!daten) return; if (gebietBei(daten, o) < 0) { setMeldung(o[1] < -60 ? 'Für die Antarktis enthält der Datensatz keine Flussgebiete.' : 'Dort ist Meer. Wähle eine Stelle an Land.'); return; } setMeldung(''); setze({ ort: alsText(o, name) }); };
  const waehleFluss = (nr: number, dazu: Record<string, string | null> = {}) => { const o = daten && quelle(daten, nr); if (!o) return; setMeldung(''); setze({ ort: alsText(o, `Oberlauf: ${gebietName(daten.t, nr)}`), ...dazu }); };
  const zurKarte = () => document.getElementById('wasserkarte')?.scrollIntoView({ behavior: wenigBewegung() ? 'auto' : 'smooth' });
  const zeige = (z: NonNullable<Wasserthema['zeige']>) => { const dazu = { feld: z.feld, nah: z.nah ? '1' : null }; if (z.fluss) { const nr = liste.find((i) => daten!.t.gebiet[i] === z.fluss); if (nr !== undefined) waehleFluss(nr, dazu); } else setze({ ...dazu, ...(z.ort && { ort: alsText([z.ort[0], z.ort[1]], z.ort[2]) }) }); zurKarte(); };
  const zeiger = (o: Punkt | null) => { if (!o || !daten) { setWert(''); return; } const g = gebietBei(daten, o); if (g < 0) { setWert(`${koordinaten(o)}: Meer oder ohne Daten`); return; } const { t } = daten, h = t.haupt[g], v = feld === 'ozean' ? null : t[feld][g]; setWert(`${t.gebiet[h] ?? 'Flussgebiet ohne Namen'}, fließt nach: ${zielText(t, h)}${feld === 'ozean' ? '' : `, ${WASSERFELDER[feld].name}: ${v === null ? 'kein Wert' : `${zahl(v)} ${WASSERFELDER[feld].einheit}`}`}`); };
  const info = WASSERFELDER[feld];
  return (
    <div className="seite breit">
      <div className="karten-titel" id="wasserkarte"><h1>Wasser an Land</h1><p className="leise">Klicke auf eine Stelle an Land. Die weiße Linie zeigt, welchen Weg ein Regentropfen von dort nimmt.</p></div>
      <div className="buehne klima">
        <div className="klima-bild">
          <Wasserkarte feld={feld} weg={weg} nah={nah} wasser={daten} marken={marke ? [marke] : []} onWahl={waehle} onZeiger={zeiger} />
          <div className="reihe wasser-knoepfe"><button type="button" className="knopf klein" aria-pressed={nah} disabled={!weg} onClick={() => setze({ nah: nah ? null : '1' })}>{nah ? 'Ganze Welt zeigen' : 'Flussgebiet heranholen'}</button><span className="klima-meldung" role="status">{meldung}</span></div>
        </div>
        <aside className="pult" aria-label="Einstellungen der Wasserkarte" tabIndex={0}>
          <div className="regler"><label htmlFor="feld">Karte zeigt</label><select id="feld" value={feld} onChange={(e) => setze({ feld: e.target.value })}>{Object.entries(WASSERFELDER).map(([k, f]) => <option key={k} value={k}>{f.name}</option>)}</select></div>
          <div className="legende-block"><strong>{info.name}{info.einheit && ` in ${info.einheit}`}</strong><ul>{feld === 'ozean' ? daten?.t.ozeane.map((n, i) => <li key={n}><i style={{ background: OZEANFARBEN[i] }} aria-hidden="true" />{n}</li>) : info.klassen.map((k, i) => <li key={k.farbe}><i style={{ background: k.farbe }} aria-hidden="true" />{klassenText(info.klassen, i, zahl)}</li>)}</ul></div>
          <output className="klima-wert">{wert || 'Zeiger auf das Land halten oder tippen, um Werte zu lesen'}</output>
        </aside>
        <p className="modell"><strong>Zu dieser Karte</strong><span>Flussgebiete und Werte: <QuellenLink id="hydroatlas" kurz="HydroATLAS" />. Der Abfluss ist ein Modellergebnis für 1971 bis 2000 <b>ohne Entnahmen durch Menschen</b>. Flüsse, aus denen viel bewässert wird, führen in Wirklichkeit weniger Wasser. Die Linie folgt dem Hauptfluss jedes Teilgebiets, der Weg bis dorthin ist gestrichelt und vereinfacht. Flussnamen: <QuellenLink id="natural-earth" kurz="Natural Earth" />.</span></p>
      </div>

      <section className="abschnitt" aria-labelledby="weg-titel">
        <h2 id="weg-titel">Der Weg des Wassers{marke && ` ab ${marke.name}`}</h2>
        <div className="klima-wahl">
          <SearchBox schwebend name="Startort suchen" waehle={(t) => waehle(t.punkt!, t.art === 'Koordinaten' ? '' : t.titel)} />
          {daten && <div className="regler"><label htmlFor="fluss">Fluss ab seinem Oberlauf</label><select id="fluss" value="" onChange={(e) => waehleFluss(Number(e.target.value))}><option value="">Fluss wählen</option>{liste.slice(0, 120).sort((a, b) => daten.t.gebiet[a].localeCompare(daten.t.gebiet[b], 'de')).map((i) => <option key={i} value={i}>{daten.t.gebiet[i]}</option>)}</select></div>}
        </div>
        {!daten ? <Lade fehler={fehler} was="Flussgebiete" /> : weg ? <Weg w={daten} weg={weg} /> : <p>An dieser Stelle gibt es kein Flussgebiet in den Daten. Klicke auf eine Stelle an Land.</p>}
      </section>

      <section className="abschnitt" aria-labelledby="kreislauf"><h2 id="kreislauf">Der Wasserkreislauf in Zahlen</h2><p className="vorspann">Wähle einen Pfeil oder eine Zeile. Je breiter der Pfeil, desto mehr Wasser bewegt sich dort im Jahr.</p><Kreislauf /><h2 className="zwischen">Wo das Wasser der Erde steckt</h2><Vorraete /></section>

      <section className="abschnitt" aria-labelledby="gebiete-titel">
        <h2 id="gebiete-titel">Die größten Flussgebiete</h2>
        {daten ? <div className="rollbar" tabIndex={0} role="group" aria-label="Die größten Flussgebiete"><table className="tabelle werte"><thead><tr><th scope="col">Flussgebiet</th><th scope="col">Fläche</th><th scope="col">Abfluss an der Mündung</th><th scope="col">Fließt nach</th><th scope="col">Lage</th></tr></thead>
          <tbody>{liste.slice(0, 20).map((i) => <tr key={i}><th scope="row">{daten.t.gebiet[i]}</th><td>{grob(daten.t.flaeche[i])}{NBSP}km²</td><td>{menge(daten.t.q[i])}</td><td>{zielText(daten.t, i)}</td><td><button type="button" className="knopf klein" aria-label={`${daten.t.gebiet[i]} auf der Karte zeigen`} onClick={() => { waehleFluss(i); zurKarte(); }}>Zeigen</button></td></tr>)}</tbody></table></div> : <Lade fehler={fehler} was="Flussgebiete" />}
        <p className="leise">Flächen und Abflüsse nach HydroATLAS, ohne Entnahmen durch Menschen. Quellen wählen Mündungspunkt und Nebenflüsse unterschiedlich, deshalb weichen andere Listen ab.</p>
      </section>

      <section className="abschnitt">
        <Stufenwahl titel="Wasser an Land verstehen" />
        <Koerper teile={wasserthemen.map((t) => ({ id: t.id, titel: t.titel, inhalt: <Themenseite thema={t}>{(t.zeige || t.verweis) && <div className="reihe">{t.zeige && <button type="button" className="knopf klein" disabled={!daten} onClick={() => zeige(t.zeige!)}>Auf der Karte zeigen: {t.zeige.text}</button>}{t.verweis && <Link className="knopf klein" to={t.verweis.pfad}>{t.verweis.text}</Link>}</div>}</Themenseite> }))} />
      </section>
    </div>
  );
}

function Weg({ w, weg }: { w: Daten; weg: Wasserweg }) {
  const { t } = w, h = weg.haupt, s = weg.start, gesamt = t.weg[s], meer = t.ziel[h][0] === 'meer', punkte = [...new Map(weg.kette.map((g): [number, number] => [Math.round(gesamt - t.weg[g]), t.q[g]]))];
  const namen = weg.abschnitte.filter((a, i, l) => a.name || i === 0 || (i === l.length - 1 && l.length === 1));
  return (
    <div className="wasserweg">
      <ol className="stationen">
        {namen.map((a, i) => <li key={i}><strong>{a.name || (namen.length > 1 ? 'Zufluss ohne Namen in den Daten' : 'Fluss ohne Namen in den Daten')}</strong><span className="leise">am Ende {menge(a.q)}{a.rest >= 1 && `, noch ${km(a.rest)}`}</span></li>)}
        <li className="ziel"><strong>{zielText(t, h)}</strong><span className="leise">{meer ? t.ozeane[t.ozean[h]] : 'Von hier fließt nichts zum Weltmeer. Das Wasser verdunstet oder versickert.'}</span></li>
      </ol>
      <dl className="fakten eng">
        <dt>Flussgebiet</dt><dd>{gebietName(t, h)}, {grob(t.flaeche[h])}{NBSP}km²</dd>
        <dt>Weg bis zum Ziel</dt><dd>rund {km(weg.strecke)} im Flussbett, ab dem Hauptfluss des Teilgebiets</dd>
        <dt>Abfluss an der Mündung</dt><dd>{menge(t.q[h])} im Mittel, je nach Monat {menge(t.qmin[h])} bis {menge(t.qmax[h])}</dd>
        <dt>Im Teilgebiet des Ortes</dt><dd>{t.abfluss[s] === null ? 'kein Wert' : `${ganz(t.abfluss[s])}${NBSP}mm Abfluss im Jahr`}, Grundwasser im Mittel {t.grund[s] === null ? 'ohne Wert' : `${zahl(t.grund[s])}${NBSP}m tief`}, Seen {prozent(t.see[s])}, Gletscher {prozent(t.eis[s])} der Fläche</dd>
      </dl>
      {punkte.length > 2 && <Linien titel="So wächst oder schrumpft der Fluss" einheit="mittlerer Abfluss in m³/s nach Strecke ab dem ersten Teilgebiet" laengs={KM} zeige={menge} reihen={[{ name: 'Abfluss', punkte }]} />}
    </div>
  );
}
