import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Breitenprofil } from '../components/Breitenprofil';
import { useTitel } from '../components/Bausteine';
import { Pegelregler } from '../components/Pegelregler';
import { SearchBox } from '../components/SearchBox';
import { MODULE, kontinente, simulationen } from '../content';
import { ladeSchwelle } from '../geo/raster';
import { PEGELSTAENDE, meeresAnteil } from '../globus/pegel';

const Reliefglobus = lazy(() => import('../globus/Reliefglobus'));
const FRAGEN: [string, string][] = [
  ['Warum bebt die Erde fast nur entlang schmaler Linien?', '/geologie'],
  ['Wo lag das Saarland, als dort Steinkohle entstand?', '/erdgeschichte?ma=310'],
  ['Wie sieht eine Platte aus, die unter Japan versinkt?', '/geologie?schnitt=japan#schnitt'],
  ['Wohin fließt ein Regentropfen, der am Bostalsee fällt?', '/wasser?ort=7.09,49.56,Bostalsee&nah=1'],
  ['Was würde am Bostalsee ohne Menschen wachsen?', '/leben?ort=7.09,49.56,Bostalsee&nur=1'],
  ['Wie alt wird Deutschland, und wie jung ist Nigeria?', '/bevoelkerung?land=DEU&mit=NGA#alter-titel'],
  ['Wo in Deutschland sterben mehr Menschen, als geboren werden?', '/deutschland?feld=natur&ebene=kreise'],
  ['Wie sieht das Land rund um den Bostalsee aus?', '/saarland?ort=7.073,49.562,12.3&lagen=gewaesser,orte,nutzung,strassen,bahnen,punkte'],
  ['Wie sahen die Grenzen im Jahr 1914 aus?', '/politik?feld=grenzen&jahr=1914'],
  ['Woraus machen Norwegen und Polen ihren Strom?', '/wirtschaft?feld=fossil&land=NOR&mit=POL#strom-titel'],
  ['Wohin fließt der Golfstrom, und wie warm ist das Meer in der Tiefe?', '/ozeane'],
  ['Wo leben die meisten Menschen auf engem Raum?', '/karte?wert=dichte'],
  ['Wie verschieben sich die Klimazonen bei hohem Ausstoß?', '/globus?ebenen=klima&klima=2071-585'],
  ['Welche Länder altern, welche sind jung?', '/karte?wert=a0'],
  ['Warum liegt Usbekistan gleich doppelt vom Meer entfernt?', '/land/UZB'],
  ['Wie unterscheiden sich Deutschland, Brasilien und Nigeria?', '/vergleich?laender=DEU,BRA,NGA'],
];

export default function Start() {
  useTitel('Geography Explorer');
  const [pegel, setPegel] = useState(0), [anteil, setAnteil] = useState<((p: number) => number) | null>(null);
  useEffect(() => { let an = true; void ladeSchwelle().then((s) => { if (an) setAnteil(() => meeresAnteil(s)); }).catch(() => {}); return () => { an = false; }; }, []);
  const einstellung = useMemo(() => ({ pegel, ueberhoehung: 22, dreht: true }), [pegel]);
  const naechster = PEGELSTAENDE.find((p) => p.m === pegel);
  return (
    <>
      <section className="halle">
        <div className="halle-bild"><Suspense fallback={null}><Reliefglobus einstellung={einstellung} grenzen={false} start={[-28, 22]} abstand={4.3} versatz beschreibung="Drehbarer Globus mit Relief. Mit den Pfeiltasten drehen." /></Suspense></div>
        <div className="halle-text">
          <h1>Zieh dem Ozean den Stöpsel</h1>
          <p className="vorspann">Berge, Tiefsee und Küsten aus dem Höhenmodell ETOPO 2022. Verändere den Meeresspiegel und sieh, welches Land auftaucht oder verschwindet.</p>
          <Pegelregler pegel={pegel} setze={setPegel} />
          <p className="pegel-text" aria-live="polite">{anteil && <strong>{Math.round(anteil(pegel) * 100)} % der Erde unter Meer. </strong>}{naechster?.text ?? 'Überflutet wird nur, was mit dem Ozean verbunden ist. Senken im Binnenland bleiben trocken.'}</p>
        </div>
      </section>
      <section className="abschnitt">
        <h2>Einen Ort oder ein Land finden</h2>
        <SearchBox />
        <div className="reihe"><Link className="knopf haupt" to="/karte">Weltkarte öffnen</Link><Link className="knopf" to="/globus">Globus erkunden</Link><Link className="knopf" to="/laender">Alle Länder</Link></div>
      </section>
      <section className="abschnitt">
        <h2>Einmal um die Erde</h2>
        <p className="vorspann">Ein Schnitt durch Kontinente und Ozeane entlang eines Breitenkreises. Verschiebe ihn nach Norden oder Süden.</p>
        <Breitenprofil />
      </section>
      <section className="abschnitt">
        <h2>Fragen, die eine Karte beantwortet</h2>
        <ul className="fragenliste">{FRAGEN.map(([f, z]) => <li key={z}><Link to={z}>{f}</Link></li>)}</ul>
      </section>
      <section className="abschnitt">
        <h2>Themen</h2>
        <ul className="themenliste">{MODULE.map((m) => <li key={m.pfad}><Link to={m.pfad}><span><strong>{m.titel}</strong><small>{m.satz}</small></span></Link></li>)}</ul>
      </section>
      <section className="abschnitt">
        <h2>Ausprobieren</h2>
        <p className="vorspann">Simulationen, bei denen du die Bedingungen selbst einstellst.</p>
        <ul className="themenliste">{simulationen.map((s) => <li key={s.id}><Link to={`/simulation/${s.id}`}><span><strong>{s.titel}</strong><small>{s.satz}</small></span></Link></li>)}</ul>
      </section>
      <section className="abschnitt">
        <h2>Lernen und üben</h2>
        <p className="vorspann">Aufgaben von der Grundschule bis zur Universität, mit Erklärung zu jeder Antwort.</p>
        <div className="reihe"><Link className="knopf haupt" to="/lernen">Zur Lernübersicht</Link><Link className="knopf" to="/quiz/laender">Länder finden</Link><Link className="knopf" to="/quiz/hauptstaedte">Hauptstädte üben</Link></div>
      </section>
      <section className="abschnitt">
        <h2>Kontinente</h2>
        <ul className="themenliste">{kontinente.map((k) => <li key={k.id}><Link to={`/kontinent/${k.id}`}><span><strong>{k.name}</strong><small>{k.satz}</small></span></Link></li>)}</ul>
      </section>
    </>
  );
}
