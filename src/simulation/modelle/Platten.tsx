import { NBSP, ganz } from '../../geo/format';
import type { Bildteile, Modell, Werte } from '../modell';
import { BREITESTE, KRUSTE, SCHRITT, VULKANTIEFE, alterBei, dicke, lage, meerestiefe, rechneOzean, wegBis, zeiten, type Ozean, type Stufe } from '../platten';

/** Bis zu dieser Tiefe zählt der USGS Beben zu den flachen. Sie gibt es an jedem Graben, wo die Platten aneinander haften. */
const FLACH = 70;
const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), km = (v: number) => `${ganz(Math.round(v))}${NBSP}km`, mio = (v: number) => `${ganz(Math.round(v))}${NBSP}Mio. Jahre`, tempo = (v: number) => `${nk(v)}${NBSP}cm im Jahr`, rund = (v: number, s: number) => Math.round(v / s) * s;
/** Name des Abschnitts und eine Gegend, in der es heute so aussieht */
const STUFEN: Record<Stufe, [string, string]> = {
  bruch: ['Ein Kontinent zerbricht', 'Heute so ähnlich im Ostafrikanischen Graben'], jung: ['Ein schmales Meer entsteht', 'Heute so ähnlich im Roten Meer'], waechst: ['Der Ozean wächst', 'Heute so ähnlich im Atlantik'],
  graben: ['Der Ozean wächst trotz Graben', 'Am Rücken entsteht mehr Boden, als am Graben verschwindet.'], gleich: ['Der Ozean bleibt gleich breit', 'Am Graben verschwindet so viel Boden, wie am Rücken entsteht.'],
  schrumpft: ['Der Ozean schrumpft', 'Heute so ähnlich im Pazifik'], rueckenweg: ['Der Rücken ist abgetaucht', 'Das letzte Stück Ozean schließt sich, heute so ähnlich im östlichen Mittelmeer.'], stoss: ['Die Kontinente stoßen zusammen', 'Heute so ähnlich am Himalaya'] };
const ALTER: [bis: number, name: string][] = [[20, 'bis 20'], [50, 'bis 50'], [100, 'bis 100'], [150, 'bis 150'], [Infinity, 'älter']], klasse = (a: number) => ALTER.findIndex(([bis]) => a < bis);
const B = 640, H = 500, RAND = 900, OBEN = 74, JE_HOEHE = 6.2, NULL = 300, GRABEN = 1080, WEITE = 1900, je = B / WEITE;
const f = (v: number) => v.toFixed(1);
/** Teilt eine Folge von Stellen dort, wo die Altersklasse wechselt. Nachbarn teilen sich den Randpunkt, damit keine Lücke bleibt. */
function abschnitte<T>(n: number, bei: (k: number) => [T, number]): { k: number; p: T[] }[] { const l: { k: number; p: T[] }[] = []; for (let i = 0; i <= n; i++) { const [p, a] = bei(i), k = klasse(a), z = l.at(-1); if (!z) l.push({ k, p: [p] }); else { z.p.push(p); if (z.k !== k) l.push({ k, p: [p] }); } } return l.filter((x) => x.p.length > 1); }
const band = (oben: [number, number][], unten: [number, number][]) => `M${[...oben, ...unten.reverse()].map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

/** Der ganze Ozean, stark überhöht: Kontinente, Wasser und Meeresboden nach Alter */
function Ganz({ verlauf, i, werte }: { verlauf: Ozean[]; i: number; werte: Werte }) {
  const o = verlauf[i], z = zeiten(werte), weiteste = Math.max(1500, ...verlauf.map((v) => v.breite)), m = B / (weiteste + 2 * RAND), xa = RAND * m, xb = xa + o.breite * m, y = (tief: number) => OBEN + (tief / 1000) * JE_HOEHE, land = y(-840), hang = Math.min(16, (o.breite * m) / 3);
  const taucht = o.stufe !== 'stoss' && o.stuecke.length > 0, n = Math.max(2, Math.ceil(o.breite / 40)), boden = o.breite > 0 ? abschnitte<[number, number]>(n, (k) => { const x = (o.breite * k) / n, a = alterBei(z, x, o.t); return [[xa + x * m, y(meerestiefe(a))], a]; }) : [], gipfel = y(-840 - o.hebung * 1000), halb = (o.guertel / 2) * m;
  const pfeil = (x: number, r: 1 | -1, v: number, wer: string) => v > 0.05 && <g className="pfeil"><path d={`M${x} 30h${r * 34}m${-r * 8} -6l${r * 8} 6l${-r * 8} 6`} /><text x={B - 2} y="17" textAnchor="end">{wer}</text></g>;
  const sicht = z.v - (o.t > z.graben ? z.a : 0);
  return (
    <g className="ganz">
      <rect x={xa} y={OBEN} width={Math.max(0, xb - xa)} height="62" className="meer" />
      {boden.map((s, k) => <path key={k} className={`alter-${s.k}`} d={band(s.p, s.p.map(([x]) => [x, 136]))} />)}
      <path className="kontinent" d={`M0 ${land}H${f(xa - 4)}L${f(xa + (o.breite ? hang : 0))} ${o.breite ? 118 : land}V136H0Z`} /><path className="kontinent zwei" d={`M${B} ${land}H${f(xb + 4)}L${f(xb - (o.breite && !taucht ? hang : 0))} ${o.breite ? 118 : land}V136H${B}Z`} />
      {taucht && <path className="rinne" d={`M${f(xb - 7)} ${f(y(meerestiefe(o.amRand)))}L${f(xb)} 124V${OBEN}H${f(xb - 7)}Z`} />}
      {o.hebung > 0.05 && <path className="faltung" d={`M${f(xa - halb)} ${land}L${f(xa - halb * 0.7)} ${f(gipfel)}H${f(xa + halb * 0.7)}L${f(xa + halb)} ${land}Z`} />}
      <text x={f(xa / 2)} y={land + 42} textAnchor="middle" className="name">A</text><text x={f((B + xb) / 2)} y={land + 42} textAnchor="middle" className="name">B</text>
      {o.ruecken !== null && o.breite * m > 90 && <text x={f(xa + o.ruecken * m)} y={OBEN - 8} textAnchor="middle">Rücken</text>}
      {o.stufe !== 'stoss' && pfeil(B - 60, sicht >= 0 ? 1 : -1, Math.abs(sicht), sicht >= 0 ? 'B wandert von A weg' : 'B wandert auf A zu')}{o.stufe === 'stoss' && pfeil(B - 60, -1, 1, 'B drückt weiter')}
    </g>
  );
}
/** Der Rand von Kontinent B, 1.900 km breit und 700 km tief, ohne Überhöhung */
function Rand({ o, werte }: { o: Ozean; werte: Werte }) {
  const z = zeiten(werte), x = (k: number) => (GRABEN + k) * je, y = (k: number) => NULL - 50 + k * je, n = 108, links = Math.min(o.breite, GRABEN), stoss = o.stufe === 'stoss', kante = (k: number): [number, number] => [x(k), y(0)];
  const platte = o.breite > 0 ? abschnitte<[number, number, number]>(n, (k) => { const d = -links + (links * k) / n, a = alterBei(z, o.breite + d, o.t); return [[x(d), y(meerestiefe(a) / 1000), y(meerestiefe(a) / 1000 + dicke(a))], a]; }) : [];
  const abgetaucht = o.stuecke.flatMap((s, j) => { const bis = Math.min(s.bis, wegBis(900, werte.neigung)); if (bis <= s.von) return []; const m = Math.max(2, Math.ceil((bis - s.von) / 12)); return abschnitte<[number, number, number, number]>(m, (k) => { const weg = s.von + ((bis - s.von) * k) / m, a = s.alter(weg), p = lage(weg, werte.neigung), d = dicke(a); return [[x(p.x), y(p.y + 4), x(p.x - d * Math.sin(p.w)), y(p.y + 4 + d * Math.cos(p.w))], a]; }).map((a) => ({ ...a, j })); });
  const berg = lage(wegBis(VULKANTIEFE, werte.neigung), werte.neigung), hatte = o.stuecke.some((s) => s.bis >= wegBis(VULKANTIEFE, werte.neigung)), halb = o.guertel / 2, wurzel = o.kruste - KRUSTE, vorn = o.stuecke.at(-1);
  const zone = vorn && o.beben !== null ? (() => { const bis = wegBis(Math.min(o.spitze, Math.max(50, o.beben)), werte.neigung); return Array.from({ length: 41 }, (_, k) => lage((bis * k) / 40, werte.neigung)); })() : null;
  return (
    <g className="rand" clipPath="url(#platten-rand)">
      <rect y={y(0)} width={B} height={H} className="mantel" />{[200, 400, 600].map((t) => <g key={t}><line x2={B} y1={y(t)} y2={y(t)} className="gitter" /><text x="6" y={y(t) - 5}>{km(t)}</text></g>)}
      {links < GRABEN && <><rect x="0" width={x(-links)} y={y(0)} height={150 * je} className="unterkontinent" /><rect x="0" width={x(-links)} y={y(0)} height={KRUSTE * je} className="kontinent" /></>}
      <rect x={x(0)} width={B} y={y(0)} height={150 * je} className="unterkontinent" /><rect x={x(0)} width={B} y={y(0)} height={KRUSTE * je} className="kontinent zwei" />
      {links < 900 && <text x="20" y={y(KRUSTE) + 24} className="name">A</text>}<text x={B - 34} y={y(KRUSTE) + 24} className="name">B</text>
      {stoss && <path className="faltung" d={`M${f(x(-halb))} ${f(y(0))}H${f(x(halb))}V${f(y(KRUSTE))}L${f(x(halb * 0.75))} ${f(y(KRUSTE + wurzel))}H${f(x(-halb * 0.75))}L${f(x(-halb))} ${f(y(KRUSTE))}Z`} />}
      {platte.map((s, k) => <path key={k} className={`alter-${s.k}`} d={band(s.p.map(([a, b]) => [a, b]), s.p.map(([a, , c]) => [a, c]))} />)}{o.breite > 0 && <path className="meer" d={band([kante(-links), kante(0)], platte.flatMap((s) => s.p.map(([a, b]): [number, number] => [a, Math.max(b, y(0) + 2)])))} />}
      {abgetaucht.map((s, k) => <path key={k} className={`alter-${s.k} tauchend`} d={band(s.p.map(([a, b]) => [a, b]), s.p.map(([, , c, d]) => [c, d]))} />)}
      {zone && <path className="bebenzone" d={`M${zone.map((p) => `${f(x(p.x) + 3)} ${f(y(p.y) + 3)}`).join('L')}`} />}
      {o.vulkane && <path className="aufstieg" d={`M${f(x(berg.x))} ${f(y(VULKANTIEFE) - 3)}V${f(y(0))}`} />}{hatte && <><path className={o.vulkane ? 'vulkan' : 'vulkan aus'} d={`M${f(x(berg.x) - 13)} ${y(0)}l10 -17h6l10 17Z`} /><text x={x(berg.x) + 18} y={y(0) - 6}>{o.vulkane ? 'Vulkane' : 'erloschen'}</text></>}
    </g>
  );
}
function Bild({ verlauf, i, werte }: Bildteile<Ozean, null>) {
  const o = verlauf[i];
  return (
    <svg className="sim-bild plattenbild" viewBox={`0 0 ${B} ${H}`} aria-hidden="true">
      <defs><clipPath id="platten-rand"><rect y={NULL - 78} width={B} height={H - NULL + 78} rx="4" /></clipPath></defs>
      <Ganz verlauf={verlauf} i={i} werte={werte} />
      <g className="legende" transform="translate(0 164)"><text>Alter des Meeresbodens in Mio. Jahren</text>{ALTER.map(([, name], k) => <g key={name} transform={`translate(${k * 124} 12)`}><rect width="16" height="13" className={`alter-${k}`} /><text x="22" y="12">{name}</text></g>)}</g>
      <text x="0" y="212" className="titel">Der Rand von B, echte Neigungen</text><path className="bebenzone" d="M500 207h34" /><text x="542" y="212">Beben</text><Rand o={o} werte={werte} />
    </svg>
  );
}
const ENDE = { ruecken: 'Der Rücken hat den Graben erreicht. So geht es mit diesen Werten nicht weiter, hier endet das Modell.', breite: `Mehr als ${km(BREITESTE)}, so breit wie der Pazifik, kann ein Ozean kaum werden. Hier endet das Modell.` };
export const platten: Modell<Ozean, null> = {
  id: 'plattentektonik', schritt: `${SCHRITT} Millionen Jahre`, takt: 90, zeit: (i) => `nach ${mio(i * SCHRITT)}`.replace('Jahre', i ? 'Jahren' : 'Jahren'), standard: () => ({ spreizung: 4, beginn: 100, abtauchen: 8, neigung: 50 }),
  regler: [
    { id: 'spreizung', name: 'Tempo am Rücken', min: 1, max: 15, schritt: 0.5, zeige: tempo, hilfe: 'So schnell entfernen sich die Platten beiderseits des Rückens. Im Atlantik sind es rund 2,5 cm im Jahr.' },
    { id: 'abtauchen', name: 'Tempo am Graben', min: 0, max: 15, schritt: 0.5, zeige: (v) => (v ? tempo(v) : 'kein Graben'), hilfe: 'So schnell taucht der Meeresboden unter Kontinent B ab.' },
    { id: 'beginn', name: 'Abtauchen beginnt nach', min: 20, max: 200, schritt: 10, zeige: (v) => `${ganz(v)}${NBSP}Mio. Jahren` },
    { id: 'neigung', name: 'Neigung der abtauchenden Platte', min: 20, max: 80, schritt: 5, zeige: (v) => `${v}°`, hilfe: 'Je flacher sie sinkt, desto weiter landeinwärts liegen die Vulkane.' },
  ],
  rechne: rechneOzean,
  messwerte: (v, i, w) => {
    const o = v[i], z = zeiten(w), [name, wo] = STUFEN[o.stufe], aendert = z.v - (o.t > z.graben ? z.a : 0), fern = lage(wegBis(VULKANTIEFE, w.neigung), w.neigung).x, stoss = o.stufe === 'stoss';
    return [
      { name: 'Was gerade geschieht', wert: name, text: o.ende ? ENDE[o.ende] : wo },
      { name: 'Breite des Ozeans', wert: km(rund(o.breite, 10)), text: stoss ? 'Er ist verschwunden.' : aendert === 0 ? 'Sie ändert sich nicht.' : `${aendert > 0 ? 'Er wächst' : 'Er schrumpft'} um ${km(Math.abs(aendert))} in einer Million Jahren.` },
      { name: 'Ältester Meeresboden', wert: stoss ? 'keiner mehr' : mio(o.aeltester), text: stoss ? 'Reste können im Gebirge eingeklemmt sein.' : `Dort ist das Meer rund ${nk(meerestiefe(o.aeltester) / 1000)}${NBSP}km tief, am Rücken ${nk(meerestiefe(0) / 1000)}${NBSP}km.` },
      stoss ? { name: 'Gebirge', wert: `Kruste ${km(o.kruste)} dick`, text: `Vorher waren es ${km(KRUSTE)}. Ohne Abtragung läge das Hochland dadurch rund ${nk(o.hebung)}${NBSP}km höher.` }
        : { name: 'Beben an der abtauchenden Platte', wert: o.beben === null ? 'keine Platte taucht ab' : o.beben < FLACH ? 'nur flache' : `bis etwa ${km(rund(o.beben, 10))} Tiefe`, text: o.beben === null ? undefined : `${o.beben < FLACH ? `Tiefer als ${km(FLACH)} bebt es kaum. ` : ''}Am Graben ist der Meeresboden ${mio(o.amRand)} alt.` },
      { name: 'Vulkane am Rand von B', wert: o.vulkane ? 'aktiv' : o.spitze > VULKANTIEFE ? 'erloschen' : 'keine', text: o.vulkane ? `Rund ${km(rund(fern, 10))} hinter dem Graben. Dort liegt die Platte ${km(VULKANTIEFE)} tief.` : o.spitze > VULKANTIEFE ? 'Unter ihnen liegt keine Platte mehr in der passenden Tiefe.' : `Sie entstehen erst, wenn eine Platte ${km(VULKANTIEFE)} Tiefe erreicht.` }];
  },
  kurven: (v) => { const laengs = { kopf: 'Zeit', achse: (x: number) => String(x), wert: (x: number) => `nach ${ganz(x)} Mio. Jahren`, luecke: SCHRITT * 1.5 }, offen = v.filter((o) => o.stufe !== 'stoss'); return [
    { titel: 'Breite des Ozeans', einheit: 'km nach Millionen Jahren', laengs, zeige: km, reihen: [{ name: 'Breite', punkte: v.map((o) => [o.t, o.breite]) }] },
    { titel: 'Meeresboden: entstanden und verschwunden', einheit: 'km nach Millionen Jahren', laengs, zeige: km, reihen: [{ name: 'am Rücken entstanden', punkte: v.map((o) => [o.t, o.neu]) }, { name: 'am Graben verschwunden', punkte: v.map((o) => [o.t, o.weg]) }] },
    { titel: 'Alter des Meeresbodens', einheit: 'Mio. Jahre nach Millionen Jahren', laengs, zeige: mio, reihen: [{ name: 'ältester', punkte: offen.map((o) => [o.t, o.aeltester]) }, { name: 'am Rand von B', punkte: offen.map((o) => [o.t, o.amRand]) }] }]; },
  marke: (z) => z.t, Bild,
  beschreibung: (v, i) => { const o = v[i]; return `Schnitt durch einen Ozean zwischen zwei Kontinenten nach ${ganz(o.t)} Millionen Jahren. ${STUFEN[o.stufe][0]}. Er ist ${km(rund(o.breite, 10))} breit.${o.stuecke.length ? ` Unter Kontinent B reicht die abgetauchte Platte bis ${o.spitze > 700 ? 'unter 700 km' : km(rund(o.spitze, 10))} Tiefe.` : ''}`; },
};
