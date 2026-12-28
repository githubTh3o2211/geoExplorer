import { Link } from 'react-router';
import { useTitel } from '../components/Bausteine';
import { MODULE } from '../content';

export default function Themen() {
  useTitel('Themen');
  return (
    <div className="seite themen">
      <h1>Themen</h1>
      <p className="vorspann">Jedes Thema beginnt mit einer Karte, an der du selbst drehst. Darunter stehen Erklärungen in zwei Stufen, mit Quellen.</p>
      {MODULE.map((m) => (
        <section key={m.pfad} className="modul">
          <div><h2><Link to={m.pfad}>{m.titel}</Link></h2><p>{m.satz}</p></div>
          <ul>{m.themen.map((t) => <li key={t.id}><Link to={`${m.pfad}#${t.id}`}>{t.titel}</Link></li>)}</ul>
        </section>
      ))}
    </div>
  );
}
