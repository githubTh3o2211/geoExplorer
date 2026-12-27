import { useMemo, useState, type PointerEvent } from 'react';
import { ladeLaender } from '../content/laender';
import { hoehenText } from '../geo/format';
import { breitenText, koordinaten } from '../geo/geodaesie';
import { breitenProfil, einmal, ladeHoehe } from '../geo/raster';
import { ladeStaatSuche } from '../geo/staaten';
import { Lade, useDaten } from './Bausteine';

const N = 1024, B = 1024, H = 300, OBEN = 6500, UNTEN = -8500, y = (m: number) => ((OBEN - m) / (OBEN - UNTEN)) * H;
const lade = () => einmal('profil', async () => { const [hoehe, suche, l] = await Promise.all([ladeHoehe(), ladeStaatSuche(), ladeLaender()]); return { hoehe, suche, name: new Map(l.laender.map((x) => [x.id, x.name])) }; });
const ORTE: [number, string][] = [[28, 'Himalaya'], [0, 'Äquator'], [-17, 'Anden'], [47, 'Alpen'], [-60, 'Südlicher Ozean']];

/** Schnitt durch Kontinente und Ozeane entlang eines Breitenkreises. */
export function Breitenprofil() {
  const { daten, fehler } = useDaten(lade), [breite, setBreite] = useState(28), [stelle, setStelle] = useState<number | null>(null);
  const bild = useMemo(() => {
    if (!daten) return null; const p = breitenProfil(daten.hoehe, breite, N), linie = [...p].map((m, i) => `${i ? 'L' : 'M'}${i} ${y(m).toFixed(1)}`).join('');
    return { p, boden: `${linie}L${N - 1} ${H}L0 ${H}Z`, meer: [...p].map((m, i) => (m < 0 ? `M${i} ${y(0)}V${y(m).toFixed(1)}h1.1V${y(0)}Z` : '')).join(''), linie };
  }, [daten, breite]);
  const zeiger = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); setStelle(Math.min(N - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * N)))); };
  const lon = stelle === null ? null : ((stelle + 0.5) / N) * 360 - 180, id = lon !== null && daten ? daten.suche([lon, breite]) : null;
  return (
    <div className="profil dunkel">
      <div className="profil-kopf">
        <div className="regler"><label htmlFor="breite">Breitenkreis <output>{breitenText(breite)}</output></label><input id="breite" type="range" min={-85} max={85} step={0.5} value={breite} onChange={(e) => setBreite(Number(e.target.value))} /></div>
        <div className="reihe">{ORTE.map(([b, n]) => <button key={n} type="button" className="knopf klein" aria-pressed={breite === b} onClick={() => setBreite(b)}>{n}</button>)}</div>
      </div>
      <div className="profil-bild" onPointerMove={zeiger} onPointerDown={zeiger} onPointerLeave={() => setStelle(null)}>
        {bild ? (
          <svg viewBox={`0 0 ${B} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Höhenprofil rund um die Erde auf ${breitenText(breite)}`}>
            <path d={bild.meer} className="meer" /><path d={bild.boden} className="boden" /><path d={bild.linie} className="grat" vectorEffect="non-scaling-stroke" />
            {stelle !== null && <line x1={stelle} x2={stelle} y1="0" y2={H} className="faden" vectorEffect="non-scaling-stroke" />}
          </svg>
        ) : <div className="meldung"><Lade fehler={fehler} was="Höhendaten" /></div>}
        {[4000, 0, -4000, -8000].map((m) => <span key={m} className="profil-hoehe" style={{ top: `${(y(m) / H) * 100}%` }}>{m === 0 ? 'Meer' : `${m > 0 ? '' : '−'}${Math.abs(m) / 1000} km`}</span>)}
      </div>
      <div className="profil-laenge" aria-hidden="true">{['180°', '120° W', '60° W', '0°', '60° O', '120° O', '180°'].map((t, i) => <span key={i}>{t}</span>)}</div>
      <p className="profil-wert">{stelle !== null && bild && lon !== null ? <><strong>{hoehenText(Math.round(bild.p[stelle]))}</strong> bei {koordinaten([lon, breite])}{id && daten!.name.get(id) ? `, ${daten!.name.get(id)}` : ''}</> : 'Fahre über das Profil, um Höhe und Ort abzulesen. Die Höhe ist gegenüber der Länge stark überzeichnet, sonst wären Berge nicht zu sehen.'}</p>
    </div>
  );
}
