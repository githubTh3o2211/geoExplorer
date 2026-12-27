// Relief: Raster für den Globus (Höhe, Überflutungsschwelle, Wassermaske) und Höhenkacheln für die Karte.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { HB, HH, ZIEL, kB, ladeHoehen, liesConfig, ne, packe16, packe8, png, rastere, schreibe } from './werkzeug.mjs';

const GB = 4096, GH = 2048, KACHEL = 512, MAXZOOM = 5;

/** Mittelwert je Zielzelle. Die Zeilen sind in Länge und Breite gleichabständig, eine Gewichtung entfällt. */
function verkleinere(quelle, qb, qh, zb, zh) {
  const aus = new Int16Array(zb * zh);
  for (let y = 0; y < zh; y++) {
    const y0 = Math.floor((y * qh) / zh), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * qh) / zh));
    for (let x = 0; x < zb; x++) {
      const x0 = Math.floor((x * qb) / zb), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * qb) / zb));
      let s = 0; for (let r = y0; r < y1; r++) for (let c = x0; c < x1; c++) s += quelle[r * qb + c];
      aus[y * zb + x] = Math.round(s / ((y1 - y0) * (x1 - x0)));
    }
  }
  return aus;
}

/**
 * Überflutungsschwelle: der niedrigste Meeresspiegel, bei dem eine Zelle mit dem offenen Ozean verbunden ist.
 * Das ist der günstigste Weg vom tiefsten Punkt des Weltmeers, bewertet nach seiner höchsten Stelle (Priority Flood mit Eimern).
 */
function schwelle(h, b, hh) {
  const MIN = -12000, eimer = Array.from({ length: 22000 }, () => []), t = new Int16Array(h.length).fill(32767);
  let start = 0; for (let i = 1; i < h.length; i++) if (h[i] < h[start]) start = i;
  t[start] = h[start]; eimer[h[start] - MIN].push(start);
  for (let e = 0; e < eimer.length; e++) for (let k = 0; k < eimer[e].length; k++) {
    const i = eimer[e][k], x = i % b, y = (i / b) | 0;
    for (let dy = -1; dy <= 1; dy++) { const ny = y + dy; if (ny < 0 || ny >= hh) continue;
      for (let dx = -1; dx <= 1; dx++) { const j = ny * b + ((x + dx + b) % b); if (t[j] !== 32767) continue; t[j] = Math.max(h[j], e + MIN); eimer[t[j] - MIN].push(j); } }
  }
  return t;
}

if (isMainThread) {
  const hoehen = await ladeHoehen();
  const laender = ne('admin_0_countries_deu'), seen = ne('lakes');

  // 1. Raster für den Globus
  const g = verkleinere(hoehen, HB, HH, GB, GH), land = new Uint8Array(GB * GH), maske = new Uint8Array(GB * GH);
  for (const f of laender) rastere(f.geometry, GB, GH, (i) => { land[i] = 1; });
  // Vor dem Fluten: Meereszellen liegen unter Null, bekannte Meerengen bekommen ihre Schwellentiefe.
  const flut = Int16Array.from(g, (v, i) => (land[i] ? v : Math.min(v, -1)));
  for (const { von, nach, tiefe } of liesConfig('meerengen.yaml')) {
    const zelle = ([lon, lat]) => [((lon + 180) / 360) * GB, ((90 - lat) / 180) * GH], [x1, y1] = zelle(von), [x2, y2] = zelle(nach), n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 3);
    for (let i = 0; i <= n; i++) { const c = Math.floor(y1 + ((y2 - y1) * i) / n) * GB + Math.floor(x1 + ((x2 - x1) * i) / n); flut[c] = Math.min(flut[c], tiefe); }
  }
  const t = schwelle(flut, GB, GH);
  // Bei heutigem Stand (0 m) soll die Küste genau der Landmaske entsprechen.
  for (let i = 0; i < t.length; i++) t[i] = land[i] ? Math.max(t[i], 1) : t[i] > 0 && g[i] < 60 && !kaspisch(i) ? 0 : t[i];
  for (const f of seen) if (f.properties.scalerank <= 4) rastere(f.geometry, GB, GH, (i) => { if (land[i]) maske[i] = 1; });
  for (let i = 0; i < t.length; i++) if (kaspisch(i) && !land[i]) maske[i] = 1;
  // Eis: Gletscherflächen aus Natural Earth, dazu alles Land südlich von 60° S.
  for (const f of ne('glaciated_areas')) if (f.geometry) rastere(f.geometry, GB, GH, (i) => { if (land[i]) maske[i] = 2; });
  for (let i = Math.floor((150 / 180) * GH) * GB; i < t.length; i++) if (land[i]) maske[i] = 2;
  console.log('Relief', kB(schreibe('relief/hoehe.dat', packe16(g, GB))), 'Schwelle', kB(schreibe('relief/schwelle.dat', packe16(t, GB))), 'Maske', kB(schreibe('relief/maske.dat', packe8(maske))));

  // 2. Kacheln. Küstenlinie an die Karte angleichen: Land mindestens 1 m, Meer höchstens -1 m.
  const landFein = new Uint8Array(HB * HH);
  for (const f of laender) rastere(f.geometry, HB, HH, (i) => { landFein[i] = 1; });
  const stufen = [{ b: HB, h: HH, d: hoehen }];
  for (let i = 0; i < hoehen.length; i++) hoehen[i] = landFein[i] ? Math.max(1, hoehen[i]) : Math.min(-1, hoehen[i]);
  while (stufen.at(-1).b > 700) {
    const { b, h, d } = stufen.at(-1), nb = b >> 1, nh = h >> 1, z = new Int16Array(new SharedArrayBuffer(nb * nh * 2));
    for (let y = 0; y < nh; y++) for (let x = 0; x < nb; x++) { const i = 2 * y * b + 2 * x; z[y * nb + x] = Math.round((d[i] + d[i + 1] + d[i + b] + d[i + b + 1]) / 4); }
    stufen.push({ b: nb, h: nh, d: z });
  }
  rmSync(join(ZIEL, 'hoehe'), { recursive: true, force: true });
  const arbeit = []; for (let z = 0; z <= MAXZOOM; z++) for (let x = 0; x < 2 ** z; x++) { mkdirSync(join(ZIEL, 'hoehe', `${z}/${x}`), { recursive: true }); for (let y = 0; y < 2 ** z; y++) arbeit.push([z, x, y]); }
  // Höchstens die Hälfte der Kerne, damit der Rechner bedienbar bleibt.
  const n = Math.max(1, Math.min(8, availableParallelism() >> 1));
  const groessen = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, fehler) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { stufen, arbeit: arbeit.filter((_, i) => i % n === k) } });
    w.on('message', ok); w.on('error', fehler);
  })));
  console.log('Höhenkacheln', arbeit.length, kB(groessen.reduce((a, b) => a + b, 0)));
} else {
  const { stufen, arbeit } = workerData; let summe = 0;
  for (const [z, kx, ky] of arbeit) {
    const welt = KACHEL * 2 ** z, { b, h, d } = stufen.findLast((s) => s.b >= welt) ?? stufen[0], rgb = Buffer.alloc(KACHEL * KACHEL * 3);
    for (let y = 0; y < KACHEL; y++) {
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ky * KACHEL + y + 0.5)) / welt))) * 180) / Math.PI;
      const fy = Math.min(h - 1.001, Math.max(0, ((90 - lat) / 180) * h - 0.5)), y0 = Math.floor(fy), ay = fy - y0;
      for (let x = 0; x < KACHEL; x++) {
        const fx = ((kx * KACHEL + x + 0.5) / welt) * b - 0.5, x0 = Math.floor(fx), ax = fx - x0, c0 = (x0 + b) % b, c1 = (x0 + 1) % b;
        const v = Math.round((d[y0 * b + c0] * (1 - ax) + d[y0 * b + c1] * ax) * (1 - ay) + (d[(y0 + 1) * b + c0] * (1 - ax) + d[(y0 + 1) * b + c1] * ax) * ay) + 32768, i = (y * KACHEL + x) * 3;
        rgb[i] = v >> 8; rgb[i + 1] = v & 255;
      }
    }
    const bild = png(rgb, KACHEL, KACHEL); summe += bild.length;
    writeFileSync(join(ZIEL, 'hoehe', `${z}/${kx}/${ky}.png`), bild);
  }
  parentPort.postMessage(summe);
}

/** Das Kaspische Meer ist ein See ohne Verbindung zum Ozean, in Natural Earth aber vom Land ausgespart. */
function kaspisch(i) { const lon = ((i % GB) / GB) * 360 - 180, lat = 90 - (((i / GB) | 0) / GH) * 180; return lon > 46 && lon < 55.5 && lat > 36 && lat < 47.6; }
