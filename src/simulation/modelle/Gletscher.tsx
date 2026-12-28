import { NBSP, ganz } from '../../geo/format';
import type { Bildteile, Modell } from '../modell';
import { DX, GIPFEL, GLEICHGEWICHT, JAHRE, boden, rechneGletscher, waermeNach, type Eis } from '../gletscher';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), B = 640, H = 380, L = 64, U = 34, O = 14;
function Bild({ verlauf, i, werte }: Bildteile<Eis, null>) {
  const z = verlauf[i], anfang = verlauf[0], n = Math.min(anfang.dicke.length - 1, Math.ceil(((Math.max(...verlauf.map((v) => v.laenge)) * 1.12 + 0.5) * 1000) / DX)), oben = GIPFEL + 200, unten = boden(n, werte.neigung) - 80, x = (k: number) => L + (k / n) * (B - L - 10), y = (m: number) => O + ((oben - m) / (oben - unten)) * (H - O - U);
  const linie = (d: Float32Array | null) => Array.from({ length: n + 1 }, (_, k) => `${x(k).toFixed(1)} ${y(boden(k, werte.neigung) + (d ? d[k] : 0)).toFixed(1)}`), grund = linie(null), stufe = [100, 200, 250, 500].find((s) => (oben - unten) / s <= 7) ?? 500, km = Math.max(1, Math.ceil((n * DX) / 7000));
  return (
    <svg className="sim-bild gletscher" viewBox={`0 0 ${B} ${H}`} aria-hidden="true">
      {Array.from({ length: Math.floor(oben / stufe) + 1 }, (_, k) => k * stufe).filter((m) => m > unten).map((m) => <g key={m}><line x1={L} x2={B - 10} y1={y(m)} y2={y(m)} className="gitter" /><text x={L - 6} y={y(m) + 4} textAnchor="end">{ganz(m)}</text></g>)}
      <path d={`M${linie(anfang.dicke).join('L')}L${[...grund].reverse().join('L')}Z`} className="einst" /><path d={`M${linie(z.dicke).join('L')}L${[...grund].reverse().join('L')}Z`} className="eis" />
      <path d={`M${grund.join('L')}L${x(n)} ${H - U}L${L} ${H - U}Z`} className="fels" />
      {z.linie < oben && <><line x1={L} x2={B - 10} y1={y(z.linie)} y2={y(z.linie)} className="grenze" /><text x={B - 12} y={y(z.linie) - 7} textAnchor="end" className="hell">Gleichgewichtslinie {ganz(z.linie)} m</text></>}
      {Array.from({ length: Math.floor((n * DX) / 1000 / km) + 1 }, (_, k) => <text key={k} x={x((k * km * 1000) / DX)} y={H - 12} textAnchor="middle">{k * km}{k === 0 ? ' km' : ''}</text>)}
    </svg>
  );
}
const JAHR = { kopf: 'Jahr', achse: (v: number) => String(v), wert: (v: number) => `nach ${v} Jahren`, luecke: 5 }, km = (v: number) => `${nk(v)}${NBSP}km`;
export const gletscher: Modell<Eis, null> = {
  id: 'gletscherschmelze', schritt: 'zwei Jahre', takt: 90, zeit: (i) => `Jahr ${i * 2}`, standard: () => ({ waerme: 2, neigung: 15, hub: 150 }),
  regler: [
    { id: 'waerme', name: 'Erwärmung in 100 Jahren', min: -1, max: 5, schritt: 0.1, zeige: (v) => `${v > 0 ? '+' : ''}${nk(v)}${NBSP}°C`, hilfe: 'Danach bleibt die Temperatur gleich.' },
    { id: 'neigung', name: 'Gefälle des Tals', min: 8, max: 25, schritt: 1, zeige: (v) => `${v}${NBSP}%`, hilfe: 'Höhenmeter je 100 Meter Strecke' },
    { id: 'hub', name: 'Anstieg der Gleichgewichtslinie', min: 100, max: 200, schritt: 10, zeige: (v) => `${v}${NBSP}m je °C`, hilfe: 'Bei 6,5 °C Abkühlung je Kilometer Höhe sind es rund 150 m.' },
  ],
  rechne: rechneGletscher,
  messwerte: (v, i, w) => { const z = v[i], a = v[0]; return [
    { name: 'Länge', wert: km(z.laenge), text: z.laenge === 0 ? 'Der Gletscher ist verschwunden.' : `Am Anfang waren es ${km(a.laenge)}.` },
    { name: 'Eis im Vergleich zum Anfang', wert: `${ganz((z.flaeche / a.flaeche) * 100)}${NBSP}%`, text: 'Fläche des Eises in diesem Längsschnitt' },
    { name: 'Massenbilanz', wert: z.laenge ? `${nk(z.bilanz)}${NBSP}m im Jahr` : 'kein Eis', text: `Eis, das im Mittel dazukommt oder fehlt. Erwärmung bisher: ${nk(waermeNach(z.jahr, w))}${NBSP}°C.` }]; },
  kurven: (v) => [
    { titel: 'Länge des Gletschers', einheit: 'km', laengs: JAHR, zeige: km, reihen: [{ name: 'Länge', punkte: v.map((z) => [z.jahr, z.laenge]) }] },
    { titel: 'Massenbilanz', einheit: 'Meter Eis im Jahr', laengs: JAHR, zeige: (x) => `${nk(x, 2)}${NBSP}m`, reihen: [{ name: 'Massenbilanz', punkte: v.filter((z) => z.laenge > 0).map((z) => [z.jahr, z.bilanz]) }] }],
  marke: (z) => z.jahr, beschreibung: (v, i) => `Längsschnitt durch einen Talgletscher nach ${v[i].jahr} von ${JAHRE} Jahren. Er ist ${nk(v[i].laenge)} Kilometer lang, am Anfang waren es ${nk(v[0].laenge)}. Die Gleichgewichtslinie liegt auf ${ganz(v[i].linie)} Metern, am Anfang auf ${ganz(GLEICHGEWICHT)}.`, Bild,
};
