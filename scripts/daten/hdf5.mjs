// Liest einzelne Blöcke aus einer entfernten HDF5-Datei (netCDF-4), ohne sie ganz zu laden.
// Umfang: Superblock 2, Objektköpfe der Version 2, Blockverzeichnis als B-Baum der Version 1, Filter Deflate, 32-Bit-Gleitkomma.
// Format: https://support.hdfgroup.org/documentation/hdf5/latest/_f_m_t3.html
import { inflateSync } from 'node:zlib';

const STUECK = 1 << 17;
export const entpacke = (block) => { const d = inflateSync(block); return new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)); };
export async function hdf5(url, kopf = {}) {
  const cache = new Map();
  const hole = async (von, laenge) => { for (let i = 1; ; i++) try { const r = await fetch(url, { headers: { ...kopf, range: `bytes=${von}-${von + laenge - 1}` }, signal: AbortSignal.timeout(90_000) }); if (r.status !== 206) throw Object.assign(new Error(`Antwort ${r.status}`), { warte: Number(r.headers.get('retry-after')) || 0 }); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i >= 9) throw e; await new Promise((s) => setTimeout(s, Math.max((e.warte ?? 0) * 1000, 4000 * i))); } };
  const stueck = (n) => { if (!cache.has(n)) cache.set(n, hole(n * STUECK, STUECK)); return cache.get(n); };
  /** Kleine Verwaltungsbereiche kommen aus dem Stückspeicher */
  const lies = async (von, laenge) => { const a = Math.floor(von / STUECK), z = Math.floor((von + laenge - 1) / STUECK), t = []; for (let n = a; n <= z; n++) t.push(await stueck(n)); const b = t.length > 1 ? Buffer.concat(t) : t[0]; return b.subarray(von - a * STUECK, von - a * STUECK + laenge); };
  const u64 = (b, o) => Number(b.readBigUInt64LE(o)), zahl = (b, o, n) => (n === 1 ? b[o] : n === 2 ? b.readUInt16LE(o) : n === 4 ? b.readUInt32LE(o) : u64(b, o));

  /** Alle Nachrichten eines Objektkopfs samt Fortsetzungen */
  async function objekt(ort) {
    const k = await lies(ort, 64); if (k.toString('latin1', 0, 4) !== 'OHDR' || k[4] !== 2) throw new Error(`HDF5: kein Objektkopf bei ${ort}`);
    const f = k[5]; let p = 6; if (f & 32) p += 16; if (f & 16) p += 4; const n = 1 << (f & 3), laenge = zahl(k, p, n); p += n;
    const teile = [[ort + p, laenge]], aus = [];
    for (let t; (t = teile.shift());) {
      const b = await lies(...t);
      for (let q = 0; q + 4 <= b.length;) { const art = b[q], m = b.readUInt16LE(q + 1); q += 4 + (f & 4 ? 2 : 0); if (q + m > b.length) break; const d = b.subarray(q, q + m); if (art === 0x10) teile.push([u64(d, 0) + 4, u64(d, 8) - 8]); else if (art) aus.push([art, d]); q += m; }
    }
    return aus;
  }
  const sb = await lies(0, 48); if (sb[8] !== 2 && sb[8] !== 3) throw new Error('HDF5: unerwarteter Superblock');
  const variablen = new Map(), wurzel = await objekt(u64(sb, 36));
  const verknuepfung = (b, o) => { const f = b[o + 1]; let p = o + 2; if (f & 8) p++; if (f & 4) p += 8; if (f & 16) p++; const n = 1 << (f & 3), l = zahl(b, p, n); p += n; return { name: b.toString('utf8', p, p + l), ort: u64(b, p + l), ende: p + l + 8 }; };
  for (const [art, d] of wurzel) {
    if (art === 6) { const v = verknuepfung(d, 0); variablen.set(v.name, v.ort); }
    if (art !== 2) continue;
    // Viele Verknüpfungen liegen dicht in einem einzigen Block eines „fractal heap“
    const heap = u64(d, 2 + (d[1] & 1 ? 8 : 0)); if (heap > 2 ** 52) continue; const h = await lies(heap, 160), groesse = u64(h, 112), block = u64(h, 132), b = await lies(block, groesse);
    if (h.toString('latin1', 0, 4) !== 'FRHP' || h.readUInt16LE(140) !== 0 || b.toString('latin1', 0, 4) !== 'FHDB') throw new Error('HDF5: unerwarteter Aufbau der Gruppe');
    for (let p = 13 + Math.ceil(h.readUInt16LE(128) / 8) + (h[9] & 2 ? 4 : 0); b[p] === 1;) { const v = verknuepfung(b, p); variablen.set(v.name, v.ort); p = v.ende; }
  }
  async function feld(name) {
    if (!variablen.has(name)) throw new Error(`HDF5: ${name} fehlt`); let form, block, baum, filter = [];
    for (const [art, d] of await objekt(variablen.get(name))) {
      if (art === 1) form = Array.from({ length: d[1] }, (_, i) => u64(d, (d[0] === 2 ? 4 : 8) + i * 8));
      if (art === 3 && ((d[0] & 15) !== 1 || d.readUInt32LE(4) !== 4)) throw new Error(`HDF5: ${name} ist keine 32-Bit-Gleitkommazahl`);
      if (art === 8) { if (d[0] !== 3 || d[1] !== 2) throw new Error(`HDF5: ${name} ist nicht in Blöcken abgelegt`); baum = u64(d, 3); block = Array.from({ length: d[2] - 1 }, (_, i) => d.readUInt32LE(11 + i * 4)); }
      if (art === 11) { let p = 2; for (let i = 0; i < d[1]; i++) { const id = d.readUInt16LE(p); p += 2; const lang = id >= 256 ? d.readUInt16LE((p += 2) - 2) : 0; const w = d.readUInt16LE(p + 2); p += 4 + lang + w * 4; filter.push(id); } }
    }
    if (filter.some((f) => f !== 1)) throw new Error(`HDF5: Filter ${filter} nicht unterstützt`);
    const n = form.length, satz = 8 + (n + 1) * 8, kleiner = (a, b) => { for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] < b[i]; return false; };
    /** Ort und Länge des Blocks, der bei `ab` beginnt */
    async function finde(ab) {
      for (let ort = baum; ;) {
        const k = await lies(ort, 24), z = k.readUInt16LE(6); if (k.toString('latin1', 0, 4) !== 'TREE' || k[4] !== 1) throw new Error('HDF5: kein Blockverzeichnis'); const b = await lies(ort + 24, z * (satz + 8) + satz), s = (i) => i * (satz + 8), start = (i) => Array.from({ length: n }, (_, j) => u64(b, s(i) + 8 + j * 8));
        let i = z - 1; while (i > 0 && kleiner(ab, start(i))) i--;
        if (k[5] === 0) { if (start(i).some((v, j) => v !== ab[j])) return null; return { laenge: b.readUInt32LE(s(i)), maske: b.readUInt32LE(s(i) + 4), ort: u64(b, s(i) + satz) }; }
        ort = u64(b, s(i) + satz);
      }
    }
    /** Block so, wie er in der Datei liegt. Entpacken: `entpacke` */
    async function liesBlock(ab) { const e = await finde(ab); if (!e) return null; if (e.maske) throw new Error('HDF5: Block mit ausgelassenen Filtern'); return hole(e.ort, e.laenge); }
    return { form, block, filter, liesBlock };
  }
  return { namen: [...variablen.keys()], feld };
}
