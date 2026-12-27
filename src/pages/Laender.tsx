import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Flagge, Lade, jahrText, useDaten, useTitel } from '../components/Bausteine';
import { KENNZAHLEN, KARTENWERTE, wertText } from '../content/kennzahlen';
import { KONTINENTNAME, istStaat, ladeLaender, type Kennzahl, type Land } from '../content/laender';
import type { KontinentId } from '../content/schema';
import { suchform } from '../geo/format';

type Spalte = 'name' | Kennzahl;
const de = new Intl.Collator('de');
export function ordne(l: Land[], nach: Spalte, ab: boolean): Land[] {
  const v = ab ? -1 : 1;
  // Länder ohne Wert stehen immer unten, egal in welcher Richtung sortiert wird.
  return [...l].sort((a, b) => { if (nach === 'name') return v * de.compare(a.name, b.name); const x = a.werte[nach]?.[1], y = b.werte[nach]?.[1]; return x === undefined ? (y === undefined ? de.compare(a.name, b.name) : 1) : y === undefined ? -1 : v * (x - y); });
}

export default function Laender() {
  useTitel('Länder');
  const { daten, fehler } = useDaten(ladeLaender), [text, setText] = useState(''), [kontinent, setKontinent] = useState<KontinentId | ''>(''), [gebiete, setGebiete] = useState(false), [extra, setExtra] = useState<Kennzahl>('dichte'), [nach, setNach] = useState<Spalte>('name'), [ab, setAb] = useState(false);
  const liste = useMemo(() => { const q = suchform(text); return daten ? ordne(daten.laender.filter((l) => (gebiete || istStaat(l)) && (!kontinent || l.kontinent === kontinent) && (!q || suchform(`${l.name} ${l.hauptstadt.map((h) => h.name).join(' ')} ${l.id}`).includes(q))), nach, ab) : []; }, [daten, text, kontinent, gebiete, nach, ab]);
  const kopf = (s: Spalte, name: string, klasse = '') => <th scope="col" className={klasse} aria-sort={nach === s ? (ab ? 'descending' : 'ascending') : undefined}><button type="button" onClick={() => { if (nach === s) setAb(!ab); else { setNach(s); setAb(s !== 'name'); } }}>{name}{nach === s && <span aria-hidden="true">{ab ? ' ▾' : ' ▴'}</span>}</button></th>;
  const zelle = (l: Land, k: Kennzahl) => { const w = l.werte[k]; return w ? <>{wertText(k, w[1])} <small>({jahrText(w[0])})</small></> : <span className="leise">kein Wert</span>; };
  return (
    <div className="seite">
      <h1>Länder der Erde</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>193 Mitglieder der Vereinten Nationen, die zwei Beobachter Palästina und Vatikanstadt sowie Kosovo und Taiwan. Abhängige und besondere Gebiete lassen sich einblenden.</p>
      <div className="filter">
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Land oder Hauptstadt" aria-label="Nach Land oder Hauptstadt filtern" />
        <select value={kontinent} onChange={(e) => setKontinent(e.target.value as KontinentId | '')} aria-label="Kontinent"><option value="">Alle Kontinente</option>{Object.entries(KONTINENTNAME).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
        <select value={extra} onChange={(e) => { const k = e.target.value as Kennzahl; if (nach === extra) { setNach(k); setAb(true); } setExtra(k); }} aria-label="Weitere Spalte">{KARTENWERTE.map((k) => <option key={k} value={k}>Spalte: {KENNZAHLEN[k].name}</option>)}</select>
        <label className="schalter" style={{ alignSelf: 'center' }}><input type="checkbox" checked={gebiete} onChange={(e) => setGebiete(e.target.checked)} />Gebiete einblenden</label>
      </div>
      {!daten ? <Lade fehler={fehler} was="Länderdaten" /> : (
        <>
          <p className="leise" role="status">{liste.length === 1 ? '1 Eintrag' : `${liste.length} Einträge`}</p>
          {liste.length ? (
            <table className="laenderliste">
              <thead><tr>{kopf('name', 'Land')}<th scope="col" className="nur-breit">Hauptstadt</th>{kopf('bev', 'Bevölkerung', 'zahl')}{kopf('flaeche', 'Fläche', 'zahl nur-breit')}{kopf(extra, KENNZAHLEN[extra].name, 'zahl nur-breit')}</tr></thead>
              <tbody>{liste.map((l) => <tr key={l.id}><th scope="row"><span><Flagge land={l} /><Link to={`/land/${l.id}`}>{l.name}</Link></span></th><td className="nur-breit">{l.hauptstadt.map((h) => h.name).join(', ') || <span className="leise">keine</span>}</td><td className="zahl">{zelle(l, 'bev')}</td><td className="zahl nur-breit">{zelle(l, 'flaeche')}</td><td className="zahl nur-breit">{zelle(l, extra)}</td></tr>)}</tbody>
            </table>
          ) : <p>Kein Eintrag passt zu dieser Auswahl. {!gebiete && <button type="button" className="knopf klein" onClick={() => setGebiete(true)}>Auch Gebiete durchsuchen</button>}</p>}
          <p className="leise" style={{ marginTop: '1.4rem' }}>In Klammern steht das Bezugsjahr. Einheit der gewählten Spalte: {KENNZAHLEN[extra].einheit}. Zahlen aus den World Development Indicators der <Link to="/quellen#weltbank">Weltbank</Link>, ergänzt aus dem <Link to="/quellen#factbook">World Factbook</Link>.</p>
        </>
      )}
    </div>
  );
}
