import { NBSP, ganz } from '../../geo/format';
import { BASIS, ENDE, HEUTE, START, rechneMeeresspiegel, type Anstieg } from '../meeresspiegel';
import type { Bildteile, Modell } from '../modell';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), cm = (m: number) => `${ganz(Math.round(m * 100) || 0).replace('-', '−')}${NBSP}cm`, grad = (v: number) => `${nk(v)}${NBSP}°C`;
/** Reihenfolge und damit Farbe sind in Bild und Diagramm gleich */
const TEILE = [['ausdehnung', 'Ausdehnung'], ['gletscher', 'Gletscher'], ['groenland', 'Grönland'], ['antarktis', 'Antarktis'], ['landwasser', 'Landwasser']] as const;
const B = 640, H = 460, UNTEN = 440;
function Bild({ verlauf, i, werte }: Bildteile<Anstieg, null>) {
  const z = verlauf[i], oben = Math.max(2.5, ...verlauf.flatMap((v) => [v.vorOrt + 0.3, v.summe + 0.3])), unten = Math.min(-0.45, ...verlauf.map((v) => v.vorOrt - 0.2)), y = (m: number) => 14 + ((oben - m) / (oben - unten)) * (UNTEN - 14), je = (UNTEN - 14) / (oben - unten), stufe = oben > 3 ? 1 : 0.5;
  // Die Küste ist ausgedacht: Der Mensch steht genau dort, wo am Anfang die Wasserlinie war, und ist 1,70 Meter groß, die Haustür zwei Meter hoch.
  const land = `M52 ${y(-0.4)}L105 ${y(-0.14)}L145 ${y(0)}L228 ${y(0.2)}H350V${UNTEN}H52Z`, kopf = 0.12 * je, tuer = Math.min(76, 0.9 * je); let hoch = 0;
  return (
    <svg className="sim-bild pegelbild" viewBox={`0 0 ${B} ${H}`} aria-hidden="true">
      {Array.from({ length: 12 }, (_, k) => k * stufe).filter((m) => m < oben - 0.1).map((m) => <g key={m}><line x1="52" x2="410" y1={y(m)} y2={y(m)} className="gitter" /><text x="46" y={y(m) + 5} textAnchor="end">{m === 0 ? '0 m' : nk(m)}</text></g>)}
      <g className="mensch"><circle cx="145" cy={y(1.7) + kopf} r={kopf} /><path d={`M145 ${y(1.7) + 2 * kopf}V${y(0.8)}M145 ${y(1.32)}L${145 - 0.24 * je} ${y(0.95)}M145 ${y(1.32)}L${145 + 0.24 * je} ${y(0.95)}M145 ${y(0.8)}L${145 - 0.14 * je} ${y(0)}M145 ${y(0.8)}L${145 + 0.14 * je} ${y(0)}`} strokeWidth={Math.max(3, 0.1 * je)} /></g>
      <rect x="232" y="14" width="118" height={y(0.2) - 14} className="haus" /><rect x={291 - tuer / 2} y={y(2.2)} width={tuer} height={2 * je} className="tuer" /><circle cx={291 + tuer * 0.36} cy={y(1.2)} r={0.04 * je} className="klinke" />
      <rect x="52" y={y(z.vorOrt)} width="298" height={Math.max(0, UNTEN - y(z.vorOrt))} className="wasser" /><path d={land} className="strand" />
      <line x1="52" x2="350" y1={y(0)} y2={y(0)} className="damals" /><line x1="52" x2="350" y1={y(z.vorOrt)} y2={y(z.vorOrt)} className="jetzt" />
      {TEILE.map(([k], n) => { const h = Math.max(0, z[k]); const e = <rect key={k} x="366" width="40" y={y(hoch + h)} height={Math.max(0, y(hoch) - y(hoch + h))} fill={`var(--reihe-${n + 1})`} />; hoch += h; return e; })}
      <g transform="translate(424 40)">{TEILE.map(([k, name], n) => <g key={k} transform={`translate(0 ${n * 34})`}><rect y="-13" width="14" height="14" fill={`var(--reihe-${n + 1})`} /><text x="22">{name}</text><text x="212" textAnchor="end" className="zahl">{cm(z[k])}</text></g>)}
        <line x2="212" y1="152" y2="152" className="damals" /><text x="22" y="180">weltweit</text><text x="212" y="180" textAnchor="end" className="zahl">{cm(z.summe)}</text>{werte.land !== 0 && <><text x="22" y="214">{werte.land > 0 ? 'Land steigt' : 'Land sinkt'}</text><text x="212" y="214" textAnchor="end" className="zahl">{cm(Math.abs(z.land))}</text><text x="22" y="248">hier</text><text x="212" y="248" textAnchor="end" className="zahl">{cm(z.vorOrt)}</text></>}</g>
    </svg>
  );
}
const tempo = (v: Anstieg[], i: number) => { const a = v[Math.max(0, i - 5)], b = v[Math.min(v.length - 1, Math.max(0, i - 5) + 10)]; return ((b.summe - a.summe) / (b.jahr - a.jahr)) * 1000; };
export const meeresspiegel: Modell<Anstieg, null> = {
  id: 'meeresspiegel', schritt: 'zwei Jahre', takt: 90, zeit: (i) => String(START + i * 2), standard: () => ({ ziel: 2.7, jahr: 2100, antarktis: 11, land: 0 }),
  regler: [
    { id: 'ziel', name: 'Erwärmung der Erde', min: 1.5, max: 5, schritt: 0.1, zeige: grad, hilfe: `gegenüber 1850 bis 1900. ${HEUTE[0]} waren es geglättet rund ${nk(HEUTE[1])} °C.` },
    { id: 'jahr', name: 'Erreicht im Jahr', min: 2050, max: 2150, schritt: 10, zeige: String, hilfe: 'Danach bleibt die Temperatur gleich.' },
    { id: 'antarktis', name: 'Beitrag der Antarktis bis 2100', min: 3, max: 34, schritt: 1, zeige: (v) => `${v}${NBSP}cm`, hilfe: 'Hier ist die Forschung am unsichersten. Der mittlere Wert ist 11 cm.' },
    { id: 'land', name: 'Bewegung des Landes', min: -10, max: 10, schritt: 1, zeige: (v) => (v ? `${v > 0 ? '+' : ''}${nk(v, 0)}${NBSP}mm im Jahr` : 'keine'), hilfe: 'Plus heißt, das Land hebt sich.' },
  ],
  rechne: rechneMeeresspiegel,
  messwerte: (v, i, w) => { const z = v[i], t = tempo(v, i), [groesste, name] = [...TEILE].sort((a, b) => z[b[0]] - z[a[0]])[0]; return [
    { name: 'Anstieg weltweit', wert: cm(z.summe), text: `gegenüber dem Mittel von 1995 bis 2014. Erwärmung: ${grad(z.temp)}` },
    { name: 'An dieser Küste', wert: `${cm(Math.abs(z.vorOrt))} ${z.vorOrt < -0.005 ? 'tiefer' : 'höher'}`, text: w.land === 0 ? 'Das Land bewegt sich nicht, darum so viel wie weltweit.' : w.land > 0 ? (z.vorOrt < 0 ? 'Das Land hebt sich schneller, als das Meer steigt.' : 'Das Land hebt sich und gleicht einen Teil aus.') : 'Das Land sinkt, das kommt zum Anstieg des Meeres hinzu.' },
    { name: 'Tempo weltweit', wert: `${nk(t)}${NBSP}mm im Jahr`, text: 'Zwischen 2006 und 2015 waren es 3,6.' },
    { name: 'Größter Beitrag', wert: name, text: `${ganz((z[groesste] / z.summe) * 100)}${NBSP}% des Anstiegs` }]; },
  kurven: (v, w) => [
    { titel: 'Anstieg des Meeresspiegels', einheit: `cm gegenüber 1995 bis 2014`, zeige: (x) => cm(x / 100), reihen: [{ name: 'weltweit', punkte: v.map((z) => [z.jahr, z.summe * 100]) }, ...(w.land ? [{ name: 'an dieser Küste', punkte: v.map((z): [number, number] => [z.jahr, z.vorOrt * 100]) }] : [])] },
    { titel: 'Beiträge zum Anstieg', einheit: 'cm', zeige: (x) => `${nk(x)}${NBSP}cm`, reihen: TEILE.map(([k, name]) => ({ name, punkte: v.map((z): [number, number] => [z.jahr, z[k] * 100]) })) },
    { titel: 'Erwärmung', einheit: '°C gegenüber 1850 bis 1900', zeige: grad, reihen: [{ name: 'Erwärmung', punkte: v.map((z) => [z.jahr, z.temp]) }] }],
  marke: (z) => z.jahr, Bild,
  beschreibung: (v, i) => { const z = v[i]; return `Strand mit einem Menschen und einem Haus im Jahr ${z.jahr} von ${START} bis ${ENDE}. Das Meer steht ${cm(z.vorOrt)} höher als im Mittel um ${BASIS}. Beiträge weltweit: ${TEILE.map(([k, name]) => `${name} ${cm(z[k])}`).join(', ')}.`; },
};
