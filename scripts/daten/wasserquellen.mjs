// HydroATLAS 1.0 (Linke et al. 2019): Teileinzugsgebiete der Stufe 6 und die Hauptläufe der Flüsse darin.
// Beide Archive sind mehrere Gigabyte groß. Per Teilabruf kommen nur die nötigen Dateien, große Tabellen werden im Strom gelesen und nicht gespeichert.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { createInflateRaw } from 'node:zlib';
import { roh } from './werkzeug.mjs';

const GEBIETE = 'https://ndownloader.figshare.com/files/20087237', FLUESSE = 'https://ndownloader.figshare.com/files/20087486', REGIONEN = ['af', 'ar', 'as', 'au', 'eu', 'gr', 'na', 'sa_north', 'sa_south', 'si'];
/** Flüsse mit kleinerem Einzugsgebiet (km²) werden nicht gebraucht */
const AB = 100;
async function teil(url, von, bis) { for (let i = 1; ; i++) try { const r = await fetch(url, { headers: { range: `bytes=${von}-${bis}` } }); if (r.status !== 206) throw new Error(`Antwort ${r.status}`); return r; } catch (e) { if (i >= 4) throw new Error(`HydroATLAS: ${e.message}`); await new Promise((s) => setTimeout(s, 2000 * i)); } }
const puffer = async (...a) => Buffer.from(await (await teil(...a)).arrayBuffer());
/** Inhaltsverzeichnis des entfernten ZIP: Name → Anfang und gepackte Länge */
async function verzeichnis(url) {
  const groesse = Number((await teil(url, 0, 0)).headers.get('content-range').split('/')[1]), ende = await puffer(url, groesse - 70000, groesse - 1), z64 = ende.lastIndexOf(Buffer.from('PK\x06\x06', 'latin1')), z32 = ende.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'));
  const [laenge, ab] = z64 >= 0 ? [Number(ende.readBigUInt64LE(z64 + 40)), Number(ende.readBigUInt64LE(z64 + 48))] : [ende.readUInt32LE(z32 + 12), ende.readUInt32LE(z32 + 16)], c = await puffer(url, ab, ab + laenge - 1), aus = new Map();
  for (let i = 0; i < c.length && c.readUInt32LE(i) === 0x02014b50;) {
    let gepackt = c.readUInt32LE(i + 20), voll = c.readUInt32LE(i + 24), anfang = c.readUInt32LE(i + 42); const n = c.readUInt16LE(i + 28), x = c.readUInt16LE(i + 30), k = c.readUInt16LE(i + 32); let p = i + 46 + n;
    for (const e = p + x; p < e; p += 4 + c.readUInt16LE(p + 2)) if (c.readUInt16LE(p) === 1) { let q = p + 4; const acht = () => { q += 8; return Number(c.readBigUInt64LE(q - 8)); }; if (voll === 0xffffffff) voll = acht(); if (gepackt === 0xffffffff) gepackt = acht(); if (anfang === 0xffffffff) anfang = acht(); }
    aus.set(c.toString('utf8', i + 46, i + 46 + n).split('/').at(-1), { anfang, gepackt }); i += 46 + n + x + k;
  }
  return aus;
}
async function strom(url, v, name) {
  const e = v.get(name); if (!e) throw new Error(`HydroATLAS: ${name} fehlt`); const kopf = await puffer(url, e.anfang, e.anfang + 29), ab = e.anfang + 30 + kopf.readUInt16LE(26) + kopf.readUInt16LE(28);
  return Readable.fromWeb((await teil(url, ab, ab + e.gepackt - 1)).body).pipe(createInflateRaw());
}
const alles = async (...a) => { const t = []; for await (const b of await strom(...a)) t.push(b); return Buffer.concat(t); };
/** Liest eine dBASE-Tabelle im Strom und ruft `je(werte, nr)` mit den Zahlen der gewünschten Spalten auf */
async function tabelle(url, v, name, spalten, je) {
  let rest = Buffer.alloc(0), satz = 0, plan = null, nr = 0;
  for await (const b of await strom(url, v, name)) {
    rest = rest.length ? Buffer.concat([rest, b]) : b; let p = 0;
    if (!plan) { if (rest.length < 10 || rest.length < rest.readUInt16LE(8)) continue; plan = new Map(); satz = rest.readUInt16LE(10); let o = 1; for (let i = 32; rest[i] !== 13; i += 32) { plan.set(rest.toString('latin1', i, i + 11).replace(/\0.*$/s, ''), [o, rest[i + 16]]); o += rest[i + 16]; } p = rest.readUInt16LE(8); plan = spalten.map((s) => { if (!plan.has(s)) throw new Error(`${name}: Spalte ${s} fehlt`); return plan.get(s); }); }
    for (; p + satz <= rest.length; p += satz) je(plan.map(([o, l]) => Number(rest.toString('latin1', p + o, p + o + l))), nr++);
    rest = rest.subarray(p);
  }
  return nr;
}

export async function holeWasser() {
  mkdirSync(roh('hydro'), { recursive: true }); const lege = (n, d) => { writeFileSync(roh(`hydro/${n}.teil`), d); renameSync(roh(`hydro/${n}.teil`), roh(`hydro/${n}`)); console.log('HydroATLAS', n, `${Math.round(d.length / 1e6)} MB`); };
  if (existsSync(roh('hydro/laeufe.json')) && existsSync(roh('hydro/lev06.shp')) && existsSync(roh('hydro/lev06.dbf'))) return;
  const vg = await verzeichnis(GEBIETE), vf = await verzeichnis(FLUESSE); for (const e of ['dbf', 'shp']) if (!existsSync(roh(`hydro/lev06.${e}`))) lege(`lev06.${e}`, await alles(GEBIETE, vg, `BasinATLAS_v10_lev06.${e}`));
  // Jeder Flussabschnitt nennt sein Gebiet der Stufe 12. Die ersten sechs Ziffern des Pfafstetter-Codes sind das Gebiet der Stufe 6.
  const sechs = new Map(); await tabelle(GEBIETE, vg, 'BasinATLAS_v10_lev12.dbf', ['HYBAS_ID', 'PFAF_ID'], ([id, pfaf]) => sechs.set(id, Math.floor(pfaf / 1e6))); console.log('HydroATLAS', sechs.size, 'Gebiete der Stufe 12');
  const laeufe = {};
  for (const r of REGIONEN) {
    const abschnitte = new Map(), zufluss = new Map(), muendung = new Map();
    const n = await tabelle(FLUESSE, vf, `RiverATLAS_v10_${r}.dbf`, ['HYRIV_ID', 'NEXT_DOWN', 'UPLAND_SKM', 'HYBAS_L12'], ([id, ab, flaeche, l12], nr) => {
      if (flaeche < AB) return; const g = sechs.get(l12); if (g === undefined) return; abschnitte.set(id, { id, flaeche, g, nr }); if (ab) { const z = zufluss.get(ab); if (z) z.push(id); else zufluss.set(ab, [id]); } if (flaeche > (muendung.get(g)?.flaeche ?? 0)) muendung.set(g, abschnitte.get(id));
    });
    // Von der Mündung jedes Gebiets immer dem Zufluss mit dem größten Einzugsgebiet nach, bis der Lauf das Gebiet verlässt
    const ketten = new Map(); for (const [g, m] of muendung) { const k = []; for (let a = m; a; a = (zufluss.get(a.id) ?? []).map((i) => abschnitte.get(i)).filter((z) => z.g === g).sort((x, y) => y.flaeche - x.flaeche)[0]) k.push(a.nr); ketten.set(g, k.reverse()); }
    const shp = await alles(FLUESSE, vf, `RiverATLAS_v10_${r}.shp`), ort = new Float64Array(n); for (let p = 100, i = 0; p < shp.length; i++) { ort[i] = p + 8; p += 8 + shp.readInt32BE(p + 4) * 2; }
    const punkte = (nr) => { const p = ort[nr], teile = shp.readInt32LE(p + 36), z = shp.readInt32LE(p + 40), a = p + 44 + teile * 4; if (teile !== 1) throw new Error(`${r}: Abschnitt mit ${teile} Teilen`); return Array.from({ length: z }, (_, i) => [shp.readDoubleLE(a + i * 16), shp.readDoubleLE(a + i * 16 + 8)]); };
    for (const [g, k] of ketten) { const l = []; for (const nr of k) for (const q of punkte(nr)) if (!l.length || l.at(-1)[0] !== q[0] || l.at(-1)[1] !== q[1]) l.push(q); laeufe[g] = l.map(([x, y]) => [Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]); }
    console.log('HydroATLAS Flüsse', r, n, 'Abschnitte,', ketten.size, 'Hauptläufe');
  }
  lege('laeufe.json', Buffer.from(JSON.stringify(laeufe)));
}
