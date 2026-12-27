import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useTitel } from '../components/Bausteine';
import { DATENART, quellen } from '../content';

export default function Quellen() {
  useTitel('Quellen'); const { hash } = useLocation();
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [hash]);
  return (
    <div className="seite">
      <h1>Quellen, Lizenzen und Datenstand</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Alle Daten liegen auf diesem Rechner. Die Anwendung fragt beim Benutzen keine fremden Server ab. Links auf dieser Seite öffnen sich erst, wenn du sie anklickst.</p>
      <div className="block" style={{ marginTop: '2rem' }}>
        {quellen.map((q) => (
          <section key={q.id} id={q.id} className="quelle">
            <h2>{q.datensatz}</h2>
            <dl className="fakten">
              <dt>Anbieter</dt><dd>{q.anbieter}</dd><dt>Art der Daten</dt><dd>{DATENART[q.art]}</dd><dt>Verwendet für</dt><dd>{q.verwendet}</dd><dt>Datenstand</dt><dd>{q.stand}</dd><dt>Aktualisierung</dt><dd>{q.aktualisierung}</dd><dt>Auflösung</dt><dd>{q.aufloesung}</dd>
              <dt>Lizenz</dt><dd>{q.lizenzUrl ? <a href={q.lizenzUrl} target="_blank" rel="noreferrer">{q.lizenz}</a> : q.lizenz}</dd><dt>Nutzung</dt><dd>{q.nutzung}</dd><dt>Nennung</dt><dd>{q.nennung}</dd><dt>Grenzen</dt><dd>{q.grenzen}</dd><dt>Adresse</dt><dd><a href={q.url} target="_blank" rel="noreferrer">{q.url}</a></dd>
            </dl>
          </section>
        ))}
        <section className="quelle" id="umstritten"><h2>Umstrittene Grenzen</h2><div className="lesetext"><p>Staatsgrenzen folgen der Fassung „DEU“ von Natural Earth, die sich an der Sicht der Bundesregierung orientiert. Sie zeigt nicht immer, wer ein Gebiet tatsächlich kontrolliert. Umstrittene Gebiete sind auf der Weltkarte schraffiert, ein Klick nennt die beteiligten Seiten. Keine Darstellung ist eine rechtliche Bewertung.</p></div></section>
        <section className="quelle" id="programme"><h2>Verwendete Programme</h2><div className="lesetext"><p>React, React Router, Vite, MapLibre GL JS, Three.js, d3-geo, TopoJSON, GeographicLib und zod, dazu die Schriften Archivo und STIX Two Text. Alle stehen unter freien Lizenzen, hier sind die <a href="/drittlizenzen.txt">vollständigen Lizenztexte</a>.</p></div></section>
      </div>
    </div>
  );
}
