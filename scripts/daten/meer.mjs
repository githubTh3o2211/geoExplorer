// Ozeane: Temperatur und Salzgehalt (World Ocean Atlas 2023), Strömungen (Treibbojen), Namen der Meere, Meeresspiegel und Tiefenverteilung.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SB, SH } from './meerquellen.mjs';
import { HB, HH, kB, ladeHoehen, ne, packe16, rastere, roh, schreibe } from './werkzeug.mjs';

const OHNE = -32768, B = 360, H = 180, zwei = (m) => String(m).padStart(2, '0');
/** Tiefen in Metern, die das Tiefenprofil zeigt. Der Atlas hat 102 Stufen. */
const TIEFEN = [0, 10, 20, 30, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1750, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500];
/** Atlas mit einer Zeile je Zelle: Breite, Länge, Werte nach Tiefe. Ergebnis in Hundertsteln, Zeile 0 = Norden, Spalte 0 = 180° West. */
function atlas(datei, tiefen) {
  const zeilen = gunzipSync(readFileSync(roh(`woa/${datei}.csv.gz`))).toString().split('\n'), kopf = zeilen[1].split('(M):')[1].split(',').map(Number), spalten = tiefen.map((t) => kopf.indexOf(t)); if (spalten.includes(-1)) throw new Error(`${datei}: Tiefe fehlt`);
  const aus = new Int16Array(tiefen.length * B * H).fill(OHNE); let n = 0;
  for (const z of zeilen.slice(2)) { if (!z) continue; const w = z.split(','), i = (89.5 - Number(w[0])) * B + (Number(w[1]) + 179.5); if (!Number.isInteger(i)) throw new Error(`${datei}: unerwartetes Raster`); spalten.forEach((s, k) => { const v = w[s + 2]; if (v !== undefined && v.trim() !== '') { aus[k * B * H + i] = Math.round(Number(v) * 100); n++; } }); }
  return { aus, n };
}
let summe = 0;
for (let m = 0; m <= 12; m++) { const { aus, n } = atlas(`t-${zwei(m)}`, [0]); if (n < 40000) throw new Error(`Temperatur ${m} ist unvollständig`); summe += schreibe(`meer/t-${zwei(m)}.dat`, packe16(aus, B)); }
const t = atlas('t-00', TIEFEN).aus, s = atlas('s-00', TIEFEN).aus, profil = new Int16Array(t.length * 2); profil.set(t); profil.set(s, t.length);
summe += schreibe('meer/salz.dat', packe16(s.slice(0, B * H), B)); summe += schreibe('meer/profil.dat', packe16(profil, B)); console.log('Temperatur und Salzgehalt', kB(summe));

// Strömung in cm/s. Datei 00 ist das Jahr, gemittelt über mindestens sechs Monate mit Werten.
const lies = (m) => { const b = readFileSync(roh(`strom/${zwei(m)}.f32`)); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); }, monate = Array.from({ length: 12 }, (_, i) => lies(i + 1)), N = 2 * SB * SH; let strom = 0;
const jahr = Float32Array.from({ length: N }, (_, i) => { let a = 0, n = 0; for (const w of monate) if (Number.isFinite(w[i])) { a += w[i]; n++; } return n >= 6 ? a / n : NaN; });
[jahr, ...monate].forEach((w, m) => { strom += schreibe(`meer/strom-${zwei(m)}.dat`, packe16(Int16Array.from(w, (v) => (Number.isFinite(v) ? Math.round(v * 100) : OHNE)), SB)); }); console.log('Strömungen', kB(strom));

// Welches Meer liegt wo? Raster von 0,25 Grad, kleinere Meere überschreiben größere. 0 heißt ohne Namen.
const GB = 1440, GH = 720, meere = ne('geography_marine_polys').filter((f) => f.properties.featurecla !== 'reef').map((f) => ({ name: f.properties.name_de || f.properties.name, geo: f.geometry, zellen: [] })).filter((f) => f.name);
for (const m of meere) rastere(m.geo, GB, GH, (i) => m.zellen.push(i));
const namen = [''], raster = new Int16Array(GB * GH);
for (const m of meere.filter((x) => x.zellen.length).sort((a, b) => b.zellen.length - a.zellen.length)) { let k = namen.indexOf(m.name); if (k < 0) k = namen.push(m.name) - 1; for (const i of m.zellen) raster[i] = k; }
schreibe('meer/namen.dat', packe16(raster, GB));

// Anteil des Meeresbodens je 1000 Meter Tiefe, nach Fläche gewichtet. Zum Meer zählen nur Zellen, die mit dem Ozean verbunden sind; Senken im Binnenland sind hier vernachlässigbar klein und durch die Meeresflächen ausgeschlossen.
const hoehen = await ladeHoehen(), stufen = Array(11).fill(0); let gewicht = 0, tiefe = 0, tiefste = 0, erde = 0;
for (let y = 0; y < HH; y += 2) { const g = Math.cos(((90 - (y + 0.5) / 60) * Math.PI) / 180), zeile = Math.min(GH - 1, Math.floor(y / 15)) * GB; for (let x = 0; x < HB; x += 2) { erde += g; const h = hoehen[y * HB + x]; if (h >= 0 || !raster[zeile + Math.floor(x / 15)]) continue; gewicht += g; tiefe -= h * g; stufen[Math.min(10, Math.floor(-h / 1000))] += g; } }
for (let i = 0; i < hoehen.length; i++) if (hoehen[i] < tiefste) tiefste = hoehen[i];

// Jahresmittel des Meeresspiegels aus den Satelliten, bezogen auf 1993. Nur Jahre mit Werten bis in den Dezember.
const jahre = new Map(); for (const z of readFileSync(roh('meeresspiegel.csv'), 'utf8').split(/\r?\n/)) { const w = z.split(','); if (!/^\d{4}\.\d+$/.test(w[0])) continue; const v = w.slice(1).filter((x) => x !== '').map(Number), j = Math.floor(Number(w[0])); if (v.length) jahre.set(j, [...(jahre.get(j) ?? []), [Number(w[0]), v.reduce((a, b) => a + b) / v.length]]); }
const mittel = [...jahre].filter(([j, v]) => v.length >= 30 && v[0][0] - j < 0.1 && v.at(-1)[0] - j > 0.9).map(([j, v]) => [j, v.reduce((a, x) => a + x[1], 0) / v.length]).sort((a, b) => a[0] - b[0]);
if (mittel[0][0] !== 1993 || mittel.length < 30) throw new Error('Die Reihe zum Meeresspiegel ist unvollständig');
const infos = { tiefen: TIEFEN, namen, spiegel: mittel.map(([j, v]) => [j, Math.round((v - mittel[0][1]) * 10) / 10]), boden: stufen.map((v) => Math.round((v / gewicht) * 1000) / 10), mittlereTiefe: Math.round(tiefe / gewicht), tiefste: -tiefste, anteil: Math.round((gewicht / erde) * 1000) / 10 };
schreibe('meer/infos.json', infos); console.log('Meeresspiegel', infos.spiegel[0], infos.spiegel.at(-1), 'Boden', infos.boden.join(' '), 'mittlere Tiefe', infos.mittlereTiefe, 'tiefste', infos.tiefste, 'Anteil', infos.anteil, 'Namen', namen.length);
