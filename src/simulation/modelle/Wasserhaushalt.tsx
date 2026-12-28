import { NBSP, ganz } from '../../geo/format';
import { MONATE, klimaBei } from '../../klima/daten';
import type { Bildteile, Modell, Werte } from '../modell';
import { OHNE_AENDERUNG, ORTE, abfluss, rechneJahr, summe, type Monat, type Ort } from '../wasserhaushalt';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), mm = (v: number) => `${ganz(v)}${NBSP}mm`, vz = (v: number) => (v > 0 ? '+' : ''), fall = (m: Monat) => m.regen + m.schnee;
/** Pfeil von (x, y) in Richtung `grad`. Die Breite steht für die Wassermenge, unter einem halben Millimeter bleibt er weg. */
function Pfeil({ x, y, lang, grad, menge, je, art }: { x: number; y: number; lang: number; grad: number; menge: number; je: number; art: string }) {
  if (menge < 0.5) return null; const b = Math.max(2, menge * je) / 2, k = Math.min(lang * 0.45, b + 9);
  return <path transform={`translate(${x} ${y}) rotate(${grad})`} d={`M0 ${-b}H${lang - k}V${-b - 7}L${lang} 0L${lang - k} ${b + 7}V${b}H0Z`} className={art} />;
}
const LAND = 250, TIEF = 330, UNTEN = 460;
function Bild({ verlauf, i, werte }: Bildteile<Monat, Ort>) {
  const z = verlauf[i], je = 40 / Math.max(40, ...verlauf.flatMap((m) => [m.regen, m.schnee, m.verdunstung, m.direkt, m.sickern, m.grundabfluss])), voll = z.boden / werte.boden, grund = z.untergrund / Math.max(20, ...verlauf.map((m) => m.untergrund)), stadt = 4.7 * werte.versiegelt, schnee = Math.min(34, z.schneedecke * 0.25);
  return (
    <svg className="sim-bild wasserbild" viewBox={`0 0 640 ${UNTEN}`} aria-hidden="true">
      <defs><clipPath id="wb-boden"><path d={`M0 ${LAND}H470L540 ${TIEF}H0Z`} /></clipPath></defs>
      <path d={`M0 ${TIEF}H540L556 352H640V${UNTEN}H0Z`} className="fels" /><path d={`M0 ${LAND}H470L540 ${TIEF}H0Z`} className="boden" />
      <rect x="0" y={TIEF - (TIEF - LAND) * voll} width="540" height={(TIEF - LAND) * voll} clipPath="url(#wb-boden)" className="feucht" />
      <rect x="0" y={UNTEN - 95 * grund} width="640" height={95 * grund} className="grund" /><path d="M540 330L556 352H640V330Z" className="fluss" />
      {schnee > 0.5 && <rect x="0" y={LAND - schnee} width="470" height={schnee} className="schneedecke" />}
      {stadt > 0 && <rect x={470 - stadt} y={LAND - 5} width={stadt} height="9" className="stadt" />}
      <Pfeil x={85} y={52} lang={LAND - 60 - schnee} grad={90} menge={z.schnee} je={je} art="p-schnee" /><Pfeil x={225} y={52} lang={LAND - 60 - schnee} grad={90} menge={z.regen} je={je} art="p-regen" /><Pfeil x={400} y={LAND - 8 - schnee} lang={LAND - 66 - schnee} grad={-90} menge={z.verdunstung} je={je} art="p-luft" />
      <Pfeil x={478} y={LAND - 6} lang={92} grad={48} menge={z.direkt} je={je} art="p-regen" /><Pfeil x={225} y={TIEF - 8} lang={62} grad={90} menge={z.sickern} je={je} art="p-grund" /><Pfeil x={440} y={412} lang={150} grad={-30} menge={z.grundabfluss} je={je} art="p-grund" />
      <text x="85" y="36" textAnchor="middle">Schnee {mm(z.schnee)}</text><text x="225" y="36" textAnchor="middle">Regen {mm(z.regen)}</text><text x="400" y="36" textAnchor="middle">Verdunstung {mm(z.verdunstung)}</text>
      <text x="632" y={LAND - 42} textAnchor="end">oberirdisch</text><text x="632" y={LAND - 18} textAnchor="end">{mm(z.direkt)}</text>
      <text x="14" y={LAND + 48}>Bodenwasser {mm(z.boden)}</text><text x="190" y={TIEF + 52} textAnchor="end">versickert {mm(z.sickern)}</text><text x="14" y={UNTEN - 14}>Grundwasser</text><text x="632" y={UNTEN - 14} textAnchor="end">zum Fluss {mm(z.grundabfluss)}</text>
    </svg>
  );
}
const ACHSE = { kopf: 'Monat', achse: (v: number) => MONATE[v - 1].slice(0, 3), wert: (v: number) => MONATE[v - 1], luecke: 1 };
const reihe = (name: string, j: Monat[], f: (m: Monat) => number) => ({ name, punkte: j.map((m): [number, number] => [m.monat + 1, f(m)]) }), geaendert = (w: Werte) => Object.keys(OHNE_AENDERUNG).some((k) => w[k] !== OHNE_AENDERUNG[k]);
export const wasserhaushalt: Modell<Monat, Ort> = {
  id: 'wasserkreislauf', schritt: 'ein Monat', takt: 1100, zeit: (i) => MONATE[i], standard: () => ({ ...OHNE_AENDERUNG }),
  wahl: { name: 'Ort', standard: 'saarbruecken', liste: async () => ORTE.map(({ id, name }) => ({ id, name })), lade: async (id) => { const o = ORTE.find((x) => x.id === id) ?? ORTE[0], klima = await klimaBei(o.ort); if (!klima) throw new Error(`Keine Klimawerte für ${o.name}`); return { name: o.name, breite: o.ort[1], klima }; } },
  regler: [
    { id: 'versiegelt', name: 'Versiegelte Fläche', min: 0, max: 100, schritt: 5, zeige: (v) => `${v}${NBSP}%`, hilfe: 'Dächer, Straßen und Plätze mit Anschluss an den Kanal' },
    { id: 'boden', name: 'Speicher im Boden', min: 40, max: 250, schritt: 10, zeige: mm, hilfe: 'So viel Wasser erreichen die Wurzeln höchstens. Sand hält wenig, Löss viel.' },
    { id: 'waerme', name: 'Erwärmung', min: 0, max: 5, schritt: 0.5, zeige: (v) => `${vz(v)}${nk(v)}${NBSP}°C`, hilfe: 'gegenüber dem Mittel von 1981 bis 2010, in allen Monaten gleich' },
    { id: 'regen', name: 'Niederschlag', min: -30, max: 30, schritt: 5, zeige: (v) => (v ? `${vz(v)}${nk(v, 0)}${NBSP}%` : 'unverändert'), hilfe: 'in allen Monaten gleich' },
  ],
  rechne: (w, d) => rechneJahr(d, w),
  messwerte: (v, i, w, d) => { const z = v[i], p = summe(v, fall), q = summe(v, abfluss), e = summe(v, (m) => m.verdunstung), alt = geaendert(w) ? rechneJahr(d, OHNE_AENDERUNG) : null, vorher = (f: (m: Monat) => number) => (alt ? ` Ohne Änderungen: ${mm(summe(alt, f))}.` : ''); return [
    { name: `Niederschlag im ${MONATE[i]}`, wert: mm(fall(z)), text: `Im ganzen Jahr ${mm(p)}.${vorher(fall)}` },
    { name: 'Verdunstung', wert: mm(z.verdunstung), text: `Im ganzen Jahr ${mm(e)}.${vorher((m) => m.verdunstung)}` },
    { name: 'Abfluss in den Fluss', wert: mm(abfluss(z)), text: `Im ganzen Jahr ${mm(q)}.${vorher(abfluss)}` },
    { name: 'Wasser im Boden', wert: mm(z.boden), text: z.bedarf - z.verdunstung < 1 || w.versiegelt > 0 ? `Der Speicher ist zu ${ganz((z.boden / w.boden) * 100)}${NBSP}% gefüllt.` : `Der Speicher ist zu ${ganz((z.boden / w.boden) * 100)}${NBSP}% gefüllt. Bei reichlich Wasser würden ${mm(z.bedarf)} verdunsten.` }]; },
  kurven: (v, w, d) => { const alt = geaendert(w) ? rechneJahr(d, OHNE_AENDERUNG) : null; return [
    { titel: 'Wasser im Jahreslauf', einheit: 'mm im Monat', laengs: ACHSE, zeige: mm, reihen: [reihe('Niederschlag', v, fall), reihe('Verdunstung', v, (m) => m.verdunstung), reihe('Abfluss', v, abfluss)] },
    { titel: 'Abfluss in den Fluss', einheit: 'mm im Monat', laengs: ACHSE, zeige: mm, reihen: [reihe('mit deinen Einstellungen', v, abfluss), ...(alt ? [reihe('ohne Änderungen', alt, abfluss)] : [])] },
    { titel: 'Wasser im offenen Boden', einheit: 'mm am Monatsende', laengs: ACHSE, zeige: mm, reihen: [reihe('mit deinen Einstellungen', v, (m) => m.boden), ...(alt && (w.waerme || w.regen || w.boden !== OHNE_AENDERUNG.boden) ? [reihe('ohne Änderungen', alt, (m) => m.boden)] : [])] }]; },
  marke: (z) => z.monat + 1, Bild,
  beschreibung: (v, i, w, d) => { const z = v[i]; return `Schnitt durch die Landschaft bei ${d.name} im ${MONATE[i]}, ${w.versiegelt} Prozent versiegelt. Mengen in Millimetern: Regen ${ganz(z.regen)}, Schnee ${ganz(z.schnee)}, Verdunstung ${ganz(z.verdunstung)}, oberirdischer Abfluss ${ganz(z.direkt)}, versickert ${ganz(z.sickern)}, aus dem Grundwasser zum Fluss ${ganz(z.grundabfluss)}. Im Boden sind ${ganz(z.boden)} von ${ganz(w.boden)} Millimetern.`; },
};
