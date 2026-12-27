import { useId, useLayoutEffect, useRef, useState } from 'react';
import { NBSP, ganz, zahl } from '../geo/format';
import { MONATE, type Klima } from './daten';

export const eins = (v: number) => new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.round(v * 10) / 10 || 0).replace('-', '−');
/** Achsen nach Walter und Lieth: 10 °C entsprechen 20 mm. Über 100 mm ist die Skala zehnfach gestaucht, sonst sprengte der Monsun das Bild. Ergebnis in Grad der Temperaturachse. */
export const inGrad = (mm: number) => (mm <= 100 ? mm / 2 : 50 + (mm - 100) / 20);
export interface Rahmen { unten: number; oben: number }
/** Gemeinsamer Rahmen, damit sich zwei Orte direkt vergleichen lassen */
export function rahmen(k: Klima[]): Rahmen {
  const t = k.flatMap((x) => x.t), p = k.flatMap((x) => x.p), stufe = (v: number) => Math.ceil(v / 10) * 10;
  return { unten: Math.min(0, Math.floor(Math.min(...t) / 10) * 10), oben: Math.max(20, stufe(Math.max(...t)), stufe(inGrad(Math.max(...p)))) };
}
export function Klimadiagramm({ klima, name, r }: { klima: Klima; name: string; r: Rahmen }) {
  const [B, setB] = useState(520), [aktiv, setAktiv] = useState<number | null>(null), svg = useRef<SVGSVGElement>(null), id = useId(), H = 330, L = 40, R = 46, O = 26, U = 28;
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.max(260, Math.round(e.contentRect.width)))); o.observe(svg.current!); return () => o.disconnect(); }, []);
  const x = (m: number) => L + ((m + 0.5) / 12) * (B - L - R), y = (g: number) => O + ((r.oben - g) / (r.oben - r.unten)) * (H - O - U), breite = ((B - L - R) / 12) * 0.62;
  const grade = Array.from({ length: (r.oben - r.unten) / 10 + 1 }, (_, i) => r.unten + i * 10), regen = [0, 20, 40, 60, 80, 100, 300, 500, 700, 900, 1100, 1300, 1500, 1700, 1900, 2100, 2300, 2500].filter((v) => inGrad(v) <= r.oben);
  const mittel = klima.t.reduce((a, b) => a + b) / 12, summe = klima.p.reduce((a, b) => a + b);
  return (
    <figure className="klimadiagramm">
      <figcaption id={id}><strong>{name}</strong> <span className="leise">{eins(mittel)}{NBSP}°C im Mittel, {ganz(summe)}{NBSP}mm im Jahr</span></figcaption>
      <div className="linien-bild">
        <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-labelledby={id} onPointerLeave={() => setAktiv(null)}>
          <text x={L - 8} y={12} textAnchor="end">°C</text><text x={B - R + 8} y={12}>mm</text>
          {grade.map((g) => <g key={g}><line x1={L} x2={B - R} y1={y(g)} y2={y(g)} className={g === 0 ? 'null' : 'gitter'} />{g <= 50 && <text x={L - 8} y={y(g) + 4} textAnchor="end">{ganz(g)}</text>}</g>)}
          {regen.map((v) => <text key={v} x={B - R + 8} y={y(inGrad(v)) + 4}>{v}</text>)}
          {r.oben > 50 && <line x1={L} x2={B - R} y1={y(50)} y2={y(50)} className="faden" />}
          {klima.p.map((v, m) => <rect key={m} x={x(m) - breite / 2} width={breite} y={y(inGrad(v))} height={Math.max(0, y(0) - y(inGrad(v)))} rx="2" className="regen" opacity={aktiv === null || aktiv === m ? 1 : 0.55} />)}
          <path d={klima.t.map((v, m) => `${m ? 'L' : 'M'}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join('')} className="waerme" />
          {klima.t.map((v, m) => <circle key={m} cx={x(m)} cy={y(v)} r={aktiv === m ? 5 : 3.5} className="waerme-punkt" />)}
          {MONATE.map((n, m) => <g key={n}><text x={x(m)} y={H - 8} textAnchor="middle">{n[0]}</text><rect x={x(m) - (B - L - R) / 24} width={(B - L - R) / 12} y={O} height={H - O - U} fill="transparent" onPointerEnter={() => setAktiv(m)} onPointerDown={() => setAktiv(m)} /></g>)}
        </svg>
        {aktiv !== null && <div className="tipp" style={{ left: `${(x(aktiv) / B) * 100}%`, translate: aktiv > 6 ? 'calc(-100% - 0.8rem) 0' : '0.8rem 0' }}><strong>{MONATE[aktiv]}</strong><span>{eins(klima.t[aktiv])}{NBSP}°C</span><span>{zahl(Math.round(klima.p[aktiv]))}{NBSP}mm</span></div>}
      </div>
      <ul className="legende"><li><i style={{ background: 'var(--waerme)' }} aria-hidden="true" />Temperatur</li><li><i style={{ background: 'var(--regen)' }} aria-hidden="true" />Niederschlag</li></ul>
      <details className="als-tabelle"><summary>Als Tabelle</summary><div tabIndex={0} role="group" aria-label={`Klimatabelle: ${name}`}><table className="tabelle"><thead><tr><th scope="col">Monat</th><th scope="col">Temperatur in °C</th><th scope="col">Niederschlag in mm</th></tr></thead><tbody>{MONATE.map((n, m) => <tr key={n}><th scope="row">{n}</th><td>{eins(klima.t[m])}</td><td>{ganz(klima.p[m])}</td></tr>)}</tbody></table></div></details>
    </figure>
  );
}
