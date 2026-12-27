import type { GeometryCollection, Topology } from 'topojson-specification';
import { ladeJson } from './raster';

/** Thematische Ebenen, die Globus und Karte gemeinsam nutzen. */
export type Beben = [lon: number, lat: number, mag: number, tiefe: number, tag: number, ort: string];
export type Vulkan = [name: string, lon: number, lat: number, hoehe: number | null, ausbruch: string, klasse: 1 | 2 | 3];
export type PlattenTopo = Topology<{ platten: GeometryCollection<{ id: string; name: string }>; grenzen: GeometryCollection<{ a: string; b: string; sub: number }> }>;
export const ladeBeben = () => ladeJson<Beben[]>('karten/beben.json');
export const ladeVulkane = () => ladeJson<Vulkan[]>('karten/vulkane.json');
export const ladePlatten = () => ladeJson<PlattenTopo>('karten/platten.json');

/** Tage seit 1970 als deutsches Datum */
export const tagText = (t: number) => new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(t * 86_400_000));
export const TIEFENSTUFEN = [{ bis: 70, name: 'flach, bis 70 km', farbe: '#f5b94a' }, { bis: 300, name: 'mittel, 70 bis 300 km', farbe: '#ef7d5a' }, { bis: 999, name: 'tief, über 300 km', farbe: '#c25fa8' }];
export const tiefenfarbe = (km: number) => TIEFENSTUFEN.find((s) => km <= s.bis)!.farbe;
/** Durchmesser in Bildpunkten. Eine Magnitude mehr bedeutet rund 32-mal so viel Energie, das lässt sich als Fläche nicht mehr zeigen. */
export const bebenGroesse = (m: number) => 4 + (m - 6.5) * 5;
export const VULKANSTUFEN = [{ name: 'letzter Ausbruch nach 1964', farbe: '#ff6b4a' }, { name: 'letzter Ausbruch 1900 bis 1963', farbe: '#f0a27c' }, { name: 'letzter Ausbruch vor 1900', farbe: '#a9b8b4' }];
