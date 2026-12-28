import { ladeJson } from '../geo/raster';

export const AB = 1990;
export type Wirtschaftsfeld = 'bipp' | 'bauern' | 'energie' | 'fossil' | 'handel' | 'gaeste';
/** Je Land ein Wert für jedes Jahr ab 1990, null ohne Angabe */
export interface Kartendaten { ab: number; felder: Record<Wirtschaftsfeld, Record<string, (number | null)[]>> }
export const ladeKarte = () => ladeJson<Kartendaten>('wirtschaft/karte.json');
/** Anteile in %, die zusammen 100 ergeben. Jahre ohne vollständige Angaben fehlen. */
export type Anteile = [jahr: number, ...teile: number[]][];
export interface Profile { strom: Record<string, Anteile>; arbeit: Record<string, Anteile> }
export const ladeProfile = () => ladeJson<Profile>('wirtschaft/profile.json');
export interface Teil { name: string; farbe: string }
export const STROM: Teil[] = [{ name: 'Kohle', farbe: 'var(--mix-1)' }, { name: 'Erdöl', farbe: 'var(--mix-2)' }, { name: 'Erdgas', farbe: 'var(--mix-3)' }, { name: 'Kernkraft', farbe: 'var(--mix-4)' }, { name: 'Wasserkraft', farbe: 'var(--mix-5)' }, { name: 'Wind, Sonne, Biomasse, Erdwärme', farbe: 'var(--mix-6)' }];
export const ARBEIT: Teil[] = [{ name: 'Landwirtschaft', farbe: 'var(--mix-4)' }, { name: 'Industrie und Bau', farbe: 'var(--mix-5)' }, { name: 'Dienstleistungen', farbe: 'var(--mix-6)' }];
