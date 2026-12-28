import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useNutzer } from '../app/store';
import { Lade, Stufenwahl, useDaten, useTitel } from '../components/Bausteine';
import { Linien } from '../components/Linien';
import { simulationen } from '../content';
import type { Simulation as Text } from '../content/schema';
import { MODELLE } from '../simulation';
import { liesWerte, type Modell, type Werte } from '../simulation/modell';

const TEMPO = [[0.5, 'halb'], [1, 'normal'], [2, 'doppelt'], [4, 'vierfach']] as const;

export default function Simulation() {
  const { id = '' } = useParams(), text = simulationen.find((s) => s.id === id), modell = MODELLE.get(id);
  useTitel(text?.titel ?? 'Simulation');
  if (!text || !modell) return <div className="seite block"><h1>Diese Simulation gibt es nicht</h1><p><Link to="/simulationen">Alle Simulationen</Link></p></div>;
  return (
    <div className="seite breit simulation">
      <div className="karten-titel"><p><Link to="/simulationen">Alle Simulationen</Link></p><h1>{text.titel}</h1><p className="leise">{text.satz}</p></div>
      {modell.wahl ? <MitWahl key={id} text={text} modell={modell} wahl={modell.wahl} /> : <Labor key={id} text={text} modell={modell} daten={null} />}
    </div>
  );
}
function MitWahl({ text, modell, wahl }: { text: Text; modell: Modell; wahl: NonNullable<Modell['wahl']> }) {
  const [q] = useSearchParams(), liste = useDaten(wahl.liste), wunsch = q.get('wahl') ?? wahl.standard, gilt = liste.daten ? (liste.daten.some((x) => x.id === wunsch) ? wunsch : wahl.standard) : null;
  const lade = useMemo(() => (gilt ? () => wahl.lade(gilt).then((daten) => ({ gilt, daten })) : null), [gilt, wahl]), { daten, fehler } = useDaten(lade), [alt, setAlt] = useState(daten);
  // Beim Wechsel bleibt das bisherige Land stehen, bis das neue da ist. Sonst sprängen Seite und Tastaturfokus.
  useEffect(() => { if (daten) setAlt(daten); }, [daten]); const zeigt = daten ?? alt;
  return zeigt ? <Labor text={text} modell={modell} daten={zeigt.daten} auswahl={{ name: wahl.name, liste: liste.daten!, gilt: zeigt.gilt }} /> : <Lade fehler={fehler || liste.fehler} was="Startwerte" />;
}
function Labor({ text, modell, daten, auswahl }: { text: Text; modell: Modell; daten: unknown; auswahl?: { name: string; liste: { id: string; name: string }[]; gilt: string } }) {
  const [q, setQ] = useSearchParams(), standard = useMemo(() => modell.standard(daten), [modell, daten]), werte = useMemo(() => liesWerte(modell.regler, q, standard), [modell, q, standard]);
  // Regler reagieren sofort, die Rechnung folgt, sobald Zeit dafür ist.
  const spaeter = useDeferredValue(useMemo(() => ({ werte, daten }), [werte, daten])), verlauf = useMemo(() => modell.rechne(spaeter.werte, spaeter.daten), [modell, spaeter]);
  const ende = verlauf.length - 1, [stelle, setStelle] = useState(0), [spielt, setSpielt] = useState(false), [tempo, setTempo] = useState(1), i = Math.min(stelle, ende);
  useEffect(() => { if (!spielt) return; if (stelle >= ende) { setSpielt(false); return; } const t = setTimeout(() => setStelle((s) => Math.min(ende, s + 1)), modell.takt / tempo); return () => clearTimeout(t); }, [spielt, stelle, ende, tempo, modell]);
  const setze = useCallback((neu: Werte | null, wahl?: string) => setQ((alt) => { const n = new URLSearchParams(alt); if (!neu || wahl) for (const r of modell.regler) n.delete(r.id); if (wahl) n.set('wahl', wahl); for (const [k, v] of Object.entries(neu ?? {})) n.set(k, String(v)); return n; }, { replace: true, preventScrollReset: true }), [setQ, modell]);
  const gehe = (n: number) => { setSpielt(false); setStelle(Math.max(0, Math.min(ende, n))); }, geaendert = modell.regler.some((r) => werte[r.id] !== standard[r.id]);
  const kurven = useMemo(() => modell.kurven(verlauf, spaeter.werte, spaeter.daten), [modell, verlauf, spaeter]), messwerte = modell.messwerte(verlauf, i, spaeter.werte, spaeter.daten), marke = modell.marke(verlauf[i], spaeter.werte), { Bild } = modell;
  const versuche = (v: Text['versuche'][number]) => { setSpielt(false); setStelle(0); setze(v.werte, v.wahl); document.getElementById('labor')?.scrollIntoView({ block: 'start' }); };
  return (
    <>
      <section className="buehne klima labor" id="labor" aria-label="Simulation">
        <div className="klima-bild">
          <div role="img" aria-label={modell.beschreibung(verlauf, i, spaeter.werte, spaeter.daten)}><Bild verlauf={verlauf} i={i} werte={spaeter.werte} daten={spaeter.daten} /></div>
          <div className="ablauf">
            <div className="regler"><label htmlFor="zeit">Zeitpunkt <output>{modell.zeit(i, verlauf)}</output></label><input id="zeit" type="range" min={0} max={ende} value={i} aria-valuetext={modell.zeit(i, verlauf)} onChange={(e) => gehe(Number(e.target.value))} /></div>
            <div className="reihe">
              <button type="button" className="knopf haupt start" onClick={() => { if (!spielt && i >= ende) setStelle(0); setSpielt(!spielt); }}>{spielt ? 'Anhalten' : i >= ende ? 'Noch einmal' : 'Starten'}</button>
              <button type="button" className="knopf klein" disabled={i === 0} aria-label={`Einen Schritt zurück, ${modell.schritt}`} onClick={() => gehe(i - 1)}>Schritt zurück</button>
              <button type="button" className="knopf klein" disabled={i === ende} aria-label={`Einen Schritt vor, ${modell.schritt}`} onClick={() => gehe(i + 1)}>Schritt vor</button>
              <label className="tempo">Tempo <select value={tempo} onChange={(e) => setTempo(Number(e.target.value))}>{TEMPO.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
              <button type="button" className="knopf klein" disabled={!geaendert && i === 0} onClick={() => { gehe(0); setze(null); }}>Zurücksetzen</button>
            </div>
          </div>
        </div>
        <aside className="pult" aria-label="Einstellungen und Messwerte" tabIndex={0}>
          {auswahl && <div className="regler"><label htmlFor="wahl">{auswahl.name}</label><select id="wahl" value={auswahl.gilt} onChange={(e) => { gehe(0); setze(null, e.target.value); }}>{auswahl.liste.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>}
          {modell.regler.map((r) => <div className="regler" key={r.id}><label htmlFor={`r-${r.id}`}>{r.name} <output>{r.zeige(werte[r.id])}</output></label><input id={`r-${r.id}`} type="range" min={r.min} max={r.max} step={r.schritt} value={werte[r.id]} aria-valuetext={r.zeige(werte[r.id])} aria-describedby={r.hilfe && `h-${r.id}`} onChange={(e) => setze({ [r.id]: Number(e.target.value) })} />{r.hilfe && <small id={`h-${r.id}`}>{r.hilfe}</small>}</div>)}
          <dl className="ergebnisse">{messwerte.map((m) => <div key={m.name}><dt>{m.name}</dt><dd>{m.wert}</dd>{m.text && <dd className="leise">{m.text}</dd>}</div>)}</dl>
        </aside>
        <p className="modell"><strong>Modell, keine Vorhersage</strong><span>{text.grenzen[0]} <a href="#grenzen">Alle Grenzen des Modells</a></span></p>
      </section>
      <section className="abschnitt" aria-labelledby="h-versuche"><h2 id="h-versuche">Probier es aus</h2>
        <ul className="versuche">{text.versuche.map((v) => <li key={v.titel}><button type="button" className="knopf" onClick={() => versuche(v)}>{v.titel}</button><span>{v.text}</span></li>)}</ul></section>
      <section className="abschnitt" aria-labelledby="h-verlauf"><h2 id="h-verlauf">Diagramme</h2><div className="kurven">{kurven.map((k) => <Linien key={k.titel} titel={k.titel} einheit={k.einheit} reihen={k.reihen} laengs={k.laengs} abNull={k.abNull} zeige={k.zeige} marke={marke} />)}</div></section>
      <Erklaerung text={text} />
    </>
  );
}
function Erklaerung({ text }: { text: Text }) {
  const { stufe } = useNutzer();
  return (
    <section className="abschnitt sim-text">
      <Stufenwahl titel="Was dahintersteckt" /><p className="lesetext">{stufe === 'einfach' ? text.einfach : text.text}</p>
      <h2>So rechnet das Modell</h2><p className="lesetext">{text.rechnung}</p>
      <dl className="gleichungen">{text.gleichungen.map((g) => <div key={g.formel}><dt>{g.formel}</dt><dd>{g.text}</dd></div>)}</dl>
      <h2 id="grenzen">Grenzen des Modells</h2><ul className="lesetext">{text.grenzen.map((g) => <li key={g}>{g}</li>)}</ul>
      <h2>Weiter erkunden</h2><ul>{text.mehr.map((m) => <li key={m.pfad}><Link to={m.pfad}>{m.text}</Link></li>)}</ul>
      <h2>Quellen</h2><ul className="quellen klein">{text.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul>
    </section>
  );
}
