import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { NBSP, ganz, zahl } from '../geo/format';
import { einmal, ladeJson } from '../geo/raster';
import type { Klasse } from '../klima/farben';

export const EBENEN = { laender: 'Länder', kreise: 'Kreise', gemeinden: 'Gemeinden' } as const;
export type Gebietsebene = keyof typeof EBENEN;
type Zeile = [name: string, art: string, einwohner: number, km2: number, ...werte: (number | null)[]];
interface Werte { felder: string[]; stand: { bilanz: number[]; wanderung: number[]; bip: number; arbeit: number }; bund: Record<string, Zeile>; laender: Record<string, Zeile>; kreise: Record<string, Zeile>; gemeinden: Record<string, Zeile> }
export interface Gebiet { id: string; ebene: Gebietsebene | 'bund'; name: string; /** steht in Listen und unterscheidet Stadt und Umland */ langname: string; art: string; einwohner: number; km2: number; werte: Record<Feld, number | null> }

const eins = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−'), kl = (g: number[], f: string[]): Klasse[] => f.map((farbe, i) => ({ farbe, bis: g[i] ?? Infinity }));
const MENGE = ['#33474d', '#3d6672', '#3f8b8f', '#6fb28a', '#c8cf6a', '#f6c04a', '#fff3c4'], ZWEI = ['#a8431f', '#d97a45', '#ecc09c', '#8f9b98', '#a4c9e4', '#4f97d4', '#1f5da6'];
const reich = (...g: number[]) => kl(g, MENGE);
export interface Feldinfo { name: string; einheit: string; klassen: Klasse[]; zeige: (v: number) => string; quelle: string; hinweis: string; /** gibt es nur für Länder und Kreise */ grob?: true }
const ZENSUS = 'zensus2022';
/** Kennwerte der Karte. Die Klassengrenzen gelten auf allen Ebenen, damit Farben vergleichbar bleiben. */
export const FELDER = {
  dichte: { name: 'Bevölkerungsdichte', einheit: 'Einwohner je km²', klassen: reich(50, 100, 200, 500, 1000, 2000), zeige: ganz, quelle: 'bkg-vg250', hinweis: 'Einwohnerzahl des Statistischen Bundesamtes geteilt durch die Katasterfläche.' },
  alt: { name: 'Ältere Menschen', einheit: '% ab 67 Jahre', klassen: reich(16, 18, 20, 22, 24, 26), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022.' },
  jung: { name: 'Kinder und Jugendliche', einheit: '% bis 18 Jahre', klassen: reich(14, 15.5, 17, 18, 19, 21), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022.' },
  natur: { name: 'Geburten minus Sterbefälle', einheit: 'je 1000 Einwohner im Jahr', klassen: kl([-9, -6, -3, -0.5, 0.5, 2], ZWEI), zeige: eins, quelle: 'eurostat-kreise', hinweis: 'Mittel der Jahre 2020 bis 2024. Fast überall sterben mehr Menschen, als geboren werden.', grob: true },
  wanderung: { name: 'Zuzüge minus Fortzüge', einheit: 'je 1000 Einwohner im Jahr', klassen: kl([-3, -1, -0.2, 0.2, 4, 8], ZWEI), zeige: eins, quelle: 'eurostat-kreise', hinweis: 'Mittel der Jahre 2020, 2021, 2023 und 2024. Das Jahr 2022 fehlt, weil Eurostat dort auch die Korrektur durch den Zensus mitzählt. Kreise mit einer Erstaufnahme für Geflüchtete zeigen auffällige Werte.', grob: true },
  ausland: { name: 'Ausländische Staatsangehörigkeit', einheit: '% der Bevölkerung', klassen: reich(3, 6, 9, 12, 16, 22), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022. Wer auch die deutsche Staatsangehörigkeit hat, zählt hier als deutsch.' },
  abitur: { name: 'Abitur oder Fachhochschulreife', einheit: '% der Personen ab 15 Jahren', klassen: reich(20, 25, 30, 35, 42, 50), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022, hochgerechnet aus einer Stichprobe. Für Gemeinden unter 10.000 Einwohnern fehlt der Wert meist.' },
  bip: { name: 'Wirtschaftsleistung', einheit: 'Euro je Einwohner', klassen: reich(28000, 35000, 42000, 50000, 65000, 90000), zeige: ganz, quelle: 'eurostat-kreise', hinweis: 'Bruttoinlandsprodukt 2023, gezählt am Arbeitsort und geteilt durch die Einwohner am Wohnort. Städte mit vielen Einpendelnden erreichen deshalb sehr hohe Werte.', grob: true },
  industrie: { name: 'Arbeit in der Industrie', einheit: '% der Erwerbstätigen', klassen: reich(10, 15, 20, 25, 30, 38), zeige: eins, quelle: 'eurostat-kreise', hinweis: 'Erwerbstätige 2023 am Arbeitsort. Verarbeitendes Gewerbe, Bergbau, Energie und Wasser, ohne Bau.', grob: true },
  miete: { name: 'Miete', einheit: 'Euro je m², kalt', klassen: reich(5, 6, 7, 8, 9, 11), zeige: (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), quelle: ZENSUS, hinweis: 'Durchschnittliche Nettokaltmiete aller vermieteten Wohnungen am 15. Mai 2022, auch lange bestehender Verträge. Neue Verträge sind oft teurer.' },
  eigentum: { name: 'Wohnen im Eigentum', einheit: '% der Wohnungen', klassen: reich(25, 40, 50, 60, 70, 80), zeige: eins, quelle: ZENSUS, hinweis: 'Anteil der von den Eigentümern selbst bewohnten Wohnungen, Zensus am 15. Mai 2022.' },
  leer: { name: 'Leer stehende Wohnungen', einheit: '% der Wohnungen', klassen: reich(2, 3, 4, 6, 8, 12), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022.' },
  oel: { name: 'Heizen mit Öl', einheit: '% der Wohnungen', klassen: reich(5, 12, 20, 30, 45, 60), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022.' },
  fernwaerme: { name: 'Heizen mit Fernwärme', einheit: '% der Wohnungen', klassen: reich(1, 3, 8, 15, 30, 50), zeige: eins, quelle: ZENSUS, hinweis: 'Zensus am 15. Mai 2022.' },
  temperatur: { name: 'Temperatur', einheit: '°C im Jahresmittel', klassen: reich(7, 8, 8.7, 9.3, 9.9, 10.5), zeige: eins, quelle: 'dwd-raster', hinweis: 'Mittel der Jahre 1991 bis 2020 über die ganze Fläche des Gebiets.' },
  regen: { name: 'Niederschlag', einheit: 'mm im Jahr', klassen: reich(550, 650, 750, 850, 1000, 1300), zeige: ganz, quelle: 'dwd-raster', hinweis: 'Mittel der Jahre 1991 bis 2020 über die ganze Fläche des Gebiets.' },
  hoehe: { name: 'Mittlere Höhe', einheit: 'm über dem Meeresspiegel', klassen: reich(20, 75, 200, 350, 500, 750), zeige: ganz, quelle: 'bkg-dgm200', hinweis: 'Mittel des Höhenmodells über die ganze Fläche des Gebiets.' },
  wald: { name: 'Wald', einheit: '% der Fläche', klassen: reich(5, 15, 25, 35, 45, 60), zeige: ganz, quelle: 'bkg-dlm250', hinweis: 'Berechnet aus dem Landschaftsmodell 1 : 250.000. Kleine Waldstücke fehlen dort, in amtlichen Statistiken weicht der Anteil um einige Prozentpunkte ab.' },
} satisfies Record<string, Feldinfo>;
export type Feld = keyof typeof FELDER;
export const FELDINFO: Record<Feld, Feldinfo> = FELDER, FELDNAMEN = Object.keys(FELDER) as Feld[];
export const mitEinheit = (f: Feld, v: number) => `${FELDINFO[f].zeige(v)}${NBSP}${FELDINFO[f].einheit}`;

/** „Neunkirchen“ heißt eine Stadt und ein Landkreis. Listen brauchen beide auseinander. */
const langname = (name: string, art: string, ebene: string) => (ebene !== 'kreise' || art === 'Kreisfreie Stadt' || art === 'Stadtkreis' ? name : /kreis$|^(Region|Regionalverband|Städteregion) /i.test(name) ? name : `${art === 'Kreis' ? 'Kreis' : art === 'Landkreis' ? 'Landkreis' : art} ${name}`);
export interface Heimatwerte { stand: Werte['stand']; alle: Map<string, Gebiet>; ebenen: Record<Gebietsebene, Gebiet[]>; bund: Gebiet }
export const ladeWerte = () => einmal('heimat-werte', async (): Promise<Heimatwerte> => {
  const w = await ladeJson<Werte>('deutschland/werte.json'), alle = new Map<string, Gebiet>();
  const baue = (ebene: Gebiet['ebene']) => Object.entries(w[ebene]).map(([id, [name, art, einwohner, km2, ...werte]]): Gebiet => {
    const g: Gebiet = { id, ebene, name, langname: langname(name, art, ebene), art, einwohner, km2, werte: { dichte: einwohner ? einwohner / km2 : null, ...Object.fromEntries(w.felder.map((f, i) => [f, werte[i]])) } as Gebiet['werte'] }; alle.set(id, g); return g;
  });
  const [bund] = baue('bund'); return { stand: w.stand, alle, bund, ebenen: { laender: baue('laender'), kreise: baue('kreise'), gemeinden: baue('gemeinden') } };
});
export const uebergeordnet = (w: Heimatwerte, g: Gebiet) => (g.id.length === 8 ? [w.alle.get(g.id.slice(0, 5)), w.alle.get(g.id.slice(0, 2))] : g.id.length === 5 ? [w.alle.get(g.id.slice(0, 2))] : []).filter((x) => x !== undefined && x.name !== g.name) as Gebiet[];
/** Platz in der Reihenfolge vom größten zum kleinsten Wert, bei Gleichstand der bessere Platz */
export function platz(liste: Gebiet[], f: Feld, v: number): { platz: number; von: number } { const da = liste.filter((g) => g.werte[f] !== null); return { platz: 1 + da.filter((g) => g.werte[f]! > v).length, von: da.length }; }
export const rangliste = (liste: Gebiet[], f: Feld) => liste.filter((g) => g.werte[f] !== null).sort((a, b) => b.werte[f]! - a.werte[f]! || a.name.localeCompare(b.name, 'de'));

export type Paare = [number, number][];
export const BEREICHE = [['A', 'Land- und Forstwirtschaft'], ['B-E', 'Industrie, Bergbau, Energie'], ['F', 'Bau'], ['G-J', 'Handel, Verkehr, Gastgewerbe, Information'], ['K-N', 'Finanzen, Immobilien, Dienste für Unternehmen'], ['O-U', 'Verwaltung, Bildung, Gesundheit, Sonstiges']] as const;
export type Bereichsschluessel = (typeof BEREICHE)[number][0];
export const ladeReihen = () => ladeJson<Record<string, { ew: Paare; bip: Paare; arbeit: Record<Bereichsschluessel, Paare> }>>('deutschland/reihen.json');

export interface Name { id: string; name: string }
type Flaechen = Topology<Record<string, GeometryCollection<Name>>>;
export const ladeFlaechen = () => ladeJson<Flaechen>('deutschland/flaechen.json'), ladeGemeinden = () => ladeJson<Flaechen>('deutschland/gemeinden.json'), ladeSaarland = () => ladeJson<Topology<Record<string, GeometryCollection<Record<string, string | number>>>>>('deutschland/saarland.json');
export const alsFlaechen = (t: Flaechen, name: string) => feature(t, t.objects[name]) as FeatureCollection<Polygon | MultiPolygon, Name>;
export type Ortszeile = [name: string, lon: number, lat: number, einwohner: number, gemeinde: string];
export const ladeOrte = () => ladeJson<Ortszeile[]>('deutschland/orte.json');
export type Landschaft = [name: string, lon: number, lat: number, art: string, km2: number, m: number | null];
export const ladeLandschaften = () => ladeJson<Landschaft[]>('deutschland/landschaften.json');
export type Ortsteil = [name: string, lon: number, lat: number, gemeinde: string, ortsteil: 0 | 1, m: number | null];
export const PUNKTARTEN = { berg: ['Berge', '#ffffff'], bahnhof: ['Bahnhöfe', '#7a5cf0'], burg: ['Burgen, Schlösser, Klöster', '#e8a7c8'], freizeit: ['Museen, Parks, Denkmäler, Türme', '#7fd6e6'], bergbau: ['Bergbau und Halden', '#c9a27a'], industrie: ['Industrie und Energie', '#f08a5d'], wasser: ['Talsperren, Wehre, Quellen', '#8ab8ff'], verkehr: ['Häfen und Flughafen', '#ffd166'] } as const;
export type Punktart = keyof typeof PUNKTARTEN;
export type Punktzeile = [name: string, lon: number, lat: number, art: Punktart, m: number | null];
export const ladeNamen = () => ladeJson<{ ortsteile: Ortsteil[]; punkte: Punktzeile[] }>('deutschland/saarland-namen.json');
export const flaechenText = (km2: number) => `${zahl(km2)}${NBSP}km²`;
