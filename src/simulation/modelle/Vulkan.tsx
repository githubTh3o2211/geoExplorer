import { NBSP, ganz } from '../../geo/format';
import type { Bildteile, Modell } from '../modell';
import { LOCKER, SCHRITTE, VULKANE, rechneAusbruch, vei, type Art, type Ausbruch, type Vulkan } from '../vulkan';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−');
/** Zwei geltende Ziffern, mehr gibt das Modell nicht her */
const zwei = (v: number) => { if (v === 0) return '0'; const s = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1), r = Math.round(v / s) * s; return r >= 10 ? ganz(r) : nk(r, Math.max(0, Math.min(6, -Math.floor(Math.log10(r)) + 1))).replace(/,?0+$/, ''); };
const raum = (m3: number) => (m3 >= 1e7 ? `${zwei(m3 / 1e9)}${NBSP}km³` : `${zwei(m3)}${NBSP}m³`), meter = (m: number) => (m >= 1000 ? `${ganz(m / 1000)}${NBSP}km` : `${zwei(m)}${NBSP}m`);
const dauer = (s: number) => { const h = s / 3600, d = h / 24; return h < 1 ? `${ganz(s / 60)}${NBSP}min` : h < 48 ? `${nk(h)}${NBSP}Stunden` : d < 730 ? `${ganz(d)}${NBSP}Tagen` : d < 365250 ? `${ganz(d / 365.25)}${NBSP}Jahren` : `mehr als ${ganz(1000)}${NBSP}Jahren`; };
const ARTEN: Record<Art, [string, string]> = {
  explosiv: ['Explosiv: Asche und Bims', 'Das Gas dehnt sich so schnell aus, dass es die zähe Schmelze in Stücke reißt.'], fontaene: ['Lavafontäne und Lavastrom', 'Das Gas entweicht aus der dünnen Schmelze und schleudert Lava hoch, ohne sie zu Asche zu zerreißen.'],
  strom: ['Lava fließt ruhig aus', 'Dünne Schmelze mit wenig Gas läuft einfach über.'], dom: ['Zähe Lava, ein Lavadom wächst', 'Das Gas ist unterwegs entwichen. Die Schmelze schiebt sich langsam heraus und türmt sich auf.'], stockt: ['Das Magma bleibt fast stecken', 'So zäh und in so engem Schlot käme es kaum voran und würde vorher erstarren.'] };
const B = 640, H = 470, BODEN = 440, OBEN = 24, LINKS = 328, SX = 400, SB = 92, f = (v: number) => v.toFixed(1);
/** Höhenvergleiche in Metern für die beiden Maßstäbe */
const KM: [number, string] = [11000, 'Flugzeuge'], METER: [number, string] = [157, 'Kölner Dom'];

function Draussen({ a, i, v, breit }: { a: Ausbruch; i: number; v: Vulkan; breit: number }) {
  const gross = a.art === 'explosiv', max = gross ? 50000 : Math.max(250, breit * 1.25), y = (m: number) => BODEN - (m / max) * (BODEN - OBEN), stufe = gross ? 10000 : [50, 100, 200, 500, 1000, 2000].find((s) => max / s <= 6)!, basis = 6, an = i > 0 && i < SCHRITTE;
  // Der Berg ist nur ein Zeichen: flach bei dünner, steil bei zäher Lava.
  const flach = v.gestein === 'Basalt', berg = `M44 ${BODEN}L${flach ? 148 : 128} ${BODEN - (flach ? 16 : 34)}H${flach ? 188 : 208}L${LINKS} ${BODEN}Z`, mitte = 168, fuss = BODEN - (flach ? 16 : 34), kopf = y(a.hoehe);
  const wolke = Math.min(120, (BODEN - kopf) * 0.42);
  return (
    <g>
      {Array.from({ length: Math.floor(max / stufe) }, (_, k) => (k + 1) * stufe).map((m) => <g key={m}><line x1="44" x2={LINKS} y1={y(m)} y2={y(m)} className="gitter" /><text x="38" y={y(m) + 5} textAnchor="end">{gross ? m / 1000 : ganz(m)}</text></g>)}<text x="48" y="17">{gross ? 'km hoch' : 'm hoch'}</text>
      {an && a.art === 'explosiv' && <><path className="asche" d={`M${mitte - basis} ${fuss}C${mitte - 12} ${f((fuss + kopf) / 2)} ${mitte - 30} ${f(kopf + 60)} ${f(mitte - wolke * 0.45)} ${f(kopf + 26)}H${f(mitte + wolke * 0.45)}C${mitte + 30} ${f(kopf + 60)} ${mitte + 12} ${f((fuss + kopf) / 2)} ${mitte + basis} ${fuss}Z`} /><ellipse className="asche" cx={mitte} cy={f(kopf + 15)} rx={f(wolke)} ry="15" /></>}
      {an && a.art === 'fontaene' && <path className="lava" d={`M${mitte - 5} ${fuss}Q${mitte - 7} ${f(kopf + 8)} ${mitte} ${f(kopf)}Q${mitte + 7} ${f(kopf + 8)} ${mitte + 5} ${fuss}Z`} />}
      <path className="berg" d={berg} />
      {an && (a.art === 'fontaene' || a.art === 'strom') && <path className="fluss" d={`M${mitte + 4} ${fuss}L${flach ? 188 : 208} ${fuss}L${LINKS - 6} ${BODEN - 2}`} />}
      {i > 0 && a.art === 'dom' && <path className="domform" d={`M${mitte - 26} ${fuss}Q${mitte - 24} ${fuss - 8 - i * 0.12} ${mitte} ${fuss - 9 - i * 0.14}Q${mitte + 24} ${fuss - 8 - i * 0.12} ${mitte + 26} ${fuss}Z`} />}
      {[gross ? KM : METER].map(([m, name]) => <g key={name}><path className="vergleich" d={`M${LINKS - 14} ${f(y(m))}h14`} /><text x={LINKS - 18} y={f(y(m) + 5)} textAnchor="end">{name}</text></g>)}
    </g>
  );
}
function Schlotbild({ a, i, v }: { a: Ausbruch; i: number; v: Vulkan }) {
  const tief = v.tiefe * 1000, oben = 40, unten = 366, y = (m: number) => oben + (m / tief) * (unten - oben), p = a.schlot.profil, phase = i < SCHRITTE ? (i * 0.37) % 1 : 0, bruch = a.schlot.bruch, REIHEN = 26;
  // Größe der Blasen nach ihrem Raumanteil. Oberhalb der Bruchstelle fliegen Fetzen im Gas.
  const blasen = Array.from({ length: REIHEN }, (_, k) => { const m = ((k + 1 - phase) / REIHEN) * tief, s = p.reduce((x, q) => (Math.abs(q.tiefe - m) < Math.abs(x.tiefe - m) ? q : x)); return { m, k, s }; }).filter((b) => b.s.blasen > 0.005 && b.m > 0);
  return (
    <g className="schlot">
      <rect x={SX - 32} y={oben} width={SB + 64} height={BODEN - oben} className="fels" /><path className="kammer" d={`M${SX} ${unten - 4}h${SB}q26 6 26 34t-26 34h${-SB}q-26 -6 -26 -34t26 -34Z`} /><rect x={SX} y={oben} width={SB} height={unten - oben + 8} className="magma" />
      {bruch !== null && <rect x={SX} y={oben} width={SB} height={f(y(bruch) - oben)} className="gas" />}
      {blasen.map(({ m, k, s }) => [0, 1, 2].map((n) => { const x = SX + SB * (0.18 + 0.32 * n + (k % 2 ? 0.08 : -0.04)), r = 1.2 + 9 * Math.cbrt(Math.min(1, s.blasen)) * Math.sqrt(s.blasen); return bruch !== null && m < bruch ? <rect key={`${k}-${n}`} x={f(x - 3)} y={f(y(m) - 3)} width="6" height="5" className="fetzen" transform={`rotate(${(k * 47 + n * 80) % 90} ${f(x)} ${f(y(m))})`} /> : <circle key={`${k}-${n}`} cx={f(x)} cy={f(y(m))} r={f(r)} className="blase" />; }))}
      {[0, 0.25, 0.5, 0.75, 1].map((t) => <text key={t} x={SX - 40} y={y(t * tief) + 5} textAnchor="end">{nk((t * tief) / 1000, t % 1 && tief % 4000 ? 1 : 0)}</text>)}<text x={SX - 40} y="16" textAnchor="end">km tief</text>
      {bruch !== null && <><path className="riss" d={`M${SX - 6} ${f(y(bruch))}h${SB + 12}`} /><text x={SX + SB + 38} y={f(y(bruch) + 5)}>zerreißt</text></>}
      <text x={SX + SB / 2} y={BODEN - 38} textAnchor="middle" className="innen">Kammer</text><text x={SX + SB + 38} y={unten + 20}>Überdruck</text><rect x={SX + SB + 38} y={unten + 30} width="84" height="11" className="leer" /><rect x={SX + SB + 38} y={unten + 30} width={f(84 * a.rest)} height="11" className="druck" />
    </g>
  );
}
function Bild({ verlauf, i, daten }: Bildteile<Ausbruch, Vulkan>) {
  const a = verlauf[i];
  return <svg className="sim-bild vulkanbild" viewBox={`0 0 ${B} ${H}`} aria-hidden="true"><Draussen a={a} i={i} v={daten} breit={Math.max(...verlauf.map((x) => (x.art === 'fontaene' ? x.hoehe : 0)))} /><Schlotbild a={a} i={i} v={daten} /></svg>;
}
const SAARLAND = 2570e6;
export const vulkan: Modell<Ausbruch, Vulkan> = {
  id: 'vulkanausbruch', schritt: 'ein Hundertstel der Magmamenge', takt: 90, zeit: (i, v) => (i ? `nach ${dauer(v[i].t)}` : 'Beginn'), standard: (d) => d.vorgabe,
  wahl: { name: 'Vulkan', standard: 'helens', liste: async () => VULKANE.map(({ id, name, jahr }) => ({ id, name: `${name}, ${jahr}` })), lade: async (id) => VULKANE.find((x) => x.id === id) ?? VULKANE[1] },
  regler: [
    { id: 'wasser', name: 'Wasser in der Schmelze', min: 0.1, max: 7, schritt: 0.1, zeige: (v) => `${nk(v)}${NBSP}%`, hilfe: 'Unter Druck ist es gelöst wie Kohlensäure in einer geschlossenen Flasche.' },
    { id: 'verlust', name: 'Gas, das unterwegs entweicht', min: 0, max: 100, schritt: 5, zeige: (v) => `${v}${NBSP}%`, hilfe: 'Steigt Magma langsam auf, kann Gas durch Risse ins Gestein entkommen.' },
    { id: 'schlot', name: 'Durchmesser des Schlots', min: 2, max: 200, schritt: 2, zeige: (v) => `${v}${NBSP}m` },
    { id: 'menge', name: 'Magma, das herauskommt', min: -3, max: 2, schritt: 0.1, zeige: (v) => `${zwei(10 ** v)}${NBSP}km³` },
  ],
  rechne: rechneAusbruch,
  messwerte: (l, i, w, v) => {
    const a = l[i], [name, warum] = ARTEN[a.art], asche = a.art === 'explosiv', locker = (a.menge * v.dichte) / LOCKER, hoch = a.menge / SAARLAND;
    return [
      { name: 'Art des Ausbruchs', wert: name, text: warum },
      { name: 'Zähigkeit der Schmelze', wert: `${zwei(a.schlot.eta)}${NBSP}Pa·s`, text: `${v.gestein}. Die Schmelze hat ${ganz(v.schmelze.SiO2)}${NBSP}% Kieselsäure und ${ganz(v.temp)}${NBSP}°C. Honig hat rund 10${NBSP}Pa·s.` },
      { name: 'Förderung', wert: a.rate < 0.01 ? `unter 0,01${NBSP}m³/s` : `${zwei(a.rate)}${NBSP}m³/s`, text: `Am Krater ${a.schlot.tempo < 1 ? 'langsamer als 1' : zwei(a.schlot.tempo)}${NBSP}m/s. Der Ausbruch dauert insgesamt ${dauer(l.at(-1)!.t).replace('Tagen', 'Tage').replace('Jahren', 'Jahre')}.` },
      asche ? { name: 'Höhe der Aschesäule', wert: meter(a.hoehe), text: 'Verkehrsflugzeuge fliegen in rund 11 km Höhe.' } : { name: 'Höhe der Lavafontäne', wert: a.art === 'fontaene' ? meter(a.hoehe) : 'keine', text: a.hoehe > 1000 ? 'So hoch wird es nicht. Bei so viel Gas zerreißt auch dünne Schmelze zu Asche, das erfasst das Modell nicht.' : undefined },
      { name: 'Bisher gefördert', wert: raum(a.menge), text: `${hoch > 0.001 ? `Gleichmäßig auf das Saarland verteilt, läge dichtes Gestein ${hoch >= 1 ? `${nk(hoch)}${NBSP}m` : `${zwei(hoch * 100)}${NBSP}cm`} hoch.` : ''}${asche && a.menge ? ` Als lockere Asche und Bims entspricht das Stärke ${vei(locker)} auf der Skala VEI, die bis 8 reicht.` : ''}`.trim() || undefined },
      { name: 'Der echte Ausbruch', wert: v.jahr, text: `${v.echt[0].toUpperCase()}${v.echt.slice(1)}.${w.schlot === v.vorgabe.schlot && w.wasser === v.vorgabe.wasser && w.verlust === v.vorgabe.verlust ? '' : ' Du hast die Vorgaben verändert.'}` }];
  },
  kurven: (l) => { const p = l[0].schlot.profil, n = Math.max(1, Math.floor(p.length / 90)), q = p.filter((_, k) => k % n === 0 || k === p.length - 1).reverse(), laengs = { kopf: 'Tiefe', achse: (x: number) => nk(x, x % 1 ? 1 : 0), wert: (x: number) => `${nk(x, 2)}${NBSP}km tief`, luecke: 100 }; return [
    { titel: 'Raum, den Gas einnimmt', einheit: '% nach Tiefe in km', laengs, zeige: (x) => `${nk(x, 0)}${NBSP}%`, reihen: [{ name: 'Gasblasen', punkte: q.map((x) => [x.tiefe / 1000, x.blasen * 100]) }] },
    { titel: 'Tempo im Schlot', einheit: 'm/s nach Tiefe in km', laengs, zeige: (x) => `${zwei(x)}${NBSP}m/s`, reihen: [{ name: 'Tempo', punkte: q.map((x) => [x.tiefe / 1000, x.tempo]) }] },
    { titel: 'Druck im Schlot', einheit: 'MPa nach Tiefe in km', laengs, zeige: (x) => `${zwei(x)}${NBSP}MPa`, reihen: [{ name: 'Druck', punkte: q.map((x) => [x.tiefe / 1000, x.druck / 1e6]) }] }]; },
  marke: (z) => (z.schlot.bruch === null ? -1 : z.schlot.bruch / 1000), Bild,
  beschreibung: (l, i, _, v) => { const a = l[i]; return `${v.name}. Links der Ausbruch, rechts der Schlot bis ${nk(v.tiefe)} Kilometer Tiefe. ${ARTEN[a.art][0]}. ${a.art === 'explosiv' ? `Die Aschesäule ist ${meter(a.hoehe)} hoch. Die Schmelze zerreißt in ${meter(a.schlot.bruch!)} Tiefe.` : a.art === 'fontaene' ? `Die Fontäne ist ${meter(a.hoehe)} hoch.` : ''} Gefördert sind ${raum(a.menge)}.`; },
};
