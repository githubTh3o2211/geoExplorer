import { memo, useId, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { kurzZahl } from '../geo/format';

export interface Reihe { name: string; punkte: [jahr: number, wert: number][] }
/** Beschriftung der waagerechten Achse. Ohne Angabe sind es Jahre. `luecke`: Ab diesem Abstand zweier Werte bleibt die Linie unterbrochen. */
export interface Laengsachse { kopf: string; achse: (v: number) => string; wert: (v: number) => string; luecke: number }
const JAHRE: Laengsachse = { kopf: 'Jahr', achse: String, wert: String, luecke: 5 };
const L = 62, R = 16, O = 14, U = 30;
/** Runde Achsenschritte: 1, 2, 2,5 oder 5 mal eine Zehnerpotenz */
export function achse(von: number, bis: number, n = 5): number[] {
  const roh = (bis - von) / n || 1, p = 10 ** Math.floor(Math.log10(roh)), s = [1, 2, 2.5, 5, 10].find((x) => x * p >= roh)! * p, aus: number[] = [];
  for (let v = Math.floor(von / s) * s; v < bis + s * 0.999; v += s) aus.push(Number(v.toPrecision(10)));
  return aus;
}
/** Eigener Baustein, damit lange Tabellen beim Abspielen einer Simulation nicht bei jedem Schritt neu entstehen */
const Tabelle = memo(function Tabelle({ reihen, titel, laengs, zeige }: { reihen: Reihe[]; titel: string; laengs: Laengsachse; zeige: (v: number) => string }) {
  const mit = reihen.filter((r) => r.punkte.length).map((r) => ({ name: r.name, nach: new Map(r.punkte) })), jahre = [...new Set(mit.flatMap((r) => [...r.nach.keys()]))].sort((a, b) => b - a);
  return <details className="als-tabelle"><summary>Als Tabelle</summary><div tabIndex={0} role="group" aria-label={`Tabelle: ${titel}`}><table className="tabelle"><thead><tr><th scope="col">{laengs.kopf}</th>{mit.map((r) => <th scope="col" key={r.name}>{r.name}</th>)}</tr></thead><tbody>{jahre.map((j) => <tr key={j}><th scope="row">{laengs.wert(j)}</th>{mit.map((r) => <td key={r.name}>{r.nach.has(j) ? zeige(r.nach.get(j)!) : '–'}</td>)}</tr>)}</tbody></table></div></details>;
});
/** Zeitreihen mit Fadenkreuz und Tabelle. Jede Reihe behält ihre Farbe nach der Reihenfolge der Auswahl. Lücken in den Daten bleiben Lücken. */
export function Linien({ reihen, titel, einheit, zeige = kurzZahl, abNull = true, laengs = JAHRE, marke }: { /** senkrechte Linie an dieser Stelle */ marke?: number; laengs?: Laengsachse; reihen: Reihe[]; titel: string; einheit: string; zeige?: (v: number) => string; abNull?: boolean }) {
  const [jahr, setJahr] = useState<number | null>(null), svg = useRef<SVGSVGElement>(null), id = useId();
  // Gezeichnet wird in echten Bildpunkten, damit die Schrift in schmalen Spalten nicht mitschrumpft.
  const [B, setB] = useState(760), H = Math.round(Math.min(300, Math.max(210, B * 0.5)));
  useLayoutEffect(() => { const e = svg.current; if (!e) return; const o = new ResizeObserver(([x]) => setB(Math.max(240, Math.round(x.contentRect.width)))); o.observe(e); return () => o.disconnect(); }, [reihen.length]);
  const mit = reihen.map((r, i) => ({ ...r, farbe: `var(--reihe-${i + 1})`, nach: new Map(r.punkte) })).filter((r) => r.punkte.length), alle = mit.flatMap((r) => r.punkte);
  if (!alle.length) return <p className="leise">Für diese Auswahl gibt es keine Zeitreihe.</p>;
  const jahre = [...new Set(alle.map((p) => p[0]))].sort((a, b) => a - b), a = jahre[0], b = jahre.at(-1)!, werte = alle.map((p) => p[1]), min = Math.min(...werte), max = Math.max(...werte);
  // Mengen beginnen bei null, damit Höhenverhältnisse stimmen. Nur eng liegende Werte wie die Lebenserwartung dürfen gestreckt sein.
  const yt = achse(abNull ? Math.min(0, min) : min, max), y0 = yt[0], y1 = yt.at(-1)!, x = (j: number) => L + ((j - a) / Math.max(1, b - a)) * (B - L - R), y = (v: number) => O + (1 - (v - y0) / (y1 - y0 || 1)) * (H - O - U);
  const xt = achse(a, b, B < 480 ? 3 : 6).filter((j) => Number.isInteger(j) && j >= a && j <= b);
  const pfad = (p: [number, number][]) => p.map(([j, v], i) => `${i && j - p[i - 1][0] <= laengs.luecke ? 'L' : 'M'}${x(j).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const zeiger = (e: PointerEvent) => { const r = svg.current!.getBoundingClientRect(), j = a + ((((e.clientX - r.left) / r.width) * B - L) / (B - L - R)) * (b - a); setJahr(jahre.reduce((x0, x1) => (Math.abs(x1 - j) < Math.abs(x0 - j) ? x1 : x0))); };
  const zeigeJahr = jahr !== null && jahre.includes(jahr) ? jahr : null;
  return (
    <figure className="linien">
      <figcaption id={id}><strong>{titel}</strong> <span className="leise">{einheit}</span></figcaption>
      {mit.length > 1 && <ul className="legende">{mit.map((r) => <li key={r.name}><i style={{ background: r.farbe }} aria-hidden="true" />{r.name}</li>)}</ul>}
      <div className="linien-bild">
        <svg ref={svg} viewBox={`0 0 ${B} ${H}`} height={H} role="img" aria-labelledby={id} onPointerMove={zeiger} onPointerDown={zeiger} onPointerLeave={() => setJahr(null)}>
          {yt.map((v) => <g key={v}><line x1={L} x2={B - R} y1={y(v)} y2={y(v)} className={v === 0 ? 'null' : 'gitter'} /><text x={L - 9} y={y(v) + 4} textAnchor="end">{kurzZahl(v)}</text></g>)}
          {xt.map((j) => <text key={j} x={x(j)} y={H - 8} textAnchor="middle">{laengs.achse(j)}</text>)}
          {marke !== undefined && marke >= a && marke <= b && <line x1={x(marke)} x2={x(marke)} y1={O} y2={H - U} className="marke" />}
          {zeigeJahr !== null && <line x1={x(zeigeJahr)} x2={x(zeigeJahr)} y1={O} y2={H - U} className="faden" />}
          {mit.map((r) => <path key={r.name} d={pfad(r.punkte)} stroke={r.farbe} />)}
          {mit.map((r) => { const v = zeigeJahr !== null ? r.nach.get(zeigeJahr) : undefined, p = v !== undefined ? ([zeigeJahr!, v] as const) : r.punkte.at(-1)!; return <circle key={r.name} cx={x(p[0])} cy={y(p[1])} r="4.5" fill={r.farbe} />; })}
        </svg>
        {zeigeJahr !== null && <div className="tipp" style={{ left: `${(x(zeigeJahr) / B) * 100}%`, translate: x(zeigeJahr) > B * 0.6 ? 'calc(-100% - 0.8rem) 0' : '0.8rem 0' }}><strong>{laengs.wert(zeigeJahr)}</strong>{mit.map((r) => <span key={r.name}><i style={{ background: r.farbe }} />{mit.length > 1 && `${r.name}: `}{r.nach.has(zeigeJahr) ? zeige(r.nach.get(zeigeJahr)!) : 'kein Wert'}</span>)}</div>}
      </div>
      <Tabelle reihen={reihen} titel={titel} laengs={laengs} zeige={zeige} />
    </figure>
  );
}
