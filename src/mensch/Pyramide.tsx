import { useId, useLayoutEffect, useRef, useState } from 'react';
import { eins } from '../klima/Klimadiagramm';
import { NBSP, gross } from '../geo/format';
import { altersanteile, balken, istProjektion } from './daten';

const H = 380, O = 26, U = 26, MITTE = 58;
export const gruppe = (i: number) => (i === 20 ? 'ab 100' : `${i * 5} bis ${i * 5 + 4}`);
/** Altersaufbau in Prozent der ganzen Bevölkerung, Männer links, Frauen rechts. Die Linie zeigt zum Vergleich ein anderes Jahr. */
export function Pyramide({ name, jahr, werte, umriss, umrissJahr, max, art }: { /** statt „Projektion“ oder „Schätzung“ */ art?: string; name: string; jahr: number; werte: number[]; umriss: number[]; umrissJahr: number; max: number }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), [B, setB] = useState(460), [zeile, setZeile] = useState<number | null>(null);
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.max(260, Math.round(e.contentRect.width)))); o.observe(svg.current!); return () => o.disconnect(); }, []);
  const p = balken(werte), q = balken(umriss), W = (B - MITTE) / 2, zh = (H - O - U) / 21, y = (i: number) => O + (20 - i) * zh, l = (v: number) => (v / max) * (W - 4), links = W, rechts = W + MITTE, [jung, , alt] = altersanteile(werte);
  const kante = (ab: number, seite: 1 | -1) => { const x0 = seite < 0 ? links : rechts; return Array.from({ length: 21 }, (_, i) => `${i ? 'L' : 'M'}${(x0 + seite * l(q[ab + i])).toFixed(1)} ${(y(i) + zh).toFixed(1)}V${y(i).toFixed(1)}`).join(''); };
  const schritte = [2, 4, 6, 8, 10].filter((v) => v <= max && (B > 380 || v % 4 === 0));
  return (
    <figure className="pyramide">
      <figcaption id={id}><strong>{name} {jahr}</strong> <span className="leise">{art ?? (istProjektion(jahr) ? 'Projektion' : 'Schätzung')}, Anteile in % der Bevölkerung</span></figcaption>
      <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-label={`Altersaufbau ${name} ${jahr}: ${eins(jung)} Prozent sind unter 15, ${eins(alt)} Prozent sind 65 oder älter.`} onPointerMove={(e) => { const r = svg.current!.getBoundingClientRect(), i = 20 - Math.floor((e.clientY - r.top - O) / zh); setZeile(i >= 0 && i <= 20 ? i : null); }} onPointerLeave={() => setZeile(null)}>
        {schritte.flatMap((v) => [links - l(v), rechts + l(v)].map((x, k) => <g key={`${v}${k}`}><line x1={x} x2={x} y1={O} y2={H - U} className="gitter" /><text x={x} y={H - 8} textAnchor="middle">{v}</text></g>))}
        <text x={links - 4} y={15} textAnchor="end" className="kopf">Männer</text><text x={rechts + 4} y={15} className="kopf">Frauen</text>
        {Array.from({ length: 21 }, (_, i) => <g key={i} opacity={zeile === null || zeile === i ? 1 : 0.55}><rect x={links - l(p[i])} y={y(i) + 1} width={l(p[i])} height={zh - 2} className="mann" /><rect x={rechts} y={y(i) + 1} width={l(p[i + 21])} height={zh - 2} className="frau" />{i % 2 === 0 && <text x={B / 2} y={y(i) + zh / 2 + 4} textAnchor="middle">{i === 20 ? '100+' : i * 5}</text>}</g>)}
        <path d={kante(0, -1)} className="umriss" /><path d={kante(21, 1)} className="umriss" />
      </svg>
      <p className="leise klein-text">{zeile === null ? <><i className="umrisszeichen" aria-hidden="true" /> Linie: Aufbau im Jahr {umrissJahr}</> : `${gruppe(zeile)} Jahre: ${gross(werte[zeile] * 1000)} Männer (${eins(p[zeile])}${NBSP}%), ${gross(werte[zeile + 21] * 1000)} Frauen (${eins(p[zeile + 21])}${NBSP}%)`}</p>
    </figure>
  );
}
