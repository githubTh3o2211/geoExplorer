import { NBSP, ganz } from '../../geo/format';
import type { Bildteile, Modell } from '../modell';
import { CO2_VORHER, JAHRE, SONNE, bodenstrahlung, rechneTreibhaus, type Klimazustand } from '../treibhaus';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), grad = (v: number) => `${nk(v)}${NBSP}°C`, watt = (v: number, n = 0) => `${nk(v, n)}${NBSP}W/m²`;
/** Feste, gleichmäßig verstreute Plätze (Folge nach dem Goldenen Schnitt), damit Punkte beim Abspielen nicht springen */
const PUNKTE = Array.from({ length: 160 }, (_, i): [number, number] => [14 + ((i * 0.7548776662) % 1) * 492, 96 + ((i * 0.5698402910) % 1) * 132]);
const Pfeil = ({ x, von, bis, w, klasse }: { x: number; von: number; bis: number; w: number; klasse: string }) => { const b = w / 5, k = 16, r = Math.sign(bis - von); return <path className={klasse} d={`M${x - b / 2} ${von}V${bis - r * k}H${x - b / 2 - 9}L${x} ${bis}L${x + b / 2 + 9} ${bis - r * k}H${x + b / 2}V${von}Z`} />; };
function Bild({ verlauf, i }: Bildteile<Klimazustand, null>) {
  const z = verlauf[i], hinaus = SONNE - z.ueberschuss, boden = bodenstrahlung(z.oben), n = Math.round(z.co2 / 10), warm = (t: number) => `color-mix(in oklab, #e0602f ${Math.min(100, (t / 6) * 100).toFixed(0)}%, #1f5f86)`;
  return (
    <svg className="sim-bild treibhaus" viewBox="0 0 520 430" aria-hidden="true">
      <rect x="0" y="0" width="520" height="92" className="all" /><rect x="0" y="92" width="520" height="140" className="luft" />
      {PUNKTE.slice(0, n).map(([x, y], k) => <circle key={k} cx={x} cy={y} r="2.6" className={k * 10 >= CO2_VORHER ? 'neu' : 'co2'} />)}
      <rect x="0" y="232" width="520" height="62" fill={warm(z.oben)} /><rect x="0" y="294" width="520" height="136" fill={warm(z.tief)} />
      <Pfeil x={90} von={8} bis={232} w={SONNE} klasse="sonne" /><Pfeil x={290} von={232} bis={150} w={boden} klasse="waerme" /><Pfeil x={440} von={150} bis={8} w={hinaus} klasse="waerme" />
      <g className="schrift"><text x="122" y="30">Sonne herein</text><text x="122" y="50" className="stark">{watt(SONNE)}</text><text x="408" y="30" textAnchor="end">Wärme hinaus</text><text x="408" y="50" textAnchor="end" className="stark">{watt(hinaus, 1)}</text>
        <text x="246" y="216" textAnchor="end">Boden strahlt</text><text x="246" y="197" textAnchor="end" className="stark">{watt(boden)}</text>
        <text x="16" y="258">Luft und oberer Ozean</text><text x="16" y="280" className="stark">+{grad(z.oben)}</text><text x="16" y="336">Tiefer Ozean</text><text x="16" y="358" className="stark">+{grad(z.tief)}</text>
        <text x="504" y="258" textAnchor="end">Punkte in der Luft: CO₂</text><text x="504" y="280" textAnchor="end" className="stark">{ganz(z.co2)} ppm</text></g>
    </svg>
  );
}
const punkte = (v: Klimazustand[], f: (z: Klimazustand) => number) => v.filter((z) => z.jahr % 2 === 0).map((z): [number, number] => [z.jahr, f(z)]);
const JAHR = { kopf: 'Jahr', achse: (v: number) => String(v), wert: (v: number) => `nach ${v} Jahren`, luecke: 5 };
export const treibhaus: Modell<Klimazustand, null> = {
  id: 'treibhauseffekt', schritt: 'ein Jahr', takt: 60, zeit: (i) => `Jahr ${i}`, standard: () => ({ zuwachs: 1, ende: 560, ecs: 3 }),
  regler: [
    { id: 'zuwachs', name: 'Anstieg des CO₂ je Jahr', min: 0.1, max: 3, schritt: 0.1, zeige: (v) => `${nk(v)}${NBSP}%`, hilfe: 'Zwischen 2014 und 2023 waren es rund 0,6 % im Jahr.' },
    { id: 'ende', name: 'CO₂ steigt bis', min: 280, max: 1120, schritt: 10, zeige: (v) => `${ganz(v)}${NBSP}ppm`, hilfe: 'Um 1750 waren es 280 ppm, 560 ppm sind eine Verdopplung.' },
    { id: 'ecs', name: 'Klimaempfindlichkeit', min: 2, max: 5, schritt: 0.1, zeige: (v) => `${nk(v)}${NBSP}°C`, hilfe: 'Erwärmung auf lange Sicht bei doppeltem CO₂. Der Weltklimarat nennt 3 °C als besten Wert und 2 bis 5 °C als sehr wahrscheinliche Spanne.' },
  ],
  rechne: rechneTreibhaus,
  messwerte: (v, i, w) => { const z = v[i], lang = w.ecs * Math.log2(w.ende / CO2_VORHER); return [
    { name: 'Erwärmung an der Oberfläche', wert: grad(z.oben), text: `Auf sehr lange Sicht läuft sie bei ${ganz(w.ende)} ppm auf ${grad(lang)} zu.` },
    { name: 'Überschuss an Energie', wert: watt(z.ueberschuss, 2), text: z.ueberschuss > 0.02 ? 'So viel mehr Energie kommt herein als hinausgeht. Fast alles davon wärmt den Ozean.' : 'Einstrahlung und Abstrahlung sind im Gleichgewicht.' },
    { name: 'Antrieb durch CO₂', wert: watt(z.antrieb, 2), text: 'Änderung der Energiebilanz, bevor die Erde darauf mit Erwärmung antwortet.' }]; },
  kurven: (v) => [
    { titel: 'Erwärmung', einheit: '°C über dem Ausgangswert', laengs: JAHR, zeige: grad, reihen: [{ name: 'Luft und oberer Ozean', punkte: punkte(v, (z) => z.oben) }, { name: 'Tiefer Ozean', punkte: punkte(v, (z) => z.tief) }] },
    { titel: 'CO₂ in der Luft', einheit: 'ppm', laengs: JAHR, zeige: (x) => `${ganz(x)} ppm`, reihen: [{ name: 'CO₂', punkte: punkte(v, (z) => z.co2) }] },
    { titel: 'Überschuss an Energie', einheit: 'W/m²', laengs: JAHR, zeige: (x) => watt(x, 2), reihen: [{ name: 'Überschuss', punkte: punkte(v, (z) => z.ueberschuss) }] }],
  marke: (z) => z.jahr, beschreibung: (v, i) => `Energieflüsse nach ${i} von ${JAHRE} Jahren: ${ganz(SONNE)} Watt je Quadratmeter kommen herein, ${nk(SONNE - v[i].ueberschuss)} gehen hinaus. Die Oberfläche ist ${nk(v[i].oben)} Grad wärmer als am Anfang.`, Bild,
};
