// Wirtschaft und Verkehr: Kennzahlen je Land und Jahr, Strommix, Beschäftigte je Bereich, Straßen, Bahnen, Häfen, Flughäfen.
import { INDIKATOREN, WIRTSCHAFT } from './indikatoren.mjs';
import { baueTopologie, kB, liesJson, ne, runde, schreibe, ZIEL } from './werkzeug.mjs';
import { readFileSync } from 'node:fs';

const AB = 1990, BIS = 2025, N = BIS - AB + 1, bekannt = new Set(JSON.parse(readFileSync(`${ZIEL}/laender.json`, 'utf8')).laender.map((l) => l.id));
/** Land -> Werte je Jahr ab 1990, null ohne Angabe */
const reihen = (code) => { const m = new Map(); for (const z of liesJson(`wb/${code}.json`)[1]) { const j = Number(z.date) - AB, id = z.countryiso3code; if (z.value === null || j < 0 || j >= N || (id !== 'WLD' && !bekannt.has(id))) continue; if (!m.has(id)) m.set(id, Array(N).fill(null)); m.get(id)[j] = z.value; } return m; };
const roh = Object.fromEntries(Object.entries(WIRTSCHAFT).map(([k, c]) => [k, reihen(c)])), bipp = reihen(INDIKATOREN.bipp), bev = reihen(INDIKATOREN.bev);

// --- Anteile, die zusammen 100 % ergeben müssen. Ein Jahr zählt nur, wenn alle Teile da sind und die Summe stimmt.
const QUELLEN = ['kohle', 'oel', 'gas', 'kern', 'wasserkraft', 'andere'], BEREICHE = ['bauern', 'industrie', 'dienste'];
function anteile(teile) {
  const aus = {}; let verworfen = 0;
  for (const id of new Set(teile.flatMap((t) => [...roh[t].keys()]))) for (let j = 0; j < N; j++) {
    // In der Quelle entstehen durch Differenzen kleine negative Anteile. Bis −1 gelten sie als null.
    const w = teile.map((t) => roh[t].get(id)?.[j] ?? null); if (w.some((v) => v === null)) continue; const s = w.reduce((a, v) => a + v, 0);
    if (w.some((v) => v < -1) || Math.abs(s - 100) > 3) { verworfen++; continue; }
    const g = w.map((v) => Math.max(0, v)), t = g.reduce((a, v) => a + v, 0); (aus[id] ??= []).push([AB + j, ...g.map((v) => runde((v / t) * 100, 3))]);
  }
  return { aus, verworfen };
}
const strom = anteile(QUELLEN), arbeit = anteile(BEREICHE); console.log('Strommix', Object.keys(strom.aus).length, 'Länder, verworfene Jahre', strom.verworfen, 'Arbeit', Object.keys(arbeit.aus).length, 'verworfen', arbeit.verworfen);
console.log('Profile', kB(schreibe('wirtschaft/profile.json', { strom: strom.aus, arbeit: arbeit.aus })));

// --- Karten je Jahr
const feld = (m, um = (v) => v, stellen = 3) => Object.fromEntries([...m].filter(([id]) => id !== 'WLD').map(([id, l]) => [id, l.map((v, j) => { const x = v === null ? null : um(v, id, j); return x === null ? null : runde(x, stellen); })]));
const ausAnteilen = (a, f) => Object.fromEntries(Object.entries(a).filter(([id]) => id !== 'WLD').map(([id, l]) => { const r = Array(N).fill(null); for (const z of l) r[z[0] - AB] = runde(f(z), 3); return [id, r]; }));
const felder = {
  bipp: feld(bipp), bauern: ausAnteilen(arbeit.aus, (z) => z[1]), handel: feld(roh.handel),
  energie: feld(roh.energie, (v) => (v * 11.63) / 365), fossil: ausAnteilen(strom.aus, (z) => z[1] + z[2] + z[3]),
  gaeste: feld(roh.gaeste, (v, id, j) => { const b = bev.get(id)?.[j]; return b ? (v / b) * 100 : null; }),
};
for (const [k, f] of Object.entries(felder)) { const l = Object.values(f), je = Array.from({ length: N }, (_, j) => l.filter((r) => r[j] !== null).length); console.log(' ', k, 'Länder je Jahr', je.join(' ')); }
console.log('Karte', kB(schreibe('wirtschaft/karte.json', { ab: AB, felder })));

// --- Verkehr aus Natural Earth. Rang 0 Hauptnetz, 1 Nebennetz. Fähren und als unsicher gekennzeichnete Strecken fehlen.
const linie = (f, rang) => ({ type: 'Feature', geometry: f.geometry, properties: { rang } });
const strassen = ne('roads').filter((f) => f.geometry && f.properties.featurecla === 'Road' && !f.properties.question && f.properties.scalerank <= 8).map((f) => linie(f, f.properties.scalerank <= 4 ? 0 : 1)), bahnen = ne('railroads').filter((f) => f.geometry && f.properties.featurecla === 'Railroad' && f.properties.scalerank <= 9).map((f) => linie(f, f.properties.scalerank <= 6 ? 0 : 1));
console.log('Straßen', strassen.length, 'Bahnen', bahnen.length);
for (const [n, l] of [['strassen', strassen], ['bahnen', bahnen]]) console.log(n, kB(schreibe(`karten/${n}.json`, baueTopologie({ [n]: buendle(l) }, { behalten: 0.25, raster: 2e5 }))));
/** Alle Linien eines Rangs in einem Objekt: spart je Strecke die Eigenschaften */
function buendle(l) { return [0, 1].map((rang) => ({ type: 'Feature', properties: { rang }, geometry: { type: 'MultiLineString', coordinates: l.filter((f) => f.properties.rang === rang).flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)) } })); }
const ort = (f) => f.geometry.coordinates.map((v) => runde(v, 6));
console.log('Häfen', kB(schreibe('karten/haefen.json', ne('ports').filter((f) => f.properties.name).map((f) => [f.properties.name, ...ort(f), f.properties.scalerank]).sort((a, b) => a[3] - b[3]))));
console.log('Flughäfen', kB(schreibe('karten/flughaefen.json', ne('airports').filter((f) => /major|mid/.test(f.properties.type)).map((f) => { const p = f.properties; return [p.name_de || p.name_en || p.name, ...ort(f), p.scalerank, p.iata_code || null]; }).sort((a, b) => a[3] - b[3]))));
