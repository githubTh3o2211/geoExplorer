import { geoCircle, geoOrthographic, geoPath } from 'd3-geo';
import { useId, useMemo } from 'react';
import { useDaten } from '../../components/Bausteine';
import { NBSP, ganz } from '../../geo/format';
import { flaechenVon, ladeStaatenGrob } from '../../geo/staaten';
import { MONATE } from '../../klima/daten';
import { BAENDER, GEMESSEN, LAND, breite, einstrahlung, jahresmittel, mittelErde, rechneKlima, zone, type Monat, type Zone } from '../klimazonen';
import type { Bildteile, Modell, Werte } from '../modell';

const nk = (v: number, n = 1) => (Math.abs(v) < 0.5 * 10 ** -n ? 0 : v).toFixed(n).replace('.', ',').replace('-', '−'), grad = (v: number, n = 0) => `${nk(v, n)}${NBSP}°C`, RAD = Math.PI / 180;
const ort = (v: number, n = 0) => (Math.abs(v) < 0.5 * 10 ** -n ? 'am Äquator' : `${nk(Math.abs(v), n)}° ${v > 0 ? 'Nord' : 'Süd'}`), kurz = (v: number) => (Math.abs(v) < 0.5 ? '0°' : `${nk(Math.abs(v), 0)}°${v > 0 ? 'N' : 'S'}`);
const HEUTE: Werte = { neigung: 23.5, co2: 360, sonne: 100, transport: 100 }, geaendert = (w: Werte) => Object.keys(HEUTE).some((k) => w[k] !== HEUTE[k]);
let erde: Monat[] | undefined; const heute = () => (erde ??= rechneKlima(HEUTE).monate);
const NAMEN: Record<Zone, [string, string]> = { A: ['Tropen', 'immer ab 18 °C'], C: ['Mild', 'nie unter 0 °C'], D: ['Winterkalt', 'unter 0 °C'], E: ['Polar', 'nie über 10 °C'] }, ZONEN = Object.keys(NAMEN) as Zone[];
/** Zone je Band, nach dem Land. Wo es keins gibt, wäre ein Berggipfel nur ausgedacht, deshalb gilt dort das Meer. */
export const zonen = (v: Monat[]): Zone[] => LAND.map((f, b) => zone(v.map((m) => (f > 0 ? m.land : m.meer)[b])));
/** Anteil der Landfläche je Zone in Prozent */
export function anteile(v: Monat[]): Record<Zone, number> { const z = zonen(v), aus = { A: 0, C: 0, D: 0, E: 0 }; let s = 0; LAND.forEach((f, b) => { const a = f * Math.cos(breite(b) * RAD); aus[z[b]] += a; s += a; }); for (const k of ZONEN) aus[k] *= 100 / s; return aus; }

const X = 180, Y = 196, R = 124, OBEN = 40, HOCH = 310, PX = 480, PB = 150, yv = (lat: number) => OBEN + ((90 - lat) / 180) * HOCH;
function Bild({ verlauf, i, werte }: Bildteile<Monat, unknown>) {
  const m = verlauf[i], id = useId(), { daten } = useDaten(ladeStaatenGrob), flaechen = useMemo(() => daten && flaechenVon(daten), [daten]), z = useMemo(() => zonen(verlauf), [verlauf]), eis = m.eis.map((d) => d > 0.05);
  // Blick von der Seite: Die Sonne steht links, die Achse behält im Lauf des Jahres ihre Richtung und kippt deshalb zur Sonne hin oder von ihr weg.
  const kugel = useMemo(() => {
    const e = werte.neigung * RAD, d = m.zenit * RAD, zu = Math.sign(Math.cos(((m.monat + 0.5) / 12 - 79 / 365) * 2 * Math.PI)) || 1, x = -Math.sin(d), y = Math.cos(e), tief = zu * Math.sqrt(Math.max(0, Math.sin(e) ** 2 - x * x)), roll = Math.atan2(x, y) / RAD;
    const p = geoOrthographic().rotate([-15, -Math.asin(Math.max(-1, Math.min(1, tief))) / RAD, -roll]).translate([X, Y]).scale(R).clipAngle(90).precision(0.5), pfad = geoPath(p).digits(1), kreis = (lat: number) => geoCircle().center([0, 90]).radius(90 - lat)();
    return { pfad, kappe: (lat: number) => pfad(kreis(lat)) ?? '', linie: (lat: number) => (Math.abs(lat) >= 89.9 ? '' : pfad({ type: 'LineString', coordinates: Array.from({ length: 73 }, (_, k) => [-180 + 5 * k, lat]) }) ?? ''), ax: x, ay: y, vorn: tief >= 0 };
  }, [werte.neigung, m.zenit, m.monat]);
  const land = useMemo(() => flaechen?.map((f) => kugel.pfad(f) ?? '').join('') ?? '', [flaechen, kugel]), wechsel = <T,>(l: T[]) => l.map((v, b) => ({ v, b })).filter(({ v, b }) => b > 0 && v !== l[b - 1]);
  const alle = verlauf.flatMap((v) => [...v.land, ...v.meer]), von = Math.min(-40, Math.floor(Math.min(...alle) / 20) * 20), bis = Math.max(40, Math.ceil(Math.max(...alle) / 20) * 20), xt = (t: number) => PX + ((t - von) / (bis - von)) * PB, zug = (l: number[], da: (b: number) => boolean) => { let neu = true; return l.map((t, b) => { if (!da(b)) { neu = true; return ''; } const s = `${neu ? 'M' : 'L'}${xt(t).toFixed(1)} ${yv(breite(b)).toFixed(1)}`; neu = false; return s; }).join(''); };
  const linien = [werte.neigung, 90 - werte.neigung].flatMap((l) => (l > 0 && l < 90 ? [l, -l] : l === 0 ? [0] : [])), stub = kugel.vorn ? 1 : -1, ap = (k: number) => `${(X + kugel.ax * k).toFixed(1)} ${(Y - kugel.ay * k).toFixed(1)}`;
  return (
    <svg className="sim-bild zonenbild" viewBox="0 0 640 462" aria-hidden="true">
      <defs><clipPath id={`${id}-l`}><path d={land} /></clipPath></defs>
      {[-84, -42, 0, 42, 84].map((y) => { const bei = X - Math.sqrt(R * R - y * y); return <path key={y} className="strahl" d={`M8 ${Y + y}H${(bei - 14).toFixed(1)}m-8 -5l8 5l-8 5`} />; })}
      <path className="achse" d={`M${ap(-R * 1.17)}L${ap(R * 1.17)}`} /><circle cx={X} cy={Y} r={R} className={eis[0] ? 'eis' : 'meer'} />{wechsel(eis).map(({ v, b }) => <path key={b} d={kugel.kappe(-90 + 5 * b)} className={v ? 'eis' : 'meer'} />)}
      <g clipPath={`url(#${id}-l)`}><circle cx={X} cy={Y} r={R} className={`z-${z[0]}`} />{wechsel(z).map(({ v, b }) => <path key={b} d={kugel.kappe(-90 + 5 * b)} className={`z-${v}`} />)}</g>
      {linien.map((l) => <path key={l} className="kreis" d={kugel.linie(l)} />)}<path className="nacht" d={`M${X} ${Y - R}A${R} ${R} 0 0 1 ${X} ${Y + R}Z`} />
      <path className="achse" d={`M${ap(stub * Math.hypot(kugel.ax, kugel.ay) * R)}L${ap(stub * R * 1.17)}`} /><text x={X} y={Y + R + 40} textAnchor="middle">Nacht rechts, Sonne links</text>
      <text x="380" y="24" textAnchor="middle">Licht</text><text x="444" y="24" textAnchor="middle">Klima</text><text x={PX + PB} y="24" textAnchor="end">°C, {MONATE[m.monat].slice(0, 3)}</text>
      {m.sonne.map((s, b) => <rect key={b} x="360" y={yv(breite(b) + 2.5)} width="40" height={HOCH / BAENDER} className="licht" fillOpacity={Math.min(1, s / 550)} />)}<rect x="360" y={OBEN} width="40" height={HOCH} className="rahmen" />
      {z.map((k, b) => <rect key={b} x="424" y={yv(breite(b) + 2.5)} width="40" height={HOCH / BAENDER + 0.4} className={`z-${k}`} />)}
      {[60, 30, 0, -30, -60].map((l) => <g key={l}><text x="352" y={yv(l) + 6} textAnchor="end">{kurz(l)}</text><path className="gitter" d={`M${PX} ${yv(l)}h${PB}`} /></g>)}{Array.from({ length: (bis - von) / 20 + 1 }, (_, k) => von + 20 * k).map((t) => <path key={t} className={t ? 'gitter' : 'null'} d={`M${xt(t)} ${OBEN}v${HOCH}`} />)}
      {[von, 0, bis].map((t, k) => <text key={t} x={xt(t)} y={OBEN + HOCH + 22} textAnchor={k === 1 ? 'middle' : k ? 'end' : 'start'}>{nk(t, 0)}</text>)}
      <path className="t-meer" d={zug(m.meer, (b) => LAND[b] < 0.98)} /><path className="t-land" d={zug(m.land, (b) => LAND[b] > 0.02)} /><path className="zenit" d={`M356 ${yv(m.zenit)}h48`} />
      <path className="t-land" d="M480 392h20" /><text x="506" y="398">Land</text><path className="t-meer" d="M562 392h20" /><text x="588" y="398">Meer</text>
      {ZONEN.map((k, n) => <g key={k} transform={`translate(${n % 2 ? 330 : 10} ${n < 2 ? 418 : 444})`}><rect y="-13" width="16" height="16" className={`z-${k}`} /><text x="24" y="1">{NAMEN[k][0]}: {NAMEN[k][1]}</text></g>)}
    </svg>
  );
}
const ACHSE = { kopf: 'Breite', achse: (v: number) => kurz(v), wert: (v: number) => (v > 0 ? `${nk(v)}° Nord` : `${nk(-v)}° Süd`), luecke: 5 }, reihe = (name: string, l: (number | null)[]) => ({ name, punkte: l.flatMap((v, b): [number, number][] => (v === null ? [] : [[breite(b), v]])) });
const BEI50 = 27;
export const klimazonen: Modell<Monat, unknown> = {
  id: 'klimazonen', schritt: 'ein Monat', takt: 900, zeit: (i) => MONATE[i], standard: () => ({ ...HEUTE }),
  regler: [
    { id: 'neigung', name: 'Neigung der Erdachse', min: 0, max: 90, schritt: 0.5, zeige: (v) => `${nk(v)}°`, hilfe: 'Heute rund 23,5°. In den letzten Jahrmillionen lag sie zwischen 22,1 und 24,5°.' },
    { id: 'co2', name: 'Kohlendioxid', min: 180, max: 1440, schritt: 20, zeige: (v) => `${ganz(v)}${NBSP}ppm`, hilfe: 'Eiszeit 180, vor der Industrie 280, Mittel von 1981 bis 2010 rund 360 ppm' },
    { id: 'transport', name: 'Wärmetransport durch Luft und Meer', min: 0, max: 200, schritt: 10, zeige: (v) => `${v}${NBSP}%`, hilfe: 'Wind und Strömungen tragen Wärme zu den Polen. 100 % passt zur heutigen Erde.' },
    { id: 'sonne', name: 'Stärke der Sonne', min: 90, max: 110, schritt: 1, zeige: (v) => `${v}${NBSP}%` },
  ],
  rechne: (w) => rechneKlima(w).monate,
  messwerte: (v, i, w) => {
    const j = jahresmittel(v), t = mittelErde(j), a = anteile(v), alt = geaendert(w) ? heute() : null, h = alt && jahresmittel(alt), ha = alt && anteile(alt), aq = (l: number[]) => (l[17] + l[18]) / 2, pol = (l: number[]) => (l[0] + l[35]) / 2, m50 = v.map((m) => m.land[BEI50]), spanne = Math.max(...m50) - Math.min(...m50), z = v[i].zenit, dunkel = 90 - Math.abs(z), voll = v.every((m) => m.eis.every((d, b) => LAND[b] === 1 || d > 0.05));
    return [
      { name: 'Mitteltemperatur der Erde', wert: grad(t, 1), text: voll ? 'Die ganze Erde ist zugefroren. Eis wirft das Licht zurück, deshalb bleibt sie kalt.' : h ? `Mit den heutigen Werten sind es im Modell ${grad(mittelErde(h), 1)}.` : `Gemessen wurden von 1981 bis 2010 im Mittel ${grad(mittelErde(GEMESSEN.map((x, b) => x ?? j[b])), 1)}.` },
      { name: `Sonne senkrecht im ${MONATE[i]}`, wert: Math.abs(z) < 0.5 ? 'am Äquator' : ort(z), text: dunkel > 89.5 ? 'Tag und Nacht sind fast überall gleich lang.' : `Jenseits von ${ort(z > 0 ? -dunkel : dunkel)} bleibt es Tag und Nacht dunkel.` },
      { name: 'Äquator verglichen mit den Polen', wert: Math.abs(aq(j) - pol(j)) < 1.5 ? 'fast gleich warm' : aq(j) > pol(j) ? `${grad(aq(j) - pol(j))} wärmer` : `${grad(pol(j) - aq(j))} kälter`, text: `Im Jahresmittel ${grad(aq(j))} am Äquator und ${grad(pol(j))} an den Polen.${h ? ` Heute ist der Unterschied ${grad(aq(h) - pol(h))}.` : ''}` },
      { name: 'Jahreszeiten bei 50° Nord', wert: spanne < 0.5 ? 'keine' : `${ganz(spanne)}${NBSP}°C Unterschied`, text: `Land im kältesten Monat ${grad(Math.min(...m50))}, im wärmsten ${grad(Math.max(...m50))}.` },
      { name: 'Klima auf dem Land', wert: `${ganz(a.A)}${NBSP}% Tropen`, text: `${ganz(a.C)}${NBSP}% mild, ${ganz(a.D)}${NBSP}% winterkalt, ${ganz(a.E)}${NBSP}% polar.${ha ? ` Heute im Modell: ${ganz(ha.A)}${NBSP}% Tropen, ${ganz(ha.C)}${NBSP}% mild, ${ganz(ha.D)}${NBSP}% winterkalt, ${ganz(ha.E)}${NBSP}% polar.` : ''}` }];
  },
  kurven: (v, w) => { const land = (f: (...x: number[]) => number) => LAND.map((q, b) => (q > 0.02 ? f(...v.map((m) => m.land[b])) : null)), sonne = (t: number) => LAND.map((_, b) => einstrahlung(breite(b), t, w.neigung, 13.61 * w.sonne)), watt = (x: number) => `${ganz(x)}${NBSP}W/m²`; return [
    { titel: 'Temperatur im Jahresmittel', einheit: '°C nach Breite', laengs: ACHSE, zeige: (x) => grad(x, 1), reihen: [reihe('Modell', jahresmittel(v)), reihe('gemessen 1981 bis 2010', GEMESSEN)] },
    { titel: 'Wärmster und kältester Monat auf dem Land', einheit: '°C nach Breite', laengs: ACHSE, zeige: (x) => grad(x, 1), reihen: [reihe('wärmster Monat', land(Math.max)), reihe('kältester Monat', land(Math.min))] },
    { titel: 'Sonnenlicht am Rand der Lufthülle', einheit: 'W/m² nach Breite', laengs: ACHSE, zeige: watt, reihen: [reihe('21. Juni', sonne(171.5 / 365)), reihe('21. Dezember', sonne(354.5 / 365)), reihe('Jahresmittel', LAND.map((_, b) => v.reduce((s, m) => s + m.sonne[b], 0) / 12))] }]; },
  marke: (z) => Math.max(-87.5, Math.min(87.5, z.zenit)), Bild,
  beschreibung: (v, i, w) => { const a = anteile(v); return `Links die Erde von der Seite, die Achse um ${nk(w.neigung)} Grad geneigt, die Sonne steht links. Im ${MONATE[i]} scheint sie senkrecht ${Math.abs(v[i].zenit) < 0.5 ? 'am Äquator' : `bei ${ort(v[i].zenit)}`}. Rechts Licht, Klimazonen und Temperatur nach der Breite. Vom Land liegen ${ganz(a.A)} Prozent in den Tropen, ${ganz(a.C)} Prozent sind mild, ${ganz(a.D)} Prozent winterkalt, ${ganz(a.E)} Prozent polar.`; },
};
