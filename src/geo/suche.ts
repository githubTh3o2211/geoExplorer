import type { Kontinent } from '../content/schema';
import { ART, KONTINENTNAME, type Land } from '../content/laender';
import { ganz, grob, suchform } from './format';
import { koordinaten, liesKoordinaten, type Punkt } from './geodaesie';

export type Ort = [name: string, lon: number, lat: number, einwohner: number, rang: number, staat: string, art: 0 | 1 | 2];
export type Gipfel = [name: string, lon: number, lat: number, m: number, zoom: number];
export interface Treffer { url: string; titel: string; art: string; info: string; /** nur bei Orten */ punkt?: Punkt; /** nur bei Gebieten in Deutschland */ id?: string }
/** Länder, Kreise und Gemeinden in Deutschland, dazu Ortsteile im Saarland */
export interface Heimatverzeichnis { gebiete: [id: string, name: string, art: string, einwohner: number][]; ortsteile: [name: string, lon: number, lat: number, gemeinde: string][] }
export const heimatZiel = (id: string) => (id.length === 8 && id.startsWith('10') ? `/saarland?gebiet=${id}` : `/deutschland?gebiet=${id}`);
interface Eintrag extends Treffer { form: string; gewicht: number; /** Name selbst, kein Fachbegriff oder Kürzel */ haupt: boolean }

export const kartenZiel = (lon: number, lat: number, zoom: number, name: string) => `/karte?ort=${lon.toFixed(4)},${lat.toFixed(4)},${zoom}&name=${encodeURIComponent(name)}`;

/** Baut den Suchindex. Das Gewicht ordnet gleich gute Treffer: Kontinente und Staaten vor großen, diese vor kleinen Orten. */
export function sucheAus(laender: Land[], kontinente: Kontinent[], orte: Ort[], gipfel: Gipfel[], module: { pfad: string; titel: string; themen: { id: string; titel: string; einfach: string; begriffe?: string[] }[] }[] = [], simulationen: { id: string; titel: string; satz: string }[] = [], heimat: Heimatverzeichnis = { gebiete: [], ortsteile: [] }) {
  const name = new Map(laender.map((l) => [l.id, l.name])), e: Eintrag[] = [];
  const nimm = (t: Treffer, gewicht: number, auch: string[] = []) => { for (const n of [t.titel, ...auch]) e.push({ ...t, form: suchform(n), gewicht, haupt: n === t.titel }); };
  for (const k of kontinente) nimm({ url: `/kontinent/${k.id}`, titel: k.name, art: 'Kontinent', info: k.satz }, 60);
  for (const s of simulationen) nimm({ url: `/simulation/${s.id}`, titel: s.titel, art: 'Simulation', info: s.satz }, 41);
  for (const m of module) for (const t of m.themen) nimm({ url: `${m.pfad}#${t.id}`, titel: t.titel, art: `Thema, ${m.titel}`, info: t.einfach.split('. ')[0].replace(/\.?$/, '.') }, 40, t.begriffe);
  for (const l of laender) nimm({ url: `/land/${l.id}`, titel: l.name, art: l.art === 'gebiet' ? 'Gebiet' : 'Staat', info: [l.art === 'gebiet' ? ART.gebiet : KONTINENTNAME[l.kontinent], l.hauptstadt[0] && `Hauptstadt ${l.hauptstadt.map((h) => h.name).join(', ')}`].filter(Boolean).join('. ') }, l.art === 'gebiet' ? 40 : 50, [l.id]);
  for (const o of orte) nimm({ url: kartenZiel(o[1], o[2], 6, o[0]), punkt: [o[1], o[2]], titel: o[0], art: o[6] === 1 ? 'Hauptstadt' : 'Ort', info: [name.get(o[5]), o[3] > 0 && `rund ${grob(o[3])} Einwohner im Ballungsraum`].filter(Boolean).join(', ') }, (o[6] === 1 ? 20 : 0) + Math.log10(Math.max(1, o[3])));
  for (const g of gipfel) nimm({ url: kartenZiel(g[1], g[2], 7, g[0]), punkt: [g[1], g[2]], titel: g[0], art: 'Berg', info: `${ganz(g[3])} m` }, 5 + g[3] / 2000);
  const gebiet = new Map(heimat.gebiete.map((g) => [g[0], g[1]]));
  for (const [id, n, art, ew] of heimat.gebiete) nimm({ url: heimatZiel(id), id, titel: n, art: id.length === 2 ? 'Bundesland' : art, info: [id.length > 2 && gebiet.get(id.slice(0, 2)), ew > 0 && `${ganz(ew)} Einwohner`].filter(Boolean).join(', ') }, (id.length === 2 ? 30 : 0) + Math.log10(Math.max(1, ew)) - 1);
  for (const [n, lon, lat, gemeinde] of heimat.ortsteile) if (gebiet.get(gemeinde) !== n) nimm({ url: `/saarland?ort=${lon},${lat},13&name=${encodeURIComponent(n)}&gebiet=${gemeinde}`, titel: n, art: 'Ortsteil', info: `Gemeinde ${gebiet.get(gemeinde)}, Saarland` }, 0);
  return (text: string, max = 8, nurOrte = false): Treffer[] => {
    const q = suchform(text), punkt = liesKoordinaten(text), aus: Treffer[] = [];
    // Ein reines Gebietsverzeichnis kann mit Koordinaten nichts anfangen.
    if (punkt && laender.length) aus.push({ punkt, url: kartenZiel(punkt[0], punkt[1], 6, ''), titel: koordinaten(punkt), art: 'Koordinaten', info: 'Auf der Karte zeigen' });
    if (q.length < 2) return aus;
    const gefunden = e.flatMap((x) => { const p = x.form === q ? (x.haupt ? 400 : 300) : x.form.startsWith(q) ? 200 : x.form.includes(` ${q}`) ? 100 : q.length > 2 && x.form.includes(q) && x.form !== q ? 50 : 0; return p ? [{ x, p: p + x.gewicht }] : []; }).sort((a, b) => b.p - a.p);
    const schon = new Set<string>();
    for (const { x } of gefunden) { if (aus.length >= max) break; if (schon.has(x.url) || (nurOrte && !x.punkt)) continue; schon.add(x.url); aus.push({ url: x.url, titel: x.titel, art: x.art, info: x.info, ...(x.punkt && { punkt: x.punkt }), ...(x.id && { id: x.id }) }); }
    return aus;
  };
}
