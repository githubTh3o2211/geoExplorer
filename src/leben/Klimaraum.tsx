import { useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { lebensraeume } from '../content';
import { NBSP, ganz } from '../geo/format';
import { biomeBei, type Regionen } from './daten';
import { biomfarbe } from './Lebenskarte';

const L = 72, R = 10, O = 12, U = 44, TA = -28, TE = 32, PE = 4600, H = 380;
const nameVon = (b: number) => lebensraeume.find((l) => l.nr === b)!.name;
/**
 * Klimaraum: Jedes Feld steht für ein Jahresklima, das es an Land gibt. Farbig sind die Felder des gewählten Lebensraums, kräftiger bei mehr Fläche.
 * Die Regler gehören zum Bild, damit es auch ohne Zeiger bedienbar ist.
 */
export function Klimaraum({ t, biom, start, ortsname }: { t: Regionen; biom: number; start: { t: number; p: number }; ortsname: string }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), [B, setB] = useState(640), [wahl, setWahl] = useState({ t: Math.min(TE - 1, Math.max(TA, Math.round(start.t))), p: Math.min(PE - 100, Math.round(start.p / 50) * 50) });
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.max(280, Math.round(e.contentRect.width)))); o.observe(svg.current!); return () => o.disconnect(); }, []);
  const x = (v: number) => L + ((v - TA) / (TE - TA)) * (B - L - R), y = (v: number) => O + (1 - v / PE) * (H - O - U), b = x(1) - x(0), h = y(0) - y(100);
  const alle = useMemo(() => { const s = new Set<string>(); for (const a of t.biome) for (const [T, P] of a.klima) s.add(`${T},${P}`); return [...s].map((k) => k.split(',').map(Number)); }, [t]);
  const eigen = t.biome[biom].klima, max = Math.max(...eigen.map((k) => k[2])), hier = biomeBei(t, wahl.t, wahl.p), lage = (v: { t: number; p: number }): [number, number] => [x(Math.min(TE, Math.max(TA, v.t))), y(Math.min(PE, v.p))];
  const zeige = (e: PointerEvent) => { if (e.type === 'pointermove' && !e.buttons) return; const r = svg.current!.getBoundingClientRect(), T = TA + ((e.clientX - r.left - L) / (B - L - R)) * (TE - TA), P = (1 - (e.clientY - r.top - O) / (H - O - U)) * PE; setWahl({ t: Math.min(TE - 1, Math.max(TA, Math.floor(T))), p: Math.min(PE - 100, Math.max(0, Math.floor(P / 50) * 50)) }); };
  const [wx, wy] = lage({ t: wahl.t + 0.5, p: wahl.p }), [ox, oy] = lage(start);
  return (
    <figure className="klimaraum">
      <figcaption id={id}><strong>Bei welchem Klima wächst was?</strong> <span className="leise">Farbig: {nameVon(biom)}, kräftiger bei mehr Fläche. Grau: jedes andere Klima, das es an Land gibt.{biom === 0 && ' Das Innere der Eisschilde ist noch kälter und liegt außerhalb des Bildes.'}</span></figcaption>
      <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-labelledby={id} onPointerDown={zeige} onPointerMove={zeige}>
        {[0, 1000, 2000, 3000, 4000].map((v) => <g key={v}><line x1={L} x2={B - R} y1={y(v)} y2={y(v)} className="gitter" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{ganz(v)}</text></g>)}
        {[-20, -10, 0, 10, 20, 30].map((v) => <text key={v} x={x(v)} y={H - 24} textAnchor="middle">{ganz(v)}</text>)}
        <text x={(L + B) / 2} y={H - 6} textAnchor="middle">Jahresmittel der Temperatur in °C</text><text transform={`translate(13 ${(H - U) / 2 + O}) rotate(-90)`} textAnchor="middle">Niederschlag in mm im Jahr</text>
        {alle.map(([T, P]) => <rect key={`${T},${P}`} x={x(T)} y={y(P + 100)} width={b} height={h} className="feld" />)}
        {eigen.map(([T, P, f]) => <rect key={`${T},${P}`} x={x(T)} y={y(P + 100)} width={b} height={h} fill={biomfarbe(biom)} opacity={0.16 + 0.84 * Math.sqrt(f / max)} />)}
        <g className="fadenkreuz"><line x1={wx} x2={wx} y1={O} y2={H - U} /><line x1={L} x2={B - R} y1={wy} y2={wy} /></g>
        <circle cx={ox} cy={oy} r="6" className="ortspunkt" />
      </svg>
      <p className="leise klein-text"><i className="ortszeichen" aria-hidden="true" /> {ortsname}: {ganz(start.t)}{NBSP}°C, {ganz(start.p)}{NBSP}mm. Klicke in das Bild oder nutze die Regler.</p>
      <div className="klimaraum-regler">
        <div className="regler"><label htmlFor={`${id}t`}>Temperatur <output>{ganz(wahl.t)}{NBSP}°C</output></label><input id={`${id}t`} type="range" min={TA} max={TE - 1} value={wahl.t} onChange={(e) => setWahl({ ...wahl, t: Number(e.target.value) })} /></div>
        <div className="regler"><label htmlFor={`${id}p`}>Niederschlag <output>{ganz(wahl.p)}{NBSP}mm</output></label><input id={`${id}p`} type="range" min={0} max={PE - 100} step={50} value={wahl.p} onChange={(e) => setWahl({ ...wahl, p: Number(e.target.value) })} /></div>
      </div>
      <div className="klimaraum-antwort" role="status">{hier.length ? <><strong>Bei diesem Klima liegen auf der Erde:</strong><ul>{hier.filter((e, i) => i < 4 && (i === 0 || e[1] >= 3)).map(([n, p]) => <li key={n}><i className="farbfeld" style={{ background: biomfarbe(n) }} aria-hidden="true" /> {nameVon(n)} <b>{p < 1 ? `unter 1${NBSP}%` : `${ganz(p)}${NBSP}%`}</b></li>)}</ul></> : <strong>Dieses Klima gibt es heute nirgends an Land.</strong>}</div>
    </figure>
  );
}
