import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { achse } from '../components/Linien';
import { NBSP, ganz } from '../geo/format';

export interface Profil { name: string; werte: { tiefe: number; t: number; s: number }[] }
const eins = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), f1 = (v: number) => eins.format(v).replace('-', '−');
const L = 62, R = 14, O = 26, U = 8, H = 380, MARKEN = [0, 50, 200, 500, 1000, 2000, 3000, 4000, 5000];
/** Temperatur oder Salzgehalt nach der Tiefe. Die Tiefenachse folgt der Wurzel, weil sich oben auf kurzer Strecke viel ändert. */
export function Tiefenprofil({ profile, art }: { profile: Profil[]; art: 't' | 's' }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), [B, setB] = useState(420), [tiefe, setTiefe] = useState<number | null>(null), einheit = art === 't' ? '°C' : 'g/kg', titel = art === 't' ? 'Temperatur nach Tiefe' : 'Salzgehalt nach Tiefe';
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.max(240, Math.round(e.contentRect.width)))); o.observe(svg.current!); return () => o.disconnect(); }, []);
  const alle = profile.flatMap((p) => p.werte), unten = Math.max(100, ...alle.map((w) => w.tiefe)), xt = achse(Math.min(...alle.map((w) => w[art])), Math.max(...alle.map((w) => w[art])), 4), a = xt[0], b = xt.at(-1)!;
  const x = (v: number) => L + ((v - a) / (b - a || 1)) * (B - L - R), y = (t: number) => O + Math.sqrt(t / unten) * (H - O - U), stufen = [...new Set(alle.map((w) => w.tiefe))].sort((p, q) => p - q);
  const zeiger = (e: PointerEvent) => { const r = svg.current!.getBoundingClientRect(), my = e.clientY - r.top; setTiefe(stufen.reduce((p, q) => (Math.abs(y(q) - my) < Math.abs(y(p) - my) ? q : p))); };
  return (
    <figure className="linien">
      <figcaption id={id}><strong>{titel}</strong> <span className="leise">in {einheit}</span></figcaption>
      <div className="linien-bild">
        <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-labelledby={id} onPointerMove={zeiger} onPointerDown={zeiger} onPointerLeave={() => setTiefe(null)}>
          {MARKEN.filter((t) => t <= unten).map((t) => <g key={t}><line x1={L} x2={B - R} y1={y(t)} y2={y(t)} className="gitter" /><text x={L - 8} y={y(t) + 4} textAnchor="end">{ganz(t)} m</text></g>)}
          {xt.map((v) => <g key={v}><line x1={x(v)} x2={x(v)} y1={O} y2={H - U} className="gitter" /><text x={x(v)} y={O - 9} textAnchor="middle">{ganz(v) === String(v) || Number.isInteger(v) ? ganz(v) : f1(v)}</text></g>)}
          {tiefe !== null && <line x1={L} x2={B - R} y1={y(tiefe)} y2={y(tiefe)} className="faden" />}
          {profile.map((p, i) => <path key={i} d={p.werte.map((w, j) => `${j ? 'L' : 'M'}${x(w[art]).toFixed(1)} ${y(w.tiefe).toFixed(1)}`).join('')} stroke={`var(--reihe-${i + 1})`} />)}
          {tiefe !== null && profile.map((p, i) => { const w = p.werte.find((q) => q.tiefe === tiefe); return w && <circle key={i} cx={x(w[art])} cy={y(tiefe)} r="4.5" fill={`var(--reihe-${i + 1})`} />; })}
        </svg>
        {tiefe !== null && <div className="tipp" style={{ left: L + 10, top: y(tiefe), translate: tiefe > unten * 0.4 ? '0 calc(-100% - 0.5rem)' : '0 0.5rem' }}><strong>{ganz(tiefe)}{NBSP}m tief</strong>{profile.map((p, i) => { const w = p.werte.find((q) => q.tiefe === tiefe); return <span key={i}><i style={{ background: `var(--reihe-${i + 1})` }} />{p.name}: {w ? `${f1(w[art])}${NBSP}${einheit}` : 'kein Wert'}</span>; })}</div>}
      </div>
      <details className="als-tabelle"><summary>Als Tabelle</summary><div tabIndex={0} role="group" aria-label={`Tabelle: ${titel}`}><table className="tabelle"><thead><tr><th scope="col">Tiefe</th>{profile.map((p, i) => <th key={i} scope="col">{p.name}</th>)}</tr></thead><tbody>{stufen.map((t) => <tr key={t}><th scope="row">{ganz(t)}{NBSP}m</th>{profile.map((p, i) => { const w = p.werte.find((q) => q.tiefe === t); return <td key={i}>{w ? f1(w[art]) : '–'}</td>; })}</tr>)}</tbody></table></div></details>
    </figure>
  );
}
