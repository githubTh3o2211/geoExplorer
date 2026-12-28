import type { GeometryCollection, Topology } from 'topojson-specification';
import { ladeJson } from '../geo/raster';

export type Netz = 'strassen' | 'bahnen';
/** Je ein Objekt für das Hauptnetz (Rang 0) und das Nebennetz (Rang 1) */
export type Netztopo = Topology<Record<Netz, GeometryCollection<{ rang: 0 | 1 }>>>;
export const ladeNetz = (art: Netz) => ladeJson<Netztopo>(`karten/${art}.json`);
/** Kleiner Rang heißt bedeutend. Flughäfen haben zusätzlich das Kürzel der IATA. */
export type Verkehrsort = [name: string, lon: number, lat: number, rang: number, kuerzel?: string | null];
export const ladeOrte = (art: 'haefen' | 'flughaefen') => ladeJson<Verkehrsort[]>(`karten/${art}.json`);
