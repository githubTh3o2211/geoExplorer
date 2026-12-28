import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { NichtGefunden } from '../app/App';
import { merke, merkeRunde, useNutzer } from '../app/store';
import { Lade, useDaten, useTitel } from '../components/Bausteine';
import { MODULE, aufgabensaetze, lehrplaene } from '../content';
import { Aufgabenfeld, type Ergebnis } from '../lernen/Aufgabenfeld';
import { BILDUNG, heute, zufall, type Aufgabe, type Bereich } from '../lernen/aufgaben';
import { feldVon, feldaufgaben } from '../lernen/lehrplan';
import { BEREICHE, baueRunde, gebieteVon, gebietFuer, quizVon, type Vorrat } from '../lernen/quiz';
import { Stufenknoepfe } from '../lernen/Stufenknoepfe';
import { ladeVorrat } from '../lernen/vorrat';

const FREI: Record<string, string> = { alle: 'Alles gemischt', wiederholen: 'Wiederholen' };
export default function Quiz() {
  const { id = '' } = useParams(), [q, setQ] = useSearchParams(), { kartei, bildung } = useNutzer(), quiz = quizVon(id), satz = aufgabensaetze.find((s) => s.id === id), feld = feldVon(lehrplaene, id), wunsch = q.get('bereich') ?? '', bereich = gebietFuer(quiz, wunsch), thema = q.get('thema') ?? undefined;
  const titel = quiz?.titel ?? satz?.titel ?? feld?.titel ?? FREI[id], themenname = MODULE.find((m) => m.pfad === satz?.modul)?.themen.find((t) => t.id === thema)?.titel;
  useTitel(titel ?? 'Quiz');
  // Was die Runde braucht, steht beim Öffnen fest. Später fällige Aufgaben ändern daran nichts.
  const [mit, setMit] = useState({ klima: false, gelaende: false }); useEffect(() => { const noetig = (was: 'klima' | 'gelaende', q: string) => quiz?.braucht === was || (id === 'wiederholen' && Object.keys(kartei).some((k) => k.startsWith(q))); setMit({ klima: noetig('klima', 'klimadiagramme.'), gelaende: noetig('gelaende', 'gelaende.') }); /* eslint-disable-next-line */ }, [id]);
  const { daten, fehler } = useDaten(useCallback(() => ladeVorrat(mit.klima, mit.gelaende), [mit.klima, mit.gelaende])), [runde, setRunde] = useState(0), wartet = (quiz?.braucht === 'klima' && !daten?.klima.size) || (quiz?.braucht === 'gelaende' && !daten?.gelaende.length);
  if (!titel) return <NichtGefunden />;
  return (
    <div className="seite quizseite">
      <header className="quizkopf"><p><Link to="/lernen">Zur Lernübersicht</Link></p><h1>{titel}</h1>{feld && <p><Link to={`/lehrplan#${feld.id}`}>Alle Inhalte dieses Themenfelds im Lehrplan</Link></p>}{themenname && <p>Thema: {themenname}. <Link to={`/quiz/${id}`}>Alle Aufgaben dieses Moduls</Link></p>}
        <div className="quizwahl"><Stufenknoepfe />{quiz?.bereiche && <div className="regler"><label htmlFor="bereich">Gebiet</label><select id="bereich" value={bereich} onChange={(e) => setQ(e.target.value === 'welt' ? {} : { bereich: e.target.value }, { replace: true })}>{gebieteVon(quiz).map((k) => <option key={k} value={k}>{BEREICHE[k].name}</option>)}</select></div>}</div>
      </header>
      {!daten || wartet ? <Lade fehler={fehler} was="Die Daten für die Fragen" /> : <Runde key={`${id}-${bereich}-${bildung}-${thema}-${runde}`} id={id} vorrat={daten} bereich={bereich} thema={thema} onNeu={() => setRunde(runde + 1)} />}
      {satz?.quellen && <details className="teil"><summary><h2>Quellen zu diesen Aufgaben</h2></summary><ul>{satz.quellen.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.titel}</a></li>)}</ul>{satz.modul && <p className="leise">Alle anderen Aussagen sind auf den Themenseiten belegt.</p>}</details>}
    </div>
  );
}
const feldauswahl = (id: string) => { const f = feldVon(lehrplaene, id); return f && feldaufgaben(f, aufgabensaetze); };
function Runde({ id, vorrat, bereich, thema, onNeu }: { id: string; vorrat: Vorrat; bereich: Bereich; thema?: string; onNeu: () => void }) {
  const { kartei, bildung } = useNutzer(), [start] = useState(() => ({ kartei, saat: Math.floor(Math.random() * 2 ** 31) })), aufgaben = useMemo(() => baueRunde(id, vorrat, aufgabensaetze, MODULE, { bereich, stufe: bildung, thema, nur: feldauswahl(id), kartei: start.kartei, tag: heute() }, zufall(start.saat)), [id, vorrat, bereich, bildung, thema, start]);
  const [nr, setNr] = useState(0), [erg, setErg] = useState<(Ergebnis | 'weg' | null)[]>([]), weiter = useRef<HTMLButtonElement>(null), a = aufgaben[nr] as Aufgabe | undefined, jetzt = erg[nr];
  useEffect(() => { if (jetzt) weiter.current?.focus({ preventScroll: true }); }, [jetzt]);
  if (!aufgaben.length) return id === 'wiederholen' ? <div className="hinweis"><p>Heute ist nichts zu wiederholen. Gelöste Aufgaben kommen nach einem Tag, drei Tagen, einer Woche und später noch einmal.</p><Link className="knopf" to="/quiz/alle">Neue Aufgaben lösen</Link></div> : <p>Zu dieser Auswahl gibt es keine Aufgaben.</p>;
  const fertig = (e: Ergebnis) => { const n = [...erg]; n[nr] = e; setErg(n); merke(a!.id, e.richtig); if (nr === aufgaben.length - 1) abschluss(n); }, abschluss = (n: typeof erg) => { const da = n.filter((x): x is Ergebnis => !!x && x !== 'weg'); if (!thema && id !== 'wiederholen' && da.length === aufgaben.length && da.length >= 5) merkeRunde(`${id}:${bereich}:${bildung}`, da.filter((x) => x.richtig).length, da.length); };
  if (!a) return <Ende aufgaben={aufgaben} erg={erg} onNeu={onNeu} />;
  return (
    <section aria-label={`Aufgabe ${nr + 1} von ${aufgaben.length}`}>
      <div className="rundenstand"><p>Aufgabe {nr + 1} von {aufgaben.length}<span className="leise"> {BILDUNG[a.stufe]}</span></p><ol aria-hidden="true">{aufgaben.map((x, i) => { const e = erg[i]; return <li key={x.id} className={i === nr && !e ? 'jetzt' : !e ? '' : e === 'weg' ? 'weg' : e.richtig ? 'gut' : 'schlecht'} />; })}</ol></div>
      <Aufgabenfeld key={a.id} aufgabe={a} laender={vorrat.laender} onFertig={fertig} />
      <div className="reihe">{jetzt ? <button ref={weiter} type="button" className="knopf haupt" onClick={() => setNr(nr + 1)}>{nr === aufgaben.length - 1 ? 'Ergebnis ansehen' : 'Nächste Aufgabe'}</button> : <button type="button" className="knopf" onClick={() => { const n = [...erg]; n[nr] = 'weg'; setErg(n); setNr(nr + 1); }}>Überspringen</button>}</div>
    </section>
  );
}
function Ende({ aufgaben, erg, onNeu }: { aufgaben: Aufgabe[]; erg: (Ergebnis | 'weg' | null)[]; onNeu: () => void }) {
  const kopf = useRef<HTMLHeadingElement>(null), da = erg.filter((x): x is Ergebnis => !!x && x !== 'weg'), gut = da.filter((x) => x.richtig).length, falsch = aufgaben.filter((_, i) => { const e = erg[i]; return e && e !== 'weg' && !e.richtig; });
  useEffect(() => { kopf.current?.focus(); }, []);
  return (
    <section className="ende"><h2 ref={kopf} tabIndex={-1}>{da.length ? `${gut} von ${da.length} richtig` : 'Keine Aufgabe beantwortet'}</h2>{da.length < aufgaben.length && <p>{aufgaben.length - da.length} übersprungen.</p>}
      {falsch.length > 0 && <><p>Diese Aufgaben kommen bald wieder:</p><ul className="nochmal">{falsch.map((a) => <li key={a.id}><strong>{a.frage}</strong><p>{a.erklaerung}</p>{a.mehr && <Link to={a.mehr.pfad}>{a.mehr.text}</Link>}</li>)}</ul></>}
      <div className="reihe"><button type="button" className="knopf haupt" onClick={onNeu}>Neue Runde</button><Link className="knopf" to="/lernen">Zur Lernübersicht</Link></div>
    </section>
  );
}
