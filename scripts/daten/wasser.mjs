// Wasser an Land: Einzugsgebiete, Fließwege und Hauptläufe aus HydroATLAS, benannt nach Natural Earth.
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { baueTopologie, kB, liesConfig, liesJson, ne, packe16, rastere, roh, runde, schreibe, ZIEL } from './werkzeug.mjs';

// --- Tabelle der Teilgebiete
const dbf = readFileSync(roh('hydro/lev06.dbf')), N = dbf.readUInt32LE(4), KOPF = dbf.readUInt16LE(8), SATZ = dbf.readUInt16LE(10), spalte = new Map();
for (let i = 32, o = 1; dbf[i] !== 13; i += 32) { spalte.set(dbf.toString('latin1', i, i + 11).replace(/\0.*$/s, ''), [o, dbf[i + 16]]); o += dbf[i + 16]; }
const hol = (n) => { const [o, l] = spalte.get(n); return Array.from({ length: N }, (_, i) => Number(dbf.toString('latin1', KOPF + i * SATZ + o, KOPF + i * SATZ + o + l))); };
const id = hol('HYBAS_ID'), nr = new Map(id.map((v, i) => [v, i])), ab = hol('NEXT_DOWN').map((v) => (v ? nr.get(v) : -1)), haupt = hol('MAIN_BAS').map((v) => nr.get(v)), pfaf = hol('PFAF_ID'), flaeche = hol('UP_AREA'), endo = hol('ENDO'), weg = hol('DIST_SINK');
if (ab.includes(undefined) || haupt.includes(undefined)) throw new Error('Fließweg zeigt auf ein unbekanntes Gebiet');
const ohne = (a) => a.map((v) => (v <= -999 ? null : v));
const werte = { q: hol('dis_m3_pyr').map((v) => runde(v, 3)), qmin: hol('dis_m3_pmn').map((v) => runde(v, 3)), qmax: hol('dis_m3_pmx').map((v) => runde(v, 3)), abfluss: ohne(hol('run_mm_syr')), grund: ohne(hol('gwt_cm_sav')).map((v) => v && Math.round(v / 10) / 10), see: ohne(hol('lka_pc_sse')).map((v) => v && v / 10), eis: ohne(hol('gla_pc_sse')) };

// --- Flächen: Raster zum Nachschlagen (0,1 Grad) und Umrisse zum Zeichnen
const shp = readFileSync(roh('hydro/lev06.shp')), geo = []; let p = 100;
for (let i = 0; i < N; i++) {
  const laenge = shp.readInt32BE(p + 4) * 2, a = p + 8, teile = shp.readInt32LE(a + 36), punkte = shp.readInt32LE(a + 40), t = Array.from({ length: teile }, (_, k) => shp.readInt32LE(a + 44 + k * 4)), xy = a + 44 + teile * 4; t.push(punkte);
  const ringe = t.slice(0, -1).map((von, k) => { const r = []; for (let j = von; j < t[k + 1]; j++) r.push([shp.readDoubleLE(xy + j * 16), shp.readDoubleLE(xy + j * 16 + 8)]); return r; });
  geo.push(ringe); p += 8 + laenge;
}
const B = 3600, H = 1800, raster = new Uint16Array(B * H); geo.forEach((ringe, i) => rastere({ type: 'Polygon', coordinates: ringe }, B, H, (z) => { raster[z] = i + 1; }));
console.log('Teilgebiete', N, kB(schreibe('wasser/gebiete.dat', packe16(new Int16Array(raster.buffer), B))));
// Shapefile: Außenringe laufen im Uhrzeigersinn, Löcher dagegen
const drehsinn = (r) => { let s = 0; for (let i = 1; i < r.length; i++) s += (r[i][0] - r[i - 1][0]) * (r[i][1] + r[i - 1][1]); return s; };
const merkmale = geo.map((ringe, i) => { const poly = []; for (const r of ringe) if (drehsinn(r) > 0 || !poly.length) poly.push([r]); else poly.at(-1).push(r); return { type: 'Feature', properties: { nr: i }, geometry: { type: 'MultiPolygon', coordinates: poly } }; });
console.log('Umrisse', kB(schreibe('wasser/umrisse.json', baueTopologie({ gebiete: merkmale }, { behalten: 0.04, raster: 36000, inseln: 0.002 }))));

// --- Hauptläufe, auf 0,01 Grad vereinfacht
const roh6 = liesJson('hydro/laeufe.json'), GENAU = 0.008;
const vereinfache = (l) => { const da = new Uint8Array(l.length), stapel = [[0, l.length - 1]]; da[0] = da[l.length - 1] = 1; while (stapel.length) { const [a, b] = stapel.pop(); let m = 0, k = -1; const [x1, y1] = l[a], [x2, y2] = l[b], dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy); for (let i = a + 1; i < b; i++) { const d = n ? Math.abs(dy * (l[i][0] - x1) - dx * (l[i][1] - y1)) / n : Math.hypot(l[i][0] - x1, l[i][1] - y1); if (d > m) { m = d; k = i; } } if (m > GENAU) { da[k] = 1; stapel.push([a, k], [k, b]); } } return l.filter((_, i) => da[i]); };
const lauf = pfaf.map((c) => { const l = roh6[c]; return l && l.length > 1 ? vereinfache(l) : []; }), alle = lauf.flat(), hundert = (k) => Int16Array.from(alle, (q) => Math.round(q[k] * 100));
const punkte = new Int16Array(alle.length * 2); punkte.set(hundert(0)); punkte.set(hundert(1), alle.length); console.log('Hauptläufe', alle.length, 'Punkte', kB(schreibe('wasser/laeufe.dat', packe16(punkte, alle.length))));

// --- Namen: Ein Lauf heißt wie der Fluss von Natural Earth, der ihn auf mindestens der Hälfte der Punkte begleitet
const C = liesConfig('staaten.yaml'), fluesse = [...ne('rivers_lake_centerlines').map((x) => [x, x.properties.name_en ?? x.properties.name]), ...ne('rivers_europe').map((x) => [x, x.properties.name_de ?? x.properties.name])].filter(([x, n]) => x.geometry && n).map(([x, n]) => [x.geometry, C.fluesse[n] ?? n]);
const gitter = new Map(), zelle = (x, y) => Math.floor((x + 180) * 10) * 10000 + Math.floor((y + 90) * 10);
for (const [g, n] of fluesse) for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], s = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.04)); for (let k = 0; k <= s; k++) { const x = a[0] + ((b[0] - a[0]) * k) / s, y = a[1] + ((b[1] - a[1]) * k) / s, z = zelle(x, y); let e = gitter.get(z); if (!e) gitter.set(z, (e = [])); e.push([x, y, n]); } }
const nah = (x, y) => { const treffer = new Map(); for (const dx of [-0.1, 0, 0.1]) for (const dy of [-0.1, 0, 0.1]) for (const [a, b, n] of gitter.get(zelle(x + dx, y + dy)) ?? []) { const d = Math.hypot((a - x) * Math.cos((y * Math.PI) / 180), b - y); if (d < 0.09 && d < (treffer.get(n) ?? 9)) treffer.set(n, d); } return [...treffer].sort((p, q) => p[1] - q[1])[0]?.[0]; };
const name = pfaf.map((c) => { const l = roh6[c]; if (!l || l.length < 2) return ''; const z = new Map(), schritt = Math.max(1, Math.floor(l.length / 60)); let n = 0; for (let i = 0; i < l.length; i += schritt) { n++; const x = nah(...l[i]); if (x) z.set(x, (z.get(x) ?? 0) + 1); } const b = [...z].sort((x, y) => y[1] - x[1])[0]; return b && b[1] / n >= 0.5 ? b[0] : ''; });

// --- Ziel jedes Flussgebiets: Meer, See oder abflusslose Senke
const infos = JSON.parse(readFileSync(`${ZIEL}/meer/infos.json`, 'utf8')), GB = 1440, GH = 720, meer = (() => { const b = inflateRawSync(readFileSync(`${ZIEL}/meer/namen.dat`)), n = GB * GH, a = new Int16Array(n); for (let i = 0; i < n; i += GB) { let v = 0; for (let x = i; x < i + GB; x++) { v += (b[x] << 8) | b[n + x]; a[x] = v; } } return a; })();
const seen = [...ne('lakes'), ...ne('lakes_europe')].filter((x) => x.geometry && (x.properties.name_de || x.properties.name)).flatMap((x) => (x.geometry.type === 'Polygon' ? [x.geometry.coordinates] : x.geometry.coordinates).map((c) => [x.properties.name_de || x.properties.name, c[0]]));
const amRand = ([x, y], ring) => ring.reduce((m, q) => Math.min(m, Math.hypot((q[0] - x) * Math.cos((y * Math.PI) / 180), q[1] - y)), 9);
const mitte = (i) => { const r = geo[i][0]; let x = 0, y = 0; for (const q of r) { x += q[0]; y += q[1]; } return [x / r.length, y / r.length]; };
const ziel = {}; for (let i = 0; i < N; i++) {
  if (haupt[i] !== i) continue; const o = lauf[i].at(-1) ?? mitte(i);
  if (endo[i] === 2) { let b = null; for (const [n, r] of seen) { const d = amRand(o, r); if (d < 0.35 && (!b || d < b[1])) b = [n, d]; } ziel[i] = b ? ['see', b[0]] : ['senke', '']; continue; }
  const zx = Math.floor((o[0] + 180) * 4), zy = Math.floor((90 - o[1]) * 4); let b = null; for (let dy = -12; dy <= 12; dy++) for (let dx = -16; dx <= 16; dx++) { const y = zy + dy; if (y < 0 || y >= GH) continue; const v = meer[y * GB + ((zx + dx + GB) % GB)]; if (!v) continue; const d = Math.hypot(dx * Math.cos((o[1] * Math.PI) / 180), dy); if (!b || d < b[1]) b = [v, d]; } ziel[i] = ['meer', b ? infos.namen[b[0]] : ''];
}
// Name des Flussgebiets: Vom Meer aus immer dem größten Zufluss nach, der Name mit der längsten Strecke gewinnt. Mündungsarme heißen oft anders als der Fluss.
const E = liesConfig('flussgebiete.yaml'), ueber = Array.from({ length: N }, () => []); ab.forEach((z, i) => { if (z >= 0) ueber[z].push(i); });
// An Mündungen von Zuflüssen liegt ein kurzer Abschnitt des Stroms oft näher am Zufluss. Trägt der Strom darüber und darunter (oder im Mittel des ganzen Gebiets) denselben Namen, gilt dieser.
for (const e of ueber) e.sort((x, y) => flaeche[y] - flaeche[x]);
const strecke = (n, i, k = 4) => { for (let g = ab[i]; g >= 0 && k--; g = ab[g]) if (name[g] === n) return true; return false; };
for (const i of [...ab.keys()].sort((x, y) => flaeche[x] - flaeche[y])) { const o = ueber[i][0]; if (o === undefined || !name[o] || name[i] === name[o] || werte.q[o] < 0.6 * werte.q[i]) continue; if (strecke(name[o], i) || (ab[i] < 0 && werte.q[o] > 0.8 * werte.q[i])) name[i] = name[o]; }
const laenge = lauf.map((l) => l.reduce((s, q, k) => s + (k ? Math.hypot((q[0] - l[k - 1][0]) * Math.cos((q[1] * Math.PI) / 180), q[1] - l[k - 1][1]) : 0), 0)), gebiet = {};
for (const i of Object.keys(ziel).map(Number)) { const z = new Map(), kette = []; for (let g = i; g !== undefined; g = ueber[g][0]) { kette.push(g); if (name[g]) z.set(name[g], (z.get(name[g]) ?? 0) + laenge[g]); } const n = E.namen[id[i]] ?? [...z].sort((x, y) => y[1] - x[1])[0]?.[0]; const lang = [...z].sort((x, y) => y[1] - x[1])[0]?.[0]; for (const g of kette.reverse()) { const o = ueber[g][0]; if (lang && o !== undefined && name[o] === lang && werte.q[o] >= 0.6 * werte.q[g]) name[g] = lang; } if (n) gebiet[i] = n; if (E.ziele[id[i]]) ziel[i] = E.ziele[id[i]]; else if (E.muendungen[ziel[i][1]]) ziel[i][1] = E.muendungen[ziel[i][1]]; }
if (process.argv.includes('--liste')) for (const i of Object.keys(ziel).map(Number).sort((x, y) => flaeche[y] - flaeche[x]).slice(0, 170)) console.log(id[i], gebiet[i] ?? '?', Math.round(flaeche[i] / 1000), werte.q[i], ziel[i].join(':'), JSON.stringify((lauf[i].at(-1) ?? mitte(i)).map((v) => Math.round(v * 10) / 10)));
const zuOzean = new Map(Object.entries(E.ozeane).flatMap(([o, l]) => l.map((m) => [m, o]))), ohneOzean = new Set(); // 0 = kein Abfluss zum Weltmeer
const OZEANE = Object.keys(E.ozeane), ozean = {}; for (const [i, [art, m]] of Object.entries(ziel)) { if (art === 'meer' && !zuOzean.has(m)) ohneOzean.add(m); ozean[i] = art === 'meer' ? OZEANE.indexOf(zuOzean.get(m)) : 0; }
if (ohneOzean.size) throw new Error(`config/flussgebiete.yaml ordnet keinem Ozean zu: ${[...ohneOzean].join(', ')}`);
const daten = { ozeane: OZEANE, ozean, gebiet, ab, haupt, flaeche: flaeche.map((v) => Math.round(v)), weg: weg.map((v) => Math.round(v)), ...werte, name, punkte: lauf.map((l) => l.length), ziel };
console.log('Tabelle', kB(schreibe('wasser/gebiete.json', daten)));
