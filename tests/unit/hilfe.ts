import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { entrolle16, type Raster } from '../../src/geo/raster.ts';
import { KB, OHNE, zelle, type Klima } from '../../src/klima/daten.ts';

export const json = <T,>(p: string): T => JSON.parse(readFileSync(`geodaten/${p}`, 'utf8')) as T;
export const da = (p: string) => existsSync(`geodaten/${p}`);
export const lies = (p: string) => new Uint8Array(inflateRawSync(readFileSync(`geodaten/${p}`)));
export const raster16 = (p: string): Raster<Int16Array> => ({ breite: 4096, hoehe: 2048, werte: entrolle16(lies(p), 4096) });
export const raster8 = (p: string, breite: number, hoehe: number): Raster<Uint8Array> => ({ breite, hoehe, werte: lies(p) });

let monate: [Int16Array[], Int16Array[]] | undefined;
/** Monatswerte wie `klimaBei`, nur aus den Dateien statt über den Server */
export function klimaAus([lon, lat]: readonly [number, number]): Klima | null {
  const lade = (f: string) => Array.from({ length: 12 }, (_, m) => entrolle16(lies(`klima/monat/${f}-${String(m + 1).padStart(2, '0')}.dat`), KB)); monate ??= [lade('t'), lade('p')];
  const i = zelle(lon, lat), [t, p] = monate.map((l) => l.map((w) => w[i])); return [...t, ...p].includes(OHNE) ? null : { t: t.map((x) => x / 10), p: p.map((x) => x / 10) };
}
