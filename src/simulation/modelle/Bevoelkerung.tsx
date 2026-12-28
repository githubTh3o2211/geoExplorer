import { ladeLaender } from '../../content/laender';
import { NBSP, gross } from '../../geo/format';
import { Pyramide } from '../../mensch/Pyramide';
import { balken, ladeLand } from '../../mensch/daten';
import { AUSWAHL, ENDE, START, annahmen, anteilAlt, rechneVolk, type Startvolk, type Volk } from '../bevoelkerung';
import type { Bildteile, Modell } from '../modell';

const nk = (v: number, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−'), tausend = (v: number) => gross(Number((v * 1000).toPrecision(3)));
const Bild = ({ verlauf, i, daten }: Bildteile<Volk, Startvolk>) => <Pyramide name={daten.name} jahr={verlauf[i].jahr} werte={verlauf[i].menschen} umriss={verlauf[0].menschen} umrissJahr={START} max={Math.max(6, ...verlauf.flatMap((v) => balken(v.menschen))) * 1.02} art={i ? 'Modellrechnung' : 'Startwerte der Vereinten Nationen'} />;
export const bevoelkerung: Modell<Volk, Startvolk> = {
  id: 'bevoelkerungswachstum', schritt: 'fünf Jahre', takt: 700, zeit: (i) => String(START + i * 5), standard: annahmen,
  wahl: { name: 'Land', standard: 'DEU', liste: async () => (await ladeLaender()).laender.filter((l) => AUSWAHL.includes(l.id)).map((l) => ({ id: l.id, name: l.name })).sort((a, b) => a.name.localeCompare(b.name, 'de')), lade: async (id) => { const [l, werte] = await Promise.all([ladeLaender(), ladeLand(id)]); return { name: l.laender.find((x) => x.id === id)?.name ?? id, werte }; } },
  regler: [
    { id: 'kinder', name: 'Kinder je Frau im Jahr 2100', min: 0.5, max: 6, schritt: 0.05, zeige: (v) => nk(v, 2), hilfe: 'Der Abstand zur Annahme der Vereinten Nationen baut sich bis 2050 auf.' },
    { id: 'leben', name: 'Lebenserwartung im Jahr 2100', min: 55, max: 97, schritt: 0.5, zeige: (v) => `${nk(v)}${NBSP}Jahre` },
    { id: 'zuzug', name: 'Zuwanderung minus Abwanderung', min: -10, max: 15, schritt: 0.1, zeige: (v) => nk(v), hilfe: 'Menschen je 1.000 Einwohner und Jahr, im Mittel bis 2100' },
  ],
  rechne: rechneVolk,
  messwerte: (v, i, _w, d) => { const z = v[i], un = d.werte.bev[z.jahr - 1950]; return [
    { name: 'Einwohner', wert: tausend(z.summe), text: i ? `Projektion der Vereinten Nationen: ${tausend(un)}` : 'Ausgangswert der Vereinten Nationen' },
    { name: '65 Jahre und älter', wert: `${nk(anteilAlt(z.menschen))}${NBSP}%`, text: `${START} waren es ${nk(anteilAlt(v[0].menschen))}${NBSP}%.` },
    { name: 'Geburten und Sterbefälle', wert: `${tausend(z.geburten)} und ${tausend(z.sterbefaelle)}`, text: 'je Jahr in den folgenden fünf Jahren' }]; },
  kurven: (v, _w, d) => [
    { titel: 'Einwohner', einheit: '', zeige: (x) => gross(Number(x.toPrecision(3))), reihen: [{ name: 'Dieses Modell', punkte: v.map((z) => [z.jahr, z.summe * 1000]) }, { name: 'Projektion der Vereinten Nationen', punkte: v.map((z) => [z.jahr, d.werte.bev[z.jahr - 1950] * 1000]) }] },
    { titel: 'Anteil der Menschen ab 65', einheit: '%', zeige: (x) => `${nk(x)}${NBSP}%`, reihen: [{ name: 'Dieses Modell', punkte: v.map((z) => [z.jahr, anteilAlt(z.menschen)]) }, { name: 'Projektion der Vereinten Nationen', punkte: v.map((z) => [z.jahr, anteilAlt(d.werte.pyramide[z.jahr - 1950])]) }] }],
  marke: (z) => z.jahr, beschreibung: (v, i, _w, d) => `Altersaufbau ${d.name} im Jahr ${v[i].jahr} von ${START} bis ${ENDE}`, Bild,
};
