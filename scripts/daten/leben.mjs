// Lebensräume: Ökoregionen und Biome, Klimaraum der Biome, Landnutzung seit 850, Fundorte von Arten, Riffe.
import { existsSync, readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { geoArea } from 'd3-geo';
import { ausZip } from './entpacken.mjs';
import { entpacke } from './hdf5.mjs';
import { NUTZUNGSJAHRE } from './lebenquellen.mjs';
import { baueTopologie, kB, liesJson, ne, packe16, packe8, rastere, roh, runde, schreibe, ZIEL } from './werkzeug.mjs';

// --- Tabelle der Ökoregionen
const archiv = new Map(ausZip(roh('leben/oekoregionen.zip'))), zip = (n) => archiv.get(n)(), dbf = zip('Ecoregions2017.dbf'), shp = zip('Ecoregions2017.shp'), N = dbf.readUInt32LE(4), KOPF = dbf.readUInt16LE(8), SATZ = dbf.readUInt16LE(10), spalte = new Map();
for (let i = 32, o = 1; dbf[i] !== 13; i += 32) { spalte.set(dbf.toString('latin1', i, i + 11).replace(/\0.*$/s, ''), [o, dbf[i + 16]]); o += dbf[i + 16]; }
const hol = (n) => { const [o, l] = spalte.get(n); return Array.from({ length: N }, (_, i) => dbf.toString('latin1', KOPF + i * SATZ + o, KOPF + i * SATZ + o + l).trim()); };
const REICHE = ['Palearctic', 'Nearctic', 'Neotropic', 'Afrotropic', 'Indomalayan', 'Australasia', 'Oceania', 'Antarctica'];
const id = hol('ECO_ID').map(Number), name = hol('ECO_NAME'), reich = hol('REALM').map((r) => REICHE.indexOf(r)), eis = hol('BIOME_NAME').map((b) => b === 'N/A'), biom = hol('BIOME_NUM').map((b, i) => (eis[i] ? 0 : Math.round(Number(b)))), schutz = hol('NNH').map((v, i) => (eis[i] ? 0 : Number(v)));
if (biom.some((b) => !(b >= 0 && b <= 14)) || reich.some((r, i) => r < 0 && !eis[i])) throw new Error('Ökoregionen: unbekanntes Biom oder Reich');
const baumZeilen = readFileSync(roh('leben/baumarten.txt'), 'utf8').trim().split(/\r?\n/).map((z) => z.split('|')), sR = baumZeilen[0].indexOf('richness'), baum = new Map(baumZeilen.slice(1).map((z) => [Number(z[0]), Number(z[sR])]));

// --- Flächen
const geo = []; for (let i = 0, p = 100; i < N; i++) {
  const laenge = shp.readInt32BE(p + 4) * 2, a = p + 8, teile = shp.readInt32LE(a + 36), punkte = shp.readInt32LE(a + 40), t = Array.from({ length: teile }, (_, k) => shp.readInt32LE(a + 44 + k * 4)), xy = a + 44 + teile * 4; t.push(punkte);
  geo.push(t.slice(0, -1).map((von, k) => { const r = []; for (let j = von; j < t[k + 1]; j++) r.push([shp.readDoubleLE(xy + j * 16), shp.readDoubleLE(xy + j * 16 + 8)]); return r; })); p += 8 + laenge;
}
const B = 3600, H = 1800, raster = new Uint16Array(B * H); geo.forEach((r, i) => rastere({ type: 'Polygon', coordinates: r }, B, H, (z) => { raster[z] = i + 1; }));
// Kleine Inseln und schmale Mangrovensäume treffen keinen Zellmittelpunkt. Sie färben die Zellen, in denen ihre Eckpunkte liegen.
geo.forEach((ringe, i) => { for (const r of ringe) for (const [x, y] of biom[i] === 14 ? r : r.slice(0, 1)) { const z = Math.min(H - 1, Math.floor((90 - y) * 10)) * B + Math.min(B - 1, Math.floor((x + 180) * 10)); if (!raster[z]) raster[z] = i + 1; } });
const zellen = new Uint32Array(N); for (const v of raster) if (v) zellen[v - 1]++; if (zellen.includes(0)) console.warn('ohne Zelle:', name.filter((_, i) => !zellen[i]).join(', '));
console.log('Ökoregionen', N, kB(schreibe('leben/regionen.dat', packe16(new Int16Array(raster.buffer), B))));
const drehsinn = (r) => { let s = 0; for (let i = 1; i < r.length; i++) s += (r[i][0] - r[i - 1][0]) * (r[i][1] + r[i - 1][1]); return s; }, KUGEL = 6371.0072 ** 2;
/** Fläche in km² aus den Ringen, im Uhrzeigersinn außen */
const flaeche = geo.map((ringe) => Math.abs(ringe.reduce((s, r) => { const aussen = drehsinn(r) > 0, f = geoArea({ type: 'Polygon', coordinates: [aussen ? r : [...r].reverse()] }); return s + (aussen ? 1 : -1) * Math.min(f, 4 * Math.PI - f); }, 0)) * KUGEL);
const merkmale = geo.map((ringe, i) => { const poly = []; for (const r of ringe) if (drehsinn(r) > 0 || !poly.length) poly.push([r]); else poly.at(-1).push(r); return { type: 'Feature', properties: { biom: biom[i] }, geometry: { type: 'MultiPolygon', coordinates: poly } }; });

// --- Klimaraum: Fläche jedes Bioms nach Jahresmittel der Temperatur (1 Grad) und Jahresniederschlag (100 mm). Kälter als −28 °C ist es nur im Inneren der Eisschilde, das bleibt außerhalb.
const lies16 = (datei, b, h) => { const roh8 = inflateRawSync(readFileSync(`${ZIEL}/${datei}`)), n = b * h, a = new Int16Array(n); if (roh8.length !== n * 2) throw new Error(`${datei}: unerwartete Größe`); for (let i = 0; i < n; i += b) { let v = 0; for (let x = i; x < i + b; x++) { v += (roh8[x] << 8) | roh8[n + x]; a[x] = v; } } return a; };
const KB = 1440, KH = 720, t = lies16('klima/monat/t-00.dat', KB, KH), p = lies16('klima/monat/p-00.dat', KB, KH), T0 = -28, TN = 60, PN = 46, OHNE = -32768;
const raum = Array.from({ length: 15 }, () => new Map()), werteT = raum.map(() => []), werteP = raum.map(() => []);
const zuKlima = (y, x) => Math.floor(y / 2.5) * KB + Math.floor(x / 2.5);
for (let y = 0; y < H; y++) { const w = Math.cos(((90 - (y + 0.5) / 10) * Math.PI) / 180); for (let x = 0; x < B; x++) { const v = raster[y * B + x]; if (!v) continue; const k = zuKlima(y, x); if (t[k] === OHNE || p[k] === OHNE) continue; const b = biom[v - 1], T = t[k] / 10, P = p[k], i = Math.floor(T) - T0, j = Math.min(PN - 1, Math.floor(P / 100)); if ((x + y) % 3 === 0) { werteT[b].push([T, w]); werteP[b].push([P, w]); } if (i < 0 || i >= TN) continue; const s = j * TN + i; raum[b].set(s, (raum[b].get(s) ?? 0) + w); } }
const anteil = (l, q) => { l.sort((a, b) => a[0] - b[0]); const s = l.reduce((x, y) => x + y[1], 0) * q; let z = 0; for (const [v, w] of l) if ((z += w) >= s) return v; return null; };
const spanne = (l) => [0.1, 0.5, 0.9].map((q) => anteil(l, q));

// --- Landnutzung: Anteile je Zelle in halben Prozent, erst Acker, dann Weide. Den Wald des Modells zeigen wir nicht: Es grenzt ihn nach möglicher Pflanzenmasse ab und sieht in Deutschland, Polen und Frankreich fast keinen.
const GRUPPEN = { acker: ['c3ann', 'c4ann', 'c3per', 'c4per', 'c3nfx'], weide: ['pastr', 'range'], stadt: ['urban'] };
const NB = 1440, NH = 720, cosZ = Array.from({ length: NH }, (_, y) => Math.cos(((90 - (y + 0.5) / 4) * Math.PI) / 180)), ZELLE = KUGEL * (Math.PI / 720) ** 2; // Fläche einer Viertelgradzelle am Äquator
const zuBiom = new Uint8Array(NB * NH).fill(255); for (let y = 0; y < NH; y++) for (let x = 0; x < NB; x++) { const n = new Map(); for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) { const v = raster[Math.min(H - 1, Math.floor(y * 2.5) + a) * B + Math.min(B - 1, Math.floor(x * 2.5) + c)]; if (v) n.set(biom[v - 1], (n.get(biom[v - 1]) ?? 0) + 1); } if (n.size) zuBiom[y * NB + x] = [...n].sort((q, r) => r[1] - q[1])[0][0]; }
const jahre = NUTZUNGSJAHRE, welt = Object.fromEntries(Object.keys(GRUPPEN).map((g) => [g, []])), genutzt = Array.from({ length: 15 }, () => []);
const lade = (art, jahr) => { const a = entpacke(readFileSync(roh(`leben/luh/${art}-${jahr}.z`))); if (a.length !== NB * NH) throw new Error(`LUH3 ${art} ${jahr}: unerwartete Größe`); return a; };
for (const jahr of jahre) {
  const aus = new Uint8Array(NB * NH * 2).fill(255), arten = new Map(), art = (n) => { if (!arten.has(n)) arten.set(n, lade(n, jahr)); return arten.get(n); }, summe = {}, bF = new Float64Array(15), bG = new Float64Array(15);
  for (const [g, teile] of Object.entries(GRUPPEN)) { const s = new Float32Array(NB * NH).fill(NaN); for (const n of teile) { const a = art(n); for (let i = 0; i < a.length; i++) if (a[i] >= 0 && a[i] <= 1.001) s[i] = (Number.isNaN(s[i]) ? 0 : s[i]) + a[i]; } summe[g] = s; let f = 0; for (let y = 0, i = 0; y < NH; y++) for (let x = 0; x < NB; x++, i++) if (!Number.isNaN(s[i])) f += s[i] * cosZ[y]; welt[g].push(runde((f * ZELLE) / 1e6, 4)); }
  ['acker', 'weide'].forEach((g, k) => { for (let i = 0; i < NB * NH; i++) if (!Number.isNaN(summe[g][i])) aus[k * NB * NH + i] = Math.min(200, Math.round(summe[g][i] * 200)); });
  for (let y = 0, i = 0; y < NH; y++) for (let x = 0; x < NB; x++, i++) { const b = zuBiom[i]; if (b === 255 || Number.isNaN(summe.acker[i])) continue; const land = [...['primf', 'primn', 'secdf', 'secdn']].reduce((s, n) => s + art(n)[i], 0) + summe.acker[i] + summe.weide[i] + summe.stadt[i]; bF[b] += land * cosZ[y]; bG[b] += (summe.acker[i] + art('pastr')[i] + summe.stadt[i]) * cosZ[y]; }
  bF.forEach((f, b) => genutzt[b].push(f ? runde((bG[b] / f) * 100, 3) : null));
  schreibe(`leben/nutzung-${jahr}.dat`, packe8(aus));
}
console.log('Landnutzung', jahre.length, 'Jahre, 2024 in Mio. km²:', Object.entries(welt).map(([g, l]) => `${g} ${l.at(-1)}`).join(', '));

// --- Zusammenfassung
const biome = Array.from({ length: 15 }, (_, b) => { const l = [...id.keys()].filter((i) => biom[i] === b), mitBaum = l.filter((i) => baum.has(id[i])), f = l.reduce((s, i) => s + flaeche[i], 0); return { flaeche: Math.round(f), regionen: l.length, t: spanne(werteT[b]), p: spanne(werteP[b]), baum: mitBaum.length ? Math.round(anteil(mitBaum.map((i) => [baum.get(id[i]), flaeche[i]]), 0.5)) : null, klima: [...raum[b]].map(([s, w]) => [s % TN + T0, Math.floor(s / TN) * 100, runde(w * (KUGEL * (Math.PI / 1800) ** 2), 3)]), genutzt: genutzt[b] }; });
console.log('Tabelle', kB(schreibe('leben/regionen.json', { reiche: REICHE.length, name, biom, reich, schutz, flaeche: flaeche.map((f) => Math.round(f)), baum: id.map((i) => baum.get(i) ?? null), biome, jahre, welt })));
console.log('Arten', kB(schreibe('leben/arten.json', liesJson('leben/arten.json'))));
if (existsSync(roh('ne_10m_reefs.geojson'))) console.log('Riffe', kB(schreibe('leben/riffe.json', { type: 'MultiLineString', coordinates: ne('reefs').flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)).map((l) => l.filter((_, i) => i % 3 === 0 || i === l.length - 1).map((q) => q.slice(0, 2).map((v) => Math.round(v * 100) / 100))) })));
console.log('Ebene für die Weltkarte', kB(schreibe('karten/lebensraeume.json', baueTopologie({ lebensraeume: merkmale }, { behalten: 0.02, raster: 36000, inseln: 0.002 }))));
