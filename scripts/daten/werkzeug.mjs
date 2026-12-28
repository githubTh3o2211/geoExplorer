// Gemeinsame Werkzeuge der Datenpipeline: Pfade, Raster, Topologien, PNG.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateRawSync, deflateSync } from 'node:zlib';
import { fromFile } from 'geotiff';
import { topology } from 'topojson-server';
import { filter, filterWeight, presimplify, quantile, simplify } from 'topojson-simplify';
import { feature, quantize } from 'topojson-client';
import { geoArea } from 'd3-geo';
import { parse } from 'yaml';

export const WURZEL = fileURLToPath(new URL('../..', import.meta.url));
export const ROH = join(WURZEL, '.cache/roh'), ZWISCHEN = join(WURZEL, '.cache/zwischen'), ZIEL = join(WURZEL, 'geodaten');
export const roh = (f) => join(ROH, f);
export const liesJson = (f) => JSON.parse(readFileSync(roh(f), 'utf8'));
export const liesConfig = (f) => parse(readFileSync(join(WURZEL, 'config', f), 'utf8'));
export const ne = (name) => liesJson(`ne_10m_${name}.geojson`).features;

export function schreibe(name, daten) {
  const p = join(ZIEL, name);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, typeof daten === 'string' || Buffer.isBuffer(daten) ? daten : JSON.stringify(daten));
  return statSync(p).size;
}
export const kB = (n) => `${Math.round(n / 1024)} kB`;
export const runde = (v, stellen = 4) => (v === null || !Number.isFinite(v) ? null : Number(v.toPrecision(stellen)));

/** Kennung eines Natural-Earth-Gebiets nach ISO 3166-1. Ohne eigenen Code gibt es keine Länderseite. */
const SONDER = { KOS: 'XKX', PSX: 'PSE', SDS: 'SSD', SAH: 'ESH', ALD: 'ALA' };
export function isoVon(p) {
  if (SONDER[p.ADM0_A3]) return SONDER[p.ADM0_A3];
  if (p.ISO_A3_EH === '-99') return null;
  // Teilgebiete ohne eigenen Code tragen den Code des Mutterlands. Nur das Hauptgebiet soll ihn behalten.
  return p.ISO_A3_EH === p.ADM0_A3 ? p.ISO_A3_EH : null;
}

/**
 * Rastert Flächen auf ein Gitter in Länge und Breite (Zeile 0 = Norden).
 * Eine Zelle gehört zur Fläche, wenn ihr Mittelpunkt innerhalb liegt (Gerade-Ungerade-Regel über alle Ringe).
 */
export function rastere(geometrie, breite, hoehe, male) {
  const zeilen = new Map(), dy = 180 / hoehe, dx = 360 / breite;
  const polygone = geometrie.type === 'Polygon' ? [geometrie.coordinates] : geometrie.type === 'MultiPolygon' ? geometrie.coordinates : [];
  for (const polygon of polygone) for (const ring of polygon) for (let i = 1; i < ring.length; i++) {
    let [x1, y1] = ring[i - 1], [x2, y2] = ring[i];
    if (y1 === y2) continue;
    if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1];
    // Mitte der Zeile r liegt bei 90 - (r + 0,5) * dy. Untere Grenze eingeschlossen, obere nicht.
    const erste = Math.max(0, Math.floor((90 - y2) / dy - 0.5) + 1), letzte = Math.min(hoehe - 1, Math.floor((90 - y1) / dy - 0.5));
    for (let r = erste; r <= letzte; r++) {
      const y = 90 - (r + 0.5) * dy, x = x1 + ((y - y1) / (y2 - y1)) * (x2 - x1);
      let z = zeilen.get(r); if (!z) zeilen.set(r, (z = [])); z.push(x);
    }
  }
  for (const [r, xs] of zeilen) {
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const von = Math.max(0, Math.ceil((xs[i] + 180) / dx - 0.5)), bis = Math.min(breite - 1, Math.ceil((xs[i + 1] + 180) / dx - 0.5) - 1);
      for (let c = von; c <= bis; c++) male(r * breite + c);
    }
  }
}

/** Ganzzahlige Höhen in Metern aus ETOPO 2022 (60 Bogensekunden), einmal gelesen und zwischengespeichert. */
export const HB = 21600, HH = 10800;
export async function ladeHoehen() {
  const datei = join(ZWISCHEN, 'etopo60s.i16');
  const puffer = new SharedArrayBuffer(HB * HH * 2), hoehen = new Int16Array(puffer);
  try {
    if (statSync(datei).size === HB * HH * 2) { new Uint8Array(puffer).set(readFileSync(datei)); return hoehen; }
  } catch { /* noch nicht vorhanden */ }
  const bild = await (await fromFile(roh('etopo60s.tif'))).getImage();
  if (bild.getWidth() !== HB || bild.getHeight() !== HH) throw new Error(`Unerwartete Größe ${bild.getWidth()} × ${bild.getHeight()}`);
  const [w, , , n] = bild.getBoundingBox();
  if (Math.abs(w + 180) > 0.01 || Math.abs(n - 90) > 0.01) throw new Error('Unerwartete Lage des Höhenrasters');
  const STREIFEN = 1080;
  for (let y = 0; y < HH; y += STREIFEN) {
    const [z] = await bild.readRasters({ window: [0, y, HB, y + STREIFEN] });
    for (let i = 0; i < z.length; i++) hoehen[y * HB + i] = Math.round(z[i]);
  }
  mkdirSync(ZWISCHEN, { recursive: true });
  writeFileSync(datei, Buffer.from(puffer));
  return hoehen;
}

/** Topologie aus GeoJSON-Ebenen. `behalten` ist der Anteil der Stützpunkte, der übrig bleibt. */
export function baueTopologie(ebenen, { behalten = 1, raster = 1e5, inseln = 0, schone } = {}) {
  let t = topology(Object.fromEntries(Object.entries(ebenen).map(([k, features]) => [k, { type: 'FeatureCollection', features }])));
  if (behalten < 1) {
    t = presimplify(t);
    const grenze = quantile(t, behalten); // quantile zählt vom größten Gewicht abwärts
    // Kleinstaaten behalten alle Punkte, sonst schrumpfen Atolle und Vatikanstadt auf einen Strich.
    if (schone) for (const o of Object.values(t.objects)) for (const g of o.geometries) if (schone(g.properties)) for (const a of (g.arcs ?? []).flat(3)) for (const p of t.arcs[a < 0 ? ~a : a]) p[2] = Infinity;
    if (inseln) t = filter(t, filterWeight(t, inseln));
    t = simplify(t, grenze);
  }
  t = quantize(t, raster);
  // Winzige Flächen können beim Vereinfachen umklappen und gelten dann als ganze Kugel ohne diese Fläche: weglassen.
  if (behalten < 1) for (const o of Object.values(t.objects)) for (const g of o.geometries) {
    const gut = (arcs) => geoArea(feature(t, { type: 'Polygon', arcs })) < 2 * Math.PI;
    if (g.type === 'MultiPolygon') g.arcs = g.arcs.filter(gut); else if (g.type === 'Polygon' && !gut(g.arcs)) { g.type = 'MultiPolygon'; g.arcs = []; }
  }
  return t;
}

const block = (art, daten) => {
  const b = Buffer.alloc(daten.length + 12);
  b.writeUInt32BE(daten.length, 0); b.write(art, 4, 'latin1'); daten.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + daten.length)), 8 + daten.length);
  return b;
};
/** PNG aus RGB-Daten (8 Bit). Je Zeile gewinnt der Filter mit der kleinsten Summe. */
export function png(rgb, breite, hoehe) {
  const zeile = breite * 3, aus = Buffer.alloc((zeile + 1) * hoehe), probe = [1, 2, 4].map((art) => ({ art, b: Buffer.alloc(zeile) }));
  for (let y = 0; y < hoehe; y++) {
    const s = y * zeile; let beste = probe[0], min = Infinity;
    for (const p of probe) {
      let summe = 0;
      for (let i = 0; i < zeile; i++) {
        const a = i >= 3 ? rgb[s + i - 3] : 0, b = y ? rgb[s + i - zeile] : 0;
        let v;
        if (p.art === 1) v = a; else if (p.art === 2) v = b;
        else { const c = i >= 3 && y ? rgb[s + i - zeile - 3] : 0, q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
        const d = (rgb[s + i] - v) & 255; p.b[i] = d; summe += d < 128 ? d : 256 - d;
      }
      if (summe < min) { min = summe; beste = p; }
    }
    aus[y * (zeile + 1)] = beste.art; beste.b.copy(aus, y * (zeile + 1) + 1);
  }
  const kopf = Buffer.alloc(13); kopf.writeUInt32BE(breite, 0); kopf.writeUInt32BE(hoehe, 4); kopf[8] = 8; kopf[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), block('IHDR', kopf), block('IDAT', deflateSync(aus, { level: 7 })), block('IEND', Buffer.alloc(0))]);
}

/** Ganzzahlraster als Differenzen je Zeile, nach Bytes getrennt, mit Deflate gepackt. Gegenstück: src/geo/raster.ts */
export function packe16(werte, breite) {
  const n = werte.length, b = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) { const d = (werte[i] - (i % breite ? werte[i - 1] : 0)) & 0xffff; b[i] = d >> 8; b[n + i] = d & 255; }
  return deflateRawSync(b, { level: 9 });
}
export const packe8 = (werte) => deflateRawSync(Buffer.from(werte.buffer, werte.byteOffset, werte.length), { level: 9 });
