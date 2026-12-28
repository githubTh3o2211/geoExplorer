import { useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { eins } from '../klima/Klimadiagramm';
import { NBSP } from '../geo/format';
import type { Anteile, Teil } from './daten';

const H = 260, L = 40, R = 6, O = 8, U = 26;
/** Anteile je Jahr als gestapelte Säulen von 0 bis 100 %. Jahre ohne Angabe bleiben leer. */
export function Stapel({ titel, zusatz, teile, daten, von, bis }: { titel: string; zusatz: string; teile: Teil[]; daten: Anteile; von: number; bis: number }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), [B, setB] = useState(460), [jahr, setJahr] = useState<number | null>(null);
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.max(240, Math.round(e.contentRect.width)))); o.observe(svg.current!); return () => o.disconnect(); }, []);
  const n = bis - von + 1, b = (B - L - R) / n, x = (j: number) => L + (j - von) * b, y = (v: number) => O + (1 - v / 100) * (H - O - U), z = daten.find((d) => d[0] === jahr) ?? daten.at(-1)!;
  const zeiger = (e: PointerEvent) => { const r = svg.current!.getBoundingClientRect(), j = von + Math.floor((((e.clientX - r.left) / r.width) * B - L) / b); setJahr(daten.some((d) => d[0] === j) ? j : null); };
  return (
    <figure className="stapel">
      <figcaption id={id}><strong>{titel}</strong> <span className="leise">{zusatz}</span></figcaption>
      <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-labelledby={id} onPointerMove={zeiger} onPointerDown={zeiger} onPointerLeave={() => setJahr(null)}>
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1={L} x2={B - R} y1={y(v)} y2={y(v)} className="gitter" /><text x={L - 7} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {daten.map(([j, ...w]) => { let s = 0; return <g key={j} opacity={jahr === null || jahr === j ? 1 : 0.5}>{w.map((v, i) => { const u = s; s += v; const h = y(u) - y(s); return h > 0.4 && <rect key={i} x={x(j) + 0.5} y={y(s)} width={Math.max(1, b - 1)} height={Math.max(0.4, h - (h > 4 ? 1 : 0))} style={{ fill: teile[i].farbe }} />; })}</g>; })}
        {Array.from({ length: n }, (_, i) => von + i).filter((j) => j % (B < 380 ? 10 : 5) === 0).map((j) => <text key={j} x={x(j) + b / 2} y={H - 8} textAnchor="middle">{j}</text>)}
      </svg>
      <table className="tabelle werte stapelwerte"><thead><tr><th scope="col">Anteil</th><th scope="col">{z[0]}</th></tr></thead><tbody>{teile.map((t, i) => <tr key={t.name}><th scope="row"><i style={{ background: t.farbe }} aria-hidden="true" />{t.name}</th><td>{eins(z[i + 1])}{NBSP}%</td></tr>)}</tbody></table>
      <details className="als-tabelle"><summary>Alle Jahre als Tabelle</summary><div tabIndex={0} role="group" aria-label={`Tabelle: ${titel}`}><table className="tabelle"><thead><tr><th scope="col">Jahr</th>{teile.map((t) => <th scope="col" key={t.name}>{t.name}</th>)}</tr></thead><tbody>{[...daten].reverse().map(([j, ...w]) => <tr key={j}><th scope="row">{j}</th>{w.map((v, i) => <td key={i}>{eins(v)}{NBSP}%</td>)}</tr>)}</tbody></table></div></details>
    </figure>
  );
}
