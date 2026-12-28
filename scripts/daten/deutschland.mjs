// Deutschland und das Saarland: Verwaltungsgebiete mit Kennwerten, Reihen je Kreis, Gewässer, Verkehr, Schutzgebiete, Landschaften und feine Höhenkacheln.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fromFile } from 'geotiff';
import { geoArea, geoLength } from 'd3-geo';
import { ausZip } from './entpacken.mjs';
import { nachGk3, utm32 } from './projektion.mjs';
import { HB, HH, ROH, ZIEL, baueTopologie, kB, ladeHoehen, png, roh, runde, schreibe } from './werkzeug.mjs';

const D = 'deutschland/', archiv = (f) => new Map([...ausZip(roh(f))].map(([n, inhalt]) => [n.split('/').at(-1), inhalt]));
const summe = (l) => l.reduce((a, b) => a + b, 0), runden = (v, n) => (v === null || !Number.isFinite(v) ? null : Number(v.toFixed(n)));

// ---- Shapefiles lesen -------------------------------------------------------------------------------------------------
function dbf(b) {
  const n = b.readUInt32LE(4), kopf = b.readUInt16LE(8), lang = b.readUInt16LE(10), felder = [];
  for (let o = 32, ab = 1; b[o] !== 13; o += 32) { felder.push([b.toString('latin1', o, o + 11).replace(/\0.*$/s, ''), ab, b[o + 16]]); ab += b[o + 16]; }
  return Array.from({ length: n }, (_, i) => Object.fromEntries(felder.map(([f, ab, l]) => [f, b.toString('utf8', kopf + i * lang + ab, kopf + i * lang + ab + l).trim()])));
}
/** Liest eine Ebene. Die Koordinaten bleiben in UTM, umgerechnet wird erst, was wirklich gebraucht wird. */
function* shp(z, name) {
  const s = z.get(`${name}.shp`)(), d = dbf(z.get(`${name}.dbf`)());
  for (let o = 100, i = 0; o < s.length; i++) {
    const lang = s.readUInt32BE(o + 4) * 2, p = o + 8, art = s.readInt32LE(p); o = p + lang;
    if (art === 1) { yield { eig: d[i], art: 'punkt', punkt: [s.readDoubleLE(p + 4), s.readDoubleLE(p + 12)] }; continue; }
    if (art !== 3 && art !== 5) continue;
    const teile = s.readInt32LE(p + 36), punkte = s.readInt32LE(p + 40), ab = p + 44 + teile * 4, ringe = [];
    for (let t = 0; t < teile; t++) { const von = s.readInt32LE(p + 44 + t * 4), bis = t + 1 < teile ? s.readInt32LE(p + 48 + t * 4) : punkte, r = new Array(bis - von); for (let k = von; k < bis; k++) r[k - von] = [s.readDoubleLE(ab + k * 16), s.readDoubleLE(ab + k * 16 + 8)]; ringe.push(r); }
    yield { eig: d[i], art: art === 3 ? 'linie' : 'flaeche', ringe, rahmen: [0, 8, 16, 24].map((k) => s.readDoubleLE(p + 4 + k)) };
  }
}
const flaeche = (r) => { let a = 0; for (let i = 1; i < r.length; i++) a += r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1]; return a / 2; };
const drin = ([x, y], r) => { let i = false; for (let a = 0, b = r.length - 1; a < r.length; b = a++) if (r[a][1] > y !== r[b][1] > y && x < ((r[b][0] - r[a][0]) * (y - r[a][1])) / (r[b][1] - r[a][1]) + r[a][0]) i = !i; return i; };
const merke = new Map(), grad = (p) => { const k = `${p[0]},${p[1]}`; let g = merke.get(k); if (!g) { const [x, y] = utm32.her(p[0], p[1]); merke.set(k, (g = [Number(x.toFixed(6)), Number(y.toFixed(6))])); } return g; };
/** Außenringe laufen im Shapefile im Uhrzeigersinn, Löcher dagegen. Jedes Loch kommt zu dem Außenring, der es umschließt. */
function polygone(ringe) {
  const aussen = [], innen = []; for (const r of ringe) (flaeche(r) < 0 ? aussen : innen).push(r);
  const p = aussen.map((r) => [r]); for (const l of innen) (p.find(([a]) => drin(l[0], a)) ?? p[0])?.push(l); return p;
}
const alsFlaeche = (ringe, properties) => { const p = polygone(ringe).map((q) => q.map((r) => r.map(grad))); return { type: 'Feature', properties, geometry: p.length === 1 ? { type: 'Polygon', coordinates: p[0] } : { type: 'MultiPolygon', coordinates: p } }; };
const alsLinie = (ringe, properties) => ({ type: 'Feature', properties, geometry: ringe.length === 1 ? { type: 'LineString', coordinates: ringe[0].map(grad) } : { type: 'MultiLineString', coordinates: ringe.map((r) => r.map(grad)) } });

// ---- Verwaltungsgebiete -----------------------------------------------------------------------------------------------
const vg = archiv('bkg/vg250-ew-shape.zip');
/** Nur Landflächen (GF 4). Teile desselben Gebiets werden zusammengefasst. */
function gebiete(name, stellen) {
  const m = new Map();
  for (const { eig, ringe } of shp(vg, name)) {
    if (eig.GF !== '4') continue; const id = eig.AGS.slice(0, stellen), da = m.get(id);
    if (da) { da.ringe.push(...ringe); da.ewz += Number(eig.EWZ); da.km2 += Number(eig.KFL); } else m.set(id, { id, name: eig.GEN, art: eig.BEZ, ars: eig.ARS, nuts: eig.NUTS, ewz: Number(eig.EWZ), km2: Number(eig.KFL), ringe: [...ringe] });
  }
  return [...m.values()].sort((a, b) => a.id.localeCompare(b.id));
}
const laender = gebiete('VG250_LAN', 2), kreise = gebiete('VG250_KRS', 5), gemeinden = gebiete('VG250_GEM', 8), EBENEN = { laender, kreise, gemeinden };
if (laender.length !== 16) throw new Error(`Länder: ${laender.length}`);
// Diese drei sind Kommunalverbände besonderer Art und keine Landkreise.
for (const k of kreise) if (/^(Regionalverband|Region|Städteregion) /.test(k.name)) k.art = 'Kommunalverband besonderer Art';

// ---- Raster in UTM: Höhe, Klima, Wald je Gebiet -----------------------------------------------------------------------
const tif = roh('bkg/dgm200.tif'); if (!existsSync(tif)) writeFileSync(tif, archiv('bkg/dgm200.zip').get('dgm200_utm32s.tif')());
const bild = await (await fromFile(tif)).getImage(), RB = bild.getWidth(), RH = bild.getHeight(), [RW, , , RN] = bild.getBoundingBox(), ZELLE = 200, [dgm] = await bild.readRasters();
function male(ringe, setze) {
  const zeilen = new Map();
  for (const ring of ringe) for (let i = 1; i < ring.length; i++) {
    let [x1, y1] = ring[i - 1], [x2, y2] = ring[i]; if (y1 === y2) continue; if (y1 > y2) [x1, y1, x2, y2] = [x2, y2, x1, y1];
    for (let r = Math.max(0, Math.floor((RN - y2) / ZELLE - 0.5) + 1); r <= Math.min(RH - 1, Math.floor((RN - y1) / ZELLE - 0.5)); r++) { const y = RN - (r + 0.5) * ZELLE; let z = zeilen.get(r); if (!z) zeilen.set(r, (z = [])); z.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)); }
  }
  for (const [r, xs] of zeilen) { xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let c = Math.max(0, Math.ceil((xs[i] - RW) / ZELLE - 0.5)), bis = Math.min(RB - 1, Math.ceil((xs[i + 1] - RW) / ZELLE - 0.5) - 1); c <= bis; c++) setze(r * RB + c); }
}
const dlm = archiv('bkg/dlm250.zip'), wald = new Uint8Array(RB * RH);
for (const f of shp(dlm, 'veg02_f')) male(f.ringe, (i) => { wald[i] = 1; });
function asc(datei) {
  const t = gunzipSync(readFileSync(roh(datei))).toString('latin1'), kopf = Object.fromEntries([...t.slice(0, 400).matchAll(/^(\w+) +(-?[\d.]+)/gm)].map((m) => [m[1], Number(m[2])])), werte = t.slice(t.indexOf('\n', t.indexOf('NODATA_VALUE')) + 1).trim().split(/\s+/).map(Number);
  if (werte.length !== kopf.NCOLS * kopf.NROWS) throw new Error(`${datei}: ${werte.length} Werte`);
  return (x, y) => { const s = Math.floor((x - kopf.XLLCORNER) / kopf.CELLSIZE), z = kopf.NROWS - 1 - Math.floor((y - kopf.YLLCORNER) / kopf.CELLSIZE), v = s >= 0 && s < kopf.NCOLS && z >= 0 && z < kopf.NROWS ? werte[z * kopf.NCOLS + s] : -999; return v === -999 ? null : v; };
}
// Temperatur in Zehntelgrad, Niederschlag in Millimetern. Umgerechnet wird je Kilometer, dazwischen reicht das Raster nicht aus.
const temp = asc('dwd/temperatur.asc.gz'), regen = asc('dwd/niederschlag.asc.gz'), KB = Math.ceil(RB / 5), klima = Array.from({ length: KB * Math.ceil(RH / 5) }, (_, i) => { const x = RW + ((i % KB) + 0.5) * 1000, y = RN - (Math.floor(i / KB) + 0.5) * 1000, p = nachGk3(...utm32.her(x, y)); return [temp(...p), regen(...p)]; });
for (const g of [...laender, ...kreise, ...gemeinden]) {
  const s = [0, 0, 0, 0, 0, 0, 0, 0], zaehle = (i) => { const h = dgm[i], k = klima[Math.floor(Math.floor(i / RB) / 5) * KB + Math.floor((i % RB) / 5)]; if (h > -9000) { s[0] += h; s[1]++; } if (k?.[0] != null) { s[2] += k[0]; s[3]++; } if (k?.[1] != null) { s[4] += k[1]; s[5]++; } s[6] += wald[i]; s[7]++; };
  male(g.ringe, zaehle);
  if (!s[7]) { const [x, y] = g.ringe[0][0]; zaehle(Math.floor((RN - y) / ZELLE) * RB + Math.floor((x - RW) / ZELLE)); s[7] = 0; } // kleiner als eine Zelle: der Rand muss reichen, ein Waldanteil wäre geraten
  g.raster = { hoehe: s[1] ? Math.round(s[0] / s[1]) : null, temperatur: s[3] ? runden(s[2] / s[3] / 10, 1) : null, regen: s[5] ? Math.round(s[4] / s[5]) : null, wald: s[7] >= 25 ? Math.round((100 * s[6]) / s[7]) : null };
}

// ---- Zensus 2022 ------------------------------------------------------------------------------------------------------
function zensus(datei, blatt) {
  const m = new Map(ausZip(roh(`zensus/${datei}.xlsx`))), xml = (n) => m.get(n)().toString('utf8'), nr = [...xml('xl/workbook.xml').matchAll(/<sheet [^>]*name="([^"]+)"/g)].findIndex((x) => x[1] === blatt) + 1; if (!nr) throw new Error(`Tabellenblatt ${blatt} fehlt`);
  const texte = [...xml('xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map((x) => x[1].replace(/<[^>]+>/g, '')), aus = new Map(); let kopf;
  for (const z of xml(`xl/worksheets/sheet${nr}.xml`).matchAll(/<row [^>]*>(.*?)<\/row>/gs)) {
    const w = {}; for (const c of z[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)>(?:<v>(.*?)<\/v>)?/g)) w[c[1]] = c[2].includes('t="s"') ? texte[Number(c[3])] : c[3];
    if (!kopf) { kopf = Object.entries(w); continue; }
    const e = Object.fromEntries(kopf.map(([s, n]) => [n, w[s]])), rs = e._RS, id = rs.length === 12 ? rs.slice(0, 5) + rs.slice(9) : rs; if (rs.length !== 2 && rs.length !== 5 && rs.length !== 12) continue; if (!aus.has(id)) aus.set(id, e);
  }
  return aus;
}
/** Ein Strich heißt genau null, ein Punkt heißt unbekannt oder geheim. */
const z = (v) => (v === undefined || v === '.' || v === '' ? null : v === '–' || v === '-' ? 0 : Number(v)), anteil = (e, oben, unten) => { if (!e) return null; const o = oben.map((k) => z(e[k])), u = z(e[unten]); return o.includes(null) || !u ? null : runden((100 * summe(o)) / u, 1); }, wert = (e, k) => (e ? z(e[k]) : null);
const demo = zensus('Demografie', 'CSV-Demografie'), wohn = zensus('Gebaeude_Wohnungen', 'CSV-Wohnungen'), schule = zensus('Bildung_Erwerbstaetigkeit', 'CSV-Hoechster_Schulabschluss');
const alter = (...n) => n.map((i) => `Alter_infr__${String(i).padStart(2, '0')}`);

// ---- Eurostat ---------------------------------------------------------------------------------------------------------
const estat = Object.fromEntries(['bestand', 'bilanz', 'bip', 'arbeit'].map((n) => [n, JSON.parse(readFileSync(roh(`eurostat/${n}.json`), 'utf8')).werte]));
const letzte = (r) => { const j = Object.keys(r ?? {}).sort().at(-1); return j ? [Number(j), r[j]] : [null, null]; }, mittel = (r, jahre) => { const l = jahre.map((j) => r?.[j]); return l.every((v) => v !== undefined) ? runden(summe(l) / l.length, 1) : null; };
const BIPJAHR = Math.min(...kreise.map((k) => letzte(estat.bip[k.nuts]?.wert)[0]).filter(Boolean)), BILANZ = Math.min(...kreise.map((k) => letzte(estat.bilanz[k.nuts]?.NATGROWRT)[0]).filter(Boolean)), FUENF = [4, 3, 2, 1, 0].map((n) => BILANZ - n),
  // Eurostat rechnet den Sprung durch den Zensus 2022 der Wanderung zu. Ohne dieses Jahr bleibt der echte Saldo.
  WANDER = FUENF.filter((j) => j !== 2022), ARBEIT = Math.min(...kreise.map((k) => letzte(estat.arbeit[k.nuts]?.['B-E'])[0]).filter(Boolean));
const nutsVon = (g) => (g.id === '00' ? 'DE' : g.id.length === 2 ? g.nuts.slice(0, 3) : g.id.length === 5 ? g.nuts : null);

export const FELDER = ['alt', 'jung', 'ausland', 'abitur', 'miete', 'leer', 'eigentum', 'oel', 'fernwaerme', 'hoehe', 'temperatur', 'regen', 'wald', 'natur', 'wanderung', 'bip', 'industrie'];
const werte = {};
// Der Bund als Maßstab: Höhe, Klima und Wald sind nach Fläche gewichtete Mittel der Länder.
const ganz = { id: '00', name: 'Deutschland', art: 'Bundesrepublik', ewz: summe(laender.map((l) => l.ewz)), km2: summe(laender.map((l) => l.km2)) };
ganz.raster = Object.fromEntries([['hoehe', 0], ['temperatur', 1], ['regen', 0], ['wald', 0]].map(([k, n]) => [k, runden(summe(laender.map((l) => l.raster[k] * l.km2)) / ganz.km2, n)]));
for (const [ebene, liste] of Object.entries({ bund: [ganz], ...EBENEN })) werte[ebene] = Object.fromEntries(liste.map((g) => {
  const d = demo.get(g.id), w = wohn.get(g.id), s = schule.get(g.id), n = nutsVon(g), a = n && estat.arbeit[n], raster = g.raster;
  const f = { alt: anteil(d, alter(10, 11), '0_Insgesamt_'), jung: anteil(d, alter(1, 2, 3, 4, 5), '0_Insgesamt_'), ausland: anteil(d, ['Staatsange_kurz__2'], '0_Insgesamt_'), abitur: anteil(s, ['SCHULABS_STP__24'], 'SCHULABS_STP'), miete: wert(w, 'QMMIETE') || null, leer: wert(w, 'LEQ'), eigentum: wert(w, 'ETQ'), oel: anteil(w, ['ENERGIETRAEGER__2'], 'GEBAEUDEART_SYS_1'), fernwaerme: anteil(w, ['HEIZTYP__1'], 'GEBAEUDEART_SYS_1'), ...raster,
    natur: n ? mittel(estat.bilanz[n]?.NATGROWRT, FUENF) : null, wanderung: n ? mittel(estat.bilanz[n]?.CNMIGRATRT, WANDER) : null, bip: n ? (estat.bip[n]?.wert?.[BIPJAHR] ?? null) : null, industrie: a?.['B-E']?.[ARBEIT] && a.TOTAL?.[ARBEIT] ? runden((100 * a['B-E'][ARBEIT]) / a.TOTAL[ARBEIT], 1) : null };
  return [g.id, [g.name, g.art, g.ewz, runden(g.km2, 2), ...FELDER.map((k) => f[k])]];
}));
const ohne = gemeinden.filter((g) => g.ewz && !demo.has(g.id)); console.log(`${kreise.length} Kreise, ${gemeinden.length} Gemeinden, davon ${gemeinden.filter((g) => !g.ewz).length} ohne Einwohner. Ohne Zensuswerte: ${ohne.length}`, ohne.slice(0, 6).map((g) => g.name).join(', '));
console.log('Kennwerte', kB(schreibe(`${D}werte.json`, { felder: FELDER, stand: { bilanz: FUENF, wanderung: WANDER, bip: BIPJAHR, arbeit: ARBEIT }, ...werte })));
const BEREICHE = ['A', 'B-E', 'F', 'G-J', 'K-N', 'O-U'], reihen = {};
for (const g of [ganz, ...laender, ...kreise]) { const n = nutsVon(g), kurz = (r) => Object.entries(r ?? {}).map(([j, v]) => [Number(j), v]).sort((a, b) => a[0] - b[0]); reihen[g.id] = { ew: kurz(estat.bestand[n]?.wert), bip: kurz(estat.bip[n]?.wert), arbeit: Object.fromEntries(BEREICHE.map((b) => [b, kurz(estat.arbeit[n]?.[b])])) }; }
console.log('Reihen', kB(schreibe(`${D}reihen.json`, reihen)));

const eig = (g) => ({ id: g.id, name: g.name }), spuerbar = { raster: 1e6 };
console.log('Länder und Kreise', kB(schreibe(`${D}flaechen.json`, baueTopologie({ laender: laender.map((g) => alsFlaeche(g.ringe, eig(g))), kreise: kreise.map((g) => alsFlaeche(g.ringe, eig(g))) }, { behalten: 0.12, ...spuerbar }))), 'Gemeinden', kB(schreibe(`${D}gemeinden.json`, baueTopologie({ gemeinden: gemeinden.map((g) => alsFlaeche(g.ringe, eig(g))) }, { behalten: 0.17, ...spuerbar }))));

// ---- Gewässer, Verkehr, Schutzgebiete ---------------------------------------------------------------------------------
const SL = laender.find((l) => l.id === '10'), BOX = [6.3, 49.08, 7.5, 49.72], ecken = [utm32.hin(BOX[0], BOX[1]), utm32.hin(BOX[2], BOX[3])], imAusschnitt = (r) => r && r[0] < ecken[1][0] && r[2] > ecken[0][0] && r[1] < ecken[1][1] && r[3] > ecken[0][1], imSaarland = (p) => drin(p, SL.ringe.reduce((a, b) => (Math.abs(flaeche(a)) > Math.abs(flaeche(b)) ? a : b)));
const km = (l) => geoLength(l) * 6371, gruppe = new Map(), achsen = [...shp(dlm, 'gew01_l')].filter((f) => f.eig.FKT !== '8300' || f.eig.NAM), fluesse = [];
for (const f of achsen) { f.geo = alsLinie(f.ringe, null); const k = f.eig.GWK || f.eig.NAM; if (k) gruppe.set(k, (gruppe.get(k) ?? 0) + km(f.geo)); }
const buendel = (liste, schluessel) => { const m = new Map(); for (const f of liste) { const p = schluessel(f); if (!p) continue; const k = JSON.stringify(p); let g = m.get(k); if (!g) m.set(k, (g = { type: 'Feature', properties: p, geometry: { type: 'MultiLineString', coordinates: [] } })); g.geometry.coordinates.push(...(f.geo.geometry.type === 'LineString' ? [f.geo.geometry.coordinates] : f.geo.geometry.coordinates)); } return [...m.values()]; };
const laenge = (f) => gruppe.get(f.eig.GWK || f.eig.NAM) ?? 0, stufe = (f) => { const l = laenge(f), b = Number(f.eig.BRG); return f.eig.WDM === '1310' && b >= 30 ? 0 : l >= 120 ? 0 : l >= 60 ? 1 : l >= 30 ? 2 : 3; };
fluesse.push(...buendel(achsen, (f) => (stufe(f) < 3 ? { name: f.eig.NAM, stufe: stufe(f), breit: Number(f.eig.BRG) >= 42 ? 2 : Number(f.eig.BRG) >= 18 ? 1 : 0 } : null)));
const wasser = [...shp(dlm, 'gew01_f')].filter((f) => f.eig.OBJART_TXT === 'AX_StehendesGewaesser'), ha = (f) => Math.abs(summe(f.ringe.map(flaeche))) / 1e4;
const seen = wasser.filter((f) => ha(f) >= 50).map((f) => alsFlaeche(f.ringe, { name: f.eig.NAM, ha: Math.round(ha(f)) }));
console.log('Gewässer', fluesse.length, seen.length, kB(schreibe(`${D}gewaesser.json`, baueTopologie({ fluesse, seen }, { behalten: 0.2, ...spuerbar }))));
const strassen = [...shp(dlm, 'ver01_l')].map((f) => ({ ...f, art: { 1301: 'A', 1303: 'B', 1305: 'L', 1306: 'K' }[f.eig.WDM] })).filter((f) => f.art && f.eig.ZUS !== '4000' && f.eig.ZUS !== '2100'), kurz = (f) => f.eig.BEZ.split('#').filter((b) => b.startsWith(f.art) && !/^E\d/.test(b))[0] ?? '';
const schienen = [...shp(dlm, 'ver03_l')].filter((f) => /110[0-4]/.test(f.eig.BKT) && !f.eig.ZUS); for (const f of [...strassen.filter((s) => s.art === 'A' || s.art === 'B' || imAusschnitt(s.rahmen)), ...schienen]) f.geo = alsLinie(f.ringe, null);
const verkehr = { strassen: buendel(strassen.filter((f) => f.art === 'A' || f.art === 'B'), (f) => ({ art: f.art, name: kurz(f) })), bahnen: buendel(schienen, (f) => ({ art: /1104/.test(f.eig.BKT) ? 'S' : 'B', haupt: f.eig.GLS === '2000' ? 1 : 0 })) };
console.log('Verkehr', kB(schreibe(`${D}verkehr.json`, baueTopologie(verkehr, { behalten: 0.12, ...spuerbar }))));
const SCHUTZ = { 1621: 'nsg', 1624: 'park', 1670: 'nationalpark', 1690: 'biosphaere' }, schutz = [...shp(dlm, 'geb03_f')].filter((f) => SCHUTZ[f.eig.ADF]).map((f) => ({ ...f, art: SCHUTZ[f.eig.ADF] }));
// Manche Namen enthalten Aktenzeichen oder das Kürzel des Landes.
const schutzname = (n) => (n ?? '').replace(/^Naturschutzgebiet\s+"([^"]+)".*$/, '$1').replace(/\s*\((?:N \d.*|[A-Z]{2})\)$/, '').replace(/^Suedlich/, 'Südlich');
const schutzFlaechen = (l) => l.sort((a, b) => ha(b) - ha(a)).map((f) => alsFlaeche(f.ringe, { name: schutzname(f.eig.NAM), art: f.art, km2: runden(ha(f) / 100, 1) }));
console.log('Schutzgebiete', schutz.length, kB(schreibe(`${D}schutz.json`, baueTopologie({ schutz: schutzFlaechen(schutz) }, { behalten: 0.12, ...spuerbar }))));

// ---- Namen aus GN250 --------------------------------------------------------------------------------------------------
const zeilen = archiv('bkg/gn250.zip').get('GN250.csv')().toString('utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean), spalten = zeilen[0].split(';'), gn = zeilen.slice(1).map((l) => { const t = l.split(';'); return Object.fromEntries(spalten.map((s, i) => [s, t[i]])); }), ort = (d) => [Number(d.RECHTS), Number(d.HOCH)], lage = (d) => grad(ort(d)).map((v) => Number(v.toFixed(4)));
// Der Sitz der Gemeinde ist der Ort, der ihren Namen trägt.
const nachId = new Map(gemeinden.map((g) => [g.id, g]));
const orte = gn.filter((d) => d.OBA === 'AX_Gemeinde' && nachId.get(d.AGS)?.ewz).map((d) => [d.NAME, ...lage(d), nachId.get(d.AGS).ewz, d.AGS]).sort((a, b) => b[3] - a[3]);
console.log('Orte', orte.length, kB(schreibe(`${D}orte.json`, orte)));
const LANDSCHAFT = { 'Gebirge, Bergland, Hügelland': 'gebirge', 'Berg, Berge': 'gebirge', 'Plateau, Hochfläche': 'hoch', 'Becken, Senke': 'tief', 'Tal, Niederung': 'tief', '(Tief-) Ebene, Flachland': 'tief', 'Wald-, Heidelandschaft': 'wald', Küstenlandschaft: 'kueste', Inselgruppe: 'kueste', Moorlandschaft: 'moor', Seenlandschaft: 'see', 'Siedlungs-, Wirtschaftslandschaft': 'mensch' };
const kasten = (d) => { const p = [...d.BOX.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]); return Math.round(((Math.max(...p.map((q) => q[0])) - Math.min(...p.map((q) => q[0]))) / 1000) * ((Math.max(...p.map((q) => q[1])) - Math.min(...p.map((q) => q[1]))) / 1000)); };
const landschaften = gn.filter((d) => d.OBA === 'AX_Landschaft' && LANDSCHAFT[d.OBA_WERT]).map((d) => [d.NAME, ...lage(d), LANDSCHAFT[d.OBA_WERT], kasten(d), d.HOEHE ? Math.round(Number(d.HOEHE)) : null]).sort((a, b) => b[4] - a[4]);
console.log('Landschaften', landschaften.length, kB(schreibe(`${D}landschaften.json`, landschaften)));

// ---- Saarland in voller Schärfe ---------------------------------------------------------------------------------------
const mitGeo = (l) => l.filter((f) => imAusschnitt(f.rahmen)), schaerfe = { behalten: 0.7, ...spuerbar };
const nutzung = [...mitGeo([...shp(dlm, 'veg02_f')]).map((f) => alsFlaeche(f.ringe, { art: 'wald' })), ...mitGeo([...shp(dlm, 'sie02_f')]).filter((f) => /Siedlungsflaeche|IndustrieUnd|Tagebau/.test(f.eig.OBJART_TXT)).map((f) => alsFlaeche(f.ringe, { art: /Siedlungsflaeche/.test(f.eig.OBJART_TXT) ? 'siedlung' : /Tagebau/.test(f.eig.OBJART_TXT) ? 'abbau' : 'gewerbe', name: f.eig.NAM }))];
const saar = {
  gemeinden: gemeinden.filter((g) => g.id.startsWith('10')).map((g) => alsFlaeche(g.ringe, eig(g))), nutzung,
  fluesse: buendel(achsen.filter((f) => imAusschnitt(f.rahmen)), (f) => ({ name: f.eig.NAM, stufe: stufe(f), breit: Number(f.eig.BRG) >= 42 ? 2 : Number(f.eig.BRG) >= 18 ? 1 : 0 })),
  seen: [...mitGeo(wasser).map((f) => alsFlaeche(f.ringe, { name: f.eig.NAM, ha: runden(ha(f), 1) })), ...mitGeo([...shp(dlm, 'gew01_f')]).filter((f) => f.eig.OBJART_TXT === 'AX_Fliessgewaesser').map((f) => alsFlaeche(f.ringe, { name: '', ha: 0 }))],
  strassen: buendel(strassen.filter((f) => imAusschnitt(f.rahmen)), (f) => ({ art: f.art, name: kurz(f) })), bahnen: buendel(schienen.filter((f) => imAusschnitt(f.rahmen)), (f) => ({ art: /1104/.test(f.eig.BKT) ? 'S' : 'B', haupt: f.eig.GLS === '2000' ? 1 : 0 })),
  schutz: schutzFlaechen(schutz.filter((f) => imAusschnitt(f.rahmen))),
};
console.log('Saarland', Object.entries(saar).map(([k, v]) => `${k} ${v.length}`).join(', '), kB(schreibe(`${D}saarland.json`, baueTopologie(saar, schaerfe))));
const hoehe = (d) => { const v = Number(d.HOEHE || d.HOEHE_GER); return v ? Math.round(v) : null; };
const ortsteile = gn.filter((d) => d.OBA === 'AX_Ortslage' && d.AGS?.startsWith('10')).map((d) => [d.NAME, ...lage(d), d.AGS, d.GEMTEIL === 'Ja' ? 1 : 0, hoehe(d)]);
const ART = { 'Besonderer_Hoehenpunkt|': 'berg', 'AX_Gebaeude|Burg, Festung': 'burg', 'AX_Gebaeude|Schloss': 'burg', 'AX_Gebaeude|Kloster': 'burg', 'AX_BauwerkOderAnlageFuerIndustrieUndGewerbe|Bergbaubetrieb': 'bergbau', 'AX_Halde|': 'bergbau', 'AX_IndustrieUndGewerbeflaeche|Industrie': 'industrie', 'AX_IndustrieUndGewerbeflaeche|Kraftwerk': 'industrie', 'AX_BauwerkOderAnlageFuerIndustrieUndGewerbe|Kraftwerk': 'industrie', 'AX_BauwerkOderAnlageFuerIndustrieUndGewerbe|Windrad': 'industrie', 'AX_Gebaeude|Museum': 'freizeit', 'AX_SportFreizeitUndErholungsflaeche|Safaripark, Wildpark': 'freizeit', 'AX_SportFreizeitUndErholungsflaeche|Freilichtmuseum': 'freizeit', 'AX_SportFreizeitUndErholungsflaeche|Wochenend- und Ferienhausfläche': 'freizeit', 'AX_BauwerkOderAnlageFuerSportFreizeitUndErholung|Zoo': 'freizeit', 'AX_Turm|Aussichtsturm': 'freizeit', 'AX_SonstigesBauwerkOderSonstigeEinrichtung|Gedenkstätte, Denkmal, Denkstein, Standbild': 'freizeit', 'AX_Gewaessermerkmal|Quelle': 'wasser', 'AX_BauwerkImGewaesserbereich|': 'wasser', 'AX_Hafen|': 'verkehr', 'AX_Bahnverkehrsanlage|Bahnhof': 'bahnhof', 'AX_Bahnverkehrsanlage|Haltepunkt': 'bahnhof', 'AX_Flugverkehr|Internationaler Flughafen': 'verkehr' };
// Bahnhöfe nur dort, wo in höchstens 150 m Entfernung ein Gleis mit Personenverkehr liegt (1101, S-Bahn 1104) und die Anlage in Betrieb ist.
const gleise = schienen.filter((f) => /110[14]/.test(f.eig.BKT) && imAusschnitt(f.rahmen)).flatMap((f) => f.ringe.flatMap((r) => r.slice(1).map((b, i) => [r[i], b]))), amGleis = ([x, y]) => gleise.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < 150; });
const zu = new Set([...shp(dlm, 'ver06_p')].filter((f) => f.eig.OBJART_TXT === 'AX_Bahnverkehrsanlage' && f.eig.ZUS).map((f) => f.eig.NAM)), doppelt = new Set();
// Solar- und Windparks fehlen, weil ihre Namenspunkte zum Teil weit neben den Anlagen liegen.
const punkte = gn.map((d) => [d, ART[`${d.OBA}|${d.OBA_WERT}`]]).filter(([d, a]) => a && d.NAME && !/^(Solarpark|Windpark|Bürgersolarpark|Photovoltaik)/.test(d.NAME) && imSaarland(ort(d)) && (a !== 'bahnhof' || (!/ Rbf$/.test(d.NAME) && !zu.has(d.NAME) && amGleis(ort(d))))).map(([d, a]) => [d.NAME, ...lage(d), a, a === 'berg' ? hoehe(d) : null]).filter((p) => { const k = p[0]; if (doppelt.has(k)) return false; doppelt.add(k); return true; });
console.log('Ortsteile', ortsteile.length, 'Punkte', punkte.length, 'Bahnhöfe', punkte.filter((p) => p[3] === 'bahnhof').length, kB(schreibe(`${D}saarland-namen.json`, { ortsteile, punkte })));

// ---- Kleines Verzeichnis für die Suche --------------------------------------------------------------------------------
// Kreisfreie Städte und Stadtstaaten stehen nur einmal darin, auf der höchsten Ebene. Gemeinden ab 5000 Einwohnern, im Saarland alle.
const landname = new Map(laender.map((l) => [l.id, l.name])), kreisname = new Map(kreise.map((k) => [k.id, k.name])), eintrag = (g) => [g.id, g.name, g.art, g.ewz];
const suche = [...laender.map(eintrag), ...kreise.filter((k) => landname.get(k.id.slice(0, 2)) !== k.name || !/Stadt/.test(k.art)).map(eintrag), ...gemeinden.filter((g) => (g.ewz >= 5000 || g.id.startsWith('10')) && !(kreisname.get(g.id.slice(0, 5)) === g.name && kreise.some((k) => k.id === g.id.slice(0, 5) && /Stadt/.test(k.art)))).map(eintrag)];
console.log('Suche', suche.length, kB(schreibe(`${D}suche.json`, { gebiete: suche, ortsteile: ortsteile.map((o) => o.slice(0, 4)) })));

// ---- Höhenkacheln: ganz Deutschland mit 200 m, der Ausschnitt um das Saarland mit 30 m --------------------------------
const etopo = await ladeHoehen(), K = 512, ordner = join(ZIEL, D, 'hoehe'); rmSync(ordner, { recursive: true, force: true });
const zwischen = (werteVon, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0, v = [werteVon(x0, y0), werteVon(x0 + 1, y0), werteVon(x0, y0 + 1), werteVon(x0 + 1, y0 + 1)]; return v.includes(null) ? null : (v[0] * (1 - a) + v[1] * a) * (1 - b) + (v[2] * (1 - a) + v[3] * a) * b; };
const grob = (lon, lat) => zwischen((c, r) => etopo[Math.min(HH - 1, Math.max(0, r)) * HB + c], ((lon + 180) / 360) * HB - 0.5, ((90 - lat) / 180) * HH - 0.5);
const mittelfein = (lon, lat) => { const [x, y] = utm32.hin(lon, lat); return zwischen((c, r) => { const v = c >= 0 && r >= 0 && c < RB && r < RH ? dgm[r * RB + c] : -9999; return v < -9000 ? null : v; }, (x - RW) / ZELLE - 0.5, (RN - y) / ZELLE - 0.5); };
const cop = await Promise.all(['e006', 'e007'].map(async (n) => (await (await (await fromFile(roh(`copernicus/${n}.tif`))).getImage()).readRasters())[0]));
const fein = (lon, lat) => zwischen((c, r) => (c < 0 || c >= 7200 || r < 0 || r >= 3600 ? null : cop[c < 3600 ? 0 : 1][r * 3600 + (c % 3600)]), (lon - 6) * 3600, (50 - lat) * 3600);
const spalte = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z), zeile = (lat, z) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z), lonVon = (x, w) => (x / w) * 360 - 180, latVon = (y, w) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / w))) * 180) / Math.PI;
function kacheln(name, box, unten, oben, quelle) {
  let zahl = 0, groesse = 0, kinder = new Map();
  for (let zoom = oben; zoom >= unten; zoom--) {
    const welt = K * 2 ** zoom, neu = new Map();
    for (let kx = spalte(box[0], zoom); kx <= spalte(box[2], zoom); kx++) for (let ky = zeile(box[3], zoom); ky <= zeile(box[1], zoom); ky++) {
      const h = new Float32Array(K * K);
      if (zoom === oben) for (let y = 0; y < K; y++) { const lat = latVon(ky * K + y + 0.5, welt); for (let x = 0; x < K; x++) h[y * K + x] = quelle(lonVon(kx * K + x + 0.5, welt), lat); }
      else for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) { const k = kinder.get(`${2 * kx + (x >= K / 2)},${2 * ky + (y >= K / 2)}`), i = ((2 * y) % K) * K + ((2 * x) % K); h[y * K + x] = k ? (k[i] + k[i + 1] + k[i + K] + k[i + K + 1]) / 4 : grob(lonVon(kx * K + x + 0.5, welt), latVon(ky * K + y + 0.5, welt)); }
      neu.set(`${kx},${ky}`, h); const rgb = Buffer.alloc(K * K * 3);
      // Terrarium: Viertelmeter reichen, das hält die Dateien klein.
      for (let i = 0; i < h.length; i++) { const v = Math.round((h[i] + 32768) * 4) / 4; rgb[3 * i] = v >> 8; rgb[3 * i + 1] = v & 255; rgb[3 * i + 2] = (v % 1) * 256; }
      const b = png(rgb, K, K); mkdirSync(join(ordner, name, `${zoom}/${kx}`), { recursive: true }); writeFileSync(join(ordner, name, `${zoom}/${kx}/${ky}.png`), b); zahl++; groesse += b.length;
    }
    kinder = neu;
  }
  console.log('Höhenkacheln', name, zahl, kB(groesse));
}
kacheln('de', [5.6, 47.1, 15.3, 55.2], 4, 8, (lon, lat) => mittelfein(lon, lat) ?? grob(lon, lat));
kacheln('sl', BOX, 8, 11, (lon, lat) => fein(lon, lat) ?? mittelfein(lon, lat) ?? grob(lon, lat));
