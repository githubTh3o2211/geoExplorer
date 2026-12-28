import { Link } from 'react-router';
import { useTitel } from '../components/Bausteine';
import { simulationen } from '../content';

const VERWANDT: [string, string, string][] = [
  ['Meeresspiegel verändern', 'Senke oder hebe das Meer und sieh die neue Küste auf dem Globus.', '/globus?pegel=60'],
  ['Kontinente wandern lassen', 'Rekonstruierte Lage der Kontinente in den letzten 540 Millionen Jahren', '/erdgeschichte'],
  ['Der Wasserkreislauf in Zahlen', 'Speicher und Flüsse des Wassers mit ihren Schätzspannen', '/wasser#kreislauf'],
  ['Landnutzung seit 850', 'Äcker und Weiden auf der Karte, von 850 bis heute', '/leben?feld=acker&jahr=1900'],
];
export default function Simulationen() {
  useTitel('Simulationen');
  return (
    <div className="seite lernen">
      <header className="block"><h1>Simulationen</h1><p className="vorspann">Kleine Modelle zum Ausprobieren. Stell etwas ein, starte und sieh, was daraus folgt.</p><p>Jedes Modell rechnet hier im Browser nach bekannten Gleichungen und nennt seine Grenzen. Kein Ergebnis ist eine Vorhersage.</p></header>
      <section aria-label="Alle Simulationen"><ul className="themenliste">{simulationen.map((s) => <li key={s.id}><Link to={`/simulation/${s.id}`}><span><strong>{s.titel}</strong><small>{s.satz}</small></span></Link></li>)}</ul></section>
      <section className="block" aria-labelledby="h-verwandt"><h2 id="h-verwandt">Mit Messwerten und Rekonstruktionen</h2><p>Diese Seiten rechnen nichts voraus. Sie zeigen Daten, durch die du dich bewegst.</p>
        <ul className="satzliste">{VERWANDT.map(([t, s, p]) => <li key={p}><Link to={p}><strong>{t}</strong></Link><small>{s}</small></li>)}</ul></section>
    </div>
  );
}
