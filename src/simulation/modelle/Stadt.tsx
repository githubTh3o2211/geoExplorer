import { useMemo } from 'react';
import { NBSP, ganz } from '../../geo/format';
import type { Bildteile, Modell, Werte } from '../modell';
import { BAHN_AB, OHNE_GRENZE, VON, VORGABE, WEIT, ZELLE, ZELLEN, mietpreis, rechneStadt, type Jahr } from '../stadt';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), km2 = (v: number) => `${ganz(v)}${NBSP}km²`, km = (v: number) => `${nk(v)}${NBSP}km`, euro = (v: number) => `${nk(v, 2)}${NBSP}€`, dicht = (v: number) => `${ganz(Math.round(v / 100) * 100)} je${NBSP}km²`;
/** Untergrenzen der Klassen in Einwohnern je km² */
const KLASSEN = [0, 2000, 3500, 5000, 7000, 10000], klasse = (d: number) => KLASSEN.findLastIndex((k) => d >= k);
const BREIT = 400, OBEN = 8, PROFIL = 92, BODEN = OBEN + BREIT + 26 + PROFIL, RECHTS = 432, DUENN = 0.05;
/** Gitterplatz jeder gespiegelten Zelle, gezählt ab der Mitte der Stadt */
const LAGE = ZELLEN.map(({ i, j }) => [...new Map([[i, j], [i, -j], [-i, j], [-i, -j], [j, i], [j, -i], [-j, i], [-j, -i]].map((p) => [p.join(), p] as const)).values()]), ACHSZELLEN = ZELLEN.flatMap((z, k) => (z.j === 0 ? [k] : [])).sort((a, b) => ZELLEN[a].i - ZELLEN[b].i);
const VOR = new Map(ZELLEN.map((z, k) => [`${z.i},${z.j}`, k])), index = (a: number, b: number) => { const x = Math.abs(a), y = Math.abs(b); return VOR.get(`${Math.max(x, y)},${Math.min(x, y)}`) ?? -1; };
function Bild({ verlauf, i, werte }: Bildteile<Jahr, null>) {
  const z = verlauf[i], weit = Math.min(WEIT, Math.ceil(Math.max(8, ...verlauf.map((v) => v.rand)) / ZELLE) + 1), s = BREIT / (2 * weit + 1), px = (a: number) => (a + weit) * s, py = (b: number) => OBEN + (weit - b) * s, mitte = { x: px(0.5), y: py(-0.5) }, f = (v: number) => v.toFixed(1);
  const flaechen = KLASSEN.map(() => ''); ZELLEN.forEach((_, k) => { if (z.bebaut[k] < DUENN) return; const n = klasse(z.dichte[k]); for (const [a, b] of LAGE[k]) if (Math.abs(a) <= weit && Math.abs(b) <= weit) flaechen[n] += `M${f(px(a))} ${f(py(b))}h${f(s + 0.15)}v${f(s + 0.15)}h-${f(s + 0.15)}z`; });
  const start = verlauf[0], umriss = useMemo(() => { const da = (a: number, b: number) => (start.bebaut[index(a, b)] ?? 0) >= DUENN; let d = ''; for (let a = -weit; a <= weit; a++) for (let b = -weit; b <= weit; b++) { if (!da(a, b)) continue; const x = f(px(a)), y = f(py(b)), w = f(s); if (!da(a, b + 1)) d += `M${x} ${y}h${w}`; if (!da(a, b - 1)) d += `M${x} ${f(py(b - 1))}h${w}`; if (!da(a - 1, b)) d += `M${x} ${y}v${w}`; if (!da(a + 1, b)) d += `M${f(px(a + 1))} ${y}v${w}`; } return d; }, [start, weit, s]);
  const hoch = Math.max(...verlauf.map((v) => Math.max(...v.bau))), ph = (b: number) => (b / hoch) * PROFIL, schnitt = ACHSZELLEN.filter((k) => ZELLEN[k].i <= weit), damals = [...schnitt].reverse().map((k) => [-ZELLEN[k].i, k]).concat(schnitt.slice(1).map((k) => [ZELLEN[k].i, k])).map(([a, k], n) => `${n ? 'V' : `M${f(px(a))} `}${f(BODEN - ph(start.bau[k]))}H${f(px(a + 1))}`).join('');
  const bahn = werte.bahn > 0 && z.jahr >= BAHN_AB, grenze = werte.grenze < OHNE_GRENZE && werte.grenze / ZELLE < weit, zeile = (n: number) => OBEN + 48 + n * 29, massstab = weit * ZELLE > 12 ? 10 : 5, extra = [...(bahn ? [['bahn', 'Schnellbahn']] : []), ...(grenze ? [['grenze', 'Baugrenze']] : [])];
  return (
    <svg className="sim-bild stadtbild" viewBox={`0 0 640 ${BODEN + 30}`} aria-hidden="true">
      <defs><clipPath id="sb-plan"><rect y={OBEN} width={BREIT} height={BREIT} /></clipPath></defs>
      <rect y={OBEN} width={BREIT} height={BREIT} className="land" /><g clipPath="url(#sb-plan)">{flaechen.map((d, n) => d && <path key={n} d={d} className={`d-${n}`} />)}<path d={umriss} className="damals" />{bahn && <path d={`M0 ${mitte.y}H${BREIT}M${mitte.x} ${OBEN}V${OBEN + BREIT}`} className="bahn" />}{grenze && <circle cx={mitte.x} cy={mitte.y} r={(werte.grenze / ZELLE + 0.5) * s} className="grenze" />}</g>
      <path d={`M12 ${OBEN + BREIT - 14}h${(massstab / ZELLE) * s}m0 -5v10m-${(massstab / ZELLE) * s} -10v10`} className="massstab" /><text x="14" y={OBEN + BREIT - 24} className="hell">{massstab} km</text>
      {schnitt.flatMap((k) => (z.bebaut[k] < DUENN ? [] : [...new Set([ZELLEN[k].i, -ZELLEN[k].i])].map((a) => <rect key={a} x={px(a)} y={BODEN - ph(z.bau[k])} width={s + 0.15} height={ph(z.bau[k])} className={`d-${klasse(z.dichte[k])}`} />)))}
      <path d={damals} className="damals" /><path d={`M0 ${BODEN}H${BREIT}`} className="boden" />
      <text x={RECHTS} y={OBEN + 16} className="titel">Einwohner je km²</text>{KLASSEN.map((k, n) => <g key={k}><rect x={RECHTS} y={zeile(n) - 14} width="18" height="18" className={`d-${n}`} /><text x={RECHTS + 28} y={zeile(n) + 1}>{n === 0 ? `unter ${ganz(KLASSEN[1])}` : n === KLASSEN.length - 1 ? `ab ${ganz(k)}` : `ab ${ganz(k)}`}</text></g>)}
      <path d={`M${RECHTS} ${zeile(6) - 5}h20`} className="damals" /><text x={RECHTS + 28} y={zeile(6) + 1}>Stadt von {VON}</text>{extra.map(([art, name], n) => <g key={art}><path d={`M${RECHTS} ${zeile(7 + n) - 5}h20`} className={art} /><text x={RECHTS + 28} y={zeile(7 + n) + 1}>{name}</text></g>)}
      <text x={RECHTS} y={BODEN - 44} className="titel">Schnitt: So dicht</text><text x={RECHTS} y={BODEN - 18} className="titel">ist gebaut</text>
    </svg>
  );
}
const reihe = (name: string, v: Jahr[], f: (z: Jahr) => number) => ({ name, punkte: v.map((z): [number, number] => [z.jahr, f(z)]) }), geaendert = (w: Werte) => Object.keys(VORGABE).some((k) => w[k] !== VORGABE[k]);
let vorgabe: Jahr[] | null = null; const wieEs = () => (vorgabe ??= rechneStadt(VORGABE)), prozent = (v: number) => `${ganz(v * 100)}${NBSP}%`;
export const stadt: Modell<Jahr, null> = {
  id: 'stadtentwicklung', schritt: 'ein Jahr', takt: 160, zeit: (_, v) => String(v[_].jahr), standard: () => ({ ...VORGABE }),
  regler: [
    { id: 'einwohner', name: 'Einwohner im Jahr 2025', min: 200, max: 1200, schritt: 50, zeige: (v) => ganz(v * 1000), hilfe: '1950 hat die Stadt 400.000 Einwohner.' },
    { id: 'wohlstand', name: 'Wohlstand gegenüber 1950', min: 1, max: 8, schritt: 0.5, zeige: (v) => (v === 1 ? 'unverändert' : `${nk(v)}-mal so hoch`), hilfe: 'Gemessen ist in Deutschland das 6,5-Fache je Einwohner.' },
    { id: 'auto', name: 'Tempo mit dem Auto', min: 15, max: 60, schritt: 5, zeige: (v) => `${v}${NBSP}km/h`, hilfe: 'Schnitt von Tür zu Tür ab 1970. 1950 sind es 20 km/h.' },
    { id: 'kosten', name: 'Kosten der Autofahrt', min: 0, max: 60, schritt: 5, zeige: (v) => `${v}${NBSP}ct je km`, hilfe: 'Sprit, Verschleiß, Maut in heutigem Geld' },
    { id: 'bahn', name: 'Schnellbahn ab 1975', min: 0, max: 60, schritt: 10, zeige: (v) => (v ? `${v}${NBSP}km/h` : 'keine'), hilfe: 'Vier Linien vom Zentrum aus, Tempo mit allen Halten' },
    { id: 'grenze', name: 'Baugrenze', min: 4, max: OHNE_GRENZE, schritt: 1, zeige: (v) => (v === OHNE_GRENZE ? 'keine' : `${v}${NBSP}km vom Zentrum`), hilfe: 'Weiter draußen entstehen ab 1951 keine neuen Häuser.' },
  ],
  rechne: (w) => rechneStadt(w),
  messwerte: (v, i, w) => { const z = v[i], a = v[0], o = geaendert(w) ? wieEs()[i] : null, m = mietpreis(z), je = (x: Jahr) => (x.flaeche * 1e6) / x.einwohner, sonst = (t: (x: Jahr) => string) => (o ? ` Ohne Änderungen: ${t(o)}.` : ''), arten = ([['auto', 'mit dem Auto'], ['bahn', 'mit der Schnellbahn'], ['nah', 'zu Fuß, mit Rad oder Straßenbahn']] as const).filter(([k]) => z.anteil[k] > 0.005); return [
    { name: 'Fläche der Stadt', wert: km2(z.flaeche), text: `${ganz(je(z))}${NBSP}m² je Person, 1950 waren es ${ganz(je(a))}${NBSP}m².${sonst((x) => km2(x.flaeche))}` },
    { name: 'Einwohner im Zentrum', wert: dicht(z.dichte[0]), text: `1950 waren es ${dicht(a.dichte[0])}.${sonst((x) => dicht(x.dichte[0]))}` },
    { name: 'Wohnfläche je Person', wert: `${ganz(z.wohnen)}${NBSP}m²`, text: `1950 waren es ${ganz(a.wohnen)}${NBSP}m².${sonst((x) => `${ganz(x.wohnen)}${NBSP}m²`)}` },
    { name: 'Wohnkosten im Zentrum', wert: `${euro(m.zentrum)} je m²`, text: `Im Monat, in heutigem Geld. Am Stadtrand sind es ${euro(m.rand)}.${sonst((x) => euro(mietpreis(x).zentrum))}` },
    { name: 'Weg ins Zentrum', wert: `${km(z.weg)} im Mittel`, text: `${arten.map(([k, n]) => `${prozent(z.anteil[k])} ${n}`).join(', ')}.${sonst((x) => km(x.weg))}` }]; },
  kurven: (v, w) => { const o = geaendert(w) ? wieEs() : null, paar = (f: (z: Jahr) => number) => [reihe('mit deinen Einstellungen', v, f), ...(o ? [reihe('ohne Änderungen', o, f)] : [])]; return [
    { titel: 'Fläche der Stadt', einheit: 'km²', zeige: km2, reihen: paar((z) => z.flaeche) },
    { titel: 'Dichte im Zentrum', einheit: 'Einwohner je km²', zeige: dicht, reihen: paar((z) => z.dichte[0]) },
    { titel: 'Wohnkosten', einheit: 'Euro je m² im Monat, in heutigem Geld', zeige: euro, reihen: [reihe('im Zentrum', v, (z) => mietpreis(z).zentrum), reihe('am Stadtrand', v, (z) => mietpreis(z).rand)] }]; },
  marke: (z) => z.jahr, Bild,
  beschreibung: (v, i, w) => { const z = v[i]; return `Plan einer Stadt mit ${ganz(z.einwohner)} Einwohnern im Jahr ${z.jahr}. Sie bedeckt ${ganz(z.flaeche)} Quadratkilometer, 1950 waren es ${ganz(v[0].flaeche)}. Im Zentrum leben ${ganz(z.dichte[0])} Menschen je Quadratkilometer, nach außen werden es weniger. Die äußersten Häuser stehen ${nk(z.rand)} Kilometer vom Zentrum.${w.bahn && z.jahr >= BAHN_AB ? ' Entlang der vier Bahnlinien reicht die Stadt weiter hinaus.' : ''}`; },
};
