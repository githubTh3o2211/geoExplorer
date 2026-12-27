// Köppen-Geiger-Klimakarten: je Zeitraum ein Raster mit 3600 × 1800 Zellen (0,1 Grad), Werte 0 bis 30.
import { fromFile } from 'geotiff';
import { readFileSync } from 'node:fs';
import { KB, KH, OHNE } from './klimaquellen.mjs';
import { kB, packe16, packe8, roh, schreibe } from './werkzeug.mjs';

const raster = { '1901': '1901_1930', '1931': '1931_1960', '1961': '1961_1990', '1991': '1991_2020' };
for (const s of ['126', '245', '370', '585']) { raster[`2041-${s}`] = `2041_2070/ssp${s}`; raster[`2071-${s}`] = `2071_2099/ssp${s}`; }
let summe = 0;
for (const [k, ordner] of Object.entries(raster)) {
  const [w] = await (await (await fromFile(roh(`koppen/${ordner}/koppen_geiger_0p1.tif`))).getImage()).readRasters();
  if (w.length !== 3600 * 1800 || w.some((v) => v > 30)) throw new Error(`Unerwartetes Raster: ${ordner}`);
  summe += schreibe(`klima/${k}.dat`, packe8(Uint8Array.from(w)));
}
console.log('Klimakarten', Object.keys(raster).length, kB(summe));

// Flächenanteile der fünf Klimagruppen je Zeitraum, bezogen auf das Land mit Klimadaten. Zellen werden zum Pol hin kleiner, das Gewicht ist der Kosinus der Breite.
const gruppe = (k) => (k <= 3 ? 0 : k <= 7 ? 1 : k <= 16 ? 2 : k <= 28 ? 3 : 4), anteile = {};
for (const [k, ordner] of Object.entries(raster)) {
  const [w] = await (await (await fromFile(roh(`koppen/${ordner}/koppen_geiger_0p1.tif`))).getImage()).readRasters(), s = [0, 0, 0, 0, 0];
  for (let y = 0; y < 1800; y++) { const g = Math.cos(((90 - (y + 0.5) / 10) * Math.PI) / 180); for (let x = 0; x < 3600; x++) { const v = w[y * 3600 + x]; if (v) s[gruppe(v)] += g; } }
  const alle = s.reduce((a, b) => a + b); anteile[k] = s.map((v) => Math.round((v / alle) * 1000) / 10);
}
schreibe('klima/anteile.json', anteile);

// Monatswerte: Temperatur in Zehntelgrad, Niederschlag in Zehntelmillimetern. Monat 00 ist das Jahr, dort steht der Niederschlag in ganzen Millimetern.
const lies16 = (f) => { const b = readFileSync(roh(f)); return new Int16Array(b.buffer, b.byteOffset, b.length / 2); }, zwei = (m) => String(m).padStart(2, '0');
let monatlich = 0;
for (const [v, n] of [['tas', 't'], ['pr', 'p']]) {
  const m = Array.from({ length: 12 }, (_, i) => lies16(`chelsa/${v}-${zwei(i + 1)}.i16`)), jahr = new Int16Array(KB * KH);
  for (let i = 0; i < jahr.length; i++) { let s = 0, da = true; for (const w of m) { if (w[i] === OHNE) da = false; s += w[i]; } jahr[i] = da ? Math.round(v === 'tas' ? s / 12 : s / 10) : OHNE; }
  for (const [i, w] of [jahr, ...m].entries()) monatlich += schreibe(`klima/monat/${n}-${zwei(i)}.dat`, packe16(w, KB));
}
console.log('Monatskarten', kB(monatlich));

// Luftdruck (Zehntelhektopascal), Wind nach Osten und Norden (cm/s): je 12 Monate × 121 Breiten × 240 Längen, Spalte 0 = 180° West
const wind = new Int16Array(3 * 12 * 121 * 240);
for (const [k, [f, mal]] of [['druck', 0.1], ['u', 100], ['v', 100]].entries()) {
  const b = readFileSync(roh(`era5/${f}.f32`)), w = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  for (let i = 0; i < w.length; i++) { const z = Math.floor(i / 240), x = i % 240; wind[k * w.length + z * 240 + ((x + 120) % 240)] = Math.round(w[i] * mal); }
}
console.log('Druck und Wind', kB(schreibe('klima/wind.dat', packe16(wind, 240))));

// Gemessene Reihen
const text = (f) => readFileSync(roh(f), 'utf8').split(/\r?\n/);
const temp = text('gistemp.csv').map((z) => z.split(',')).filter((z) => /^\d{4}$/.test(z[0]) && /^-?\d*\.\d+$/.test(z[13])).map((z) => [Number(z[0]), Number(z[13])]);
const co2 = text('co2.csv').filter((z) => /^\d{4},/.test(z)).map((z) => z.split(',').slice(0, 2).map(Number));
const oni = text('oni.txt').map((z) => z.trim().split(/\s+/)).filter((z) => z[0] === 'DJF').map((z) => [Number(z[1]), Number(z[3])]);
if (temp.length < 140 || co2.length < 60 || oni.length < 70) throw new Error('Eine Messreihe ist unvollständig');
schreibe('klima/reihen.json', { temp, co2, oni }); console.log('Reihen bis', temp.at(-1)[0], co2.at(-1)[0], oni.at(-1)[0]);
