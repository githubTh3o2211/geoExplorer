import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { useTitel } from '../components/Bausteine';
import { MODULE, aufgabensaetze, lehrplaene, simulationen } from '../content';
import { FELDRUNDE, STAND, adresse, feldaufgaben, zaehle, zielname } from '../lernen/lehrplan';
import { QUIZ } from '../lernen/quiz';

const NAMEN = { module: MODULE, simulationen, quiz: [...QUIZ, ...aufgabensaetze] };
export default function Lehrplan() {
  useTitel('Lehrplan Saarland'); const { hash } = useLocation();
  useEffect(() => { const d = hash && document.getElementById(hash.slice(1)); if (d) { if (d instanceof HTMLDetailsElement) d.open = true; d.scrollIntoView(); } }, [hash]);
  return (
    <div className="seite lernen">
      <header className="block"><h1>Lehrplan Saarland</h1><p className="vorspann">Welche Inhalte des Fachs Erdkunde findest du hier, und was fehlt noch? Zu jedem Themenfeld gibt es Seiten zum Nachlesen und Aufgaben zum Üben.</p>
        <p>Die Inhalte sind in eigenen Worten zusammengefasst und nicht vom Ministerium geprüft. Im Zweifel gilt der Lehrplan. Verglichen sind die Pläne des Gymnasiums. Für die Klassen 6 und 9 lag kein Plan für Erdkunde vor. Die Pläne der Gemeinschaftsschule und der Grundschule sind nicht abgeglichen.</p></header>
      {lehrplaene.map((p) => { const z = zaehle(p.felder.flatMap((f) => f.inhalte)), alle = z.da + z.teils + z.fehlt; return (
        <section key={p.id} className="block" id={p.id} aria-labelledby={`h-${p.id}`}><h2 id={`h-${p.id}`}>{p.titel}</h2><p>{p.stand}, für {p.klasse}. <a href={p.beleg.url} target="_blank" rel="noreferrer">Zum Lehrplan</a></p>
          <p>{z.da} von {alle} Inhalten sind vorhanden, {z.teils} teilweise, {z.fehlt} fehlen noch.</p>
          {p.felder.map((f) => { const n = feldaufgaben(f, aufgabensaetze).size, y = zaehle(f.inhalte); return (
            <details key={f.id} id={f.id} className="teil pfadteil"><summary><h3>{f.titel}</h3><small className="leise">{f.umfang}, {y.da} von {f.inhalte.length} vorhanden</small></summary>
              <ul className="lehrplan">{f.inhalte.map((i) => <li key={i.text}><span className={`planstand ${i.stand}`}>{STAND[i.stand]}</span><div><strong>{i.text}</strong>
                {i.pfade && <ul>{i.pfade.map((x) => <li key={adresse(x)}><Link to={adresse(x)}>{typeof x === 'string' ? zielname(x, NAMEN) : x.text}</Link></li>)}</ul>}
                {i.stand === 'teils' && <p className="leise">Es fehlt: {i.luecke}</p>}</div></li>)}</ul>
              {n > 0 && <p><Link className="knopf klein" to={`/quiz/${FELDRUNDE}${f.id}`}>{n === 1 ? 'Eine Aufgabe' : `${n} Aufgaben`} zu diesem Themenfeld</Link></p>}
            </details>); })}
        </section>); })}
    </div>
  );
}
