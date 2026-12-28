import { NBSP, ganz } from '../../geo/format';
import type { Bildteile, Modell } from '../modell';
import { DX, FRONT, HEBUNG_VORHER, JAHRE, NX, RIEGEL, TAKT, X0, gebiet, ort, rechneFluss, type Fluss } from '../fluss';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), B = 640, H = 460, L = 64, R = 46, U = 34, O = 16, JE = 5, STELLEN = Array.from({ length: (NX - 1) / JE + 1 }, (_, k) => k * JE), BREIT = ort(NX - 1), AMRIEGEL = (RIEGEL[0] - X0) / DX;
const mio = (j: number) => (j === 0 ? 'Beginn' : `nach ${nk(j / 1e6, 2)}${NBSP}Mio. Jahren`), mm = (v: number) => `${nk(v, 2)}${NBSP}mm im Jahr`, m = (v: number) => `${ganz(v)}${NBSP}m`, GESTEIN = ['', 'sehr hart', 'hart', 'mittel', 'weich', 'sehr weich'], DICHTE = 2.65;
function Bild({ verlauf, i, werte }: Bildteile<Fluss, null>) {
  const z = verlauf[i], hoch = Math.max(...verlauf.map((v) => v.hoehe[0])), tief = Math.min(...verlauf.map((v) => v.hoehe[NX - 1])), spanne = Math.max(200, hoch - tief), oben = tief + spanne * 1.06, unten = tief - spanne * 0.16;
  const x = (km: number) => L + ((km - X0) / (BREIT - X0)) * (B - L - R), y = (h: number) => O + ((oben - h) / (oben - unten)) * (H - O - U), linie = (h: Float32Array, von = 0, bis = BREIT) => STELLEN.filter((k) => ort(k) >= von && ort(k) <= bis).map((k) => `${x(ort(k)).toFixed(1)} ${y(h[k]).toFixed(1)}`);
  const stufe = [50, 100, 200, 500, 1000].find((s) => (oben - unten) / s <= 7) ?? 1000, bett = linie(z.hoehe), fels = linie(z.fels), meer = y(z.hoehe[NX - 1]), boden = H - U, riegel = linie(z.fels, ...RIEGEL);
  return (
    <svg className="sim-bild fluss" viewBox={`0 0 ${B} ${H}`} aria-hidden="true">
      {Array.from({ length: 24 }, (_, k) => (Math.ceil(unten / stufe) + k) * stufe).filter((h) => h < oben).map((h) => <g key={h}><line x1={L} x2={B - 6} y1={y(h)} y2={y(h)} className="gitter" /><text x={L - 6} y={y(h) + 4} textAnchor="end">{ganz(h).replace('-', '−')}</text></g>)}
      <path d={`M${bett.join('L')}L${[...fels].reverse().join('L')}Z`} className="schotter" />
      <path d={`M${fels.join('L')}L${x(BREIT)} ${boden}L${L} ${boden}Z`} className="fels" />
      {werte.riegel > 1 && <><path d={`M${riegel.join('L')}L${x(RIEGEL[1])} ${boden}L${x(RIEGEL[0])} ${boden}Z`} className="riegel" /><text x={x(RIEGEL[0])} y={y(Math.max(z.hoehe[AMRIEGEL], verlauf[0].hoehe[AMRIEGEL])) - 14} className="hell">harter Riegel</text></>}
      <rect x={x(BREIT)} y={meer} width={R - 6} height={Math.max(0, boden - meer)} className="meer" />
      <path d={`M${linie(verlauf[0].hoehe).join('L')}`} className="einst" /><path d={`M${bett.join('L')}`} className="bett" />
      <line x1={x(FRONT)} x2={x(FRONT)} y1={boden - 34} y2={boden} className="grenze" /><text x={(L + x(FRONT)) / 2} y={boden - 12} textAnchor="middle" className="hell">Gebirge</text><text x={(x(FRONT) + x(BREIT)) / 2} y={boden - 12} textAnchor="middle" className="hell">Vorland</text>
      <g transform={`translate(${B * 0.55} ${O + 14})`}><line x2="26" y1="-4" y2="-4" className="bett" /><text x="36">Flussbett</text><line x2="26" y1="22" y2="22" className="einst" /><text x="36" y="26">Flussbett am Anfang</text><rect y="44" width="26" height="10" className="schotter" /><text x="36" y="54">Ablagerungen</text></g>
      {[20, 40, 60, 80, 100].map((k) => <text key={k} x={x(k * 1000)} y={H - 12} textAnchor="middle">{k}{k === 20 ? ' km' : ''}</text>)}
    </svg>
  );
}
const ACHSE = { kopf: 'Mio. Jahre', achse: String, wert: (v: number) => mio(v * 1e6), luecke: 1 };
const lage = (z: Fluss, w: Record<string, number>) => { const d = z.abtragung - w.hebung; return Math.abs(d) < 0.03 * Math.max(z.abtragung, w.hebung, 0.05) ? 'Beides ist fast gleich groß, das Gebirge ist im Gleichgewicht.' : d < 0 ? 'Die Hebung überwiegt, das Gebirge wird im Mittel höher.' : 'Die Abtragung überwiegt, das Gebirge wird im Mittel niedriger.'; };
export const fluss: Modell<Fluss, null> = {
  id: 'flussentwicklung', schritt: '25.000 Jahre', takt: 60, zeit: (i) => mio(i * TAKT), standard: () => ({ hebung: 0.3, gestein: 3, basis: 0, riegel: 1 }),
  regler: [
    { id: 'hebung', name: 'Hebung des Gebirges', min: 0, max: 0.5, schritt: 0.05, zeige: mm, hilfe: `Vor dem Beginn waren es ${nk(HEBUNG_VORHER)} mm im Jahr.` },
    { id: 'basis', name: 'Absinken des Meeresspiegels', min: 0, max: 200, schritt: 10, zeige: (v) => (v ? m(v) : 'keines'), hilfe: 'Er sinkt gleich zu Beginn und bleibt unten.' },
    { id: 'gestein', name: 'Gestein', min: 1, max: 5, schritt: 1, zeige: (v) => GESTEIN[v], hilfe: 'Jede Stufe weicher lässt sich doppelt so leicht abtragen.' },
    { id: 'riegel', name: 'Harter Riegel im Tal', min: 1, max: 10, schritt: 1, zeige: (v) => (v === 1 ? 'keiner' : `${v}-mal so hart`), hilfe: 'Von Kilometer 28 bis 34 quert ein härteres Gestein das Tal.' },
  ],
  rechne: rechneFluss,
  messwerte: (v, i, w) => { const z = v[i]; return [
    { name: 'Höhe der Quelle', wert: m(z.hoehe[0]), text: `Am Anfang waren es ${m(v[0].hoehe[0])}.` },
    { name: 'Abtragung im Gebirge', wert: mm(z.abtragung), text: i === 0 ? 'Bisher hob sich das Gebirge genauso schnell.' : `Hebung: ${mm(w.hebung)}. ${lage(z, w)}` },
    { name: 'Neue Ablagerungen', wert: z.schotter < 1 ? 'keine' : `bis ${m(z.schotter)}`, text: 'Größte Dicke von Kies, Sand und Schlamm im Tal' },
    { name: 'Fracht an der Mündung', wert: `${nk((z.fracht * DICHTE) / 1e6, 2)}${NBSP}Mio.${NBSP}t im Jahr`, text: `Aus einem Einzugsgebiet von ${ganz(gebiet(BREIT) / 1e6)}${NBSP}km²` }]; },
  kurven: (v, w) => [
    { titel: 'Hebung und Abtragung im Gebirge', einheit: 'mm im Jahr, Zeit in Millionen Jahren', laengs: ACHSE, zeige: mm, reihen: [{ name: 'Abtragung', punkte: v.map((z) => [z.jahr / 1e6, z.abtragung]) }, { name: 'Hebung', punkte: v.map((z) => [z.jahr / 1e6, w.hebung]) }] },
    { titel: 'Höhe der Quelle', einheit: 'Meter, Zeit in Millionen Jahren', laengs: ACHSE, zeige: m, reihen: [{ name: 'Höhe der Quelle', punkte: v.map((z) => [z.jahr / 1e6, z.hoehe[0]]) }] }],
  marke: (z) => z.jahr / 1e6, Bild,
  beschreibung: (v, i, w) => `Längsprofil eines 120 Kilometer langen Flusses, ${mio(v[i].jahr)} von ${JAHRE / 1e6} Millionen Jahren. Die Quelle liegt auf ${ganz(v[i].hoehe[0])} Metern, am Anfang auf ${ganz(v[0].hoehe[0])}. Das Gebirge auf den ersten ${FRONT / 1000} Kilometern hebt sich um ${mm(w.hebung)}, die Abtragung beträgt dort ${mm(v[i].abtragung)}. ${v[i].schotter < 1 ? 'Neue Ablagerungen gibt es keine.' : `Neue Ablagerungen sind bis ${ganz(v[i].schotter)} Meter dick.`}`,
};
