import { KONTINENTNAME, istStaat, type Kennzahl, type Land } from '../content/laender';
import { KENNZAHLEN, wertText } from '../content/kennzahlen';
import type { Aufgabensatz, Klimaort, Klimazone } from '../content/schema';
import { NBSP, ganz } from '../geo/format';
import { entfernung, koordinaten, type Punkt } from '../geo/geodaesie';
import type { Ort } from '../geo/suche';
import type { Ausschnitt } from '../karte/Weltbild';
import { MONATE, type Klima } from '../klima/daten';
import { koeppen } from '../klima/koeppen';
import { faellige, mische, reihe, stelle, verdreht, type Antwort, type Aufgabe, type Bereich, type Bildung, type Kartei } from './aufgaben';
import type { Form } from './gelaende';
import { OZEANE } from './meere';

export const BEREICHE: Record<Bereich, { name: string; ausschnitt?: Ausschnitt }> = {
  welt: { name: 'Ganze Welt' }, deutschland: { name: 'Deutschland', ausschnitt: [5.6, 47.3, 15.3, 55] }, europa: { name: 'Europa', ausschnitt: [-24, 34, 44, 71] }, asien: { name: 'Asien', ausschnitt: [26, -11, 148, 55] }, afrika: { name: 'Afrika', ausschnitt: [-26, -36, 60, 38] },
  nordamerika: { name: 'Nord- und Mittelamerika', ausschnitt: [-150, 7, -55, 70] }, suedamerika: { name: 'Südamerika', ausschnitt: [-92, -56, -33, 13] }, ozeanien: { name: 'Australien und Ozeanien', ausschnitt: [112, -48, 194, 14] },
};
export interface Vorrat { laender: Land[]; orte: Ort[]; /** nur für die Klimadiagramme geladen */ klima: Map<string, Klima>; klimaorte: Klimaort[]; klimazonen: Klimazone[]; /** nur für das Quiz zu Flüssen und Gebirgen geladen */ gelaende: Form[] }
export interface Quiz { id: string; titel: string; satz: string; /** Auswahl nach Erdteil möglich */ bereiche: boolean; /** auch für Deutschland allein */ deutschland?: boolean; /** Gebiete, in denen es zu wenige Fragen gäbe */ ohne?: Bereich[]; braucht?: 'klima' | 'gelaende'; schluessel: (v: Vorrat, b: Bereich, s: Bildung) => string[]; baue: (v: Vorrat, key: string, s: Bildung, r: () => number, b: Bereich) => Aufgabe | null }

const bev = (l: Land) => l.werte.bev?.[1] ?? 0, km2 = (l: Land) => l.werte.flaeche?.[1] ?? 0, einer = <T>(l: readonly T[], r: () => number) => l[Math.floor(r() * l.length)];
/** Welche Staaten vorkommen. In der Grundschule große und nahe, mit jeder Stufe mehr, an der Universität alle. */
export function auswahl(v: Vorrat, b: Bereich, s: Bildung): Land[] {
  const alle = v.laender.filter((l) => istStaat(l) && (b === 'welt' || l.kontinent === b)), ab = [0, 40e6, 8e6, 1.5e6, 0][s], eu = [0, 5e6, 1.5e6, 0, 0][s];
  const l = alle.filter((x) => bev(x) >= (x.kontinent === 'europa' ? eu : ab) || (s === 1 && x.id === 'AUS')); return l.length >= 8 ? l : [...alle].sort((x, y) => bev(y) - bev(x)).slice(0, Math.max(l.length, 8));
}
const land = (v: Vorrat, id: string) => v.laender.find((l) => l.id === id), mehr = (l: Land) => ({ text: `Alles zu: ${l.name}`, pfad: `/land/${l.id}` }), stadt = (l: Land) => l.hauptstadt.map((h) => h.name);
/** Andere Staaten als falsche Antworten, zuerst vom selben Erdteil */
const andere = (v: Vorrat, l: Land, s: Bildung, r: () => number, n: number, geht: (x: Land) => boolean = () => true) => { const da = mische(auswahl(v, 'welt', s).filter((x) => x.id !== l.id && geht(x)), r); return [...da.filter((x) => x.kontinent === l.kontinent), ...da.filter((x) => x.kontinent !== l.kontinent)].slice(0, n); };
/** Flaggen, die sich auf kleinen Bildern nicht sicher unterscheiden lassen */
const ZWILLINGE = [['TCD', 'ROU'], ['IDN', 'MCO'], ['NLD', 'LUX'], ['IRL', 'CIV'], ['AUS', 'NZL'], ['SEN', 'MLI', 'GIN'], ['NOR', 'ISL'], ['VEN', 'COL', 'ECU'], ['POL', 'IDN', 'MCO'], ['SVN', 'SVK', 'RUS'], ['HND', 'SLV', 'NIC']];
const verwechselbar = (a: string, b: string) => ZWILLINGE.some((z) => z.includes(a) && z.includes(b));
/** Hier ist schon die Hauptstadt selbst umstritten oder nicht festgelegt. */
const OHNE_HAUPTSTADTFRAGE = new Set(['ISR', 'PSE', 'NRU']);
// Manche Ländernamen brauchen einen Artikel. Die Sätze sind deshalb so gebaut, dass der Name allein steht.
const wo = (l: Land) => `Lage: ${l.region}.`;

const laenderquiz: Quiz = {
  id: 'laender', titel: 'Länder auf der Karte finden', satz: 'Ein Name erscheint, du klickst auf das Land.', bereiche: true, schluessel: (v, b, s) => auswahl(v, b, s).map((l) => l.id),
  baue: (v, key, s, _r, b) => { const l = land(v, key); return l ? { id: `laender.${key}`, stufe: s, art: 'karte', frage: `Klicke auf dieses Land: ${l.name}`, ziel: { land: key }, bereich: b === l.kontinent ? b : 'welt', erklaerung: `${wo(l)} ${nachbartext(v, l)}`, mehr: mehr(l) } : null; },
};
const nachbartext = (v: Vorrat, l: Land) => { const n = l.nachbarn.flatMap(([id]) => land(v, id)?.name ?? []); return n.length ? `Nachbarn: ${n.join(', ')}.` : 'Keine Landgrenzen.'; };
const hauptstaedte: Quiz = {
  id: 'hauptstaedte', titel: 'Hauptstädte', satz: 'Land und Hauptstadt zusammenbringen, ab der Oberstufe zum Eintippen.', bereiche: true, schluessel: (v, b, s) => auswahl(v, b, s).filter((l) => !OHNE_HAUPTSTADTFRAGE.has(l.id)).map((l) => l.id),
  baue: (v, key, s, r) => {
    const l = land(v, key); if (!l?.hauptstadt.length || OHNE_HAUPTSTADTFRAGE.has(key)) return null; const h = stadt(l), kern = { id: `hauptstaedte.${key}`, stufe: s, mehr: mehr(l) };
    // Eine größere Stadt ist die häufigste falsche Vermutung.
    const gross = v.orte.filter((o) => o[5] === key).sort((a, b) => b[3] - a[3])[0], falle = gross && gross[6] !== 1 && !h.includes(gross[0]) ? gross[0] : null, erklaerung = `${h.length > 1 ? `Hauptstädte von ${l.name} sind ${h.join(', ')}` : `${h[0]} ist die Hauptstadt: ${l.name}`}.${l.hauptstadtHinweis ? ` ${l.hauptstadtHinweis}` : ''}${falle ? ` ${falle} ist größer, aber nicht Hauptstadt.` : ''}`;
    if (s >= 3) return { ...kern, art: 'text', frage: `${l.name}: Wie heißt die Hauptstadt?`, loesungen: h, erklaerung };
    if (r() < 0.35) return { ...kern, art: 'wahl', frage: `${h[0]} ist die Hauptstadt von welchem Land?`, erklaerung, antworten: mische<Antwort>([{ text: l.name, richtig: true }, ...andere(v, l, s, r, 3, (x) => !!x.hauptstadt.length).map((x) => ({ text: x.name, warum: `${x.name}: Hauptstadt ist ${stadt(x)[0]}.` }))], r) };
    const falsch: Antwort[] = andere(v, l, s, r, falle && s > 1 ? 2 : 3, (x) => !!x.hauptstadt.length && !OHNE_HAUPTSTADTFRAGE.has(x.id)).map((x) => ({ text: stadt(x)[0], warum: `${stadt(x)[0]} ist die Hauptstadt: ${x.name}.` })); if (falle && s > 1) falsch.push({ text: falle, warum: `${falle} liegt zwar in diesem Land und ist die größte Stadt, die Regierung sitzt aber nicht dort.` });
    return { ...kern, art: 'wahl', frage: `${l.name}: Wie heißt die Hauptstadt?`, erklaerung, antworten: mische<Antwort>([{ text: h[0], richtig: true }, ...falsch], r) };
  },
};
const flaggen: Quiz = {
  id: 'flaggen', titel: 'Flaggen', satz: 'Zu welchem Land gehört diese Flagge?', bereiche: true, schluessel: (v, b, s) => auswahl(v, b, s).filter((l) => !l.ohneFlagge).map((l) => l.id),
  baue: (v, key, s, r) => { const l = land(v, key); return l && !l.ohneFlagge ? { id: `flaggen.${key}`, stufe: s, art: 'wahl', frage: 'Zu welchem Land gehört diese Flagge?', bild: { art: 'flagge', land: key }, erklaerung: `Gesuchtes Land: ${l.name}. ${wo(l)}`, mehr: mehr(l), antworten: mische<Antwort>([{ text: l.name, richtig: true }, ...andere(v, l, s, r, 3, (x) => !verwechselbar(x.id, key)).map((x) => ({ text: x.name, warum: `${x.name}, ${wo(x)}` }))], r) } : null; },
};
const umrisse: Quiz = {
  id: 'umrisse', titel: 'Umrisse', satz: 'Ein Land nur an seiner Form erkennen.', bereiche: true, schluessel: (v, b, s) => auswahl(v, b, s).filter((l) => km2(l) > 2000).map((l) => l.id),
  baue: (v, key, s, r) => { const l = land(v, key); return l ? { id: `umrisse.${key}`, stufe: s, art: 'wahl', frage: 'Welches Land hat diesen Umriss?', bild: { art: 'umriss', land: key }, erklaerung: `Gesuchtes Land: ${l.name}, ${ganz(Math.round(km2(l) / 100) * 100)}${NBSP}km² groß. ${wo(l)}`, mehr: mehr(l), antworten: mische<Antwort>([{ text: l.name, richtig: true }, ...andere(v, l, s, r, 3, (x) => km2(x) > 2000).map((x) => ({ text: x.name, warum: `${x.name}, ${wo(x)}` }))], r) } : null; },
};
const nachbarn: Quiz = {
  id: 'nachbarn', titel: 'Nachbarländer', satz: 'Wer grenzt an wen? Hier zählt die Lage zueinander.', bereiche: true, ohne: ['ozeanien'], schluessel: (v, b, s) => auswahl(v, b, s).filter((l) => l.nachbarn.some(([id]) => { const x = land(v, id); return x && istStaat(x); })).map((l) => l.id),
  baue: (v, key, s, r) => {
    const l = land(v, key); if (!l) return null; const n = l.nachbarn.flatMap(([id, km]) => { const x = land(v, id); return x && istStaat(x) ? [{ x, km }] : []; }); if (!n.length) return null; const w = einer(n, r), nah = new Set(n.map(({ x }) => x.id));
    return { id: `nachbarn.${key}`, stufe: s, art: 'wahl', frage: `${l.name}: Welches dieser Länder ist ein Nachbar?`, mehr: mehr(l), erklaerung: `Gemeinsame Grenze: ${l.name} und ${w.x.name}, rund ${ganz(w.km)}${NBSP}km. ${nachbartext(v, l)}`, antworten: mische<Antwort>([{ text: w.x.name, richtig: true }, ...andere(v, l, s, r, 3, (x) => !nah.has(x.id)).map((x) => ({ text: x.name, warum: `Keine gemeinsame Landgrenze. ${wo(x)}` }))], r) };
  },
};
const kontinente: Quiz = {
  id: 'kontinente', titel: 'Kontinente und Ozeane', satz: 'Die großen Teile der Erde auf der Weltkarte finden.', bereiche: false, schluessel: () => [...Object.keys(KONTINENTNAME), ...Object.keys(OZEANE)],
  baue: (_v, key, s) => key in KONTINENTNAME ? { id: `kontinente.${key}`, stufe: s, art: 'karte', bereich: 'welt', frage: `Klicke auf diesen Kontinent: ${KONTINENTNAME[key as keyof typeof KONTINENTNAME]}`, ziel: { erdteil: key }, erklaerung: KONTINENTSATZ[key], mehr: { text: 'Zum Kontinent', pfad: `/kontinent/${key}` } }
    : key in OZEANE ? { id: `kontinente.${key}`, stufe: s, art: 'karte', bereich: 'welt', frage: `Klicke auf diesen Ozean: ${OZEANE[key].name}`, ziel: { ozean: key }, erklaerung: OZEANSATZ[key], mehr: { text: 'Mehr über die Ozeane', pfad: '/ozeane#weltmeer' } } : null,
};
const KONTINENTSATZ: Record<string, string> = { europa: 'Europa hängt im Osten mit Asien zusammen. Als Grenze gelten meist das Uralgebirge und der Kaukasus.', asien: 'Asien ist der größte Kontinent. Dort leben mehr als die Hälfte aller Menschen.', afrika: 'Der Äquator läuft mitten durch Afrika.', nordamerika: 'Nordamerika reicht von Grönland bis Panama.', suedamerika: 'Südamerika liegt zum größten Teil südlich des Äquators.', ozeanien: 'Dazu gehören Australien, Neuseeland und viele Inseln im Pazifik.', antarktis: 'Die Antarktis liegt um den Südpol. Auf der Weltkarte erscheint sie als Streifen am unteren Rand.' };
const OZEANSATZ: Record<string, string> = { pazifik: 'Der Pazifische Ozean ist der größte. Er liegt zwischen Asien, Australien und Amerika und reicht über beide Ränder der Karte.', atlantik: 'Der Atlantische Ozean liegt zwischen Amerika auf der einen und Europa und Afrika auf der anderen Seite.', indik: 'Der Indische Ozean liegt zwischen Afrika, Asien und Australien.', arktis: 'Der Arktische Ozean liegt um den Nordpol und ist der kleinste.', suedmeer: 'Der Südliche Ozean umgibt die Antarktis. Er beginnt bei 60 Grad südlicher Breite.' };

/** Wie nah ein Klick liegen muss, in km */
export const TREFFER: Record<Bildung, number> = { 1: 1500, 2: 1000, 3: 600, 4: 350 };
const staedte: Quiz = {
  id: 'staedte', titel: 'Städte auf der Karte finden', satz: 'Klicke dorthin, wo die Stadt liegt. Je höher die Stufe, desto genauer.', bereiche: true, deutschland: true,
  schluessel: (v, b, s) => { const da = new Map(v.laender.map((l) => [l.id, l])), hier = v.orte.filter((o) => { const l = da.get(o[5]); return l && imGebiet(l, b); }).sort((x, y) => y[3] - x[3]), l = hier.filter((o) => o[3] >= [0, 5e6, 3e6, 1.5e6, 8e5][s] * (b === 'deutschland' ? 0.1 : da.get(o[5])!.kontinent === 'europa' ? 0.35 : b === 'welt' ? 1 : 0.4)); return (l.length >= 10 ? l.slice(0, 300) : hier.slice(0, 10)).map(ortKey); },
  baue: (v, key, s, _r, b) => { const o = v.orte.find((x) => ortKey(x) === key), l = o && land(v, o[5]); if (!o || !l) return null; const eng = b !== 'welt' && imGebiet(l, b), km = Math.round(TREFFER[s] * (!eng ? 1 : b === 'deutschland' ? 0.1 : 0.5)); return { id: `staedte.${key}`, stufe: s, art: 'karte', bereich: eng ? b : 'welt', frage: `Klicke dorthin, wo diese Stadt liegt: ${o[0]}`, ziel: { ort: [o[1], o[2]], km }, erklaerung: `${o[0]} liegt bei ${koordinaten([o[1], o[2]])}. Land: ${l.name}. Als richtig zählt ein Abstand bis ${ganz(km)}${NBSP}km.`, mehr: mehr(l) }; },
};
const imGebiet = (l: Land, b: Bereich) => b === 'welt' || (b === 'deutschland' ? l.id === 'DEU' : l.kontinent === b);
const ortKey = (o: Ort) => `${o[1].toFixed(2)}_${o[2].toFixed(2)}`;
const koordinatenquiz: Quiz = {
  id: 'koordinaten', titel: 'Koordinaten', satz: 'Orte im Gradnetz lesen und finden.', bereiche: false,
  schluessel: (_v, _b, s) => { const aus: string[] = [], g = s === 1 ? 30 : 10; for (let lon = -150; lon <= 150; lon += g) for (let lat = -60; lat <= 70; lat += g) if (lon && lat) aus.push(`${lon}_${lat}`); return aus; },
  baue: (_v, key, s, r) => {
    const [lon, lat] = key.split('_').map(Number); if (!lon || !lat || Math.abs(lon) > 180 || Math.abs(lat) > 90) return null; const p: Punkt = [lon, lat], t = ([x, y]: Punkt) => `${Math.abs(y)}° ${y < 0 ? 'Süd' : 'Nord'}, ${Math.abs(x)}° ${x < 0 ? 'West' : 'Ost'}`, erklaerung = `Der Punkt liegt ${Math.abs(lat)} Grad ${lat < 0 ? 'südlich' : 'nördlich'} des Äquators und ${Math.abs(lon)} Grad ${lon < 0 ? 'westlich' : 'östlich'} des Nullmeridians.`, kern = { id: `koordinaten.${key}`, stufe: s, erklaerung, mehr: { text: 'Koordinaten auf der Weltkarte ablesen', pfad: `/karte?ort=${lon},${lat},3` } };
    if (s > 1 && r() < 0.5) return { ...kern, art: 'karte', bereich: 'welt', frage: `Klicke auf diese Stelle: ${t(p)}`, ziel: { ort: p, km: TREFFER[s] }, erklaerung: `${erklaerung} Als richtig zählt ein Abstand bis ${ganz(TREFFER[s])}${NBSP}km.` };
    const falsch: [Punkt, string][] = [[[-lon, lat], 'Hier sind West und Ost vertauscht.'], [[lon, -lat], 'Hier sind Nord und Süd vertauscht.'], [[-lon, -lat], 'Hier sind beide Richtungen vertauscht.']];
    return { ...kern, art: 'wahl', frage: 'Welche Koordinaten hat der markierte Punkt?', bild: { art: 'punkt', ort: p }, antworten: mische<Antwort>([{ text: t(p), richtig: true }, ...falsch.map(([x, warum]) => ({ text: t(x), warum }))], r) };
  },
};
/** Wie nah ein Klick an einem Fluss oder Gebirge liegen muss, in km. Auf jeder Karte sind das ähnlich viele Bildpunkte. */
const FORMTREFFER: Partial<Record<Bereich, number>> = { deutschland: 30, europa: 100, welt: 400 }, STRENGE: Record<Bildung, number> = { 1: 1.4, 2: 1, 3: 0.8, 4: 0.6 };
const gelaendequiz: Quiz = {
  id: 'gelaende', titel: 'Flüsse und Gebirge', satz: 'Auf der stummen Karte finden oder benennen, für Deutschland, Europa und die Welt.', bereiche: true, deutschland: true, ohne: ['asien', 'afrika', 'nordamerika', 'suedamerika', 'ozeanien'], braucht: 'gelaende',
  schluessel: (v, b, s) => v.gelaende.filter((f) => f.stufe <= s && f.gebiete.includes(b as 'welt')).map((f) => f.id),
  baue: (v, key, s, r, b) => {
    const f = v.gelaende.find((x) => x.id === key); if (!f) return null; const bereich: Bereich = f.gebiete.includes(b as 'welt') ? b : f.gebiete[0], alle = v.gelaende.filter((x) => x.gebiete.includes(bereich as 'welt')), km = Math.round(FORMTREFFER[bereich]! * STRENGE[s]), fluss = f.art === 'fluss';
    const kern = { id: `gelaende.${key}`, stufe: s, erklaerung: `${f.name}: ${f.satz}`, mehr: fluss ? { text: 'Mehr über Flüsse', pfad: '/geologie#flusslandschaften' } : { text: 'Wie Gebirge entstehen', pfad: '/geologie#gebirgsbildung' } };
    if (r() < 0.6) return { ...kern, art: 'karte', bereich, frage: `Klicke auf ${fluss ? 'diesen Fluss' : 'dieses Gebirge'}: ${f.name}`, ziel: { form: f, alle, km } };
    const bild = { art: 'form' as const, form: f, alle, bereich }, frage = `Wie heißt ${fluss ? 'der markierte Fluss' : 'das markierte Gebirge'}?`;
    if (s === 4) return { ...kern, art: 'text', bild, frage, loesungen: [f.name] };
    const falsch = mische(alle.filter((x) => x.art === f.art && x.id !== key), r).sort((x, y) => Number(x.stufe > s) - Number(y.stufe > s)).slice(0, 3); return { ...kern, art: 'wahl', bild, frage, antworten: mische<Antwort>([{ text: f.name, richtig: true }, ...falsch.map((x) => ({ text: x.name, warum: `${x.name}: ${x.satz}` }))], r) };
  },
};
const VERGLEICH: Kennzahl[] = ['bev', 'flaeche', 'dichte', 'leben', 'stadt', 'wald', 'bipp', 'kinder'];
/** Nötiger Abstand zwischen zwei Werten, damit die Reihenfolge eindeutig ist und Messfehler sie nicht umdrehen */
const ABSTAND: Partial<Record<Kennzahl, (a: number, b: number) => boolean>> = { leben: (a, b) => a - b >= 3, stadt: (a, b) => a - b >= 8, wald: (a, b) => a - b >= 8, kinder: (a, b) => a - b >= 0.5 };
const vergleich: Quiz = {
  id: 'vergleich', titel: 'Länder ordnen', satz: 'Vier Länder nach Einwohnern, Fläche, Lebenserwartung und mehr sortieren.', bereiche: true,
  schluessel: (v, b, s) => auswahl(v, b, s).flatMap((l) => VERGLEICH.slice(0, s === 1 ? 2 : 8).filter((k) => l.werte[k]).map((k) => `${k}-${l.id}`)),
  baue: (v, key, s, r, b) => {
    const [k, id] = key.split('-') as [Kennzahl, string], l = land(v, id); if (!l?.werte[k] || !VERGLEICH.includes(k)) return null; const wert = (x: Land) => x.werte[k]![1], weit = ABSTAND[k] ?? ((x: number, y: number) => x >= y * 1.25); let da = [l];
    // Mal passen die ersten Funde schlecht zusammen, dann hilft eine andere Reihenfolge.
    for (let mal = 0; mal < 5 && da.length < 4; mal++) { da = [l]; for (const x of mische(auswahl(v, b, s), r)) if (da.length < 4 && x.werte[k] && !da.includes(x) && da.every((y) => { const [g, u] = wert(x) > wert(y) ? [wert(x), wert(y)] : [wert(y), wert(x)]; return weit(g, u); })) da.push(x); }
    if (da.length < 4) return null; da.sort((x, y) => wert(y) - wert(x)); const i = KENNZAHLEN[k], zeige = (x: Land) => `${x.name} ${wertText(k, wert(x))}${i.zeige ? '' : `${NBSP}${i.einheit}`}${x.werte[k]![0] ? ` (${x.werte[k]![0]})` : ''}`;
    return { id: `vergleich.${key}`, stufe: s, art: 'folge', frage: `Ordne nach: ${i.name}`, von: 'Größter Wert', bis: 'Kleinster Wert', richtig: da.map((x) => x.name), gemischt: verdreht(da.map((x) => x.name), r), erklaerung: `${da.map(zeige).join(', ')}. ${i.erklaerung}`, mehr: { text: 'Diese Länder vergleichen', pfad: `/vergleich?laender=${da.map((x) => x.id).join(',')}` } };
  },
};
/** Zwei Klimadiagramme, die sich mit bloßem Auge unterscheiden lassen */
export function deutlich(a: Klima, b: Klima): boolean {
  const waerme = Math.max(...a.t.map((t, i) => Math.abs(t - b.t[i]))), summe = (k: Klima) => k.p.reduce((x, y) => x + y), [g, u] = summe(a) > summe(b) ? [summe(a), summe(b)] : [summe(b), summe(a)];
  return waerme >= 8 || (g > u * 2 && g - u > 300);
}
const klimadiagramme: Quiz = {
  id: 'klimadiagramme', titel: 'Klimadiagramme deuten', satz: 'Zu welchem Ort oder zu welcher Klimazone gehört das Diagramm?', bereiche: false, braucht: 'klima', schluessel: (v) => v.klimaorte.map((o) => o.id),
  baue: (v, key, s, r) => {
    const o = v.klimaorte.find((x) => x.id === key), k = v.klima.get(key); if (!o || !k) return null; const b = koeppen(k.t, k.p), zone = v.klimazonen.find((z) => z.code === b.code)!, warm = k.t.indexOf(Math.max(...k.t)), nass = k.p.indexOf(Math.max(...k.p)), spanne = Math.max(...k.t) - Math.min(...k.t);
    const erklaerung = `${o.name}, ${o.land}: ${spanne < 5 ? 'Die Temperatur ändert sich im Jahr kaum, das spricht für die Tropen oder ein Klima nahe am Äquator.' : `Am wärmsten ist es im ${MONATE[warm]}, ${warm >= 10 || warm <= 2 ? 'der Ort liegt also auf der Südhalbkugel' : 'der Ort liegt also auf der Nordhalbkugel'}.`} Am nassesten ist es im ${MONATE[nass]}, im Jahr fallen rund ${ganz(Math.round(b.jahr / 10) * 10)}${NBSP}mm. Klimazone: ${zone.name} (${zone.code}).`;
    const kern = { id: `klimadiagramme.${key}`, stufe: s, bild: { art: 'klima' as const, klima: k }, erklaerung, mehr: { text: 'Diesen Ort im Klima-Explorer ansehen', pfad: `/klima?a=${o.ort[0]},${o.ort[1]},${encodeURIComponent(o.name)}` } };
    if (s === 4) { const falsch = mische([...new Map(v.klimaorte.flatMap((x) => { const y = v.klima.get(x.id), c = y && koeppen(y.t, y.p); const z = c && v.klimazonen.find((q) => q.code === c.code); return z && z.code !== zone.code ? [[z.code, z] as const] : []; })).values()], r).slice(0, 3); return { ...kern, art: 'wahl', frage: 'Welche Klimazone nach Köppen und Geiger zeigt dieses Diagramm?', antworten: mische<Antwort>([{ text: `${zone.code}: ${zone.name}`, richtig: true, warum: b.gruende.join(' ') }, ...falsch.map((z) => ({ text: `${z.code}: ${z.name}`, warum: z.kurz }))], r) }; }
    const da = mische(v.klimaorte.filter((x) => x.id !== key && v.klima.has(x.id)), r), falsch: Klimaort[] = []; for (const x of da) if (falsch.length < 3 && deutlich(k, v.klima.get(x.id)!)) falsch.push(x); if (falsch.length < 3) return null;
    return { ...kern, art: 'wahl', frage: 'Zu welchem Ort gehört dieses Klimadiagramm?', antworten: mische<Antwort>([{ text: `${o.name}, ${o.land}`, richtig: true }, ...falsch.map((x) => { const y = v.klima.get(x.id)!, w = y.t.indexOf(Math.max(...y.t)); return { text: `${x.name}, ${x.land}`, warum: `Dort liegt das Jahresmittel bei ${ganz(Math.round(y.t.reduce((p, q) => p + q) / 12))}${NBSP}°C, im Jahr fallen rund ${ganz(Math.round(y.p.reduce((p, q) => p + q) / 10) * 10)}${NBSP}mm, am wärmsten ist es im ${MONATE[w]}.` }; })], r) };
  },
};
export const QUIZ: Quiz[] = [laenderquiz, hauptstaedte, flaggen, umrisse, nachbarn, staedte, gelaendequiz, kontinente, koordinatenquiz, klimadiagramme, vergleich];
/** Das Gebiet, für das ein Quiz gestellt wird. Passt der Wunsch nicht, gilt die ganze Welt. */
export const gebietFuer = (q: Quiz | undefined, wunsch: string): Bereich => { const da = gebieteVon(q); return da.includes(wunsch as Bereich) ? (wunsch as Bereich) : wunsch === 'deutschland' && da.includes('europa') ? 'europa' : 'welt'; };
/** Gebiete, die sich für ein Quiz wählen lassen */
export const gebieteVon = (q: Quiz | undefined): Bereich[] => (q?.bereiche ? (Object.keys(BEREICHE) as Bereich[]).filter((b) => !q.ohne?.includes(b) && (b !== 'deutschland' || q.deutschland)) : ['welt']);
export const quizVon = (id: string) => QUIZ.find((q) => q.id === id);

/** Link zum Thema einer geschriebenen Aufgabe */
export const verweisVon = (s: Aufgabensatz, thema: string | undefined, module: { pfad: string; titel: string; themen: { id: string; titel: string }[] }[]): Aufgabe['mehr'] => { const m = module.find((x) => x.pfad === s.modul), t = m?.themen.find((x) => x.id === thema); return t ? { text: `Zum Thema: ${t.titel}`, pfad: `${m!.pfad}#${t.id}` } : m ? { text: `Zum Modul: ${m.titel}`, pfad: m.pfad } : undefined; };
type Module = Parameters<typeof verweisVon>[2];
/** Baut eine Aufgabe aus ihrer Kennung wieder auf. Null, wenn es sie nicht mehr gibt. */
export function ausKennung(id: string, v: Vorrat, saetze: Aufgabensatz[], module: Module, s: Bildung, r: () => number, b: Bereich = 'welt'): Aufgabe | null {
  const i = id.indexOf('.'), q = quizVon(id.slice(0, i)), key = id.slice(i + 1); if (q) return q.baue(v, key, s, r, b);
  const satz = saetze.find((x) => x.id === id.slice(0, i)), t = satz?.aufgaben.find((x) => x.id === key); return satz && t ? stelle(t, satz.id, verweisVon(satz, t.thema, module), r) : null;
}
/** Reihenfolge der Stufen: die gewählte, dann leichtere, dann schwerere */
const weite = (stufe: number, s: Bildung) => (stufe <= s ? s - stufe : 4 + stufe - s);
/** Geschriebene Aufgaben: die gewählte Stufe zuerst, dann leichtere, dann solche der nächsten Stufe. Zu einem einzelnen Thema gibt es wenige, dort kommen alle. */
export const kennungen = (satz: Aufgabensatz, s: Bildung, thema?: string) => satz.aufgaben.filter((a) => (thema ? a.thema === thema : a.stufe <= s + 1)).map((a) => ({ id: `${satz.id}.${a.id}`, weit: weite(a.stufe, s) }));
/** Trifft ein Klick das gesuchte Land? Sehr kleine Länder zählen auch bei einem Klick daneben. */
export const trifftLand = (l: Land, id: string | null, p: Punkt) => id === l.id || (km2(l) < 3000 && entfernung(l.punkt, p) < 200_000);
export const klein = (l: Land) => km2(l) < 3000;

export const RUNDE = 10;
export interface Rundenwunsch { bereich: Bereich; stufe: Bildung; thema?: string; /** nur diese geschriebenen Aufgaben, etwa zu einem Themenfeld des Lehrplans */ nur?: Set<string>; kartei: Record<string, Kartei>; tag: number }
/** Stellt eine Runde zusammen. `id` ist ein Quiz, ein Aufgabensatz, `alle` oder `wiederholen`. Mit `nur` zählt allein diese Auswahl. */
export function baueRunde(id: string, v: Vorrat, saetze: Aufgabensatz[], module: Module, w: Rundenwunsch, r: () => number): Aufgabe[] {
  const { bereich, stufe, kartei, tag } = w, baue = (ids: string[], n: number) => { const aus: Aufgabe[] = []; for (const x of ids) { if (aus.length >= n) break; const a = ausKennung(x, v, saetze, module, stufe, r, bereich); if (a) aus.push(a); } return aus; };
  const q = quizVon(id), satz = saetze.find((s) => s.id === id), ordne = (k: ReturnType<typeof kennungen>) => { const faellig = new Set(reihe(k.map((x) => x.id), kartei, tag, r).filter((x) => !kartei[x] || kartei[x][1] <= tag)); return mische(k, r).sort((a, b) => Number(!faellig.has(a.id)) - Number(!faellig.has(b.id)) || a.weit - b.weit).map((x) => x.id); }, geschrieben = (s: Aufgabensatz) => ordne(kennungen(s, stufe, w.thema));
  if (w.nur) return baue(ordne(saetze.flatMap((s) => s.aufgaben.map((a) => ({ id: `${s.id}.${a.id}`, weit: weite(a.stufe, stufe) }))).filter((x) => w.nur!.has(x.id))), RUNDE);
  if (q) return baue(reihe(q.schluessel(v, bereich, stufe).map((k) => `${q.id}.${k}`), kartei, tag, r), RUNDE);
  if (satz) return baue(geschrieben(satz), RUNDE);
  if (id === 'wiederholen') return baue(faellige(kartei, tag), RUNDE);
  if (id !== 'alle') return [];
  const texte = mische(saetze, r).slice(0, 6).flatMap((s) => baue(geschrieben(s), 1)), rest = mische(QUIZ.filter((x) => !x.braucht || (x.braucht === 'klima' ? v.klima.size : v.gelaende.length)), r).slice(0, RUNDE - texte.length).flatMap((x) => baue(mische(x.schluessel(v, 'welt', stufe), r).map((k) => `${x.id}.${k}`), 1)); return mische([...texte, ...rest], r);
}
