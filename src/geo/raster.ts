/** Gepackte Raster aus geodaten/ lesen. Gegenstück zu packe16 und packe8 in scripts/daten/werkzeug.mjs. */
export interface Raster<T extends Int16Array | Uint8Array> { breite: number; hoehe: number; werte: T }

export async function entpacke(url: string): Promise<Uint8Array> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
}
/** Differenzen je Zeile aufsummieren. Zuerst liegen alle hohen, dann alle niedrigen Bytes. */
export function entrolle16(b: Uint8Array, breite: number): Int16Array {
  const n = b.length / 2, aus = new Int16Array(n);
  for (let i = 0; i < n; i += breite) { let v = 0; for (let x = i; x < i + breite; x++) { v += (b[x] << 8) | b[n + x]; aus[x] = v; } }
  return aus;
}

const speicher = new Map<string, Promise<unknown>>();
/** Jede Datei wird je Sitzung einmal geladen. Ein Fehlschlag wird nicht behalten, damit ein neuer Versuch möglich ist. */
export function einmal<T>(schluessel: string, lade: () => Promise<T>): Promise<T> {
  let p = speicher.get(schluessel) as Promise<T> | undefined;
  if (!p) { p = lade(); speicher.set(schluessel, p); p.catch(() => speicher.delete(schluessel)); }
  return p;
}
/** TopoJSON-Typen lassen `{}` als Eigenschaften zu. In den eigenen Dateien sind sie immer gesetzt. */
export const eigenschaften = <P extends object>(g: { properties?: P | {} }) => g.properties as P;
export const ladeJson = <T,>(pfad: string) => einmal(pfad, async () => { const r = await fetch(`/geo/${pfad}`); if (!r.ok) throw new Error(`${pfad}: ${r.status}`); return (await r.json()) as T; });

/** Raster mit 0,1 Grad, das Flächen durchnummeriert. 0 heißt ohne Fläche, sonst Nummer + 1. Rückgabe −1 für ohne. */
export const NB = 3600, NH = 1800;
const zelle = (r: Int16Array, x: number, y: number) => (y < 0 || y >= NH ? -1 : (r[y * NB + ((x + NB) % NB)] & 0xffff) - 1);
export const nummerRoh = (r: Int16Array, lon: number, lat: number) => zelle(r, Math.floor((lon + 180) * 10), Math.floor((90 - lat) * 10));
/** Nummer am Ort. An Küsten zählt auch die Nachbarzelle, weil das Raster dort gröber ist als das Land. */
export function nummerBei(r: Int16Array, [lon, lat]: [number, number]): number {
  const x = Math.floor((lon + 180) * 10), y = Math.floor((90 - lat) * 10), g = zelle(r, x, y); if (g >= 0) return g;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const n = zelle(r, x + dx, y + dy); if (n >= 0) return n; }
  return -1;
}

const B = 4096, H = 2048;
const lade16 = (name: string) => einmal(name, async (): Promise<Raster<Int16Array>> => ({ breite: B, hoehe: H, werte: entrolle16(await entpacke(`/geo/relief/${name}.dat`), B) }));
/** Mittlere Höhe je Zelle in Metern (Zelle am Äquator rund 10 km breit) */
export const ladeHoehe = () => lade16('hoehe');
/** Meeresspiegel, ab dem die Zelle mit dem Ozean verbunden und überflutet ist */
export const ladeSchwelle = () => lade16('schwelle');
/** 0 Land oder Meer, 1 See, 2 Gletscher und Eisschild */
export const ladeMaske = () => einmal('maske', async (): Promise<Raster<Uint8Array>> => ({ breite: B, hoehe: H, werte: await entpacke('/geo/relief/maske.dat') }));
/** Köppen-Geiger-Klasse 1 bis 30, 0 für Wasser */
export const ladeKlima = (stand: string) => einmal(`klima-${stand}`, async (): Promise<Raster<Uint8Array>> => ({ breite: 3600, hoehe: 1800, werte: await entpacke(`/geo/klima/${stand}.dat`) }));

/** Länge auf den Bereich von -180 bis unter 180 bringen */
export const normLon = (lon: number) => ((((lon + 180) % 360) + 360) % 360) - 180;
/** Wert der Zelle, in der der Punkt liegt */
export function wertBei(r: Raster<Int16Array | Uint8Array>, lon: number, lat: number): number {
  const x = Math.floor(((normLon(lon) + 180) / 360) * r.breite), y = Math.min(r.hoehe - 1, Math.max(0, Math.floor(((90 - lat) / 180) * r.hoehe)));
  return r.werte[y * r.breite + (x % r.breite)];
}
/** Profil entlang eines Breitenkreises. Jeder Wert ist das Mittel über `n` gleich lange Abschnitte. */
export function breitenProfil(r: Raster<Int16Array>, lat: number, n: number): Float32Array {
  const y = Math.min(r.hoehe - 1, Math.max(0, Math.floor(((90 - lat) / 180) * r.hoehe))), aus = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.floor((i * r.breite) / n), b = Math.max(a + 1, Math.floor(((i + 1) * r.breite) / n)); let s = 0; for (let x = a; x < b; x++) s += r.werte[y * r.breite + x]; aus[i] = s / (b - a); }
  return aus;
}
