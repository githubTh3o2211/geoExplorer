import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { entrolle16, type Raster } from '../../src/geo/raster.ts';

export const json = <T,>(p: string): T => JSON.parse(readFileSync(`geodaten/${p}`, 'utf8')) as T;
export const da = (p: string) => existsSync(`geodaten/${p}`);
export const lies = (p: string) => new Uint8Array(inflateRawSync(readFileSync(`geodaten/${p}`)));
export const raster16 = (p: string): Raster<Int16Array> => ({ breite: 4096, hoehe: 2048, werte: entrolle16(lies(p), 4096) });
export const raster8 = (p: string, breite: number, hoehe: number): Raster<Uint8Array> => ({ breite, hoehe, werte: lies(p) });
