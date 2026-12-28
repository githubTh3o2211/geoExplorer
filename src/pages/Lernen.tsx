import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { aendere, useNutzer } from '../app/store';
import { useTitel } from '../components/Bausteine';
import { aufgabensaetze, lernpfade } from '../content';
import { Stufenknoepfe } from '../lernen/Stufenknoepfe';
import { BILDUNG, SICHER, faellige, heute, type Bereich, type Bildung } from '../lernen/aufgaben';
import { BEREICHE, QUIZ, gebietFuer } from '../lernen/quiz';

export default function Lernen() {
  useTitel('Lernen');
  const { bildung, kartei, runden, erledigt } = useNutzer(), [q, setQ] = useSearchParams(), wunsch = q.get('bereich') ?? '', bereich = (wunsch in BEREICHE ? wunsch : 'welt') as Bereich, [fragt, setFragt] = useState(false);
  const karten = Object.values(kartei), offen = faellige(kartei, heute()).length, richtig = karten.reduce((s, k) => s + k[2], 0), alle = richtig + karten.reduce((s, k) => s + k[3], 0), sicher = karten.filter((k) => k[0] >= SICHER).length;
  const best = (id: string, b: Bereich) => { const r = runden[`${id}:${b}:${bildung}`]; return r && `Bestes Ergebnis: ${r.best} von ${r.von}`; }, pfade = [...lernpfade].sort((a, b) => Math.abs(a.stufe - bildung) - Math.abs(b.stufe - bildung) || a.stufe - b.stufe);
  return (
    <div className="seite lernen">
      <header className="block"><h1>Lernen</h1><p className="vorspann">Löse Aufgaben, übe Länder und Hauptstädte oder folge einem Lernpfad. Dein Lernstand bleibt auf diesem Rechner.</p><Stufenknoepfe /><p className="leise">Die Stufe bestimmt die Aufgaben. Außerdem stellt sie Texte auf „Einfach erklärt“ oder ausführlich.</p><p>Für die Oberstufe im Saarland: <Link to="/lehrplan">Themen und Aufgaben nach dem Lehrplan</Link></p></header>
      <section className="lernstand" aria-labelledby="h-stand"><h2 id="h-stand">{offen ? `${offen} ${offen === 1 ? 'Aufgabe' : 'Aufgaben'} zu wiederholen` : alle ? 'Heute ist nichts zu wiederholen' : 'Noch keine Aufgabe gelöst'}</h2>
        <p>{alle ? `Bisher ${alle} Antworten, davon ${Math.round((richtig / alle) * 100)} % richtig. ${sicher} von ${karten.length} geübten Aufgaben ${sicher === 1 ? 'sitzt' : 'sitzen'} sicher.` : 'Gelöste Aufgaben kommen in wachsenden Abständen wieder, falsch gelöste sofort.'}</p>
        <div className="reihe">{offen > 0 && <Link className="knopf haupt" to="/quiz/wiederholen">Jetzt wiederholen</Link>}<Link className={offen ? 'knopf' : 'knopf haupt'} to="/quiz/alle">Zehn gemischte Aufgaben</Link>
          {alle > 0 && (fragt ? <><span>Wirklich den ganzen Lernstand löschen?</span><button type="button" className="knopf" onClick={() => { aendere({ kartei: {}, runden: {}, erledigt: [] }); setFragt(false); }}>Ja, löschen</button><button type="button" className="knopf" onClick={() => setFragt(false)}>Behalten</button></> : <button type="button" className="knopf" onClick={() => setFragt(true)}>Lernstand löschen</button>)}</div>
      </section>
      <section className="block" aria-labelledby="h-laender"><h2 id="h-laender">Länder, Städte, Karte</h2><p>Bis zu zehn Fragen je Runde, jedes Mal neu aus den Daten der Anwendung.</p>
        <div className="regler"><label htmlFor="bereich">Gebiet</label><select id="bereich" value={bereich} onChange={(e) => setQ(e.target.value === 'welt' ? {} : { bereich: e.target.value }, { replace: true })}>{Object.entries(BEREICHE).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select></div>
        <ul className="themenliste">{QUIZ.map((x) => { const b = gebietFuer(x, bereich), e = best(x.id, b); return <li key={x.id}><Link to={`/quiz/${x.id}${b === 'welt' ? '' : `?bereich=${b}`}`}><span><strong>{x.titel}</strong><small>{x.satz}{b !== bereich && (b === 'europa' ? ' Hier für ganz Europa.' : ' Immer für die ganze Welt.')}</small>{e && <small className="bestes">{e}</small>}</span></Link></li>; })}</ul>
      </section>
      <section className="block" aria-labelledby="h-module"><h2 id="h-module">Aufgaben zu den Themen</h2>
        <ul className="satzliste">{aufgabensaetze.map((s) => { const n = s.aufgaben.length, geschafft = s.aufgaben.filter((a) => (kartei[`${s.id}.${a.id}`]?.[0] ?? 0) > 0).length, passend = s.aufgaben.filter((a) => a.stufe === bildung).length; return <li key={s.id}><Link to={`/quiz/${s.id}`}><strong>{s.titel}</strong></Link><small>{s.satz} {passend} Aufgaben auf deiner Stufe.</small><span className="fortschritt"><progress value={geschafft} max={n} aria-label={`${s.titel}: gelöst`} />{geschafft} von {n} gelöst</span></li>; })}</ul>
      </section>
      <section className="block" aria-labelledby="h-pfade"><h2 id="h-pfade">Lernpfade</h2><p>Ein Weg durch mehrere Seiten. Hake ab, was du erledigt hast.</p>
        {pfade.map((p, i) => { const key = (k: number) => `${p.id}/${k}`, n = p.schritte.filter((_, k) => erledigt.includes(key(k))).length; return (
          <details key={p.id} className="teil pfadteil" open={i === 0}><summary><h3>{p.titel}</h3><small className="leise">{BILDUNG[p.stufe as Bildung]}, {n} von {p.schritte.length} erledigt</small></summary><p>{p.satz}</p>
            <ol>{p.schritte.map((s, k) => <li key={k}><input type="checkbox" aria-label={`Erledigt: ${s.text}`} checked={erledigt.includes(key(k))} onChange={(e) => aendere((x) => ({ erledigt: e.target.checked ? [...x.erledigt, key(k)] : x.erledigt.filter((y) => y !== key(k)) }))} /><Link to={s.pfad}>{s.text}</Link></li>)}</ol></details>); })}
      </section>
    </div>
  );
}
