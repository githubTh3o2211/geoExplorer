import { describe, expect, it } from 'vitest';
import { breitenProfil, entrolle16, normLon, wertBei } from '../../src/geo/raster.ts';
import { kachelVon } from '../../src/geo/hoehenkachel.ts';
import { EIS, LAND, MEER, farbeBei, farbtafel } from '../../src/globus/farben.ts';
import { HOECHST, PEGELSTAENDE, TIEFST, meeresAnteil, pegelVon, reglerVon } from '../../src/globus/pegel.ts';
import { raster16, raster8 } from './hilfe.ts';

const hoehe = raster16('relief/hoehe.dat'), schwelle = raster16('relief/schwelle.dat'), maske = raster8('relief/maske.dat', 4096, 2048), klima = raster8('klima/1991.dat', 3600, 1800);
describe('Raster lesen', () => {
  it('entpackt Differenzen zeilenweise, auch negative', () => { const w = [5, 3, -200, 1000, -11000, 0], d = [5, -2, -203, 1000, -12000, 11000], b = new Uint8Array(12); d.forEach((v, i) => { b[i] = (v >> 8) & 255; b[6 + i] = v & 255; }); expect([...entrolle16(b, 3)]).toEqual(w); });
  it('normiert Längen', () => expect([190, -190, 180, -180, 540, 0].map(normLon)).toEqual([-170, 170, -180, -180, -180, 0]));
  it('kennt die volle Größe', () => { expect(hoehe.werte.length).toBe(4096 * 2048); expect(schwelle.werte.length).toBe(4096 * 2048); expect(maske.werte.length).toBe(4096 * 2048); expect(klima.werte.length).toBe(3600 * 1800); });
});
describe('Höhen an bekannten Orten', () => {
  it.each([['Hochland von Tibet', 88, 33, 4200, 5800], ['Marianengraben', 142.2, 11.35, -11000, -8000], ['Sahara bei Timbuktu', -3, 17.5, 200, 400], ['Ostantarktis', 90, -80, 3000, 4200], ['Nordatlantik', -40, 40, -5500, -3000], ['Grönlandeis', -40, 73, 2500, 3400]])('%s', (_n, lon, lat, von, bis) => { const h = wertBei(hoehe, lon, lat); expect(h).toBeGreaterThan(von); expect(h).toBeLessThan(bis); });
  it('liefert das Profil im Mittel der Zeile', () => { const p = breitenProfil(hoehe, 28, 1024); expect(p.length).toBe(1024); expect(Math.max(...p)).toBeGreaterThan(5000); expect(Math.min(...p)).toBeLessThan(-5000); });
  it('kennzeichnet Eis und Klima', () => { expect(wertBei(maske, 90, -80)).toBe(2); expect(wertBei(maske, 9.7, 51)).toBe(0); expect(wertBei(klima, 10, 23)).toBe(4); expect(wertBei(klima, -60, -3)).toBeLessThanOrEqual(3); expect(wertBei(klima, -40, 40)).toBe(0); });
});
describe('Meeresspiegel', () => {
  const anteil = meeresAnteil(schwelle);
  it('zeigt heute rund 71 % Meer', () => { expect(anteil(0)).toBeGreaterThan(0.695); expect(anteil(0)).toBeLessThan(0.72); });
  it('steigt nie, wenn der Pegel fällt', () => { let vor = 1; for (let p = 80; p >= -11000; p -= 40) { const a = anteil(p); expect(a).toBeLessThanOrEqual(vor); vor = a; } expect(anteil(TIEFST)).toBeLessThan(0.001); });
  it('lässt Senken ohne Verbindung zum Ozean trocken', () => { expect(wertBei(hoehe, 27.5, 29.8)).toBeLessThan(-50); expect(wertBei(schwelle, 27.5, 29.8)).toBeGreaterThan(20); expect(wertBei(schwelle, -40, 40)).toBeLessThan(-1000); });
  it('öffnet die Beringstraße und den Ärmelkanal in der Kaltzeit', () => { expect(wertBei(schwelle, -169, 65.8)).toBeGreaterThan(-130); expect(wertBei(schwelle, 1.4, 51)).toBeGreaterThan(-130); });
  it('bildet Regler und Meter eindeutig aufeinander ab', () => { expect(pegelVon(0)).toBe(0); expect(pegelVon(HOECHST)).toBe(HOECHST); expect(pegelVon(-100)).toBe(TIEFST); let vor = Infinity; for (let t = HOECHST; t >= -100; t--) { const m = pegelVon(t); expect(m).toBeLessThan(vor); vor = m; expect(reglerVon(m)).toBe(t); } for (const p of PEGELSTAENDE) expect(pegelVon(reglerVon(p.m))).toBe(p.m); });
});
describe('Farben', () => {
  it('treffen die Stützstellen und bleiben im Bereich', () => { expect(farbeBei(LAND, 0)).toEqual([0x4c, 0x7d, 0x64]); expect(farbeBei(MEER, 99999)).toEqual([0x05, 0x17, 0x20]); expect(farbeBei(EIS, -5)).toEqual([0xdc, 0xe9, 0xee]); expect(farbtafel(64).length).toBe(64 * 16); });
});
describe('Höhenkacheln', () => {
  it('findet Kachel und Bildpunkt', () => { expect(kachelVon([0, 0])).toEqual({ x: 16, y: 16, i: 0 }); expect(kachelVon([-180, 85.05]).x).toBe(0); expect(kachelVon([-180, 85.05]).y).toBe(0); expect(kachelVon([179.999, -85.05])).toMatchObject({ x: 31, y: 31 }); });
});
