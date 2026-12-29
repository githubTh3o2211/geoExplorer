// Länderdaten: Stammdaten, Kennzahlen, Zeitreihen, Klima- und Höhenanteile aus den Rastern.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { geoArea, geoCentroid, geoDistance } from 'd3-geo';
import { fromFile } from 'geotiff';
import { INDIKATOREN } from './indikatoren.mjs';
import { HB, HH, ROH, WURZEL, ZIEL, isoVon, kB, ladeHoehen, liesConfig, liesJson, ne, rastere, roh, runde, schreibe } from './werkzeug.mjs';

const KONTINENT = { Europe: 'europa', Asia: 'asien', Africa: 'afrika', 'North America': 'nordamerika', 'South America': 'suedamerika', Oceania: 'ozeanien', Antarctica: 'antarktis' };
const SUBREGION = { 'South-Eastern Asia': 'Südostasien', 'South America': 'Südamerika', 'Western Asia': 'Westasien', 'Southern Asia': 'Südasien', 'Eastern Asia': 'Ostasien', 'Eastern Africa': 'Ostafrika', 'Western Europe': 'Westeuropa', 'Northern Africa': 'Nordafrika', 'Central America': 'Mittelamerika', 'Middle Africa': 'Zentralafrika', 'Eastern Europe': 'Osteuropa', 'Southern Africa': 'Südliches Afrika', Caribbean: 'Karibik', 'Central Asia': 'Zentralasien', 'Northern Europe': 'Nordeuropa', 'Southern Europe': 'Südeuropa', 'Western Africa': 'Westafrika', 'Northern America': 'Nordamerika', Melanesia: 'Melanesien', Antarctica: 'Antarktis', 'Australia and New Zealand': 'Australien und Neuseeland', Polynesia: 'Polynesien', Micronesia: 'Mikronesien', 'Seven seas (open ocean)': 'Offener Ozean' };
const C = liesConfig('staaten.yaml');
const klein = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// --- World Factbook, zugeordnet über die Internet-Endung
const fb = {}, fbName = {};
for (const d of readdirSync(roh('factbook'))) {
  if (d.startsWith('.') || ['meta', 'oceans', 'world'].includes(d) || !statSync(roh(`factbook/${d}`)).isDirectory()) continue;
  for (const f of readdirSync(roh(`factbook/${d}`)).filter((x) => x.endsWith('.json'))) {
    const j = liesJson(`factbook/${d}/${f}`), tld = /\.([a-z]{2})\b/.exec(j.Communications?.['Internet country code']?.text ?? '')?.[1], kurz = j.Government?.['Country name']?.['conventional short form']?.text;
    const iso2 = { kv: 'XK', gz: null, we: 'PS', lh: 'LT' }[f.slice(0, -5)] ?? (tld === 'uk' ? 'GB' : tld?.toUpperCase());
    if (iso2 && f !== 'gz.json' && !fb[iso2]) { fb[iso2] = j; for (const n of [kurz, j.Government?.['Country name']?.['conventional long form']?.text]) if (n && n !== 'none') fbName[n.replace(/<[^>]+>/g, '').trim()] = iso2; }
  }
}
const zahl = (s) => { const m = /(-?[\d,.]+)\s*(million|billion)?/.exec(s ?? ''); return m ? Number(m[1].replace(/,/g, '')) * ({ million: 1e6, billion: 1e9 }[m[2]] ?? 1) : null; };

// --- Wikidata: bei doppelten Einträgen gewinnt der mit Ländercode
const wd = {};
for (const b of liesJson('wikidata.json').results.bindings) { const o = Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])); if (!wd[o.iso3] || (o.iso2 && !wd[o.iso3].iso2)) wd[o.iso3] = o; }
// Dänemark ist bei Wikidata als Königreich geführt und trägt dort kein Beitrittsdatum.
const UN = new Set(Object.values(wd).filter((x) => x.unseit).map((x) => x.iso3).concat('DNK'));
const berge = {}; for (const b of liesJson('wikidata-berg.json').results.bindings) if (b.hoehe && b.einheit?.value.endsWith('/Q11573')) (berge[b.iso3.value] ??= []).push([b.berg.value, Number(b.hoehe.value)]);

// --- Weltbank
const AB = 2005, werte = {}, reihen = {}, welt = {};
for (const [k, code] of Object.entries(INDIKATOREN)) for (const z of liesJson(`wb/${code}.json`)[1]) {
  if (z.value === null) continue;
  const iso = z.countryiso3code, jahr = Number(z.date);
  if (iso === 'WLD') { (welt[k] ??= []).push([jahr, runde(z.value, 5)]); continue; }
  (reihen[iso] ??= {})[k] ??= []; reihen[iso][k].push([jahr, runde(z.value, k === 'bev' ? 7 : 4)]);
}
// --- Index der menschlichen Entwicklung (UNDP), ein Wert je Staat und Jahr. Die Datei enthält keine Kommas in Anführungszeichen vor den HDI-Spalten außer im Namen.
{
  const zeile = (t) => [...t.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) => m[1].replace(/^"|"$/g, '')), [kopf, ...zeilen] = readFileSync(roh('hdi.csv'), 'latin1').replace(/^\uFEFF|^ï»¿/, '').trim().split(/\r?\n/).map(zeile);
  const jahre = kopf.flatMap((s, i) => { const m = /^hdi_(\d{4})$/.exec(s); return m ? [[Number(m[1]), i]] : []; });
  if (jahre.length < 30) throw new Error('In hdi.csv fehlen die Spalten mit dem HDI');
  for (const z of zeilen) { const l = jahre.flatMap(([j, i]) => (z[i] ? [[j, Number(z[i])]] : [])); if (!l.length) continue; if (z[0] === 'ZZK.WORLD') welt.hdi = l; else if (/^[A-Z]{3}$/.test(z[0])) (reihen[z[0]] ??= {}).hdi = l; }
}
for (const r of [...Object.values(reihen), welt]) for (const k in r) r[k].sort((a, b) => a[0] - b[0]);
for (const [iso, r] of Object.entries(reihen)) werte[iso] = Object.fromEntries(Object.entries(r).map(([k, l]) => [k, k === 'hdi' ? [...l.at(-1), 'u'] : l.at(-1)]).filter(([, w]) => w[0] >= AB)); // Ältere Werte bleiben in der Zeitreihe, stehen aber nicht mehr als aktueller Stand da.

// --- Gebiete auf das Klimaraster (0,1 Grad) legen
const KB = 3600, KH = 1800, features = ne('admin_0_countries_deu').filter((f) => isoVon(f.properties)), ids = features.map((f) => isoVon(f.properties));
const gehoert = new Uint16Array(KB * KH);
features.forEach((f, i) => rastere(f.geometry, KB, KH, (c) => { gehoert[c] = i + 1; }));
const [klima] = await (await (await fromFile(roh('koppen/1991_2020/koppen_geiger_0p1.tif'))).getImage()).readRasters();
if (klima.length !== KB * KH) throw new Error('Klimaraster hat eine unerwartete Größe');
const hoehen = await ladeHoehen(), stat = ids.map(() => ({ f: 0, h: 0, k: {}, kf: 0 }));
const kontinente = {}, erdteile = ne('geography_regions_polys').filter((f) => f.properties.FEATURECLA === 'Continent'), erdteil = new Uint8Array(KB * KH), ERD = ['', ...Object.values(KONTINENT)];
const DE = { Europa: 'europa', Asien: 'asien', Afrika: 'afrika', Nordamerika: 'nordamerika', Südamerika: 'suedamerika', Australien: 'ozeanien', Antarktika: 'antarktis' };
for (const f of erdteile) rastere(f.geometry, KB, KH, (c) => { erdteil[c] = ERD.indexOf(DE[f.properties.NAME_DE]); });
const kontinentVon = (p, iso) => C.kontinent[iso] ?? KONTINENT[p.CONTINENT];
for (let r = 0; r < KH; r++) {
  // Fläche einer Zelle auf der Kugel gleicher Oberfläche (Radius 6371,007 km)
  const a = 6371.007 ** 2 * ((0.1 * Math.PI) / 180) * (Math.sin(((90 - r * 0.1) * Math.PI) / 180) - Math.sin(((90 - (r + 1) * 0.1) * Math.PI) / 180));
  for (let c = 0; c < KB; c++) {
    const i = r * KB + c, g = gehoert[i]; if (!g) continue;
    let h = 0; for (let y = r * 6; y < r * 6 + 6; y++) for (let x = c * 6; x < c * 6 + 6; x++) h += hoehen[y * HB + x]; h /= 36;
    const e = ERD[erdteil[i]] || kontinentVon(features[g - 1].properties, ids[g - 1]);
    for (const s of [stat[g - 1], (kontinente[e] ??= { f: 0, h: 0, k: {}, kf: 0 })]) { s.f += a; s.h += a * h; if (klima[i]) { s.k[klima[i]] = (s.k[klima[i]] ?? 0) + a; s.kf += a; } }
  }
}
const anteile = (s) => Object.entries(s.k).map(([k, a]) => [Number(k), runde((100 * a) / s.kf, 3)]).filter(([, p]) => p >= 0.5).sort((a, b) => b[1] - a[1]);
const klimaBei = (lon, lat) => { const x = Math.floor((lon + 180) * 10), y = Math.floor((90 - lat) * 10); for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const k = klima[(y + dy) * KB + x + dx]; if (k) return k; } return 0; };

// --- Städte: Hauptstädte mit Lage
const staedte = ne('populated_places').map((f) => f.properties), hauptorte = {};
for (const p of staedte) if (/^Admin-0 (capital|region)/.test(p.FEATURECLA)) (hauptorte[isoVon({ ADM0_A3: p.ADM0_A3, ISO_A3_EH: p.ADM0_A3 }) ?? p.ADM0_A3] ??= []).push(p);
const gleich = (s) => s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();

const fehlt = [], laender = features.map((f, i) => {
  const p = f.properties, id = ids[i], w = wd[id] ?? {}, iso2 = id === 'XKX' ? 'XK' : (p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : w.iso2), b = fb[iso2], s = stat[i];
  const st = C.status[id], art = st?.art ?? (w.unseit !== undefined && UN.has(id) ? 'un' : 'gebiet');
  const v = { ...werte[id] };
  // Wo die Weltbank nichts führt, springt das World Factbook ein. Das dritte Feld nennt die Quelle, „u“ steht für das UNDP.
  if (b && !v.bev) { const t = b['People and Society']?.Population?.total?.text ?? b['People and Society']?.Population?.text, j = /\((\d{4})/.exec(t ?? ''); if (t && j && zahl(t)) v.bev = [Number(j[1]), zahl(t), 'f']; }
  if (b && !v.flaeche) { const t = b.Geography?.Area?.['total ']?.text ?? b.Geography?.Area?.total?.text; if (zahl(t)) v.flaeche = [0, zahl(t), 'f']; }
  const hs = (C.hauptstadt[id] ?? (w.hauptstadt ?? '').split('|')).filter(Boolean), orte = hauptorte[id] ?? [];
  const hauptstadt = hs.map((n) => { const o = orte.find((x) => [x.NAME, x.NAME_DE, x.NAMEASCII, x.NAMEALT].some((y) => y && gleich(y) === gleich(n))) ?? (hs.length === 1 && orte.length === 1 ? orte[0] : undefined) ?? staedte.find((x) => x.ADM0_A3 === p.ADM0_A3 && [x.NAME, x.NAME_DE].some((y) => y && gleich(y) === gleich(n))); if (!o && art !== 'gebiet') fehlt.push(`${id} ${n}`); return o ? { name: n, lon: runde(o.LONGITUDE, 6), lat: runde(o.LATITUDE, 6) } : { name: n }; });
  const gt = (b?.Government?.['Government type']?.text ?? '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '), form = art === 'gebiet' ? undefined : C.staatsformFest[id] ?? C.staatsform.find(([m]) => new RegExp(m, 'i').test(gt))?.[1];
  if (art !== 'gebiet' && !form) fehlt.push(`${id} Staatsform: ${gt}`);
  const g = b?.Geography, nr = (g?.['Natural resources']?.text ?? '').replace(/<[^>]+>/g, ' ').replace(/.*note:.*/s, (t) => t.split('note:')[0]), grenzen = g?.['Land boundaries'];
  const nachbarn = [...(grenzen?.['border countries']?.text ?? grenzen?.['border countries ']?.text ?? '').replace(/<[^>]+>/g, ' ').matchAll(/([A-Z][^;\d]*?)\s([\d,.]+) km/g)].map(([, n, km]) => [fbName[n.trim()] ?? n.trim(), Number(km.replace(/,/g, ''))]);
  const hoch = /^(.*?)\s(-?[\d,]+)\s?m\b/.exec((g?.Elevation?.['highest point']?.text ?? '').replace(/<[^>]+>/g, '')), m = hoch && Number(hoch[2].replace(/,/g, '')), deutsch = m && berge[id]?.find(([, h]) => Math.abs(h - m) <= Math.max(5, m * 0.01));
  const [lon, lat] = Number.isFinite(p.LABEL_X) ? [p.LABEL_X, p.LABEL_Y] : geoCentroid(f), xs = kern(f.geometry).flat(2);
  return {
    id, iso2, name: C.namen[id] ?? w.name ?? p.NAME_DE, art, ...(st?.text && { status: st.text }), ...(art === 'gebiet' && p.SOV_A3 !== p.ADM0_A3 && !st && { zuName: p.SOVEREIGNT }),
    kontinent: kontinentVon(p, id), region: SUBREGION[p.SUBREGION], hauptstadt, ...(C.hauptstadtHinweis[id] && { hauptstadtHinweis: C.hauptstadtHinweis[id] }),
    sprachen: C.sprachen[id] ?? (w.sprachen ?? '').split('|').filter(Boolean).sort((a, z) => a.localeCompare(z, 'de')), ...(C.sprachenHinweis[id] && { sprachenHinweis: C.sprachenHinweis[id] }),
    waehrung: C.waehrung[id] ?? (w.waehrung ?? '').split('|').filter(Boolean).map(klein), ...(form && { staatsform: form }), ...(art === 'un' && w.unseit && { unSeit: Number(w.unseit.slice(0, 4)) }),
    punkt: [runde(lon, 6), runde(lat, 6)], rahmen: rahmen(xs), nachbarn, ...(C.nachbarnHinweis[id] && { nachbarnHinweis: C.nachbarnHinweis[id] }), kueste: zahl(g?.Coastline?.text),
    ...(m && { hoch: { name: deutsch?.[0] ?? hoch[1].trim(), m } }), ...(s.f > 400 && { hoeheMittel: Math.round(s.h / s.f) }), klima: s.kf > 400 ? anteile(s) : [[klimaBei(lon, lat), 100]].filter(([k]) => k), ...(s.kf <= 400 && { klimaPunkt: true }),
    rohstoffe: C.rohstoffe.filter(([x]) => new RegExp(x, 'i').test(nr)).map(([, n]) => n), werte: v,
  };
});
/** Flächen ohne weit entfernte Teile, sonst reichte der Rahmen Frankreichs von Guayana bis Réunion. Inselstaaten ohne Hauptteil bleiben ganz. */
function kern(g) {
  const teile = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((c) => { const p = { type: 'Polygon', coordinates: c }; return { c, a: geoArea(p), m: geoCentroid(p) }; });
  const haupt = teile.reduce((x, y) => (y.a > x.a ? y : x)), summe = teile.reduce((s, t) => s + t.a, 0), weit = Math.max(0.35, Math.sqrt(haupt.a) * 2.2);
  return teile.filter((t) => haupt.a < summe / 2 || geoDistance(t.m, haupt.m) < weit).map((t) => t.c);
}
function rahmen(punkte) {
  // Breitengrade direkt, Längengrade über die größte Lücke, damit Russland und Fidschi nicht die ganze Welt umspannen.
  let s = 90, n = -90; const xs = []; for (const [x, y] of punkte) { s = Math.min(s, y); n = Math.max(n, y); xs.push(x); }
  xs.sort((a, b) => a - b); let luecke = xs[0] + 360 - xs.at(-1), w = xs[0], o = xs.at(-1);
  for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > luecke) { luecke = xs[i] - xs[i - 1]; w = xs[i]; o = xs[i - 1] + 360; }
  return [w, s, o, n].map((v) => Math.round(v * 100) / 100);
}
for (const l of laender) if (l.id === 'DNK') { l.art = 'un'; l.unSeit = 1945; }

const nach2 = new Map(laender.map((l) => [l.iso2, l])), sov = Object.fromEntries(ne('admin_0_countries_deu').filter((f) => isoVon(f.properties)).map((f) => [f.properties.ADMIN, isoVon(f.properties)]));
const offen = new Set(), ALIAS = { UAE: 'AE', UK: 'GB', "Cote d'Ivoire": 'CI', Macedonia: 'MK', 'French Guiana': 'FR', 'Gaza Strip': 'PS', 'West Bank': 'PS', 'Saint Martin': 'MF' };
for (const l of laender) {
  // Teilstücke wie „Russia (Kaliningrad)“ zählen zum Staat. Mehrere Abschnitte mit demselben Nachbarn werden addiert.
  const km = new Map();
  for (const [k, n] of l.nachbarn) { const kurz = k.replace(/\s*\(.*$/, ''), code = k.includes('Greenland') ? 'GL' : nach2.has(k) ? k : (fbName[kurz] ?? ALIAS[kurz]), z = nach2.get(code); if (z) km.set(z.id, (km.get(z.id) ?? 0) + n); else offen.add(`${l.id}: ${k}`); }
  l.nachbarn = [...km].map(([id, n]) => [id, Math.round(n * 10) / 10]);
  if (l.zuName) { const z = sov[l.zuName] ?? { 'United States of America': 'USA', 'United Kingdom': 'GBR', China: 'CHN' }[l.zuName]; if (z) l.zu = z; delete l.zuName; }
}
// Kanada grenzt auf der Hans-Insel an Grönland, nicht an das dänische Mutterland. Danach jede Grenze auf beiden Seiten eintragen.
const land = new Map(laender.map((l) => [l.id, l]));
{ const i = land.get('DNK').nachbarn.findIndex(([n]) => n === 'CAN'); if (i >= 0) land.get('GRL').nachbarn.push(...land.get('DNK').nachbarn.splice(i, 1)); }
for (const l of laender) for (const [n, km] of l.nachbarn) if (!land.get(n).nachbarn.some(([x]) => x === l.id)) land.get(n).nachbarn.push([l.id, km]);
mkdirSync(join(ZIEL, 'flaggen'), { recursive: true });
const ohneFlagge = [];
for (const l of laender) { const von = join(WURZEL, 'node_modules/flag-icons/flags/4x3', `${l.iso2?.toLowerCase()}.svg`); if (existsSync(von)) copyFileSync(von, join(ZIEL, 'flaggen', `${l.id}.svg`)); else { ohneFlagge.push(l.id); l.ohneFlagge = true; } }
laender.sort((a, b) => a.name.localeCompare(b.name, 'de'));
const kont = Object.fromEntries(Object.entries(kontinente).map(([k, s]) => [k, { flaeche: runde(s.f, 4), hoehe: Math.round(s.h / s.f), klima: anteile(s) }]));
const wbStand = liesJson('wb/SP.POP.TOTL.json')[0].lastupdated;
console.log('Länder', laender.length, JSON.stringify(laender.reduce((a, l) => ((a[l.art] = (a[l.art] ?? 0) + 1), a), {})), kB(schreibe('laender.json', { stand: { weltbank: wbStand }, laender, kontinente: kont, welt })));
let s = 0; for (const l of laender) if (reihen[l.id]) s += schreibe(`reihen/${l.id}.json`, reihen[l.id]); console.log('Zeitreihen', kB(s));
if (fehlt.length) console.log('Prüfen:', fehlt.join('; ')); if (offen.size) console.log('Nachbarn ohne Zuordnung:', [...offen].join('; ')); if (ohneFlagge.length) console.log('Ohne Flagge:', ohneFlagge.join());
