import type { Feature, FeatureCollection, MultiLineString, MultiPolygon, Polygon, Position } from 'geojson';
import { Map as Libre, ScaleControl, setWorkerUrl, type ExpressionSpecification, type FilterSpecification, type GeoJSONSource, type LayerSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import arbeiter from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { feature, merge, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { ladeJson } from '../geo/raster';
import { PUNKTARTEN, alsFlaechen, ladeFlaechen, ladeGemeinden, ladeLandschaften, ladeNamen, ladeOrte, ladeSaarland, type Gebietsebene, type Punktart } from './daten';

setWorkerUrl(arbeiter);
export type Bereich = 'deutschland' | 'saarland';
export const LAGEN = { gewaesser: 'Flüsse und Seen', landschaften: 'Landschaften', orte: 'Orte', schutz: 'Schutzgebiete', strassen: 'Straßen', bahnen: 'Bahnstrecken', nutzung: 'Wald, Siedlung, Gewerbe', punkte: 'Sehenswertes und Bauwerke' } as const;
export type Lage = keyof typeof LAGEN;
export const LAGEN_VON: Record<Bereich, Lage[]> = { deutschland: ['gewaesser', 'landschaften', 'orte', 'schutz', 'strassen', 'bahnen'], saarland: ['gewaesser', 'orte', 'nutzung', 'schutz', 'strassen', 'bahnen', 'punkte'] };
export const SCHUTZARTEN = { nationalpark: ['Nationalpark', '#ffb35c'], biosphaere: ['Biosphärenreservat', '#d98be0'], park: ['Naturpark', '#2f9e62'], nsg: ['Naturschutzgebiet', '#ff7d6b'] } as const;
export const NUTZUNG = { wald: ['Wald', '#2f6b45'], siedlung: ['Siedlung', '#b98f7a'], gewerbe: ['Industrie und Gewerbe', '#b07fc0'], abbau: ['Tagebau, Grube, Steinbruch', '#d9c26a'] } as const;
export const STRASSENARTEN = { A: ['Autobahn', '#ffb469'], B: ['Bundesstraße', '#ffe08a'], L: ['Landstraße', '#f4ecd6'], K: ['Kreisstraße', '#c9c3b2'] } as const;
/** Höhenfarben für Mitteleuropa. Die Weltkarte teilt gröber, weil sie bis zum Himalaya reichen muss. */
export const HOEHENFARBEN: [number, string][] = [[-5, '#4f7f74'], [0, '#5b8c79'], [50, '#77a27f'], [150, '#9db983'], [250, '#c4cb8c'], [350, '#dccf92'], [450, '#d6b67b'], [600, '#c09462'], [800, '#a3764f'], [1100, '#8b6350'], [1600, '#8d8078'], [2300, '#c9c6c1'], [2900, '#f7f7f5']];
/** Deutlich dunkler als die niedrigste Klasse, damit eine Lücke nicht wie ein kleiner Wert aussieht */
export const OHNE_WERT = '#0f1a1f';
export const SCHRAEG = { deutschland: { lon: 10.4, lat: 51.2, zoom: 4.9 }, saarland: { lon: 6.93, lat: 49.39, zoom: 8.7 } } as const;

const LEER: FeatureCollection = { type: 'FeatureCollection', features: [] }, OHNE = OHNE_WERT, GRENZE = '#0b1a20', SCHRIFT = ['Karte Semibold'];
const punkt = (lon: number, lat: number, properties: Record<string, unknown>): Feature => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] } }), sammlung = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features });
const text = { 'text-field': ['get', 'name'] as ExpressionSpecification, 'text-font': SCHRIFT, 'text-max-width': 8, 'text-padding': 3 }, hell = { 'text-color': '#ffffff', 'text-halo-color': 'rgba(7,22,28,0.88)', 'text-halo-width': 1.5 };
const abZoom = (extra = 0) => ['<=', ['get', 'zoom'], ['+', ['zoom'], extra]] as unknown as FilterSpecification, ausArt = (l: Record<string, readonly [string, string]>, sonst: string) => ['match', ['get', 'art'], ...Object.entries(l).flatMap(([k, [, f]]) => [k, f]), sonst] as unknown as ExpressionSpecification;
const dicke = (...p: number[]) => ['interpolate', ['linear'], ['zoom'], ...p] as unknown as ExpressionSpecification;
/** Von unten nach oben */
const ORDNUNG = ['grund', 'relief', 'schatten', 'relief-fein', 'schatten-fein', 'flaeche', 'nutzung', 'seen', 'fluesse', 'schutz-flaeche', 'aussen', 'schutz', 'grenzen', 'grenzen-oben', 'bahnen', 'strassen-rand', 'strassen', 'wahl-flaeche', 'wahl', 'ziel', 'punkte', 'orte-punkt', 'fluesse-namen', 'strassen-namen', 'schutz-namen', 'landschaften', 'punkte-namen', 'gebietsnamen', 'orte', 'ziel-name'];
const GRUPPEN: Record<Lage, string[]> = { gewaesser: ['seen', 'fluesse', 'fluesse-namen'], landschaften: ['landschaften'], orte: ['orte-punkt', 'orte', 'gebietsnamen'], schutz: ['schutz-flaeche', 'schutz', 'schutz-namen'], strassen: ['strassen-rand', 'strassen', 'strassen-namen'], bahnen: ['bahnen'], nutzung: ['nutzung'], punkte: ['punkte', 'punkte-namen'] };
/** Alles außerhalb: die Welt mit einem Loch für jede Teilfläche, dazu die Löcher der Teilflächen */
function umkehr(m: MultiPolygon): FeatureCollection {
  const welt: Position[] = [[-60, 20], [60, 20], [60, 75], [-60, 75], [-60, 20]];
  return sammlung([{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [welt, ...m.coordinates.map((p) => p[0])] } }, ...m.coordinates.flatMap((p) => p.slice(1)).map((r): Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [r] } }))]);
}
const mitteVon = (f: Feature<Polygon | MultiPolygon>): [number, number] => { const r = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) => p[0]).sort((a, b) => b.length - a.length)[0]; let a = 0, x = 0, y = 0; for (let i = 1; i < r.length; i++) { const k = r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; a += k; x += (r[i - 1][0] + r[i][0]) * k; y += (r[i - 1][1] + r[i][1]) * k; } return [x / (3 * a), y / (3 * a)]; };

/** Karte von Deutschland oder vom Saarland auf Grundlage amtlicher Geodaten. Beide teilen sich Ebenen und Bedienung. */
export class Heimatwerk {
  readonly karte: Libre; vollstaendig = false;
  private zu = false; private da = new Map<string, Promise<void>>(); private an = new Set<Lage>(); private lauf = 0; private ebene: Gebietsebene = 'kreise'; private gefaerbt = new Set<string>(); private farben: Map<string, string> | null = null;
  private stil: Promise<void>;
  constructor(private o: { behaelter: HTMLElement; bereich: Bereich; ansicht: { lon: number; lat: number; zoom: number }; ruhig: boolean; onFehler: (was: string) => void }) {
    const sl = o.bereich === 'saarland', hoehe = (name: string, von: number, bis: number, bounds: [number, number, number, number]) => ({ type: 'raster-dem' as const, tiles: [`${location.origin}/geo/deutschland/hoehe/${name}/{z}/{x}/{y}.png`], tileSize: 512, minzoom: von, maxzoom: bis, encoding: 'terrarium' as const, bounds });
    const farben = ['interpolate', ['linear'], ['elevation'], ...HOEHENFARBEN.flat()] as unknown as ExpressionSpecification, schatten = { 'hillshade-exaggeration': 0.4, 'hillshade-shadow-color': '#07161c', 'hillshade-highlight-color': '#fff7e2', 'hillshade-accent-color': '#07161c', 'hillshade-illumination-anchor': 'map' as const };
    this.karte = new Libre({
      container: o.behaelter, center: [o.ansicht.lon, o.ansicht.lat], zoom: o.ansicht.zoom, minZoom: sl ? 7.6 : 4.2, maxZoom: 13, maxPitch: 60, attributionControl: false, fadeDuration: o.ruhig ? 0 : 150, renderWorldCopies: false, canvasContextAttributes: { antialias: true },
      maxBounds: sl ? [[4.6, 48], [9.3, 50.8]] : [[-6, 40], [27, 61]],
      locale: { 'Map.Title': 'Landkarte. Pfeiltasten verschieben, Plus und Minus zoomen, Eingabe wählt das Gebiet in der Mitte.', 'ScaleControl.Meters': 'm', 'ScaleControl.Kilometers': 'km' },
      style: {
        version: 8, projection: { type: 'mercator' },
        sources: { de: hoehe('de', 4, 8, [5.6, 47.1, 15.3, 55.2]), ...(sl && { sl: hoehe('sl', 8, 11, [6.3, 49.08, 7.5, 49.72]) }), wahl: { type: 'geojson', data: LEER }, ziel: { type: 'geojson', data: LEER } },
        layers: [
          { id: 'grund', type: 'background', paint: { 'background-color': '#14313c' } },
          { id: 'relief', type: 'color-relief', source: 'de', paint: { 'color-relief-color': farben } }, { id: 'schatten', type: 'hillshade', source: 'de', paint: schatten },
          ...(sl ? [{ id: 'relief-fein', type: 'color-relief', source: 'sl', paint: { 'color-relief-color': farben } }, { id: 'schatten-fein', type: 'hillshade', source: 'sl', paint: schatten }] as LayerSpecification[] : []),
          { id: 'wahl-flaeche', type: 'fill', source: 'wahl', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.1 } }, { id: 'wahl', type: 'line', source: 'wahl', layout: { 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 3 } },
          { id: 'ziel', type: 'circle', source: 'ziel', paint: { 'circle-radius': 7, 'circle-color': '#f5b94a', 'circle-stroke-color': '#07161c', 'circle-stroke-width': 2.5 } },
          { id: 'ziel-name', type: 'symbol', source: 'ziel', layout: { ...text, 'text-size': 15, 'text-anchor': 'left', 'text-offset': [0.8, 0], 'text-allow-overlap': true }, paint: hell },
        ],
      },
    });
    this.karte.addControl(new ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left'); this.karte.on('error', (e) => { console.error(e.error); });
    this.stil = new Promise((r) => { if (this.karte.isStyleLoaded()) r(); else this.karte.once('style.load', () => r()); });
  }
  private einmal(name: string, lade: () => Promise<void>) { let p = this.da.get(name); if (!p) { p = this.stil.then(() => (this.zu ? undefined : lade())); this.da.set(name, p); p.catch((e: unknown) => { console.error(e); this.da.delete(name); if (!this.zu) this.o.onFehler(name); }); } return p; }
  private lege(l: LayerSpecification) { const vor = ORDNUNG.slice(ORDNUNG.indexOf(l.id) + 1).find((x) => this.karte.getLayer(x)); this.karte.addLayer(l, vor); }
  private quelle(id: string, data: FeatureCollection | MultiLineString, promoteId?: string) { this.karte.addSource(id, { type: 'geojson', data: data as FeatureCollection, ...(promoteId && { promoteId }) }); }

  /** Umrisse der Ebene. Im Saarland gibt es nur die 52 Gemeinden, dafür schärfer. */
  private async umrisse(e: Gebietsebene) {
    if (this.o.bereich === 'saarland') { const t = await ladeSaarland(); return { t: t as unknown as Awaited<ReturnType<typeof ladeFlaechen>>, name: 'gemeinden' }; }
    return e === 'gemeinden' ? { t: await ladeGemeinden(), name: 'gemeinden' } : { t: await ladeFlaechen(), name: e };
  }
  private grund = () => this.einmal('grund', async () => {
    const { t, name } = this.o.bereich === 'saarland' ? await this.umrisse('gemeinden') : { t: await ladeFlaechen(), name: 'laender' }; if (this.zu) return;
    this.quelle('aussen', umkehr(merge(t, t.objects[name].geometries as Parameters<typeof merge>[1])));
    this.lege({ id: 'aussen', type: 'fill', source: 'aussen', paint: { 'fill-color': '#14313c', 'fill-opacity': this.o.bereich === 'saarland' ? 0.62 : 1, 'fill-antialias': true } });
  });
  /** Wechselt die Ebene. Grenzen der höheren Ebene bleiben als stärkere Linie sichtbar. */
  async setzeEbene(e: Gebietsebene) {
    this.ebene = e; const lauf = ++this.lauf; this.vollstaendig = false;
    await Promise.all([this.grund(), this.einmal(`ebene-${e}`, async () => {
      const { t, name } = await this.umrisse(e); if (this.zu) return; const f = alsFlaechen(t, name), o = t.objects[name];
      this.quelle(`f-${e}`, f as FeatureCollection, 'id'); const oben = e === 'gemeinden' ? 5 : 2, linien = (wahl: (a: string, b: string) => boolean) => mesh(t, o, (a, b) => wahl((a.properties as { id: string }).id, (b.properties as { id: string }).id)) as MultiLineString;
      this.quelle(`g-${e}`, linien((a, b) => a.slice(0, oben) === b.slice(0, oben))); this.quelle(`h-${e}`, linien((a, b) => a.slice(0, oben) !== b.slice(0, oben) || a === b));
      if (e !== 'gemeinden' || this.o.bereich === 'saarland') { const stadt = this.o.bereich === 'saarland' ? new Set((await ladeOrte()).filter((x) => x[3] > 30000).map((x) => x[4])) : new Set<string>(); if (this.zu) return; this.quelle(`n-${e}`, sammlung(f.features.filter((x) => !stadt.has(x.properties.id)).map((x) => punkt(...mitteVon(x), { name: x.properties.name })))); }
    })]);
    if (this.zu || lauf !== this.lauf) return;
    for (const id of ['flaeche', 'grenzen', 'grenzen-oben', 'gebietsnamen']) if (this.karte.getLayer(id)) this.karte.removeLayer(id);
    this.lege({ id: 'flaeche', type: 'fill', source: `f-${e}`, paint: { 'fill-color': ['to-color', ['feature-state', 'farbe'], OHNE], 'fill-opacity': 0 } });
    this.lege({ id: 'grenzen', type: 'line', source: `g-${e}`, layout: { 'line-join': 'round' }, paint: { 'line-color': GRENZE, 'line-opacity': e === 'gemeinden' && this.o.bereich !== 'saarland' ? 0.45 : 0.7, 'line-width': e === 'gemeinden' && this.o.bereich !== 'saarland' ? dicke(5, 0.15, 7, 0.4, 10, 1.2) : dicke(5, 0.7, 10, 1.8) } });
    this.lege({ id: 'grenzen-oben', type: 'line', source: `h-${e}`, layout: { 'line-join': 'round' }, paint: { 'line-color': GRENZE, 'line-width': dicke(5, e === 'laender' ? 1.1 : 1.5, 10, 3.6) } });
    if (this.karte.getSource(`n-${e}`)) this.lege({ id: 'gebietsnamen', type: 'symbol', source: `n-${e}`, ...(this.o.bereich === 'saarland' ? { minzoom: 8.4, maxzoom: 10.4 } : { minzoom: e === 'laender' ? 4 : 7, maxzoom: e === 'laender' ? 7.2 : 9 }), layout: { ...text, 'text-size': dicke(5, 12, 9, 14) }, paint: hell });
    this.faerbe(); this.setzeSicht('orte'); if (this.stand) await this.setzeLagen(this.stand); else this.vollstaendig = true;
  }
  /** Farbe je Gebiet, `null` zeigt das Relief. */
  setzeFarben(f: Map<string, string> | null) { this.farben = f; this.faerbe(); }
  private faerbe() {
    // Lädt die neue Ebene noch, färbt setzeEbene sie am Ende.
    const k = this.karte, q = `f-${this.ebene}`, f = this.farben; if (this.zu || !k.getLayer('flaeche') || !k.getSource(q)) return;
    k.setPaintProperty('flaeche', 'fill-opacity', f ? (this.o.bereich === 'saarland' ? 0.86 : 0.94) : 0);
    if (!f) return; if (this.gefaerbt.has(q)) k.removeFeatureState({ source: q }); this.gefaerbt.add(q);
    for (const [id, farbe] of f) k.setFeatureState({ source: q, id }, { farbe });
  }
  private laden(l: Lage) {
    const sl = this.o.bereich === 'saarland', topo = async (datei: string) => (sl ? ladeSaarland() : ladeJson<Topology<Record<string, GeometryCollection<Record<string, string | number>>>>>(`deutschland/${datei}.json`)), aus = async (datei: string, name: string) => { const t = await topo(datei); return feature(t, t.objects[name]) as FeatureCollection; };
    const L: Record<Lage, () => Promise<void>> = {
      gewaesser: async () => {
        const [fl, se] = await Promise.all([aus('gewaesser', 'fluesse'), aus('gewaesser', 'seen')]); if (this.zu) return; for (const f of fl.features) f.properties!.zoom = sl ? [0, 0, 8, 9.6][f.properties!.stufe] : [0, 6, 7.4, 9][f.properties!.stufe]; for (const f of se.features) f.properties!.zoom = sl ? 0 : f.properties!.ha > 400 ? 0 : 6.5;
        this.quelle('fluesse', fl); this.quelle('seen', se); this.lege({ id: 'seen', type: 'fill', source: 'seen', filter: abZoom(), paint: { 'fill-color': '#2c7c9c' } });
        this.lege({ id: 'fluesse', type: 'line', source: 'fluesse', filter: abZoom(), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2c7c9c', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['+', 0.7, ['*', 0.5, ['get', 'breit']]], 8, ['+', 1, ['*', 0.9, ['get', 'breit']]], 12, ['+', 1.8, ['*', 2, ['get', 'breit']]]] } });
        this.lege({ id: 'fluesse-namen', type: 'symbol', source: 'fluesse', filter: ['all', ['!=', ['get', 'name'], ''], abZoom(-0.7)] as FilterSpecification, layout: { ...text, 'symbol-placement': 'line', 'text-size': 13, 'symbol-spacing': 340 }, paint: { ...hell, 'text-color': '#bfe6f5' } });
      },
      landschaften: async () => { const l = await ladeLandschaften(); if (this.zu) return; this.quelle('landschaften', sammlung(l.map(([name, lon, lat, art, km2]) => punkt(lon, lat, { name, art, km2, zoom: km2 > 6000 ? 4 : km2 > 2500 ? 5.4 : km2 > 900 ? 6.4 : km2 > 250 ? 7.4 : 8.6 })))); this.lege({ id: 'landschaften', type: 'symbol', source: 'landschaften', filter: abZoom(), layout: { ...text, 'text-size': ['interpolate', ['linear'], ['get', 'km2'], 100, 12, 8000, 16], 'text-letter-spacing': 0.06, 'symbol-sort-key': ['-', 0, ['get', 'km2']] }, paint: { ...hell, 'text-color': ausArt({ gebirge: ['', '#ffe3bd'], hoch: ['', '#ffe3bd'], kueste: ['', '#c9ecf7'], see: ['', '#c9ecf7'], moor: ['', '#d6e8c4'], wald: ['', '#cfeccd'] }, '#f1f1dc') } }); },
      orte: async () => {
        if (sl) { const { ortsteile } = await ladeNamen(), gross = new Map((await ladeOrte()).map((o) => [o[4], o])); if (this.zu) return; const sitz = [...gross.values()].filter((o) => o[4].startsWith('10')).map(([name, lon, lat, ew]) => punkt(lon, lat, { name, zoom: ew > 30000 ? 8.4 : 10.2, rang: 0 })); const namen = new Set(sitz.map((s) => s.properties!.name)); this.quelle('orte', sammlung([...sitz, ...ortsteile.filter((o) => !namen.has(o[0])).map(([name, lon, lat]) => punkt(lon, lat, { name, zoom: 10.4, rang: 1 }))])); }
        else { const o = await ladeOrte(); if (this.zu) return; this.quelle('orte', sammlung(o.map(([name, lon, lat, ew]) => punkt(lon, lat, { name, rang: ew > 1e5 ? 0 : 1, zoom: ew > 5e5 ? 4 : ew > 2e5 ? 5.6 : ew > 1e5 ? 6.4 : ew > 5e4 ? 7.2 : ew > 2e4 ? 8.2 : ew > 5000 ? 9.2 : 10.2 })))); }
        this.lege({ id: 'orte-punkt', type: 'circle', source: 'orte', filter: abZoom(), paint: { 'circle-radius': ['match', ['get', 'rang'], 0, 4, 2.8], 'circle-color': '#ecf1ec', 'circle-stroke-color': '#07161c', 'circle-stroke-width': 1.4 } });
        this.lege({ id: 'orte', type: 'symbol', source: 'orte', filter: abZoom(), layout: { ...text, 'text-size': ['match', ['get', 'rang'], 0, 14, 12.5], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.6, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'zoom'] }, paint: hell });
      },
      schutz: async () => { const s = await aus('schutz', 'schutz'); if (this.zu) return; this.quelle('schutz', s); this.quelle('schutz-punkte', sammlung((s.features as Feature<Polygon | MultiPolygon>[]).map((f) => punkt(...mitteVon(f), { ...f.properties, zoom: f.properties!.art === 'nsg' ? (sl ? 10 : 9.5) : f.properties!.km2 > 1000 ? 5.6 : 6.6 })))); const farbe = ausArt(SCHUTZARTEN, '#fff'); this.lege({ id: 'schutz-flaeche', type: 'fill', source: 'schutz', paint: { 'fill-color': farbe, 'fill-opacity': ['match', ['get', 'art'], 'park', 0.38, 0.5] } }); this.lege({ id: 'schutz', type: 'line', source: 'schutz', paint: { 'line-color': farbe, 'line-width': dicke(5, 0.7, 10, 2) } }); this.lege({ id: 'schutz-namen', type: 'symbol', source: 'schutz-punkte', filter: abZoom(), layout: { ...text, 'text-size': 13 }, paint: { ...hell, 'text-color': '#ffe9d6' } }); },
      strassen: async () => {
        const s = await aus('verkehr', 'strassen'); if (this.zu) return; for (const f of s.features) f.properties!.zoom = { A: 0, B: sl ? 8 : 6.6, L: 9.6, K: 11 }[String(f.properties!.art)]; this.quelle('strassen', s); const breit = (n: number) => ['interpolate', ['linear'], ['zoom'], 5, ['match', ['get', 'art'], 'A', 1.1 * n, 0.5 * n], 9, ['match', ['get', 'art'], 'A', 2.8 * n, 'B', 1.7 * n, 1.1 * n], 12, ['match', ['get', 'art'], 'A', 4.6 * n, 'B', 3.2 * n, 2.2 * n]] as unknown as ExpressionSpecification;
        for (const [id, n, farbe] of [['strassen-rand', 1.7, '#1a2529'], ['strassen', 1, ausArt(STRASSENARTEN, '#fff')]] as const) this.lege({ id, type: 'line', source: 'strassen', filter: abZoom(), layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': farbe, 'line-width': breit(n) } });
        this.lege({ id: 'strassen-namen', type: 'symbol', source: 'strassen', minzoom: 7, filter: ['all', ['!=', ['get', 'name'], ''], ['in', ['get', 'art'], ['literal', ['A', 'B']]], abZoom(-1.2)] as FilterSpecification, layout: { ...text, 'symbol-placement': 'line', 'text-size': 11.5, 'symbol-spacing': 380, 'text-rotation-alignment': 'viewport' }, paint: { 'text-color': '#ffd9ae', 'text-halo-color': '#07161c', 'text-halo-width': 2 } });
      },
      bahnen: async () => { const b = await aus('verkehr', 'bahnen'); if (this.zu) return; this.quelle('bahnen', b); this.lege({ id: 'bahnen', type: 'line', source: 'bahnen', paint: { 'line-color': '#f3f1ff', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['+', 0.5, ['*', 0.5, ['get', 'haupt']]], 11, ['+', 1.4, ['*', 1.1, ['get', 'haupt']]]], 'line-dasharray': [3, 1.3] } }); },
      nutzung: async () => { const n = await aus('', 'nutzung'); if (this.zu) return; this.quelle('nutzung', n); this.lege({ id: 'nutzung', type: 'fill', source: 'nutzung', paint: { 'fill-color': ausArt(NUTZUNG, '#fff'), 'fill-opacity': 0.72 } }); },
      punkte: async () => { const { punkte } = await ladeNamen(); if (this.zu) return; const zoom: Record<Punktart, number> = { berg: 9.4, burg: 9.4, freizeit: 9.8, bergbau: 9.8, industrie: 10.4, wasser: 10, verkehr: 10, bahnhof: 10.6 }; this.quelle('punkte', sammlung(punkte.map(([name, lon, lat, art, m]) => punkt(lon, lat, { name: m ? `${name}\n${m} m` : name, art, zoom: zoom[art] })))); this.lege({ id: 'punkte', type: 'circle', source: 'punkte', filter: abZoom(0.8), paint: { 'circle-radius': dicke(9, 3.4, 12, 6), 'circle-color': ausArt(PUNKTARTEN as unknown as Record<string, [string, string]>, '#fff'), 'circle-stroke-color': '#07161c', 'circle-stroke-width': 1.6 } }); this.lege({ id: 'punkte-namen', type: 'symbol', source: 'punkte', filter: abZoom(-0.2), layout: { ...text, 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 0.6] }, paint: hell }); },
    };
    return this.einmal(`lage-${l}`, L[l]);
  }
  private stand: Set<Lage> | null = null;
  async setzeLagen(neu: Set<Lage>) {
    this.stand = neu; const lauf = this.lauf; this.vollstaendig = false; this.an = new Set(neu); await Promise.allSettled([this.da.get(`ebene-${this.ebene}`), ...[...neu].map((l) => this.laden(l))]); if (this.zu) return;
    for (const l of LAGEN_VON[this.o.bereich]) this.setzeSicht(l); if (lauf === this.lauf && this.karte.getLayer('flaeche')) { this.vollstaendig = true; this.karte.triggerRepaint(); }
  }
  private setzeSicht(l: Lage) { for (const id of GRUPPEN[l]) if (this.karte.getLayer(id)) this.karte.setLayoutProperty(id, 'visibility', this.an.has(l) ? 'visible' : 'none'); }
  async waehle(id: string | null) {
    await this.stil; const leer = () => { if (!this.zu) this.karte.getSource<GeoJSONSource>('wahl')!.setData(LEER); }; if (!id) return leer();
    const e: Gebietsebene = id.length === 2 ? 'laender' : id.length === 5 ? 'kreise' : 'gemeinden', { t, name } = await this.umrisse(e), teile = t.objects[name].geometries.filter((g) => (g.properties as { id: string }).id.startsWith(id)); if (this.zu) return;
    // Im Saarland entstehen Kreis und Land aus ihren Gemeinden.
    if (!teile.length) return leer(); const geometry = merge(t, teile as Parameters<typeof merge>[1]); this.karte.getSource<GeoJSONSource>('wahl')!.setData(sammlung([{ type: 'Feature', properties: {}, geometry }]));
  }
  /** Rückt ein Gebiet ins Bild. */
  async rahme(id: string) {
    if (id === '00') return this.gehe(SCHRAEG.deutschland);
    const e: Gebietsebene = id.length === 2 ? 'laender' : id.length === 5 ? 'kreise' : 'gemeinden', { t, name } = await this.umrisse(e), teile = t.objects[name].geometries.filter((g) => (g.properties as { id: string }).id.startsWith(id)); if (this.zu || !teile.length) return;
    const p = merge(t, teile as Parameters<typeof merge>[1]).coordinates.flatMap((x) => x[0]), x = p.map((a) => a[0]), y = p.map((a) => a[1]);
    this.karte.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: 40, maxZoom: 11.5, ...(this.o.ruhig ? { animate: false } : { duration: 1200, essential: true }) });
  }
  setzeZiel(z: { lon: number; lat: number; name: string } | null) { void this.stil.then(() => { if (!this.zu) this.karte.getSource<GeoJSONSource>('ziel')!.setData(z ? sammlung([punkt(z.lon, z.lat, { name: z.name })]) : LEER); }); }
  gehe(z: { lon: number; lat: number; zoom: number }) { const o = { center: [z.lon, z.lat] as [number, number], zoom: z.zoom }; if (this.o.ruhig) this.karte.jumpTo(o); else this.karte.flyTo({ ...o, duration: 1200, essential: true }); }
  /** Welches Gebiet der gewählten Ebene liegt an diesem Bildpunkt? */
  bei(x: number, y: number): string | null { if (this.zu || !this.karte.getLayer('flaeche')) return null; const f = this.karte.queryRenderedFeatures([x, y], { layers: ['flaeche'] })[0]; return (f?.properties.id as string | undefined) ?? null; }
  /** Was steht an diesem Bildpunkt auf der Karte? Nur eingeschaltete Lagen zählen. */
  zeichen(x: number, y: number): { art: string; name: string }[] {
    const da = ['punkte', 'orte-punkt', 'schutz-flaeche', 'seen', 'fluesse', 'strassen', 'nutzung'].filter((l) => this.karte.getLayer(l)), schon = new Set<string>();
    return this.karte.queryRenderedFeatures([[x - 4, y - 4], [x + 4, y + 4]], { layers: da }).flatMap((f) => { const name = String(f.properties.name ?? '').replace('\n', ', '), k = f.layer.id + name; if (!name || schon.has(k)) return []; schon.add(k); return [{ art: f.layer.id === 'punkte' ? PUNKTARTEN[f.properties.art as Punktart][0] : { 'orte-punkt': 'Ort', 'schutz-flaeche': SCHUTZARTEN[f.properties.art as keyof typeof SCHUTZARTEN]?.[0] ?? 'Schutzgebiet', seen: 'See oder Weiher', fluesse: 'Fluss oder Bach', strassen: 'Straße', nutzung: 'Gewerbe oder Abbau' }[f.layer.id] ?? '', name }]; }).slice(0, 6);
  }
  schliesse() { this.zu = true; this.karte.remove(); }
}
