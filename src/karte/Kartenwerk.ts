import { geoPath } from 'd3-geo';
import { ladeNetz, ladeOrte, type Netz, type Verkehrsort } from './verkehr';
import type { Feature, FeatureCollection, Geometry, LineString, MultiLineString, MultiPolygon, Polygon, Position } from 'geojson';
import { Map as Libre, ScaleControl, setWorkerUrl, type ExpressionSpecification, type FilterSpecification, type GeoJSONSource, type ImageSource, type LayerSpecification, type MapGeoJSONFeature } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import arbeiter from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { klimazonen, lebensraeume } from '../content';
import { TIEFENSTUFEN, VULKANSTUFEN, bebenGroesse, ladeBeben, ladePlatten, ladeVulkane } from '../geo/ebenen';
import type { Punkt } from '../geo/geodaesie';
import { eigenschaften, ladeJson, ladeKlima, normLon, type Raster } from '../geo/raster';
import { ladeStaatSucheFein, ladeStaatenFein, staatSuche } from '../geo/staaten';
import type { Gipfel, Ort } from '../geo/suche';
import { LAND, MEER } from '../globus/farben';
import type { Kartenansicht, Merkpunkt } from '../app/store';
import { messLinie, messObjekt, type Messung } from './ausfuhr';

setWorkerUrl(arbeiter);
export const STILE = { relief: 'Relief', politisch: 'Politisch', schlicht: 'Schlicht' } as const;
export type Stil = keyof typeof STILE;
export const EBENEN = [
  ['grenzen', 'Staatsgrenzen'], ['namen', 'Ländernamen'], ['orte', 'Städte'], ['regionen', 'Verwaltungsgrenzen'], ['gewaesser', 'Flüsse und Seen'], ['meere', 'Meere und Buchten'], ['eis', 'Gletscher und Eis'], ['landschaften', 'Gebirge und Landschaften'], ['gipfel', 'Gipfel'],
  ['strassen', 'Straßen'], ['bahnen', 'Bahnstrecken'], ['haefen', 'Häfen'], ['flughaefen', 'Flughäfen'],
  ['klima', 'Klimazonen'], ['lebensraeume', 'Lebensräume'], ['platten', 'Tektonische Platten'], ['beben', 'Starke Erdbeben seit 1950'], ['vulkane', 'Vulkane'], ['umstritten', 'Umstrittene Gebiete'], ['netz', 'Gradnetz'],
] as const;
export type Ebene = (typeof EBENEN)[number][0];
export const STANDARD: Ebene[] = ['grenzen', 'namen', 'orte', 'gewaesser', 'umstritten'];
export interface Fund { art: 'staat' | 'region' | 'ort' | 'gipfel' | 'beben' | 'vulkan' | 'umstritten' | 'platte' | 'lebensraum' | 'landschaft' | 'hafen' | 'flughafen'; eig: Record<string, string | number | null> }
export interface Flaechenwerte { klassen: { farbe: string; ids: string[] }[]; sonst: string }

const SCHRIFT = ['Karte Semibold'], LEER: FeatureCollection = { type: 'FeatureCollection', features: [] };
const punkt = (lon: number, lat: number, p: Record<string, unknown>): Feature => ({ type: 'Feature', properties: p, geometry: { type: 'Point', coordinates: [lon, lat] } });
const sammlung = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });
const reliefFarben = ['interpolate', ['linear'], ['elevation'], ...[...MEER].reverse().flatMap(([m, f]) => [m ? -m : -1, f]), ...LAND.flatMap(([m, f]) => [m || 1, f])] as unknown as ExpressionSpecification;
const POLITISCH = ['#b9b58a', '#9fb7a0', '#c4a58c', '#a3b3bd', '#c9bfa0', '#93a98a', '#b7a3a8'];
const abZoom = (extra = 0) => ['<=', ['get', 'zoom'], ['+', ['zoom'], extra]] as unknown as FilterSpecification;
const text = (feld = 'name') => ({ 'text-field': ['get', feld] as ExpressionSpecification, 'text-font': SCHRIFT, 'text-max-width': 8, 'text-padding': 3 });
const dunkel = { 'text-color': '#ffffff', 'text-halo-color': 'rgba(7,22,28,0.85)', 'text-halo-width': 1.4 };

/** Reihenfolge von unten nach oben. Neue Ebenen fügen sich an ihrem Platz ein, egal wann sie geladen werden. */
const ORDNUNG = ['grund', 'relief', 'staaten-farbe', 'klima', 'lebensraeume', 'schatten', 'eis', 'seen', 'fluesse', 'umstritten', 'umstritten-rand', 'platten-treffer', 'netz', 'regionen', 'strassen-neben', 'bahnen-neben', 'strassen', 'bahnen', 'grenzen', 'platten', 'wahl-flaeche', 'wahl', 'haefen', 'flughaefen', 'beben', 'vulkane', 'messen-flaeche', 'messen', 'messen-hell', 'messen-punkte', 'fluesse-namen', 'gipfel', 'orte-punkt', 'regionen-namen', 'landschaften', 'meere', 'orte', 'namen', 'gipfel-namen', 'punkte', 'punkte-namen'];

/** Verbindet MapLibre mit den Geodaten des Projekts. Schwere Ebenen kommen erst, wenn sie jemand einschaltet. */
export class Kartenwerk {
  readonly karte: Libre; readonly bereit: Promise<void>;
  private an = new Set<Ebene>(); private da = new Map<string, Promise<unknown>>(); private stil: Stil = 'relief'; private werte: Flaechenwerte | null = null; private zu = false; private land: string | null = null; private klimaStand = ''; private klimaUrl = '';

  constructor(private o: { behaelter: HTMLElement; ansicht: Pick<Kartenansicht, 'lon' | 'lat' | 'zoom'>; ruhig: boolean; onFehler: (was: string) => void }) {
    this.karte = new Libre({
      container: o.behaelter, center: [o.ansicht.lon, o.ansicht.lat], zoom: o.ansicht.zoom, minZoom: 0.6, maxZoom: 10, maxPitch: 75, attributionControl: false, fadeDuration: o.ruhig ? 0 : 200, renderWorldCopies: true, canvasContextAttributes: { antialias: true },
      locale: { 'Map.Title': 'Landkarte. Pfeiltasten verschieben, Plus und Minus zoomen, Eingabe wählt den Ort in der Mitte.', 'ScaleControl.Meters': 'm', 'ScaleControl.Kilometers': 'km' },
      style: {
        version: 8, projection: { type: 'mercator' },
        sources: { hoehe: { type: 'raster-dem', tiles: [`${location.origin}/geo/hoehe/{z}/{x}/{y}.png`], tileSize: 512, maxzoom: 5, encoding: 'terrarium' }, gelaende: { type: 'raster-dem', tiles: [`${location.origin}/geo/hoehe/{z}/{x}/{y}.png`], tileSize: 512, maxzoom: 5, encoding: 'terrarium' }, wahl: { type: 'geojson', data: LEER }, messen: { type: 'geojson', data: LEER }, punkte: { type: 'geojson', data: LEER } },
        layers: [
          { id: 'grund', type: 'background', paint: { 'background-color': '#17505f' } },
          { id: 'relief', type: 'color-relief', source: 'hoehe', paint: { 'color-relief-color': reliefFarben } },
          { id: 'schatten', type: 'hillshade', source: 'hoehe', paint: { 'hillshade-exaggeration': 0.42, 'hillshade-shadow-color': '#07161c', 'hillshade-highlight-color': '#fff7e2', 'hillshade-accent-color': '#07161c', 'hillshade-illumination-anchor': 'map' } },
          { id: 'wahl-flaeche', type: 'fill', source: 'wahl', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#f5b94a', 'fill-opacity': 0.16 } }, { id: 'wahl', type: 'line', source: 'wahl', paint: { 'line-color': '#f5b94a', 'line-width': 2.4 } },
          { id: 'messen-flaeche', type: 'fill', source: 'messen', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#8fd3e0', 'fill-opacity': 0.25 } }, { id: 'messen', type: 'line', source: 'messen', paint: { 'line-color': '#07161c', 'line-width': 5, 'line-opacity': 0.55 } }, { id: 'messen-hell', type: 'line', source: 'messen', paint: { 'line-color': '#8fd3e0', 'line-width': 2.6 } }, { id: 'messen-punkte', type: 'circle', source: 'messen', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#8fd3e0', 'circle-stroke-color': '#07161c', 'circle-stroke-width': 2 } },
          { id: 'punkte', type: 'circle', source: 'punkte', paint: { 'circle-radius': 7, 'circle-color': '#f5b94a', 'circle-stroke-color': '#07161c', 'circle-stroke-width': 2.5 } },
          { id: 'punkte-namen', type: 'symbol', source: 'punkte', layout: { ...text(), 'text-size': 14, 'text-anchor': 'left', 'text-offset': [0.8, 0], 'text-optional': true }, paint: dunkel },
        ],
      },
    });
    this.karte.addControl(new ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');
    this.karte.on('error', (e) => { console.error(e.error); });
    this.bereit = this.quelle('staaten', async () => {
      const t = await ladeStaatenFein(); if (this.zu) return;
      this.karte.addSource('staaten', { type: 'geojson', data: feature(t, t.objects.staaten) as FeatureCollection, promoteId: 'id' }); this.karte.addSource('grenzen', { type: 'geojson', data: mesh(t, t.objects.staaten, (a, b) => a !== b) as MultiLineString });
      this.lege({ id: 'staaten-farbe', type: 'fill', source: 'staaten', layout: { visibility: 'none' }, paint: { 'fill-color': '#000', 'fill-antialias': true } });
      this.lege({ id: 'grenzen', type: 'line', source: 'grenzen', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#1a2529', 'line-opacity': 0.8, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.7, 5, 1.4, 9, 2.4] } });
      this.faerbe();
    }).then(() => {}, () => {});
  }
  private quelle(name: string, lade: () => Promise<void>) {
    let p = this.da.get(name);
    if (!p) { p = this.geladen().then(() => (this.zu ? undefined : lade())); this.da.set(name, p); p.catch((e: unknown) => { console.error(e); this.da.delete(name); if (!this.zu) this.o.onFehler(name); }); }
    return p;
  }
  private stilDa?: Promise<void>;
  private geladen() { return (this.stilDa ??= new Promise<void>((r) => { if (this.karte.isStyleLoaded()) r(); else this.karte.once('style.load', () => r()); })); }
  private lege(l: LayerSpecification) { const ab = ORDNUNG.indexOf(l.id), vor = ORDNUNG.slice(ab + 1).find((x) => this.karte.getLayer(x)); this.karte.addLayer(l, vor); }
  private topo<P extends object>(t: Topology<Record<string, GeometryCollection<P>>>, name: string) { return feature(t, t.objects[name]) as FeatureCollection; }

  private lader: Record<Ebene, () => Promise<void>> = {
    grenzen: async () => { await this.bereit; }, regionen: async () => {}, klima: async () => {},
    namen: async () => { const n = await ladeJson<[string, string, number, number, number][]>('karten/staaten-namen.json'); if (this.zu) return; this.karte.addSource('namen', { type: 'geojson', data: sammlung(n.map(([id, name, lon, lat, zoom]) => punkt(lon, lat, { id, name, zoom }))) }); this.lege({ id: 'namen', type: 'symbol', source: 'namen', filter: abZoom(0.7), layout: { ...text(), 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 12, 6, 19], 'symbol-sort-key': ['get', 'zoom'], 'text-letter-spacing': 0.03 }, paint: { ...dunkel, 'text-opacity': ['interpolate', ['linear'], ['zoom'], 6, 1, 7.5, 0] } }); },
    orte: async () => {
      const o = await ladeJson<Ort[]>('karten/orte.json'); if (this.zu) return; this.karte.addSource('orte', { type: 'geojson', data: sammlung(o.map(([name, lon, lat, einwohner, rang, staat, art]) => punkt(lon, lat, { name, einwohner, zoom: 2.2 + rang * 0.72 - (art === 1 ? 0.9 : 0), staat, art }))) });
      this.lege({ id: 'orte-punkt', type: 'circle', source: 'orte', filter: abZoom(), paint: { 'circle-radius': ['match', ['get', 'art'], 1, 4.2, 3], 'circle-color': ['match', ['get', 'art'], 1, '#f5b94a', '#ecf1ec'], 'circle-stroke-color': '#07161c', 'circle-stroke-width': 1.4 } });
      this.lege({ id: 'orte', type: 'symbol', source: 'orte', filter: abZoom(), layout: { ...text(), 'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11.5, 8, 15], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.6, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'zoom'] }, paint: dunkel });
    },
    gewaesser: async () => {
      const t = await this.gewaesser(); if (this.zu) return; this.karte.addSource('seen', { type: 'geojson', data: this.topo(t, 'seen') }); this.karte.addSource('fluesse', { type: 'geojson', data: this.topo(t, 'fluesse') });
      this.lege({ id: 'seen', type: 'fill', source: 'seen', filter: abZoom(0.8), paint: { 'fill-color': '#3a8b99' } }); this.lege({ id: 'fluesse', type: 'line', source: 'fluesse', filter: abZoom(0.6), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2c7c8c', 'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.7, 5, 1.3, 9, 2.6] } });
      this.lege({ id: 'fluesse-namen', type: 'symbol', source: 'fluesse', minzoom: 3.5, filter: abZoom(-0.8), layout: { ...text(), 'symbol-placement': 'line', 'text-size': 12.5, 'symbol-spacing': 420 }, paint: { ...dunkel, 'text-color': '#bfe6ee' } });
    },
    eis: async () => { const t = await this.gewaesser(); if (this.zu) return; this.karte.addSource('eis', { type: 'geojson', data: this.topo(t, 'eis') }); this.lege({ id: 'eis', type: 'fill', source: 'eis', filter: abZoom(1.5), paint: { 'fill-color': '#eef6f8', 'fill-opacity': 0.86 } }); },
    meere: async () => { const m = await ladeJson<[string, number, number, number, string][]>('karten/meere.json'); if (this.zu) return; this.karte.addSource('meere', { type: 'geojson', data: sammlung(m.map(([name, lon, lat, zoom]) => punkt(lon, lat, { name, zoom }))) }); this.lege({ id: 'meere', type: 'symbol', source: 'meere', filter: abZoom(0.4), layout: { ...text(), 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 12.5, 7, 16], 'symbol-sort-key': ['get', 'zoom'], 'text-letter-spacing': 0.06 }, paint: { ...dunkel, 'text-color': '#bfe6ee' } }); },
    landschaften: async () => { const t = await ladeJson<Topology<{ landschaften: GeometryCollection<{ name: string; art: string; zoom: number; punkt: [number, number] }> }>>('karten/landschaften.json'); if (this.zu) return; this.karte.addSource('landschaften', { type: 'geojson', data: sammlung(t.objects.landschaften.geometries.map((g) => { const { punkt: [lon, lat], ...rest } = eigenschaften<{ name: string; art: string; zoom: number; punkt: Punkt }>(g); return punkt(lon, lat, rest); })) }); this.lege({ id: 'landschaften', type: 'symbol', source: 'landschaften', filter: abZoom(0.5), layout: { ...text(), 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 12, 7, 16], 'symbol-sort-key': ['get', 'zoom'], 'text-letter-spacing': 0.08 }, paint: { ...dunkel, 'text-color': '#f3dfb4' } }); },
    gipfel: async () => { const g = await ladeJson<Gipfel[]>('karten/gipfel.json'); if (this.zu) return; this.karte.addSource('gipfel', { type: 'geojson', data: sammlung(g.map(([name, lon, lat, m, zoom]) => punkt(lon, lat, { name, m, zoom: zoom - 2, schild: `${name}\n${m} m` }))) }); this.lege({ id: 'gipfel', type: 'circle', source: 'gipfel', filter: abZoom(), paint: { 'circle-radius': 4, 'circle-color': '#ffffff', 'circle-stroke-color': '#7a4a35', 'circle-stroke-width': 2 } }); this.lege({ id: 'gipfel-namen', type: 'symbol', source: 'gipfel', filter: abZoom(), layout: { ...text('schild'), 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 0.6], 'symbol-sort-key': ['-', 0, ['get', 'm']] }, paint: dunkel }); },
    strassen: () => this.wege('strassen', '#ffb469', 1), bahnen: () => this.wege('bahnen', '#f3f1ff', 0.9),
    haefen: async () => { const l = await ladeOrte('haefen'); if (!this.zu) this.zeichen('haefen', l, '#5fd0e6'); }, flughaefen: async () => { const l = await ladeOrte('flughaefen'); if (!this.zu) this.zeichen('flughaefen', l, '#ffffff'); },
    lebensraeume: async () => { const t = await ladeJson<Topology<{ lebensraeume: GeometryCollection<{ biom: number }> }>>('karten/lebensraeume.json'); if (this.zu) return; this.karte.addSource('lebensraeume', { type: 'geojson', data: feature(t, t.objects.lebensraeume) as FeatureCollection }); this.lege({ id: 'lebensraeume', type: 'fill', source: 'lebensraeume', paint: { 'fill-color': ['match', ['get', 'biom'], ...lebensraeume.flatMap((l) => [l.nr, l.farbe]), '#3b4745'] as unknown as ExpressionSpecification, 'fill-opacity': 0.86, 'fill-antialias': false } }); },
    platten: async () => { const t = await ladePlatten(); if (this.zu) return; this.karte.addSource('platten', { type: 'geojson', data: feature(t, t.objects.platten) as FeatureCollection }); this.karte.addSource('platten-grenzen', { type: 'geojson', data: feature(t, t.objects.grenzen) as FeatureCollection }); this.lege({ id: 'platten-treffer', type: 'fill', source: 'platten', paint: { 'fill-opacity': 0 } }); this.lege({ id: 'platten', type: 'line', source: 'platten-grenzen', layout: { 'line-join': 'round' }, paint: { 'line-color': '#ff9a6b', 'line-width': 2.2 } }); },
    beben: async () => { const b = await ladeBeben(); if (this.zu) return; this.karte.addSource('beben', { type: 'geojson', data: sammlung(b.map(([lon, lat, mag, tiefe, tag, ort]) => punkt(lon, lat, { mag, tiefe, tag, ort, r: bebenGroesse(mag) / 2 }))) }); this.lege({ id: 'beben', type: 'circle', source: 'beben', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['get', 'r'], 6, ['*', 1.8, ['get', 'r']]], 'circle-color': ['step', ['get', 'tiefe'], TIEFENSTUFEN[0].farbe, 70.5, TIEFENSTUFEN[1].farbe, 300.5, TIEFENSTUFEN[2].farbe], 'circle-opacity': 0.8, 'circle-stroke-color': '#07161c', 'circle-stroke-width': 0.8 } }); },
    vulkane: async () => { const v = await ladeVulkane(); if (this.zu) return; this.karte.addSource('vulkane', { type: 'geojson', data: sammlung(v.map(([name, lon, lat, m, ausbruch, k]) => punkt(lon, lat, { name, m, ausbruch, k }))) }); this.lege({ id: 'vulkane', type: 'circle', source: 'vulkane', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3, 6, 6], 'circle-color': ['match', ['get', 'k'], 1, VULKANSTUFEN[0].farbe, 2, VULKANSTUFEN[1].farbe, VULKANSTUFEN[2].farbe], 'circle-stroke-color': '#07161c', 'circle-stroke-width': 1 } }); },
    umstritten: async () => {
      const t = await ladeJson<Topology<{ umstritten: GeometryCollection<{ name: string; text: string }> }>>('karten/umstritten.json'); if (this.zu) return; const n = 12, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((x + y) % n < 2) d.set([26, 37, 41, 200], (y * n + x) * 4);
      this.karte.addImage('schraffur', { width: n, height: n, data: d }, { pixelRatio: 1.5 }); this.karte.addSource('umstritten', { type: 'geojson', data: this.topo(t, 'umstritten') }); this.lege({ id: 'umstritten', type: 'fill', source: 'umstritten', paint: { 'fill-pattern': 'schraffur' } }); this.lege({ id: 'umstritten-rand', type: 'line', source: 'umstritten', paint: { 'line-color': '#1a2529', 'line-width': 1.2, 'line-dasharray': [3, 2] } });
    },
    netz: async () => { const l: Position[][] = []; for (let x = -180; x < 180; x += 15) l.push(Array.from({ length: 35 }, (_, i) => [x, -85 + i * 5])); for (let y = -75; y <= 75; y += 15) l.push(Array.from({ length: 73 }, (_, i) => [-180 + i * 5, y])); this.karte.addSource('netz', { type: 'geojson', data: { type: 'MultiLineString', coordinates: l } }); this.lege({ id: 'netz', type: 'line', source: 'netz', paint: { 'line-color': '#dfeeee', 'line-opacity': 0.35, 'line-width': 0.8 } }); },
  };
  /** Haupt- und Nebennetz. Das Nebennetz erscheint erst beim Heranzoomen. */
  private async wege(art: Netz, farbe: string, dicke: number) {
    const t = await ladeNetz(art); if (this.zu) return; this.karte.addSource(art, { type: 'geojson', data: feature(t, t.objects[art]) as FeatureCollection });
    for (const [id, rang, ab] of [[art, 0, 0], [`${art}-neben`, 1, 4]] as const) this.lege({ id, type: 'line', source: art, minzoom: ab, filter: ['==', ['get', 'rang'], rang], layout: { 'line-join': 'round' }, paint: { 'line-color': farbe, 'line-opacity': rang ? 0.75 : 1, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6 * dicke, 5, (rang ? 0.9 : 1.6) * dicke, 9, (rang ? 1.8 : 3) * dicke], ...(art === 'bahnen' && { 'line-dasharray': [3, 1.2] }) } });
  }
  private zeichen(id: 'haefen' | 'flughaefen', l: Verkehrsort[], farbe: string) {
    this.karte.addSource(id, { type: 'geojson', data: sammlung(l.map(([name, lon, lat, rang, kuerzel]) => punkt(lon, lat, { name, zoom: rang - 2.5, kuerzel: kuerzel ?? null }))) }); this.lege({ id, type: 'circle', source: id, filter: abZoom(), paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 3, 6, 5.5], 'circle-color': farbe, 'circle-stroke-color': '#07161c', 'circle-stroke-width': 1.4 } });
  }
  private gewaesser = () => ladeJson<Topology<Record<string, GeometryCollection<{ name?: string; zoom: number }>>>>('karten/gewaesser.json');
  private static TEILE: Record<Ebene, string[]> = { grenzen: ['grenzen'], namen: ['namen'], orte: ['orte-punkt', 'orte'], regionen: ['regionen', 'regionen-namen'], gewaesser: ['seen', 'fluesse', 'fluesse-namen'], meere: ['meere'], eis: ['eis'], landschaften: ['landschaften'], gipfel: ['gipfel', 'gipfel-namen'], strassen: ['strassen', 'strassen-neben'], bahnen: ['bahnen', 'bahnen-neben'], haefen: ['haefen'], flughaefen: ['flughaefen'], klima: ['klima'], lebensraeume: ['lebensraeume'], platten: ['platten', 'platten-treffer'], beben: ['beben'], vulkane: ['vulkane'], umstritten: ['umstritten', 'umstritten-rand'], netz: ['netz'] };

  /** Wahr, sobald alle gewählten Ebenen geladen und eingefügt sind */
  vollstaendig = false; private lauf = 0;
  /** Wartet, bis alle gewählten Ebenen da und gezeichnet sind. Vorher liefe eine Abfrage ins Leere. Nach 20 Sekunden geht es mit dem weiter, was da ist. */
  async ruhe() {
    await new Promise<void>((r) => { this.karte.once('render', () => r()); this.karte.triggerRepaint(); });
    await new Promise<void>((r) => {
      const fertig = () => { clearTimeout(t); this.karte.off('idle', pruefe); r(); }, pruefe = () => { if (this.zu || (this.vollstaendig && this.karte.loaded())) fertig(); }, t = setTimeout(fertig, 20_000);
      this.karte.on('idle', pruefe); pruefe();
    });
  }
  /** Schaltet genau diese Ebenen ein. Gibt zurück, wenn alle da sind. */
  async setzeEbenen(neu: Set<Ebene>) {
    this.an = new Set(neu); const lauf = ++this.lauf; this.vollstaendig = false;
    await Promise.allSettled([...neu].map((e) => this.quelle(`ebene-${e}`, this.lader[e]).then(() => this.sicht(e))));
    await this.bereit; if (this.zu) return; for (const [e] of EBENEN) this.sicht(e);
    if (lauf === this.lauf) { this.vollstaendig = true; this.karte.triggerRepaint(); }
  }
  private sicht(e: Ebene) { if (!this.zu) for (const l of Kartenwerk.TEILE[e]) if (this.karte.getLayer(l)) this.karte.setLayoutProperty(l, 'visibility', this.an.has(e) ? 'visible' : 'none'); }
  setzeStil(s: Stil) { this.stil = s; this.faerbe(); }
  setzeWerte(w: Flaechenwerte | null) { this.werte = w; this.faerbe(); }
  private faerbe() {
    void this.geladen().then(() => {
      if (this.zu) return; const k = this.karte, relief = this.stil === 'relief' && !this.werte;
      k.setLayoutProperty('relief', 'visibility', this.stil === 'schlicht' || this.werte ? 'none' : 'visible'); k.setPaintProperty('grund', 'background-color', relief || this.stil === 'politisch' ? '#17505f' : '#0f2b36'); k.setPaintProperty('schatten', 'hillshade-exaggeration', relief ? 0.42 : this.stil === 'schlicht' || this.werte ? 0.12 : 0.26);
      if (!k.getLayer('staaten-farbe')) return;
      k.setLayoutProperty('staaten-farbe', 'visibility', relief ? 'none' : 'visible');
      const farbe = this.werte ? ['match', ['get', 'id'], ...this.werte.klassen.filter((x) => x.ids.length).flatMap((x) => [x.ids, x.farbe]), this.werte.sonst] : this.stil === 'politisch' ? ['match', ['get', 'farbe'], ...POLITISCH.flatMap((f, i) => [i + 1, f]), '#aab3ae'] : '#2a444e';
      k.setPaintProperty('staaten-farbe', 'fill-color', farbe as ExpressionSpecification);
    });
  }
  /** Verwaltungsgrenzen gibt es je Staat als eigene Datei. Geladen werden nur die des gewählten. */
  async setzeRegionen(land: string | null) {
    if (land === this.land) return; this.land = land; await this.geladen(); if (this.zu) return;
    const d = land ? await ladeJson<Topology<{ gebiete: GeometryCollection<{ id: string; name: string; typ: string | null; km2: number }> }>>(`adm1/${land}.json`).then((t) => ({ f: feature(t, t.objects.gebiete) as FeatureCollection, l: mesh(t, t.objects.gebiete, (a, b) => a !== b) as Geometry }), () => null) : null;
    if (this.zu || land !== this.land) return;
    const f = d?.f ?? LEER, l = d?.l ?? LEER, n = sammlung(f.features.map((x) => punkt(...schriftpunkt(x), x.properties!)));
    if (this.karte.getSource('regionen-linien')) { this.karte.getSource<GeoJSONSource>('regionen-linien')!.setData(l); this.karte.getSource<GeoJSONSource>('regionen-punkte')!.setData(n); }
    else {
      this.karte.addSource('regionen-linien', { type: 'geojson', data: l }); this.karte.addSource('regionen-punkte', { type: 'geojson', data: n });
      this.lege({ id: 'regionen', type: 'line', source: 'regionen-linien', paint: { 'line-color': '#1a2529', 'line-width': 1.1, 'line-dasharray': [2, 1.4], 'line-opacity': 0.85 } });
      this.lege({ id: 'regionen-namen', type: 'symbol', source: 'regionen-punkte', minzoom: 3.5, layout: { ...text(), 'text-size': 12.5 }, paint: { ...dunkel, 'text-color': '#d9e6e4' } });
    }
    this.sicht('regionen');
  }
  /** Das Klimaraster liegt in Grad vor. Für die Karte werden die Zeilen auf die Mercator-Projektion umgerechnet. */
  async setzeKlima(stand: string) {
    if (stand === this.klimaStand) return; this.klimaStand = stand; const r = await ladeKlima(stand); await this.geladen(); const url = URL.createObjectURL(await klimaBild(r)); if (this.zu || stand !== this.klimaStand) return URL.revokeObjectURL(url);
    const ecken: [[number, number], [number, number], [number, number], [number, number]] = [[-180, RAND], [180, RAND], [180, -RAND], [-180, -RAND]], q = this.karte.getSource<ImageSource>('klima');
    if (q) q.updateImage({ url, coordinates: ecken }); else { this.karte.addSource('klima', { type: 'image', url, coordinates: ecken }); this.lege({ id: 'klima', type: 'raster', source: 'klima', paint: { 'raster-resampling': 'nearest', 'raster-opacity': 0.86, 'raster-fade-duration': 0 } }); this.sicht('klima'); }
    if (this.klimaUrl) { const alt = this.klimaUrl; setTimeout(() => URL.revokeObjectURL(alt), 5000); } this.klimaUrl = url;
  }
  async waehle(f: { art: 'staat' | 'region'; id: string } | null) {
    await this.bereit; if (this.zu) return; const q = this.karte.getSource<GeoJSONSource>('wahl')!; if (!f) return void q.setData(LEER);
    q.setData(sammlung(await this.umriss(f)));
  }
  async umriss(f: { art: 'staat' | 'region'; id: string }): Promise<Feature[]> {
    if (f.art === 'staat') { const t = await ladeStaatenFein(), g = t.objects.staaten.geometries.find((x) => eigenschaften<{ id: string }>(x).id === f.id); return g ? [feature(t, g) as Feature] : []; }
    if (!this.land) return []; const t = await ladeJson<Topology<{ gebiete: GeometryCollection<{ id: string }> }>>(`adm1/${this.land}.json`), g = t.objects.gebiete.geometries.find((x) => eigenschaften<{ id: string }>(x).id === f.id); return g ? [feature(t, g) as Feature] : [];
  }
  setzeMessung(m: Messung | null) {
    void this.geladen().then(() => { if (this.zu) return; const o = m && messObjekt(m), l = m ? messLinie(m) : [];
      this.karte.getSource<GeoJSONSource>('messen')!.setData(sammlung(m ? [...(o ? [o] : []), ...(o?.geometry.type === 'Polygon' ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l } satisfies LineString } as Feature] : []), ...m.punkte.map((p) => punkt(...p, {}))] : [])); });
  }
  setzePunkte(p: Merkpunkt[]) { void this.geladen().then(() => { if (!this.zu) this.karte.getSource<GeoJSONSource>('punkte')!.setData(sammlung(p.map((x) => punkt(x.lon, x.lat, { name: x.name })))); }); }
  setzeKugel(an: boolean) { void this.geladen().then(() => { if (!this.zu) this.karte.setProjection({ type: an ? 'globe' : 'mercator' }); }); }
  setzeGelaende(an: boolean) { void this.geladen().then(() => { if (this.zu) return; this.karte.setTerrain(an ? { source: 'gelaende', exaggeration: 6 } : null); this.karte.easeTo({ pitch: an ? 58 : 0, duration: this.o.ruhig ? 0 : 700 }); }); }
  gehe(z: { lon: number; lat: number; zoom: number; drehung?: number; neigung?: number }) { const o = { center: [z.lon, z.lat] as [number, number], zoom: z.zoom, bearing: z.drehung ?? this.karte.getBearing(), pitch: z.neigung ?? this.karte.getPitch() }; if (this.o.ruhig) this.karte.jumpTo(o); else this.karte.flyTo({ ...o, duration: 1400, essential: true }); }

  /** Staat und Region kommen aus den Umrissen selbst, nicht aus dem Kartenbild. So stimmt die Antwort auch, während die Karte noch zeichnet. */
  private async gebiete(p: Punkt): Promise<Fund[]> {
    const id = (await ladeStaatSucheFein())(p); if (!id) return []; const aus: Fund[] = [{ art: 'staat', eig: { id } }];
    if (this.an.has('regionen') && id === this.land) { const t = await ladeJson<Topology<{ gebiete: GeometryCollection<{ id: string }> }>>(`adm1/${id}.json`), l = (feature(t, t.objects.gebiete) as FeatureCollection<Polygon | MultiPolygon, { id: string }>).features, r = staatSuche(l)(p), f = l.find((x) => x.properties.id === r); if (f) aus.push({ art: 'region', eig: f.properties }); }
    return aus;
  }
  /** Was liegt an diesem Ort? Kleine Zeichen kommen vor Flächen. */
  async finde(p: Punkt, x: number, y: number): Promise<Fund[]> {
    const [flaechen] = await Promise.all([this.gebiete(p), this.ruhe()]); if (this.zu) return [];
    const da = (l: string[]) => l.filter((i) => this.karte.getLayer(i)), aus: Fund[] = [], nimm = (art: Fund['art'], f?: MapGeoJSONFeature) => { if (f) aus.push({ art, eig: f.properties as Fund['eig'] }); };
    const nah = this.karte.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: da(['vulkane', 'beben', 'haefen', 'flughaefen', 'gipfel', 'orte-punkt', 'orte', 'landschaften']) }), unter = this.karte.queryRenderedFeatures([x, y], { layers: da(['umstritten', 'platten-treffer', 'lebensraeume']) });
    for (const [art, l] of [['ort', ['orte-punkt', 'orte']], ['gipfel', ['gipfel']], ['vulkan', ['vulkane']], ['beben', ['beben']], ['hafen', ['haefen']], ['flughafen', ['flughaefen']], ['landschaft', ['landschaften']]] as const) nimm(art, nah.find((f) => (l as readonly string[]).includes(f.layer.id)));
    for (const [art, l] of [['umstritten', 'umstritten'], ['platte', 'platten-treffer'], ['lebensraum', 'lebensraeume']] as const) nimm(art, unter.find((f) => f.layer.id === l));
    return [...aus, ...flaechen];
  }
  ansicht() { const m = this.karte.getCenter(); return { lon: normLon(m.lng), lat: m.lat, zoom: this.karte.getZoom(), drehung: this.karte.getBearing(), neigung: this.karte.getPitch() }; }
  /** Kartenbild ohne Bedienelemente */
  async bild(): Promise<HTMLCanvasElement> {
    await this.ruhe(); return new Promise((r) => { this.karte.once('render', () => { const q = this.karte.getCanvas(), c = document.createElement('canvas'); c.width = q.width; c.height = q.height; c.getContext('2d')!.drawImage(q, 0, 0); r(c); }); this.karte.triggerRepaint(); });
  }
  schliesse() { this.zu = true; this.karte.remove(); if (this.klimaUrl) URL.revokeObjectURL(this.klimaUrl); }
}

const flach = geoPath();
/** Mitte der größten Teilfläche. So bekommt jede Region genau einen Namen. */
function schriftpunkt(f: Feature): [number, number] {
  const teile = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates.map((coordinates) => ({ type: 'Polygon' as const, coordinates })) : [f.geometry as Polygon];
  return flach.centroid(teile.reduce((a, b) => (flach.area(a) >= flach.area(b) ? a : b)));
}
const RAND = 85.051129;
async function klimaBild(r: Raster<Uint8Array>): Promise<Blob> {
  const B = r.breite, H = r.breite, d = new Uint32Array(B * H), farben = new Uint32Array(256); for (const k of klimazonen) farben[k.nr] = (255 << 24) | (parseInt(k.farbe.slice(5, 7), 16) << 16) | (parseInt(k.farbe.slice(3, 5), 16) << 8) | parseInt(k.farbe.slice(1, 3), 16);
  for (let y = 0; y < H; y++) { const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / H))) * 180) / Math.PI, z = Math.min(r.hoehe - 1, Math.floor(((90 - lat) / 180) * r.hoehe)) * B; for (let x = 0; x < B; x++) d[y * B + x] = farben[r.werte[z + x]]; }
  const c = new OffscreenCanvas(B, H); c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(d.buffer), B, H), 0, 0); return c.convertToBlob({ type: 'image/png' });
}
export const punktVon = (p: { lng: number; lat: number }): Punkt => [normLon(p.lng), p.lat];
