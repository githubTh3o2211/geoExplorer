import { useId, useLayoutEffect, useRef, useState } from 'react';
import { NBSP } from '../geo/format';
import { eins } from '../klima/Klimadiagramm';
import { ARBEIT, type Anteile } from './daten';
import { ablesen, lage, type Dreiteilung, type Ort } from './dreieckslage';

const RAND = 46, STUFEN = [20, 40, 60, 80], KURZ = ['Landwirtschaft', 'Industrie und Bau', 'Dienstleistungen'];
const teile = (z: Anteile[number]): Dreiteilung => [z[1], z[2], z[3]];
/** Dreiecksdiagramm der Beschäftigten. Jedes Land zieht darin seine Bahn durch die Jahre, für eines zeigen Hilfslinien das Ablesen. */
export function Dreieck({ laender }: { laender: { name: string; daten: Anteile }[] }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null), [B, setB] = useState(560), [wunsch, setWunsch] = useState(2025), [wahl, setWahl] = useState(0);
  useLayoutEffect(() => { const e = svg.current; if (!e) return; const o = new ResizeObserver(([x]) => setB(Math.max(250, Math.round(x.contentRect.width)))); o.observe(e); return () => o.disconnect(); }, [laender.length]);
  if (!laender.length) return <p className="leise">Für diese Länder nennt die Quelle keine Beschäftigten.</p>;
  const seite = B - 2 * RAND, H = Math.round((seite * Math.sqrt(3)) / 2 + 2 * RAND), px = ([x, y]: Ort): Ort => [RAND + x * seite, H - RAND - y * seite], punkt = (t: Dreiteilung) => px(lage(t)), d = (a: Ort[]) => `M${a.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
  const von = laender[0].daten[0][0], bis = laender[0].daten.at(-1)![0], jahr = Math.min(bis, Math.max(von, wunsch)), gewaehlt = Math.min(wahl, laender.length - 1), stand = laender.map((l) => l.daten.find((z) => z[0] === jahr) ?? l.daten.at(-1)!), hier = teile(stand[gewaehlt]), fuss = ablesen(hier);
  const [a, b, c] = [punkt([100, 0, 0]), punkt([0, 100, 0]), punkt([0, 0, 100])], orte = stand.map((z) => punkt(teile(z)));
  /** Rechts am Rand steht der Name unter dem Punkt zur Mitte hin, sonst darüber. Liegen beide Punkte dicht beieinander, weicht der untere nach unten aus. */
  const eng = orte.length > 1 && Math.hypot(orte[0][0] - orte[1][0], orte[0][1] - orte[1][1]) < 34, rechts = (i: number) => orte[i][0] > RAND + seite * 0.7, links = (i: number) => orte[i][0] < RAND + seite * 0.3;
  const unten = (i: number) => (eng ? orte[i][1] > orte[1 - i][1] || (orte[i][1] === orte[1 - i][1] && i === 1) : rechts(i));
  const linien = (v: number) => [[punkt([v, 0, 100 - v]), punkt([v, 100 - v, 0])], [punkt([100 - v, v, 0]), punkt([0, v, 100 - v])], [punkt([0, 100 - v, v]), punkt([100 - v, 0, v])]];
  return (
    <figure className="dreieck">
      <figcaption id={id}><strong>Beschäftigte im Dreiecksdiagramm</strong> <span className="leise">in % aller Beschäftigten, {von} bis {bis}</span></figcaption>
      <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-labelledby={id}>
        {STUFEN.map((v) => linien(v).map(([p, q], i) => <g key={`${v}-${i}`}><path d={d([p, q])} className="gitter" style={{ stroke: ARBEIT[i].farbe }} /><text x={p[0] + [0, -8, 8][i]} y={p[1] + [18, 4, 4][i]} textAnchor={(['middle', 'end', 'start'] as const)[i]}>{v}</text></g>))}
        <path d={`${d([a, b, c])}Z`} className="umriss" />
        <text x={(a[0] + c[0]) / 2} y={a[1] + 38} textAnchor="middle" className="achse">← {KURZ[0]}</text>
        <text transform={`translate(${(a[0] + b[0]) / 2 - 32} ${(a[1] + b[1]) / 2 - 18}) rotate(-60)`} textAnchor="middle" className="achse">{KURZ[1]} →</text>
        <text transform={`translate(${(c[0] + b[0]) / 2 + 32} ${(c[1] + b[1]) / 2 - 18}) rotate(60)`} textAnchor="middle" className="achse">{KURZ[2]} →</text>
        {fuss.map((f, i) => <path key={i} d={d([punkt(hier), px(f)])} className="ablesen" style={{ stroke: ARBEIT[i].farbe }} />)}
        {laender.map((l, i) => <path key={l.name} d={d(l.daten.map((z) => punkt(teile(z))))} className={`bahn${i ? ' zweite' : ''}`} />)}
        {orte.map(([x, y], i) => <g key={laender[i].name}><circle cx={x} cy={y} r={6} className={i ? 'zweite' : ''} /><text x={x + (rechts(i) ? 2 : links(i) ? -2 : 0)} y={y + (unten(i) ? 24 : -13)} textAnchor={rechts(i) ? 'end' : links(i) ? 'start' : 'middle'} className="name">{laender[i].name}</text></g>)}
      </svg>
      <div className="dreieck-wahl">
        <div className="regler"><label htmlFor={`${id}-j`}>Stand im Jahr <output>{jahr}</output></label><input id={`${id}-j`} type="range" min={von} max={bis} value={jahr} onChange={(e) => setWunsch(Number(e.target.value))} /></div>
        {laender.length > 1 && <fieldset className="reihe"><legend>Hilfslinien zum Ablesen für</legend>{laender.map((l, i) => <label key={l.name} className="schalter"><input type="radio" name={`${id}-h`} checked={i === gewaehlt} onChange={() => setWahl(i)} />{l.name}</label>)}</fieldset>}
        <table className="tabelle werte stapelwerte"><thead><tr><th scope="col">{jahr}</th>{laender.map((l) => <th scope="col" key={l.name}>{l.name}</th>)}</tr></thead><tbody>{ARBEIT.map((t, k) => <tr key={t.name}><th scope="row"><i style={{ background: t.farbe }} aria-hidden="true" />{t.name}</th>{stand.map((z, i) => <td key={i}>{eins(z[k + 1])}{NBSP}%</td>)}</tr>)}</tbody></table>
        <p className="leise">So liest du ab: Folge vom Punkt der farbigen Linie bis zur Skala des Bereichs. Die drei Werte ergeben immer 100{NBSP}%. Wandert ein Land nach rechts unten, wächst der Anteil der Dienstleistungen.</p>
      </div>
    </figure>
  );
}
