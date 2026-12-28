import type { FeatureCollection, MultiPolygon, Polygon, Feature } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { Land } from '../content/laender';
import type { Organisation, Politikthema } from '../content/schema';
import { einmal, ladeJson } from '../geo/raster';

export type Politikfeld = NonNullable<Politikthema['zeige']>['feld'];
/** Jahre, für die eine Karte Daten hat */
export const GRENZEN_AB = 1886, GRENZEN_BIS = 2019, HEUTE = 2026;

// --- Mitgliedschaften
export type Lage = 'mitglied' | 'neu' | 'ehemals';
/** Stand am Ende des Jahres: für jedes Land, das je dabei war, seine Lage und das Jahr des letzten Beitritts oder Austritts */
export function mitglieder(o: Organisation, laender: Pick<Land, 'id' | 'unSeit'>[], jahr: number): Map<string, { lage: Lage; seit: number }> {
  const aus = new Map<string, { lage: Lage; seit: number }>(), rein: [number, string][] = o.ausLaendern ? laender.flatMap((l): [number, string][] => (l.unSeit ? [[l.unSeit, l.id]] : [])) : je(o.mitglieder);
  const wechsel = [...rein.map(([j, id]) => ({ j, id, raus: 0 })), ...je(o.ausgetreten).map(([j, id]) => ({ j, id, raus: 1 }))].filter((w) => w.j <= jahr).sort((a, b) => a.j - b.j || a.raus - b.raus);
  for (const { j, id, raus } of wechsel) aus.set(id, { lage: raus ? 'ehemals' : j === jahr && j > o.seit ? 'neu' : 'mitglied', seit: j });
  return aus;
}
const je = (l: Record<string, string[]> | undefined): [number, string][] => Object.entries(l ?? {}).flatMap(([j, ids]) => ids.map((id): [number, string] => [Number(j), id]));
export const anzahl = (m: ReturnType<typeof mitglieder>) => [...m.values()].filter((x) => x.lage !== 'ehemals').length;

// --- Staatsformen, zusammengefasst zu acht Gruppen
export const FORMEN = [
  { id: 'praesident', name: 'Präsidentielle Republik', farbe: '#2872ad', passt: /^(Präsidentielle Republik|Republik.*freier Assoziierung)/ },
  { id: 'halb', name: 'Semipräsidentielle Republik', farbe: '#59b9e5', passt: /^Semipräsidentielle/ },
  { id: 'parlament', name: 'Parlamentarische Republik', farbe: '#cfeafc', passt: /^Parlamentarische Republik/ },
  { id: 'verfassung', name: 'Monarchie mit Verfassung', farbe: '#fbcc59', passt: /^(Parlamentarische Monarchie|Konstitutionell|Parlamentarisches Fürstentum)/ },
  { id: 'absolut', name: 'Monarchie, in der der Monarch regiert', farbe: '#8c4202', passt: /^(Absolute|Bundesstaat aus Monarchien)/ },
  { id: 'partei', name: 'Einparteienstaat', farbe: '#c42370', passt: /^Einparteienstaat/ },
  { id: 'uebergang', name: 'Übergangs- oder Militärregierung', farbe: '#9262ff', passt: /^Übergangs/ },
  { id: 'andere', name: 'andere Form', farbe: '#64a94c', passt: /./ },
] as const;
export const formVon = (l: Pick<Land, 'staatsform'>) => (l.staatsform ? FORMEN.find((f) => f.passt.test(l.staatsform!))! : null);
export const istBundesstaat = (l: Pick<Land, 'staatsform'>) => /Bundesstaat/.test(l.staatsform ?? '');

// --- Grenzen seit 1886
export type Status = 'frei' | 'kolonie' | 'schutz' | 'mandat' | 'besetzt' | 'offen';
export const STATUS: Record<Status, { name: string; farbe: string }> = {
  frei: { name: 'unabhängiger Staat', farbe: '#2a626d' }, kolonie: { name: 'Kolonie oder abhängiges Gebiet', farbe: '#bd6313' }, schutz: { name: 'Protektorat', farbe: '#fbeb7c' }, mandat: { name: 'Mandats- oder Treuhandgebiet', farbe: '#8064f2' }, besetzt: { name: 'besetzt', farbe: '#ee74b3' }, offen: { name: 'Status unklar', farbe: '#aae0ec' },
};
export interface Phase { id: string; von: number; bis: number; art: Status; /** Gebietscode des herrschenden Staats, 0 ohne */ herr: number; unscharf: 0 | 1; km2: number }
export type Gebiet = Feature<Polygon | MultiPolygon, Phase>;
export interface Grenzdaten { namen: Record<string, [ab: number, name: string][]>; gebiete: Gebiet[] }
export const ladeGrenzen = () => einmal('grenzen-seit-1886', async (): Promise<Grenzdaten> => {
  const d = await ladeJson<{ namen: Grenzdaten['namen']; karte: Topology<{ gebiete: GeometryCollection<Phase> }> }>('politik/grenzen.json');
  return { namen: d.namen, gebiete: (feature(d.karte, d.karte.objects.gebiete) as FeatureCollection<Polygon | MultiPolygon, Phase>).features };
});
export const jahresende = (jahr: number) => jahr * 10000 + 1231;
type Phasen = { namen: Grenzdaten['namen']; gebiete: { properties: Phase }[] };
export const amJahresende = <T extends { properties: Phase }>(gebiete: T[], jahr: number) => gebiete.filter((g) => g.properties.von <= jahresende(jahr) && g.properties.bis >= jahresende(jahr));
export const nameAm = (namen: Grenzdaten['namen'], id: string | number, tag: number) => namen[id]?.filter(([ab]) => ab <= tag).at(-1)?.[1] ?? namen[id]?.[0][1] ?? 'unbekannt';
/** „Kolonie (Frankreich)“ */
export const statusText = (d: Phasen, p: Phase, tag: number) => `${STATUS[p.art].name}${p.herr ? ` (${nameAm(d.namen, p.herr, tag)})` : ''}`;

export interface Aenderung { id: string; name: string; art: 'neu' | 'weg' | 'status' | 'flaeche' | 'name'; text: string }
/** Kleinere Unterschiede entstehen schon durch das Nachzeichnen der Karten. */
const MIN_KM2 = 500;
/** Vergleicht den Stand am Ende des Vorjahres mit dem am Ende des Jahres. */
export function aenderungen(d: Phasen, jahr: number, km: (v: number) => string): Aenderung[] {
  if (jahr <= GRENZEN_AB) return [];
  const alt = new Map(amJahresende(d.gebiete, jahr - 1).map((g) => [g.properties.id, g.properties])), neu = new Map(amJahresende(d.gebiete, jahr).map((g) => [g.properties.id, g.properties])), a = jahresende(jahr - 1), b = jahresende(jahr), aus: Aenderung[] = [];
  for (const [id, n] of neu) {
    const v = alt.get(id), name = nameAm(d.namen, id, b); if (!v) { aus.push({ id, name, art: 'neu', text: `neu auf der Karte, ${statusText(d, n, b)}` }); continue; }
    const frueher = nameAm(d.namen, id, a);
    if (v.art !== n.art || v.herr !== n.herr) aus.push({ id, name, art: 'status', text: `jetzt ${statusText(d, n, b)}, vorher ${statusText(d, v, a)}` });
    if (Math.abs(n.km2 - v.km2) > MIN_KM2) aus.push({ id, name, art: 'flaeche', text: `${n.km2 > v.km2 ? 'größer' : 'kleiner'}: ${km(n.km2)} statt ${km(v.km2)} km²` });
    if (frueher !== name) aus.push({ id, name, art: 'name', text: `hieß vorher ${frueher}` });
  }
  for (const [id, v] of alt) if (!neu.has(id)) aus.push({ id, name: nameAm(d.namen, id, a), art: 'weg', text: `nicht mehr als eigenes Gebiet auf der Karte, vorher ${statusText(d, v, a)}` });
  const rang = { neu: 0, status: 1, weg: 2, flaeche: 3, name: 4 }; return aus.sort((x, y) => rang[x.art] - rang[y.art] || x.name.localeCompare(y.name, 'de'));
}
/** Zahl der unabhängigen Staaten und der abhängigen Gebiete am Ende jedes Jahres */
export function zaehle(d: Phasen): { jahr: number; frei: number; abhaengig: number }[] {
  return Array.from({ length: GRENZEN_BIS - GRENZEN_AB + 1 }, (_, i) => { const l = amJahresende(d.gebiete, GRENZEN_AB + i), frei = l.filter((g) => g.properties.art === 'frei').length; return { jahr: GRENZEN_AB + i, frei, abhaengig: l.length - frei }; });
}

// --- Meereszonen
export type Zonenart = 'eigen' | 'streit' | 'gemeinsam';
export const ZONEN: Record<Zonenart, { name: string; farbe: string }> = { eigen: { name: 'Zone eines Staates', farbe: '#2c7f98' }, streit: { name: 'überlappende Ansprüche', farbe: '#e0803a' }, gemeinsam: { name: 'gemeinsam verwaltet', farbe: '#a78be8' } };
export interface Zone { id: string; art: Zonenart; staaten: string[]; /** Gebiete, vor deren Küste die Zone liegt */ orte: string[]; km2: number }
export type Meereszone = Feature<Polygon | MultiPolygon, Zone>;
/** Große Zonen zuerst, damit kleine darüber liegen */
export const ladeMeer = () => einmal('meereszonen', async (): Promise<Meereszone[]> => { const t = await ladeJson<Topology<{ zonen: GeometryCollection<Zone> }>>('politik/meer.json'); return (feature(t, t.objects.zonen) as FeatureCollection<Polygon | MultiPolygon, Zone>).features; });
/** Fläche der unbestrittenen Zonen eines Staates in km², mit Überseegebieten */
export const meeresflaeche = (z: { properties: Zone }[], id: string) => z.reduce((s, { properties: p }) => s + (p.art === 'eigen' && p.staaten.includes(id) ? p.km2 : 0), 0);

// --- Antarktis
export type Anspruch = Feature<Polygon | MultiPolygon, { id: string; name: string }>;
export const ladeAntarktis = () => ladeJson<FeatureCollection<Polygon | MultiPolygon, Anspruch['properties']>>('politik/antarktis.json');
/** Farbe und Ort der Beschriftung. Die Namen stehen außen, weil sich drei Ansprüche überlappen. */
export const SEKTOREN: Record<string, { farbe: string; ort: [number, number] }> = {
  NOR: { farbe: '#5aa6d6', ort: [14, -54] }, AUS: { farbe: '#e6c65a', ort: [95, -52] }, FRA: { farbe: '#d9487d', ort: [139, -53] }, NZL: { farbe: '#5fbf8f', ort: [-172, -53] }, CHL: { farbe: '#e0803a', ort: [-88, -53] }, ARG: { farbe: '#a78be8', ort: [-62, -51] }, GBR: { farbe: '#f0f4f2', ort: [-20, -46] },
};
