import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { aendere, useNutzer } from '../app/store';
import { Flagge, Lade, jahrText, quelleVon, QUELLENKURZ, useDaten, useTitel } from '../components/Bausteine';
import { Linien } from '../components/Linien';
import { KENNZAHLEN, wertText } from '../content/kennzahlen';
import { ladeLaender, ladeReihen, type Kennzahl, type Reihen } from '../content/laender';

const GRUPPEN: [string, Kennzahl[]][] = [['Fläche und Natur', ['flaeche', 'wald', 'agrar', 'schutz', 'vorrat', 'stress']], ['Bevölkerung', ['bev', 'wachstum', 'dichte', 'stadt', 'leben', 'kinder', 'a0', 'a65', 'wander']], ['Wirtschaft', ['bip', 'bipk', 'bipp', 'hdi', 'gini', 's1', 's2', 's3', 'renten']], ['Versorgung und Umwelt', ['strom', 'internet', 'wasser', 'erneuerbar', 'co2', 'pm25']]];
const ALLE = GRUPPEN.flatMap((g) => g[1]), MAX = 5;

export default function Vergleich() {
  useTitel('Ländervergleich');
  const { daten, fehler } = useDaten(ladeLaender), { vergleich } = useNutzer(), [q, setQ] = useSearchParams(), [k, setK] = useState<Kennzahl>('bev');
  // Ein Link mit Ländern übernimmt sie in die eigene Auswahl. Danach steht die Auswahl nicht mehr in der Adresse.
  const ausLink = q.get('laender');
  useEffect(() => { if (!ausLink || !daten) return; const da = new Set(daten.laender.map((l) => l.id)); aendere({ vergleich: [...new Set(ausLink.split(','))].filter((x) => da.has(x)).slice(0, MAX) }); setQ({}, { replace: true }); }, [ausLink, daten, setQ]);
  const laender = useMemo(() => vergleich.flatMap((id) => daten?.laender.find((l) => l.id === id) ?? []), [vergleich, daten]), ids = laender.map((l) => l.id).join(',');
  const reihen = useDaten<Reihen[]>(useCallback(() => Promise.all(ids.split(',').filter(Boolean).map(ladeReihen)), [ids]));
  const rest = useMemo(() => daten?.laender.filter((l) => !vergleich.includes(l.id)).sort((a, b) => a.name.localeCompare(b.name, 'de')) ?? [], [daten, vergleich]);
  return (
    <div className="seite">
      <h1>Ländervergleich</h1>
      <p className="vorspann" style={{ marginTop: '1rem' }}>Stelle bis zu fünf Länder nebeneinander. Die Auswahl bleibt gespeichert.</p>
      {!daten ? <Lade fehler={fehler} was="Länderdaten" /> : (
        <>
          <div className="filter">
            <select aria-label="Land hinzufügen" value="" disabled={laender.length >= MAX} onChange={(e) => aendere((n) => ({ vergleich: [...n.vergleich, e.target.value].slice(0, MAX) }))}><option value="" disabled>{laender.length >= MAX ? 'Fünf Länder sind das Höchste' : 'Land hinzufügen'}</option>{rest.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
            {laender.map((l) => <button key={l.id} type="button" className="knopf" onClick={() => aendere((n) => ({ vergleich: n.vergleich.filter((x) => x !== l.id) }))} aria-label={`${l.name} entfernen`}><Flagge land={l} />{l.name}<span aria-hidden="true">×</span></button>)}
          </div>
          {!laender.length ? <div className="hinweis"><p>Noch kein Land gewählt. Füge oben eines hinzu oder beginne mit einem Beispiel.</p><div className="reihe">{[['DEU,BRA,NGA', 'Deutschland, Brasilien, Nigeria'], ['JPN,IND,USA', 'Japan, Indien, Vereinigte Staaten'], ['NOR,SAU,TCD', 'Norwegen, Saudi-Arabien, Tschad']].map(([v, n]) => <button key={v} type="button" className="knopf klein" onClick={() => aendere({ vergleich: v.split(',') })}>{n}</button>)}</div></div> : (
            <>
              <section className="block" style={{ marginTop: '1rem' }}>
                <h2>Entwicklung</h2>
                <div className="regler" style={{ maxWidth: '26rem' }}><label htmlFor="kennzahl">Kennzahl</label><select id="kennzahl" value={k} onChange={(e) => setK(e.target.value as Kennzahl)}>{GRUPPEN.map(([g, l]) => <optgroup key={g} label={g}>{l.map((x) => <option key={x} value={x}>{KENNZAHLEN[x].name}</option>)}</optgroup>)}</select></div>
                {reihen.daten ? <Linien titel={KENNZAHLEN[k].name} einheit={`${KENNZAHLEN[k].einheit}${k === 'leben' ? ', Achse beginnt nicht bei null' : ''}`} abNull={k !== 'leben'} zeige={(v) => wertText(k, v)} reihen={laender.map((l, i) => ({ name: l.name, punkte: reihen.daten![i]?.[k] ?? [] }))} /> : <Lade fehler={reihen.fehler} was="Zeitreihen" />}
                <p className="leise">{KENNZAHLEN[k].erklaerung}</p>
              </section>
              <section className="block">
                <h2>Alle Kennzahlen</h2>
                <div className="rollbar" tabIndex={0} role="group" aria-label="Kennzahlen im Vergleich"><table className="laenderliste">
                  <thead><tr><th scope="col">Kennzahl</th>{laender.map((l) => <th key={l.id} scope="col" className="zahl"><Link to={`/land/${l.id}`}>{l.name}</Link></th>)}</tr></thead>
                  <tbody>{ALLE.map((x) => { const jahre = new Set(laender.flatMap((l) => (l.werte[x]?.[0] ? [l.werte[x][0]] : []))); return <tr key={x}><th scope="row">{KENNZAHLEN[x].name}<br /><small>{KENNZAHLEN[x].einheit}{jahre.size > 1 && '. Verschiedene Jahre!'}</small></th>{laender.map((l) => { const w = l.werte[x]; return <td key={l.id} className="zahl">{w ? <>{wertText(x, w[1])}<br /><small>{jahrText(w[0])}, {QUELLENKURZ[quelleVon(w)]}</small></> : <span className="leise">kein Wert</span>}</td>; })}</tr>; })}</tbody>
                </table></div>
                <p className="leise">Die Quellen beschreibt die Seite <Link to="/quellen">Quellen</Link>.</p>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
