import { ERDRADIUS, SCHICHTEN } from '../../erde/prem';
import { NBSP, ganz } from '../../geo/format';
import type { Laengsachse } from '../../components/Linien';
import { ankunft, stelle, wellenbild, type Strahl, type Wellenbild } from '../beben';
import type { Bildteile, Modell } from '../modell';

const SCHRITT = 10, ENDE = 1560, M = 250, R = 222, je = R / ERDRADIUS;
export interface Bebenstand { t: number; bild: Wellenbild; p: ReturnType<typeof ankunft>; s: ReturnType<typeof ankunft> }
export const minuten = (s: number) => { const r = Math.round(s); return `${Math.floor(r / 60)}${NBSP}min ${String(r % 60).padStart(2, '0')}${NBSP}s`; };
const ort = (w: number, r: number, seite = 1): [number, number] => [M + seite * Math.sin(w) * r * je, M - Math.cos(w) * r * je], text = (p: [number, number]) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

/** Zurückgelegter Weg eines Strahls bis zur Zeit t */
const weg = (s: Strahl, t: number, seite: number) => { const kopf = stelle(s, t), l: string[] = []; for (let i = 0; i < s.t.length && s.t[i] <= t; i++) l.push(text(ort(s.w[i], s.r[i], seite))); if (kopf) l.push(text(ort(kopf[0], kopf[1], seite))); return l.length > 1 ? `M${l.join('L')}` : ''; };
/** Wellenfront: verbindet benachbarte Strahlen, solange sie nah beieinander auf demselben Zweig laufen */
export function front(l: Strahl[], t: number, seite: number): string {
  let d = '', vor: [number, number] | null = null, zweig = '';
  for (const s of l) { const p = stelle(s, t); if (!p) { vor = null; continue; } const q = ort(p[0], p[1], seite), nah = vor && (s.zweig === zweig || t < 200) && Math.hypot(q[0] - vor[0], q[1] - vor[1]) < 14; d += `${nah ? 'L' : 'M'}${text(q)}`; vor = q; zweig = s.zweig; }
  return d;
}
function Bild({ verlauf, i, werte }: Bildteile<Bebenstand, null>) {
  const { t, bild, p, s } = verlauf[i], st = (werte.ort * Math.PI) / 180, [sx, sy] = ort(st, ERDRADIUS), [hx, hy] = ort(0, ERDRADIUS - werte.tiefe), [tx, ty] = ort(st, ERDRADIUS * 1.03), frei = tx < 425;
  return (
    <svg className="sim-bild beben" viewBox={`0 0 ${M * 2} ${M * 2}`} aria-hidden="true">
      {SCHICHTEN.map((l) => <circle key={l.id} cx={M} cy={M} r={(ERDRADIUS - l.von) * je} fill={l.farbe} className="schicht" />)}
      {[1, -1].map((seite) => <g key={seite}>{(['s', 'p'] as const).map((a) => <g key={a} className={a}>
        <path className="strahl" d={bild[a].filter((_, k) => k % 24 === 0).map((x) => weg(x, t, seite)).join('')} /><path className="front" d={front(bild[a], t, seite)} /></g>)}</g>)}
      <text x={M} y={M + 5} textAnchor="middle">innerer Kern</text><text x={M} y={M + 78} textAnchor="middle">äußerer Kern</text><text x={M} y={M + 158} textAnchor="middle">Mantel</text>
      <circle cx={hx} cy={hy} r="6" className="herd" /><text x={hx + 11} y={Math.max(16, hy - 10)}>Herd</text>
      <circle cx={sx} cy={sy} r="7" className={`station${p && t >= p.zeit ? ' p' : ''}${s && t >= s.zeit ? ' s' : ''}`} /><text x={frei ? tx + 6 : 2 * M - 2} y={ty + (ty > M ? 22 : -14)} textAnchor={frei ? 'start' : 'end'}>Station</text>
      <g className="p"><path className="front" d="M8 18h26" /></g><text x="42" y="23">P-Welle</text><g className="s"><path className="front" d="M8 44h26" /></g><text x="42" y="49">S-Welle</text>
    </svg>
  );
}
const GRAD: Laengsachse = { kopf: 'Entfernung', achse: (v) => `${v}°`, wert: (v) => `${v}° Entfernung`, luecke: 1.5 };
const kurven = new Map<Wellenbild, [number, number][][]>();
const laufzeiten = (b: Wellenbild) => { let k = kurven.get(b); if (!k) { k = (['p', 's'] as const).map((a) => Array.from({ length: 161 }, (_, i): [number, number] => [i + 15, (ankunft(b[a], i + 15)?.zeit ?? NaN) / 60]).filter((x) => Number.isFinite(x[1]))); kurven.clear(); kurven.set(b, k); } return k; };
const bilder = new Map<number, Wellenbild>();
const bildVon = (tiefe: number) => { let b = bilder.get(tiefe); if (!b) { b = wellenbild(tiefe); if (bilder.size > 5) bilder.clear(); bilder.set(tiefe, b); } return b; };
const ueberKern = (z: string) => z.startsWith('1') || z.startsWith('2');
export const beben: Modell<Bebenstand, null> = {
  id: 'erdbebenwellen', schritt: '10 Sekunden', takt: 90, zeit: (i) => minuten(i * SCHRITT), standard: () => ({ tiefe: 10, ort: 60 }),
  regler: [
    { id: 'tiefe', name: 'Tiefe des Bebens', min: 0, max: 700, schritt: 10, zeige: (v) => `${ganz(v)}${NBSP}km`, hilfe: 'Die tiefsten Beben entstehen in rund 700 km Tiefe.' },
    { id: 'ort', name: 'Entfernung der Station', min: 15, max: 175, schritt: 1, zeige: (v) => `${v}° (${ganz(Math.round((v * 111.2) / 100) * 100)}${NBSP}km)`, hilfe: 'Winkel am Erdmittelpunkt. 180° liegt genau auf der anderen Seite der Erde.' },
  ],
  rechne: (w) => { const bild = bildVon(w.tiefe), p = ankunft(bild.p, w.ort), s = ankunft(bild.s, w.ort); return Array.from({ length: ENDE / SCHRITT + 1 }, (_, i) => ({ t: i * SCHRITT, bild, p, s })); },
  messwerte: (v, i) => { const { p, s, t } = v[i], da = (z: number) => (t >= z ? 'Schon angekommen.' : 'Noch unterwegs.'); return [
    { name: 'P-Welle', wert: p ? minuten(p.zeit) : 'kommt nicht an', text: !p ? 'Die Station liegt im Schatten des Kerns.' : `${ueberKern(p.zweig) ? `Läuft durch den Kern${p.zweig === '1g' ? ' und wird am inneren Kern zurückgeworfen, daher nur schwach' : ''}. ` : ''}${da(p.zeit)}` },
    { name: 'S-Welle', wert: s ? minuten(s.zeit) : 'kommt nicht an', text: s ? da(s.zeit) : 'Der äußere Kern ist flüssig und lässt S-Wellen nicht durch.' },
    { name: 'Abstand S minus P', wert: p && s ? minuten(s.zeit - p.zeit) : 'nicht messbar', text: 'Daraus berechnen Messstationen die Entfernung eines Bebens.' }]; },
  kurven: (v) => { const [p, s] = laufzeiten(v[0].bild); return [{ titel: 'Laufzeit nach Entfernung', einheit: 'Minuten', laengs: GRAD, zeige: (x) => minuten(x * 60), reihen: [{ name: 'P-Welle', punkte: p }, { name: 'S-Welle', punkte: s }] }]; },
  marke: (_, w) => w.ort,
  beschreibung: (v, i, w) => `Schnitt durch die Erde, ${minuten(v[i].t)} nach dem Beben in ${w.tiefe} Kilometern Tiefe. Die Station liegt ${w.ort} Grad entfernt.`, Bild,
};
