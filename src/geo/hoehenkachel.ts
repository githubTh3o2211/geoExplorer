import type { Punkt } from './geodaesie';
import { normLon } from './raster';

const Z = 5, K = 512, speicher = new Map<string, Promise<Uint8ClampedArray>>();
async function kachel(x: number, y: number) {
  const r = await fetch(`/geo/hoehe/${Z}/${x}/${y}.png`); if (!r.ok) throw new Error(`Höhenkachel ${x}/${y}: ${r.status}`);
  const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(K, K).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(b, 0, 0); b.close(); return c.getImageData(0, 0, K, K).data;
}
/** Lage eines Orts im Kachelgitter: Kachel und Bildpunkt darin */
export function kachelVon([lon, lat]: Punkt) {
  const n = K * 2 ** Z, px = Math.min(n - 1, Math.floor(((normLon(lon) + 180) / 360) * n)), s = Math.sin((lat * Math.PI) / 180), py = Math.min(n - 1, Math.max(0, Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n)));
  return { x: Math.floor(px / K), y: Math.floor(py / K), i: ((py % K) * K + (px % K)) * 4 };
}
/** Höhe aus den Kartenkacheln, je nach Breite über etwa 1 bis 2 km gemittelt. Jenseits von 85° gibt es keine Kacheln. */
export async function hoeheBei(p: Punkt): Promise<number | null> {
  if (Math.abs(p[1]) > 85) return null;
  const { x, y, i } = kachelVon(p), s = `${x}/${y}`; let d = speicher.get(s);
  if (!d) { if (speicher.size > 24) speicher.delete(speicher.keys().next().value!); d = kachel(x, y); speicher.set(s, d); d.catch(() => speicher.delete(s)); }
  const w = await d; return w[i] * 256 + w[i + 1] - 32768;
}
