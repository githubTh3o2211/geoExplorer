import type { FeatureCollection, MultiLineString, MultiPolygon, Polygon, Position } from 'geojson';
import { feature } from 'topojson-client';
import { ladeNamen, ladeOrte, ladeSaarland } from '../heimat/daten';
import { einmal } from '../geo/raster';
import type { Punkt } from '../geo/geodaesie';
import { B, H, KACHEL, lage, ladeHoehen, type Blatt } from './blatt';

/** Farben und Namen der Bodennutzung, heller als auf der dunklen Kartenbühne, weil das Blatt wie Papier aussieht */
export const NUTZUNGSFARBEN: Record<string, [string, string]> = { wald: ['Wald', '#8fbf8a'], siedlung: ['Siedlung', '#e59a86'], gewerbe: ['Industrie und Gewerbe', '#b59bd0'], abbau: ['Tagebau, Grube, Steinbruch', '#a98f6a'] };
export interface Zeichen { name: string; art: 'stadt' | 'mittel' | 'klein' | 'dorf' | 'berg'; p: Punkt; rang: number; m: number | null }
export const ZEICHENTEXT: Record<Zeichen['art'], string> = { stadt: 'Stadt ab 100.000 Einwohnern', mittel: 'Stadt oder Gemeinde ab 30.000', klein: 'Kleinere Stadt oder Gemeinde', dorf: 'Ortsteil', berg: 'Berggipfel mit Höhe in Metern' };

async function kachel(z: number, x: number, y: number) {
  const r = await fetch(`/geo/deutschland/hoehe/sl/${z}/${x}/${y}.png`); if (!r.ok) throw new Error(`Höhenkachel ${z}/${x}/${y}: ${r.status}`);
  const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(KACHEL, KACHEL).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(b, 0, 0); b.close(); return c.getImageData(0, 0, KACHEL, KACHEL).data;
}
export const ladeBlatt = (b: Blatt) => einmal(`blatt-${b.id}`, async () => {
  const [hoehen, t, namen, orte] = await Promise.all([ladeHoehen(b, kachel), ladeSaarland(), ladeNamen(), ladeOrte()]), { zuBild } = lage(b), gross = b.id === 'saarland';
  const drin = ([x, y]: Punkt) => x > 8 && y > 8 && x < B - 8 && y < H - 8, art = (ew: number): Zeichen['art'] => (ew >= 1e5 ? 'stadt' : ew >= 3e4 ? 'mittel' : 'klein'), schon = new Set<string>();
  const zeichen = [
    ...orte.map((o): Zeichen => ({ name: o[0], art: art(o[3]), p: [o[1], o[2]], rang: o[3], m: null })).filter((o) => o.rang >= (gross ? 9000 : 0)),
    ...namen.punkte.filter((x) => x[3] === 'berg' && x[4] !== null).map((x): Zeichen => ({ name: x[0], art: 'berg', p: [x[1], x[2]], rang: gross ? (x[4]! >= 560 ? 2e4 : 0) : 5000 + x[4]!, m: x[4] })).filter((x) => x.rang > 0),
    ...(gross ? [] : namen.ortsteile.filter((o) => o[4] === 1).map((o): Zeichen => ({ name: o[0], art: 'dorf', p: [o[1], o[2]], rang: 1000, m: o[5] }))),
  ].filter((z) => drin(zuBild(z.p))).sort((a, c) => c.rang - a.rang).filter((z) => { const k = `${z.name}|${z.p[0].toFixed(2)}`; return !schon.has(k) && schon.add(k); });
  const pfad = (ringe: Position[][], zu: boolean) => { const p = new Path2D(); for (const r of ringe) { r.forEach((q, i) => { const [x, y] = zuBild(q as Punkt); if (i) p.lineTo(x, y); else p.moveTo(x, y); }); if (zu) p.closePath(); } return p; };
  const flaechen = (n: string) => (feature(t, t.objects[n]) as FeatureCollection<Polygon | MultiPolygon, Record<string, string | number>>).features.map((f) => ({ art: String(f.properties.art ?? ''), pfad: pfad(f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat(), true) }));
  const fluesse = (feature(t, t.objects.fluesse) as FeatureCollection<MultiLineString, Record<string, string | number>>).features.filter((f) => !gross || Number(f.properties.stufe) < 3).map((f) => ({ name: String(f.properties.name), breit: Number(f.properties.breit), pfad: pfad(f.geometry.coordinates, false), punkte: f.geometry.coordinates.map((l) => l.map((q) => zuBild(q as Punkt))) }));
  return { hoehen, zeichen, fluesse, seen: flaechen('seen'), nutzung: flaechen('nutzung'), land: (feature(t, t.objects.gemeinden) as FeatureCollection<Polygon | MultiPolygon>).features.map((f) => pfad(f.geometry.type === 'Polygon' ? f.geometry.coordinates : f.geometry.coordinates.flat(), true)) };
});
export type Blattdaten = Awaited<ReturnType<typeof ladeBlatt>>;
