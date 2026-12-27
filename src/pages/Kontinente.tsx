import { Link } from 'react-router';
import { Lade, useDaten, useTitel } from '../components/Bausteine';
import { kontinente } from '../content';
import { istStaat, ladeLaender, summe } from '../content/laender';
import { NBSP, ganz, gross, meter } from '../geo/format';

export default function Kontinente() {
  useTitel('Kontinente');
  const { daten, fehler } = useDaten(ladeLaender), ges = daten && kontinente.reduce((s, k) => s + daten.kontinente[k.id].flaeche, 0);
  return (
    <div className="seite">
      <h1>Kontinente</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Wie viele Kontinente es gibt, ist eine Übereinkunft. Hier sind es sieben, in anderen Ländern lernt man fünf oder sechs.</p>
      {!daten ? <Lade fehler={fehler} was="Länderdaten" /> : (
        <>
          <div className="rollbar" tabIndex={0} role="group" aria-label="Kontinente im Vergleich" style={{ marginTop: '2rem' }}>
            <table className="laenderliste">
              <thead><tr><th scope="col">Kontinent</th><th scope="col" className="zahl">Landfläche</th><th scope="col" className="zahl nur-breit">Anteil am Land</th><th scope="col" className="zahl">Bevölkerung</th><th scope="col" className="zahl nur-breit">Mittlere Höhe</th><th scope="col" className="zahl nur-breit">Staaten</th></tr></thead>
              <tbody>{kontinente.map((k) => { const l = daten.laender.filter((x) => x.kontinent === k.id), d = daten.kontinente[k.id], b = summe(l, 'bev'); return <tr key={k.id}><th scope="row"><Link to={`/kontinent/${k.id}`}>{k.name}</Link></th><td className="zahl">{`${gross(Math.round(d.flaeche / 1e5) * 1e5)}${NBSP}km²`}</td><td className="zahl nur-breit">{ganz((100 * d.flaeche) / ges!)}{NBSP}%</td><td className="zahl">{b.wert ? gross(b.wert) : 'keine ständige'}</td><td className="zahl nur-breit">{meter(d.hoehe)}</td><td className="zahl nur-breit">{l.filter(istStaat).length}</td></tr>; })}</tbody>
            </table>
          </div>
          <p className="leise" style={{ marginTop: '1.2rem' }}>Fläche und Höhe sind aus den Kartendaten berechnet, Höhe einschließlich des Eises. Die Bevölkerung ist die Summe der Länder. Staaten zählen ganz zu dem Kontinent, dem sie hier zugeordnet sind. Die Fläche Russlands ist am Ural geteilt, seine Bevölkerung zählt zu Europa.</p>
        </>
      )}
      <ul className="themenliste" style={{ marginTop: '2.5rem' }}>{kontinente.map((k) => <li key={k.id}><Link to={`/kontinent/${k.id}`}><span><strong>{k.name}</strong><small>{k.satz}</small></span></Link></li>)}</ul>
    </div>
  );
}
