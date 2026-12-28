// Bevölkerung: Dichte je Rasterzelle, Altersaufbau und Kennzahlen je Land von 1950 bis 2100, Städte, Wanderung.
import { readFileSync } from 'node:fs';
import { gunzipSync, inflateRawSync } from 'node:zlib';
import { ausZip } from './entpacken.mjs';
import { BEVJAHRE, EB, EH } from './menschquellen.mjs';
import { kB, liesConfig, ne, packe8, roh, runde, schreibe, ZIEL } from './werkzeug.mjs';

/** Zeilen einer CSV-Datei mit Anführungszeichen, Zeile für Zeile aus dem entpackten Puffer. Die Dateien sind zu groß für eine einzige Zeichenkette. */
function* csv(datei) {
  const b = gunzipSync(readFileSync(roh(datei))), teile = (z) => { if (!z.includes('"')) return z.split(','); const t = []; let f = '', q = false; for (const c of z) if (c === '"') q = !q; else if (c === ',' && !q) { t.push(f); f = ''; } else f += c; t.push(f); return t; };
  let von = b[0] === 0xef ? 3 : 0, kopf = null; for (let bis; von < b.length; von = bis + 1) { bis = b.indexOf(10, von); if (bis < 0) bis = b.length; const z = teile(b.toString('utf8', von, b[bis - 1] === 13 ? bis - 1 : bis)); if (!kopf) kopf = new Map(z.map((n, i) => [n, i])); else yield (n) => z[kopf.get(n)]; }
}
const land = JSON.parse(readFileSync(`${ZIEL}/laender.json`, 'utf8')).laender, bekannt = new Set(land.map((l) => l.id)), laenderdaten = new Map(), iso = new Map([['900', 'WLD']]);
const L = (id) => { if (!laenderdaten.has(id)) laenderdaten.set(id, { bev: [], median: [], kinder: [], leben: [], geburten: [], sterbe: [], netto: [], netto1000: [], mutter: [], lebenMann: [], lebenFrau: [], pyramide: [] }); return laenderdaten.get(id); };

// --- Kennzahlen je Land und Jahr (UN World Population Prospects 2024, mittlere Variante ab 2024)
const zahl = (s, stellen = 4) => (s === '' || s === undefined ? null : runde(Number(s), stellen));
for (const z of csv('mensch/wpp-werte.csv.gz')) {
  const id = z('LocID') === '900' ? 'WLD' : z('LocTypeName') === 'Country/Area' ? z('ISO3_code') : ''; if (!id) continue; const j = Number(z('Time')) - 1950; if (j < 0 || j > 150) continue; iso.set(z('LocID'), id);
  const l = L(id); l.bev[j] = zahl(z('TPopulation1July'), 6); l.median[j] = zahl(z('MedianAgePop'), 3); l.kinder[j] = zahl(z('TFR'), 3); l.leben[j] = zahl(z('LEx'), 3); l.geburten[j] = zahl(z('CBR'), 3); l.mutter[j] = zahl(z('MAC'), 3); l.lebenMann[j] = zahl(z('LExMale'), 3); l.lebenFrau[j] = zahl(z('LExFemale'), 3); l.sterbe[j] = zahl(z('CDR'), 3); l.netto[j] = zahl(z('NetMigrations'), 4); l.netto1000[j] = zahl(z('CNMR'), 3);
}
// --- Altersaufbau: 21 Gruppen zu fünf Jahren, erst Männer, dann Frauen, in Tausend
for (const z of csv('mensch/wpp-alter.csv.gz')) { const id = iso.get(z('LocID')); if (!id) continue; const j = Number(z('Time')) - 1950, a = Number(z('AgeGrpStart')) / 5; if (j < 0 || j > 150) continue; const p = (L(id).pyramide[j] ??= Array(42).fill(null)); p[a] = runde(Number(z('PopMale')), 4); p[a + 21] = runde(Number(z('PopFemale')), 4); }

// --- Wanderung: Bestand an Menschen, die in einem anderen Land geboren sind (UN 2024)
const mappe = new Map(ausZip(roh('mensch/wanderung.xlsx'))), xml = (n) => mappe.get(n)().toString('utf8'), texte = [...xml('xl/sharedStrings.xml').matchAll(/<si>(.*?)<\/si>/gs)].map((m) => m[1].replace(/<[^>]+>/g, '')), blatt = xml('xl/worksheets/sheet2.xml'), paare = [];
let kopf = null; for (const r of blatt.matchAll(/<row [^>]*>(.*?)<\/row>/gs)) {
  const z = {}; for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>(.*?)<\/c>)/gs)) { const v = /<v>(.*?)<\/v>/s.exec(c[3] ?? '')?.[1]; if (v !== undefined) z[c[1]] = c[2].includes('t="s"') ? texte[Number(v)] : v; }
  if (z.A === 'Index') { kopf = z; if (z.H !== '1990' || z.O !== '2024' || !/destination$/.test(z.E)) throw new Error('Wanderung: Tabelle ist anders aufgebaut'); continue; } if (!kopf || !z.E) continue; paare.push([z.E, z.G, Number(z.H) || 0, Number(z.O) || 0]);
}
const strom = new Map(), S = (id) => { if (!strom.has(id)) strom.set(id, { hier: null, fort: null, von: [], nach: [] }); return strom.get(id); };
for (const [nach, von, a, b] of paare) { const N = iso.get(nach), V = iso.get(von); if (N && V === 'WLD') S(N).hier = [a, b]; else if (V && N === 'WLD') S(V).fort = [a, b]; else if (N && V && N !== V) { S(N).von.push([V, a, b]); S(V).nach.push([N, a, b]); } }
for (const s of strom.values()) for (const k of ['von', 'nach']) s[k] = s[k].filter((x) => bekannt.has(x[0]) && x[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 12);

const da = [...laenderdaten.keys()].filter((id) => id === 'WLD' || bekannt.has(id)); let groesse = 0; for (const id of da) { const l = laenderdaten.get(id); if (l.pyramide.length !== 151 || l.bev.length !== 151) throw new Error(`${id}: Jahre fehlen`); groesse += schreibe(`mensch/land/${id}.json`, { ...l, wanderung: strom.get(id) ?? null }); }
const FUENF = Array.from({ length: 31 }, (_, i) => i * 5), jeLand = (k) => Object.fromEntries(da.filter((i) => i !== 'WLD').map((i) => [i, FUENF.map((j) => laenderdaten.get(i)[k][j])]));
console.log('Länder', da.length, kB(groesse), 'Karte', kB(schreibe('mensch/karte.json', { jahre: FUENF.map((j) => 1950 + j), median: jeLand('median'), kinder: jeLand('kinder'), netto: jeLand('netto1000') })));

// --- Städte nach einheitlicher Abgrenzung (UN World Urbanization Prospects 2025)
const eigene = liesConfig('staedte.yaml').namen, form = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, ''), orte = ne('populated_places').map((f) => ({ o: f.geometry.coordinates, n: [f.properties.NAME, f.properties.NAMEASCII, f.properties.NAME_EN, f.properties.NAMEALT].filter(Boolean).flatMap((s) => s.split('|')).map(form), de: f.properties.NAME_DE || f.properties.NAME, p: f.properties.POP_MAX }));
const staedte = new Map(); for (const z of csv('mensch/staedte.csv.gz')) { const j = Number(z('Year')); if (j < 1975 || j > 2050 || j % 5) continue; const c = z('City_Code'); if (!staedte.has(c)) staedte.set(c, { roh: z('City_Name'), id: z('ISO3_Code'), lon: 0, lat: 0, haupt: z('Capital') === '1', p: Array(16).fill(0) }); const s = staedte.get(c); s.code = c; s.p[(j - 1975) / 5] = Math.round(Number(z('Pop'))); if (j === 2025) { s.lon = Number(z('PWCent_Longitude')); s.lat = Number(z('PWCent_Latitude')); } }
const gross = [...staedte.values()].filter((s) => Math.max(...s.p) >= 750 && s.lon && bekannt.has(s.id)).sort((a, b) => b.p[10] - a.p[10]), ohne = [];
for (const s of gross) {
  const namen = [s.roh.replace(/\(.*\)/, ''), /\((.*)\)/.exec(s.roh)?.[1] ?? ''].flatMap((n) => n.split(/[/,]/)).map(form).filter(Boolean), nah = orte.filter((o) => Math.abs(o.o[1] - s.lat) < 0.45 && Math.abs(o.o[0] - s.lon) < 0.6), t = nah.filter((o) => o.n.some((n) => namen.some((m) => m === n || (m.length > 4 && n.length > 4 && (n.startsWith(m) || m.startsWith(n)))))).sort((a, b) => b.p - a.p)[0];
  s.name = eigene[s.code] ?? eigene[s.roh] ?? t?.de ?? (/\((.*)\)/.exec(s.roh)?.[1] || s.roh); if (!eigene[s.roh] && !t && s.p[10] > 3000) ohne.push(`${s.roh} (${s.id})`);
}
const doppelt = gross.map((s) => s.name).filter((n, i, a) => a.indexOf(n) !== i); if (doppelt.length) throw new Error(`Städte mit gleichem Namen, in config/staedte.yaml unterscheiden: ${doppelt.join(', ')}`);
if (ohne.length) console.log('ohne deutschen Namen:', ohne.join('; '));
console.log('Städte', gross.length, kB(schreibe('mensch/staedte.json', { jahre: Array.from({ length: 16 }, (_, i) => 1975 + i * 5), staedte: gross.map((s) => [s.name, s.id, Math.round(s.lon * 100) / 100, Math.round(s.lat * 100) / 100, s.haupt ? 1 : 0, s.p]) })));

// --- Dichte: 0 unbewohnt, 255 Meer, sonst Stufen zu je einem Elftel einer Verdopplung ab 0,05 Einwohnern je km²
const regionen = (() => { const r = inflateRawSync(readFileSync(`${ZIEL}/leben/regionen.dat`)), n = EB * EH, a = new Uint8Array(n); if (r.length !== 2 * n) throw new Error('leben/regionen.dat: unerwartete Größe'); for (let i = 0; i < n; i += EB) { let v = 0; for (let x = i; x < i + EB; x++) { v = (v + ((r[x] << 8) | r[n + x])) & 0xffff; a[x] = v ? 1 : 0; } } return a; })();
const flaeche = Array.from({ length: EH }, (_, y) => 6371.0072 ** 2 * (Math.PI / 1800) * (Math.sin(((90 - y / 10) * Math.PI) / 180) - Math.sin(((90 - (y + 1) / 10) * Math.PI) / 180))), statistik = [];
for (const j of BEVJAHRE) {
  const b = readFileSync(roh(`mensch/einwohner-${j}.bin`)), e = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), aus = new Uint8Array(EB * EH), zellen = []; if (e.length !== aus.length) throw new Error(`Einwohner ${j}: unerwartete Größe`); let summe = 0, landflaeche = 0, leer = 0;
  for (let i = 0; i < aus.length; i++) { const f = flaeche[(i / EB) | 0], d = e[i] / f; if (!regionen[i] && e[i] < 1) { aus[i] = 255; continue; } aus[i] = d < 0.05 ? 0 : Math.min(254, 1 + Math.round(11 * Math.log2(d / 0.05))); if (i < 1500 * EB) { landflaeche += f; if (d < 1) leer += f; } summe += e[i]; if (e[i] > 0) zellen.push([d, e[i], f]); }
  zellen.sort((p, q) => q[0] - p[0]); let s = 0, fl = 0; for (const [, n, f] of zellen) { s += n; fl += f; if (s >= summe / 2) break; }
  statistik.push({ jahr: j, menschen: Math.round(summe), haelfte: runde((fl / landflaeche) * 100, 3), leer: runde((leer / landflaeche) * 100, 3) }); console.log('Dichte', j, kB(schreibe(`mensch/dichte-${j}.dat`, packe8(aus))), JSON.stringify(statistik.at(-1)));
}
schreibe('mensch/raster.json', statistik);
