import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { TIEFENSTUFEN, tagText, tiefenfarbe } from '../geo/ebenen';
import { NBSP, ganz, zahl } from '../geo/format';
import type { Raster } from '../geo/raster';
import { GRENZART, platteBei, type Grenze, type Platte, type Tiefbeben } from './daten';
import { bebenImSchnitt, gelaende, grenzenImSchnitt, type Schnitt } from './schnitt';

export const BREITE = 150;
const TIEFE = 720, L = 58, R = 16;
/** Schnitt durch Kruste und Mantel. Unten sind Länge und Tiefe im gleichen Maßstab, oben ist das Gelände überhöht. */
export function Querschnitt({ name, s, hoehe, beben, grenzen, platten }: { name: string; s: Schnitt; hoehe: Raster<Int16Array>; beben: Tiefbeben; grenzen: Grenze[]; platten: Platte[] }) {
  const kasten = useRef<HTMLDivElement>(null), [B, setB] = useState(0), [nah, setNah] = useState<number | null>(null);
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setB(Math.floor(e.contentRect.width))); o.observe(kasten.current!); return () => o.disconnect(); }, []);
  const da = useMemo(() => bebenImSchnitt(s, beben, BREITE).sort((a, b) => a.tiefe - b.tiefe), [s, beben]), profil = useMemo(() => gelaende(s, hoehe, 400), [s, hoehe]), quert = useMemo(() => grenzenImSchnitt(s, grenzen), [s, grenzen]);
  const folge = useMemo(() => { const aus: string[] = [], rand = [0, ...quert.map((q) => q.km), s.laenge]; for (let i = 0; i < rand.length - 1; i++) { const p = platteBei(platten, s.bei((rand[i] + rand[i + 1]) / 2))?.name; if (p && aus.at(-1) !== p) aus.push(p); } return aus; }, [s, quert, platten]);
  const px = Math.max(0.01, Math.min((B - L - R) / s.laenge, 560 / TIEFE)), b = s.laenge * px, H = TIEFE * px, x = (km: number) => L + km * px;
  const hoch = Math.max(1500, ...profil.map((p) => p[1])), tief = Math.min(-1500, ...profil.map((p) => p[1])), T = 100, O = 22, y = (m: number) => O + ((hoch - m) / (hoch - tief)) * T, unten = O + T + 26, ueber = T / ((hoch - tief) / 1000) / px, d = (km: number) => unten + km * px;
  const pfad = `M${profil.map(([km, m]) => `${x(km).toFixed(1)} ${y(m).toFixed(1)}`).join('L')}`, je = [100, 200, 250, 500, 1000].find((v) => v * px >= 62) ?? 1000;
  const zeiger = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = 18, wer: number | null = null; da.forEach((q, i) => { const w = Math.hypot(x(q.km) - mx, d(q.tiefe) - my); if (w < best) { best = w; wer = i; } }); setNah(wer); };
  const q = nah !== null ? da[nah] : undefined, klassen = Array.from({ length: 7 }, (_, i) => { const w = da.filter((e) => e.tiefe >= i * 100 && e.tiefe < (i + 1) * 100); return { von: i * 100, n: w.length, max: w.length ? Math.max(...w.map((e) => e.mag)) : null, km: w.length ? w.reduce((a, e) => a + e.km, 0) / w.length : null }; });
  return (
    <figure className="querschnitt">
      <figcaption><strong>Schnitt {name}</strong> <span className="leise">{ganz(s.laenge)}{NBSP}km lang, {ganz(da.length)} Beben ab Magnitude 5,5 seit 1980 bis {BREITE}{NBSP}km neben der Linie</span></figcaption>
      {folge.length > 0 && <p>Von A nach B: {folge.join(', ')}</p>}
      <div ref={kasten} className="querschnitt-bild">{B > 0 && (
        <svg width={B} height={d(TIEFE) + 26} role="img" aria-label={`Schnitt ${name}: Gelände oben, darunter Erdbeben bis in ${da.length ? ganz(da.at(-1)!.tiefe) : 0} Kilometer Tiefe`} onPointerMove={zeiger} onPointerDown={zeiger} onPointerLeave={() => setNah(null)}>
          <rect x={L} y={y(0)} width={b} height={y(tief) - y(0)} className="meer" /><path d={`${pfad}L${x(s.laenge)} ${O + T}L${L} ${O + T}Z`} className="boden" /><path d={pfad} className="grat" />
          <text x={L - 8} y={y(0) + 4} textAnchor="end">0 m</text><text x={L} y={14} className="ab">A</text><text x={L + b} y={14} textAnchor="end" className="ab">B</text>
          {quert.map((g, i) => <line key={i} x1={x(g.km)} x2={x(g.km)} y1={O} y2={O + T} stroke={GRENZART[g.art].farbe} strokeWidth="2.5" />)}
          <rect x={L} y={unten} width={b} height={H} className="mantel" />
          {[410, 660].map((t) => <g key={t}><line x1={L} x2={L + b} y1={d(t)} y2={d(t)} className="sprung-linie" /></g>)}
          {[0, 100, 200, 300, 400, 500, 600, 700].filter((t) => (t / 100) % (px * 100 < 26 ? 2 : 1) === 0).map((t) => <text key={t} x={L - 8} y={d(t) + 4} textAnchor="end">{t ? `${t} km` : '0'}</text>)}
          {da.map((e, i) => <circle key={i} cx={x(e.km)} cy={d(e.tiefe)} r={1.6 + (e.mag - 5.5) * 1.7} fill={tiefenfarbe(e.tiefe)} />)}
          {q && <circle cx={x(q.km)} cy={d(q.tiefe)} r={5 + (q.mag - 5.5) * 1.7} className="nah" />}
          {Array.from({ length: Math.floor(s.laenge / je) + 1 }, (_, i) => i * je).map((km) => <text key={km} x={x(km)} y={d(TIEFE) + 18} textAnchor={km ? 'middle' : 'start'}>{km ? ganz(km) : '0 km'}</text>)}
        </svg>)}
        {q && <div className="tipp" style={{ left: x(q.km), top: d(q.tiefe), translate: x(q.km) > B * 0.55 ? 'calc(-100% - 0.9rem) -50%' : '0.9rem -50%' }}><strong>Magnitude {zahl(q.mag)}</strong><span>{ganz(q.tiefe)}{NBSP}km tief</span><span>{tagText(q.tag)}</span></div>}
      </div>
      <ul className="legende">{TIEFENSTUFEN.map((t) => <li key={t.name}><i style={{ background: t.farbe }} aria-hidden="true" />{t.name}</li>)}{[...new Set(quert.map((g) => g.art))].map((a) => <li key={a}><i className="strich" style={{ background: GRENZART[a].farbe }} aria-hidden="true" />Plattengrenze: {GRENZART[a].kurz}</li>)}</ul>
      <p className="leise klima-hinweis">Unten gilt für Länge und Tiefe derselbe Maßstab. Das Gelände darüber ist rund {ganz(Math.max(1, ueber))}-fach überhöht. Die gestrichelten Linien in 410 und 660{NBSP}km Tiefe markieren, wo Minerale des Mantels eine dichtere Form annehmen. Die Krümmung der Erde ist weggelassen. Reihen sich Beben genau in 10 oder 33{NBSP}km Tiefe, ließ sich die Tiefe nicht bestimmen und wurde angenommen.</p>
      <details className="als-tabelle"><summary>Als Tabelle</summary><div tabIndex={0} role="group" aria-label={`Tabelle: Beben im Schnitt ${name}`}><table className="tabelle"><thead><tr><th scope="col">Tiefe</th><th scope="col">Beben</th><th scope="col">Stärkstes</th><th scope="col">Mittlerer Abstand von A</th></tr></thead><tbody>{klassen.map((k) => <tr key={k.von}><th scope="row">{k.von} bis {k.von + 100}{NBSP}km</th><td>{k.n}</td><td>{k.max === null ? '–' : zahl(k.max)}</td><td>{k.km === null ? '–' : `${ganz(k.km)}${NBSP}km`}</td></tr>)}</tbody></table></div></details>
    </figure>
  );
}
