import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { kontinente } from '../content';
import { ladeLaender } from '../content/laender';
import { einmal, ladeJson } from '../geo/raster';
import { sucheAus, type Gipfel, type Ort } from '../geo/suche';
import { useDaten } from './Bausteine';

const ladeSuche = () => einmal('suche', async () => { const [l, o, g] = await Promise.all([ladeLaender(), ladeJson<Ort[]>('karten/orte.json'), ladeJson<Gipfel[]>('karten/gipfel.json')]); return sucheAus(l.laender, kontinente, o, g); });

export function SearchBox({ schwebend = false, autoFocus = false, onDone }: { schwebend?: boolean; autoFocus?: boolean; onDone?: () => void }) {
  const [text, setText] = useState(''), [aktiv, setAktiv] = useState(0), [offen, setOffen] = useState(true), [gebraucht, setGebraucht] = useState(autoFocus);
  const { daten: finde, fehler } = useDaten(gebraucht ? ladeSuche : null), deferred = useDeferredValue(text), navigate = useNavigate(), id = useId(), box = useRef<HTMLDivElement>(null);
  const treffer = useMemo(() => finde?.(deferred) ?? [], [finde, deferred]);
  useEffect(() => setAktiv(0), [deferred]);
  const fertig = () => { setText(''); onDone?.(); }, zeigen = offen && deferred.trim().length >= 2;
  return (
    <div className="suche" ref={box} role="search" onBlur={(e) => { if (schwebend && !box.current?.contains(e.relatedTarget)) setOffen(false); }} onFocus={() => { setOffen(true); setGebraucht(true); }}>
      <label className="nur-vorlesen" htmlFor={id}>Suche nach Ländern, Orten, Bergen und Koordinaten</label>
      <input id={id} type="search" value={text} autoFocus={autoFocus} autoComplete="off" role="combobox" aria-expanded={zeigen && treffer.length > 0} aria-controls={`${id}-liste`} aria-activedescendant={zeigen && treffer[aktiv] ? `${id}-${aktiv}` : undefined}
        placeholder="Kenia, Lissabon oder 49,5 7,1" onChange={(e) => { setText(e.target.value); setOffen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAktiv((a) => Math.min(a + 1, treffer.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAktiv((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter') {
            // Die Trefferliste hinkt schnellem Tippen hinterher. Enter gilt immer dem, was im Feld steht.
            const t = text === deferred ? treffer[aktiv] : finde?.(text)[0];
            if (t) { navigate(t.url); fertig(); }
          }
          else if (e.key === 'Escape' && schwebend) setOffen(false);
        }} />
      {zeigen && (
        <div className={`treffer${schwebend ? ' schwebend' : ''}`}>
          <ul id={`${id}-liste`} role="listbox" aria-label="Suchergebnisse">
            {treffer.map((t, i) => (
              <li key={t.url} id={`${id}-${i}`} role="option" aria-selected={i === aktiv}>
                <Link to={t.url} className={i === aktiv ? 'aktiv' : ''} tabIndex={-1} onClick={fertig}>{t.titel} <span className="leise">({t.art})</span><small>{t.info}</small></Link>
              </li>
            ))}
          </ul>
          {!treffer.length && <p style={{ padding: '0.7rem' }}>{fehler ? 'Das Ortsverzeichnis ließ sich nicht laden. Prüfe, ob der lokale Server läuft.' : !finde ? 'Ortsverzeichnis wird geladen …' : 'Nichts gefunden. Kleine Orte fehlen im Verzeichnis. Versuche eine größere Stadt in der Nähe oder Koordinaten wie „49,5 7,1“.'}</p>}
        </div>
      )}
    </div>
  );
}
