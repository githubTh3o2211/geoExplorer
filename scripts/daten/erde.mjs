// Erdgeschichte und Plattentektonik: Geländemodelle früherer Zeiten, Plattendrehungen, Zeittafel, Plattengrenzen mit Geschwindigkeit, tiefe Beben.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { EINS, mal, omega, umPol, vektor, zwischen } from '../../src/erde/drehung.ts';
import { ausZip } from './entpacken.mjs';
import { kB, liesConfig, liesJson, packe16, rastere, roh, runde, schreibe } from './werkzeug.mjs';

const sag = (name, daten) => console.log(name, kB(schreibe(`erde/${name}`, daten)));
const SCHRITT = 5, ENDE = 540, ZEITEN = Array.from({ length: ENDE / SCHRITT + 1 }, (_, i) => i * SCHRITT);

// --- Geländemodelle auf 1 Grad, Zeile 0 = Nordpol, Spalte 0 = 180° West. Die doppelte Spalte bei 180° Ost entfällt.
const B = 360, H = 181, gefunden = new Set(); let summe = 0;
for (const [name, inhalt] of ausZip(roh('paleodem.zip'))) {
  const ma = Number(/_(\d+)Ma\.csv$/.exec(name)?.[1] ?? NaN); if (!Number.isFinite(ma)) continue;
  const w = new Int16Array(B * H).fill(-32768);
  for (const z of inhalt().toString('latin1').split(/[\r\n]+/)) { const [x, y, h] = z.split(',').map(Number); if (Number.isFinite(h) && x < 180) w[(90 - Math.round(y)) * B + Math.round(x) + 180] = Math.round(h); }
  // Manche Dateien enden bei 89° Süd. Der Pol bekommt dann das Mittel der Nachbarzeile.
  if (w[180 * B] === -32768) w.fill(Math.round(w.subarray(179 * B, 180 * B).reduce((a, v) => a + v, 0) / B), 180 * B);
  if (w.includes(-32768)) throw new Error(`${name}: unvollständiges Raster`);
  gefunden.add(ma); summe += schreibe(`erde/hoehe/${String(ma).padStart(3, '0')}.dat`, packe16(w, B));
}
if (ZEITEN.some((t) => !gefunden.has(t))) throw new Error('Es fehlen Zeitscheiben im Geländemodell.');
console.log('erde/hoehe', gefunden.size, 'Zeitscheiben', kB(summe));

// --- Plattendrehungen. Jede Zeile der Rotationsdatei nennt die Stellung einer Platte gegenüber einer anderen, bis hinauf zur festen Achse 0.
const teil = (zip, muster) => { for (const [n, inhalt] of ausZip(roh(zip))) if (muster.test(n)) return inhalt(); throw new Error(`${zip}: ${muster} fehlt`); };
const folgen = new Map(); let vor = null;
for (const z of teil('paleomap-rotationen.zip', /\.rot$/).toString('latin1').split(/\r?\n/)) {
  const [p, ma, lat, lon, winkel, fest] = z.trim().split(/\s+/).map(Number); if (!Number.isFinite(fest) || p === 999) continue;
  if (!vor || vor.p !== p || vor.fest !== fest || ma < vor.z.at(-1).ma) { vor = { p, fest, z: [] }; folgen.set(p, [...(folgen.get(p) ?? []), vor]); }
  vor.z.push({ ma, q: umPol(lat, lon, winkel) });
}
function stellung(p, ma, tiefe = 0) {
  if (p === 0) return EINS; if (tiefe > 40) throw new Error(`Platte ${p}: Kreis in der Rotationsdatei`);
  const f = folgen.get(p)?.find((s) => s.z[0].ma <= ma && s.z.at(-1).ma >= ma); if (!f) return null;
  const i = Math.max(1, f.z.findIndex((z) => z.ma >= ma)), a = f.z[i - 1], b = f.z[i] ?? a, rel = b.ma === a.ma ? b.q : zwischen(a.q, b.q, (ma - a.ma) / (b.ma - a.ma)), fest = stellung(f.fest, ma, tiefe + 1);
  return fest && mal(fest, rel);
}
/** Linien und Flächen aus GPML: Platte, Entstehungszeit, Ringe als [lon, lat, …] */
function* gpml(text) {
  for (const x of text.split('<gml:featureMember>').slice(1)) {
    const platte = Number(/reconstructionPlateId>\s*<gpml:ConstantValue>\s*<gpml:value>(\d+)/.exec(x)?.[1]), zeit = [.../<gml:validTime>[\s\S]*?<\/gml:validTime>/.exec(x)?.[0].matchAll(/<gml:timePosition[^>]*>([^<]+)</g) ?? []].map((m) => m[1]);
    // Reste, die es heute nicht mehr gibt oder die erst in der Zukunft entstehen, entfallen.
    const seit = /distantPast/.test(zeit[0]) ? 9999 : Number(zeit[0]), heute = /distantFuture/.test(zeit[1]) || Number(zeit[1]) <= 0; if (!platte || !(seit > 0) || !heute) continue;
    for (const m of x.matchAll(/<gml:posList[^>]*>([^<]+)</g)) { const n = m[1].trim().split(/\s+/).map(Number), r = []; for (let i = 0; i < n.length; i += 2) r.push([n[i + 1], n[i]]); yield { platte, seit, r }; }
  }
}
/** Douglas und Peucker, Toleranz in Grad */
function duenne(p, tol) {
  if (p.length < 5) return p; const halt = new Uint8Array(p.length); halt[0] = halt[p.length - 1] = 1; const st = [[0, p.length - 1]];
  if (p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1]) { const m = p.length >> 1; halt[m] = 1; st.splice(0, 1, [0, m], [m, p.length - 1]); }
  while (st.length) { const [a, b] = st.pop(), [x1, y1] = p[a], f = Math.cos((y1 * Math.PI) / 180), dx = (p[b][0] - x1) * f, dy = p[b][1] - y1, l = Math.hypot(dx, dy) || 1e-9; let max = 0, k = -1; for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - x1) * f * dy - (p[i][1] - y1) * dx) / l; if (d > max) { max = d; k = i; } } if (max > tol) { halt[k] = 1; st.push([a, k], [k, b]); } }
  return p.filter((_, i) => halt[i]);
}
/** Längen über 180° hinaus weiterzählen, damit kein Sprung im Ring bleibt. Umschließt der Ring einen Pol, läuft er zusätzlich über den Kartenrand. */
function entfalte(r) {
  const aus = [r[0]]; for (let i = 1; i < r.length; i++) { const v = aus.at(-1)[0]; aus.push([r[i][0] + 360 * Math.round((v - r[i][0]) / 360), r[i][1]]); }
  const um = aus.at(-1)[0] - aus[0][0]; if (Math.abs(um) > 180) { const pol = aus.reduce((a, p) => a + p[1], 0) > 0 ? 90 : -90; aus.push([aus.at(-1)[0], pol], [aus[0][0], pol], aus[0]); } return aus;
}
const flach = (r) => r.flatMap(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
const flaechen = [...gpml(teil('paleomap-flaechen.zip', /\.gpml$/).toString('utf8'))], linien = [...gpml(gunzipSync(teil('paleomap-kuesten.zip', /\.gpmlz$/)).toString('utf8'))].filter((l) => { const x = l.r.map((p) => p[0]), y = l.r.map((p) => p[1]); return Math.max(...x) - Math.min(...x) + Math.max(...y) - Math.min(...y) > 1.2; });
const platten = [...new Set([...flaechen, ...linien].map((x) => x.platte))].sort((a, b) => a - b), nr = new Map(platten.map((p, i) => [p, i]));
// Je Platte 109 Stellungen als Ganzzahlen, vier Zahlen je Stellung. Fehlt eine Stellung, sind alle vier null.
const q = new Int16Array(platten.length * ZEITEN.length * 4); let ohne = 0;
platten.forEach((p, i) => { let v = null; ZEITEN.forEach((t, k) => { let s = stellung(p, t); if (!s) { ohne++; return; } if (v && s.reduce((a, x, j) => a + x * v[j], 0) < 0) s = s.map((x) => -x); v = s; q.set(s.map((x) => Math.round(x * 32767)), (i * ZEITEN.length + k) * 4); }); });
sag('drehung.dat', packe16(q, 4 * ZEITEN.length));
sag('platten-frueher.json', { schritt: SCHRITT, zeiten: ZEITEN.length, platten, flaechen: flaechen.map((f) => [nr.get(f.platte), f.seit, flach(entfalte(duenne(f.r, 0.05)))]), kuesten: linien.map((l) => [nr.get(l.platte), l.seit, flach(duenne(l.r, 0.12))]) });
console.log('Platten', platten.length, 'Flächen', flaechen.length, 'Küstenstücke', linien.length, 'fehlende Stellungen', ohne);

// --- Zeittafel der Internationalen Kommission für Stratigraphie. Namen auf Deutsch, Alter in Millionen Jahren.
const ttl = readFileSync(roh('zeittafel.ttl'), 'utf8'), C = liesConfig('zeittafel.yaml'), RANG = { Super: 'aeon', Eon: 'aeon', Era: 'aera', Period: 'periode', Sub: 'unterperiode', Epoch: 'epoche', Age: 'stufe' }, tafel = [];
for (const [, id, block] of ttl.matchAll(/^gtsd:(\w+)\n([\s\S]*?)(?=^\S)/gm)) {
  // Das Pridoli führt die Quelle als Stufe und als Epoche
  const rang = id === 'Pridoli' ? 'epoche' : RANG[/gts:rank rank:(\w+)/.exec(block)?.[1]]; if (!rang || id === 'Precambrian' || !block.includes('time:hasBeginning')) continue;
  const alter = (k) => { const m = new RegExp(`time:${k}\\s*\\[([\\s\\S]*?)\\]`).exec(block)?.[1] ?? ''; return [Number(/inMYA ([\d.]+)/.exec(m)?.[1] ?? NaN), Number(/marginOfError ([\d.]+)/.exec(m)?.[1] ?? 0)]; }, [von, ungenau] = alter('hasBeginning'), [bis] = alter('hasEnd');
  const name = C.namen[id] ?? /"([^"]+)"@de\b/.exec(/skos:prefLabel([\s\S]*?);\n/.exec(block)?.[1] ?? '')?.[1], farbe = /schema:color "?(#[0-9A-Fa-f]{6})/.exec(block)?.[1];
  if (!name || !farbe || !Number.isFinite(von) || !Number.isFinite(bis)) throw new Error(`Zeittafel: ${id} unvollständig (${name}, ${farbe}, ${von}, ${bis})`);
  tafel.push({ id, rang, name, von, bis, ...(ungenau && { ungenau }), farbe: farbe.toLowerCase(), in: /skos:broader gtsd:(\w+)/.exec(block)?.[1] ?? null });
}
sag('zeittafel.json', { stand: /owl:versionInfo "([\d-]+)"/.exec(ttl)[1], einheiten: tafel.sort((a, b) => b.von - a.von || a.bis - b.bis) }); console.log('Zeiteinheiten', tafel.length);

// --- Plattengrenzen von heute: Abschnitte mit Art und Geschwindigkeit
const ART = { OSR: 0, CRB: 0, SUB: 1, OCB: 2, CCB: 2, OTF: 3, CTF: 3 }, grenzen = [];
for (const z of readFileSync(roh('pb2002-schritte.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
  const s = z.split(','), [x1, y1, x2, y2] = s.slice(3, 7).map((v) => ((v) => (v > 180 ? v - 360 : v))(Number(v))), art = ART[s[15].replace(':', '')], [, a, trenn, b] = /^(\w\w)([-/\\])(\w\w)$/.exec(s[1]); if (art === undefined) throw new Error(`Plattengrenze: ${s[15]}`);
  // „/“: die rechte Platte taucht unter die linke, „\“ umgekehrt. Zuerst steht hier immer die obere Platte.
  const l = grenzen.at(-1), passt = l && l.a === a && l.b === b && l.art === art && l.p.at(-2) === x1 && l.p.at(-1) === y1, g = passt ? l : { a, b, art, oben: trenn === '-' ? 0 : trenn === '/' ? 1 : 2, p: [x1, y1], v: [] };
  if (!passt) grenzen.push(g); g.p.push(x2, y2); g.v.push([Math.round(Number(s[11])), Math.round(Number(s[12]))]);
}
// Eulerpole gegenüber der Pazifischen Platte, umgerechnet auf ein Bezugssystem ohne mittlere Drehung aller Platten
const pole = Object.fromEntries(readFileSync(roh('pb2002-pole.txt'), 'utf8').split(/\r?\n/).map((z) => /^([A-Z]{2})\s+(-?[\d.]+)\s+(-?[\d.]+)\s+([\d.]+)/.exec(z)).filter(Boolean).map(([, id, la, lo, w]) => [id, omega(Number(la), Number(lo), Number(w))]));
const GB = 1440, GH = 720, netz = [0, 0, 0]; let flaeche = 0;
for (const f of liesJson('platten.json').features) { const o = pole[f.properties.Code]; if (!o) throw new Error(`Kein Pol für Platte ${f.properties.Code}`); rastere(f.geometry, GB, GH, (i) => { const lat = 90 - (Math.floor(i / GB) + 0.5) * 0.25, g = Math.cos((lat * Math.PI) / 180), r = vektor([-180 + ((i % GB) + 0.5) * 0.25, lat]), d = r[0] * o[0] + r[1] * o[1] + r[2] * o[2]; flaeche += g; for (let k = 0; k < 3; k++) netz[k] += (o[k] - r[k] * d) * g; }); }
const mittel = netz.map((v) => (v / flaeche) * 1.5); // Mosebach: über die ganze Kugel ist das Mittel von r × (ω × r) gleich zwei Drittel ω
sag('bewegung.json', { grenzen, omega: Object.fromEntries(Object.entries(pole).map(([id, o]) => [id, o.map((v, k) => runde(v - mittel[k], 6))])) });
console.log('Plattengrenzen', grenzen.length, 'Abschnitte. Mittlere Drehung gegenüber dem Pazifik', mittel.map((v) => v.toFixed(4)).join(' '));

// --- Beben ab Magnitude 5,5 für den Schnitt durch die Erdkruste: Länge und Breite in Hundertstelgrad, Tiefe in Zehntelkilometer, Magnitude mal 100, Tag seit 1970
const beben = ['beben-tief-1.json', 'beben-tief-2.json'].flatMap((f) => liesJson(f).features).filter((x) => x.properties.type === 'earthquake' && Number.isFinite(x.geometry.coordinates[2])).sort((a, b) => a.properties.time - b.properties.time), n = beben.length, w = new Int16Array(n * 5);
beben.forEach((x, i) => { const [lon, lat, t] = x.geometry.coordinates; [lon * 100, lat * 100, t * 10, x.properties.mag * 100, Math.floor(x.properties.time / 864e5)].forEach((v, k) => { w[k * n + i] = Math.round(v); }); });
sag('beben-tief.dat', packe16(w, n)); console.log('Beben ab 5,5:', n);
