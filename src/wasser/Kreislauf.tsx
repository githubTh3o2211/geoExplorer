import { Fragment, useState } from 'react';
import { QuellenLink } from '../components/Bausteine';
import { kreislauf } from '../content';
import { NBSP, ganz, zahl } from '../geo/format';

const { speicher, fluesse } = kreislauf, menge = (l: { id: string; km3: number }[], ...ids: string[]) => ids.reduce((s, id) => s + l.find((x) => x.id === id)!.km3, 0);
/** Anfang und Ende jedes Pfeils im Schema */
const PFEILE: Record<string, [number, number, number, number]> = { 'verdunstung-meer': [95, 248, 95, 96], 'regen-meer': [215, 96, 215, 248], transport: [300, 58, 480, 58], 'regen-land': [655, 92, 655, 178], 'verdunstung-land': [545, 214, 545, 96], abfluss: [610, 232, 372, 268], neubildung: [735, 212, 735, 322], 'grund-meer': [560, 348, 350, 348] };
const MAX = Math.max(...fluesse.map((f) => f.km3)), dicke = (km3: number) => Math.max(1.6, (km3 / MAX) * 40);
/** Mittlere Verweilzeit: Vorrat geteilt durch das, was im Jahr durchläuft */
export const verweilzeiten = () => {
  const auf = menge(fluesse, 'verdunstung-meer', 'verdunstung-land');
  return [['Luft', (menge(speicher, 'luft') / auf) * 365.25, 'Tage'], ['Flüsse', (menge(speicher, 'fluesse') / menge(fluesse, 'abfluss')) * 365.25, 'Tage'], ['Grundwasser', menge(speicher, 'grundwasser') / menge(fluesse, 'neubildung'), 'Jahre'], ['Meer', menge(speicher, 'meer') / menge(fluesse, 'verdunstung-meer'), 'Jahre']] as [string, number, 'Tage' | 'Jahre'][];
};
const rund = (v: number) => ganz(Number(v.toPrecision(v < 100 ? 1 : 2)));
const spanne = (x: { von: number | null; bis: number | null }) => (x.von && x.bis ? ` Spanne der Schätzungen: ${ganz(x.von)} bis ${ganz(x.bis)}.` : '');

/** Schema des Wasserkreislaufs. Die Pfeile sind so breit wie die Wassermenge, nur sehr kleine sind zur Sichtbarkeit verbreitert. */
export function Kreislauf() {
  const [wahl, setWahl] = useState('verdunstung-meer'), f = fluesse.find((x) => x.id === wahl)!;
  return (
    <div className="kreislauf">
      <svg viewBox="0 0 900 400" role="img" aria-label="Schema des Wasserkreislaufs: Verdunstung und Niederschlag über Meer und Land, Transport durch die Luft, Abfluss und Grundwasser. Die Zahlen stehen in der Liste daneben.">
        <rect width="900" height="400" rx="10" className="himmel" /><path d="M350 262L470 236L560 214L640 176L720 92L780 138L830 84L900 130V400H350Z" className="land" /><path d="M350 316C480 300 620 330 900 300V400H350Z" className="grund" /><path d="M0 252H350V400H10Q0 400 0 390Z" className="meer" /><path d="M694 120L720 92L748 114L734 124L720 114L708 128ZM806 108L830 84L858 102L842 112L830 104L820 116Z" className="schnee" /><path d="M668 164Q640 210 600 222T470 250T350 266" className="flusslauf" />
        {fluesse.map((x, i) => { const [x1, y1, x2, y2] = PFEILE[x.id], d = dicke(x.km3), n = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / n, uy = (y2 - y1) / n, k = Math.max(9, d * 0.55), b = Math.max(6, d * 0.85), ex = x2 - ux * k, ey = y2 - uy * k, seite = uy ? [Math.max(20, d / 2 + 17), 0] : [0, -22];
          return <g key={x.id} className={wahl === x.id ? 'pfeil an' : 'pfeil'} onClick={() => setWahl(x.id)}><line x1={x1} y1={y1} x2={ex} y2={ey} strokeWidth={d} /><path d={`M${x2} ${y2}L${ex - uy * b} ${ey + ux * b}L${ex + uy * b} ${ey - ux * b}Z`} /><line x1={x1} y1={y1} x2={x2} y2={y2} className="griff" /><circle cx={(x1 + x2) / 2 + seite[0]} cy={(y1 + y2) / 2 + seite[1]} r="12" /><text x={(x1 + x2) / 2 + seite[0]} y={(y1 + y2) / 2 + seite[1] + 5} textAnchor="middle">{i + 1}</text></g>; })}
      </svg>
      <div>
        <p className="leise kreislauf-kopf">Kubikkilometer im Jahr</p>
        <ol className="kreislauf-liste" aria-label="Wege des Wassers">{fluesse.map((x, i) => <li key={x.id}><button type="button" aria-pressed={wahl === x.id} onClick={() => setWahl(x.id)}><b>{i + 1}</b><span>{x.name}</span><i>{ganz(x.km3)}</i></button></li>)}</ol>
        <p className="kreislauf-text" role="status"><strong>{f.name}: {ganz(f.km3)}{NBSP}km³ im Jahr.</strong> {f.satz}{spanne(f)}</p>
      </div>
    </div>
  );
}
const STUFEN = [['alles', 'Alles Wasser der Erde'], ['land', 'Davon nicht im Meer'], ['rest', 'Davon weder Eis noch Grundwasser']] as const;
/** Drei Lupen: Jede zeigt den kleinen Rest der vorigen in voller Breite, sonst wären Flüsse und Seen unsichtbar. */
export function Vorraete() {
  const summe = (g: string[]) => speicher.filter((s) => g.includes(s.gruppe)).reduce((a, s) => a + s.km3, 0), rest = summe(['rest']), land = summe(['land', 'rest']), alles = summe(['alles', 'land', 'rest']), ganze = { alles, land, rest };
  const zeilen = { alles: [...speicher.filter((s) => s.gruppe === 'alles'), { id: 'r1', name: 'alles andere', km3: land, satz: '' }], land: [...speicher.filter((s) => s.gruppe === 'land'), { id: 'r2', name: 'alles andere', km3: rest, satz: '' }], rest: speicher.filter((s) => s.gruppe === 'rest') };
  return (
    <div className="vorraete">
      {STUFEN.map(([g, titel]) => <figure key={g} className="bodenanteile"><figcaption><strong>{titel}</strong> <span className="leise">{ganz(ganze[g])}{NBSP}km³, Anteile in Prozent</span></figcaption><ul>{zeilen[g].map((s) => <li key={s.id} title={s.satz || undefined}><span>{s.name}</span><i style={{ width: `${(s.km3 / Math.max(...zeilen[g].map((x) => x.km3))) * 100}%` }} aria-hidden="true" /><b>{zahl((s.km3 / ganze[g]) * 100)}</b></li>)}</ul></figure>)}
      <div><h3>So lange bleibt Wasser im Mittel an einem Ort</h3><dl className="fakten eng">{verweilzeiten().map(([n, v, e]) => <Fragment key={n}><dt>{n}</dt><dd>rund {rund(v)} {e}</dd></Fragment>)}</dl><p className="leise">Berechnet: Vorrat geteilt durch die Menge, die in einem Jahr hinzukommt oder abgeht. Einzelne Tropfen bleiben viel kürzer oder viel länger, tiefes Grundwasser Jahrtausende.</p></div>
      <p className="leise">Schätzungen aus <QuellenLink id="wasserkreislauf" kurz="Abbott und andere (2019), Tabelle der USGS" />. Alle Werte sind unsicher und unabhängig voneinander bestimmt. Zu- und Abflüsse gehen deshalb nicht genau auf.</p>
    </div>
  );
}
