import { describe, expect, it } from 'vitest';
import { klimathemen, klimazonen } from '../../src/content/index.ts';
import { KB, KH, OHNE, WB, WH, feldBei, zelle } from '../../src/klima/daten.ts';
import { FELDER, klasse, klassenText } from '../../src/klima/farben.ts';
import { inGrad, rahmen } from '../../src/klima/Klimadiagramm.tsx';
import { kartenhoehe, nachschlag, projektion } from '../../src/klima/Klimakarte.tsx';
import { koeppen } from '../../src/klima/koeppen.ts';
import { entrolle16 } from '../../src/geo/raster.ts';
import { json, lies, raster8 } from './hilfe.ts';

const monat = (f: string, m: number) => entrolle16(lies(`klima/monat/${f}-${String(m).padStart(2, '0')}.dat`), KB), ALLE = Array.from({ length: 12 }, (_, i) => i + 1);
const T = ALLE.map((m) => monat('t', m)), P = ALLE.map((m) => monat('p', m)), beck = raster8('klima/1991.dat', 3600, 1800);
const bei = (lon: number, lat: number) => { const i = zelle(lon, lat); return { t: T.map((w) => w[i] / 10), p: P.map((w) => w[i] / 10) }; };

describe('Köppen-Regeln an erfundenen Reihen, jede Grenze einzeln', () => {
  const gleich = (v: number) => Array<number>(12).fill(v), nord = [0, 1, 5, 9, 14, 17, 19, 18, 14, 9, 4, 1];
  it.each<[string, number[], number[]]>([
    ['Af', gleich(26), gleich(200)], ['Am', gleich(26), [10, 300, 300, 300, 300, 300, 300, 300, 300, 300, 300, 300]], ['Aw', gleich(26), [0, 0, 0, 50, 150, 200, 250, 250, 200, 100, 20, 0]],
    ['BWh', gleich(27), gleich(5)], ['BSh', gleich(25), gleich(35)], ['BWk', gleich(12), gleich(5)], ['ET', nord.map((v) => v - 12), gleich(40)], ['EF', gleich(-20), gleich(5)],
    ['Cfb', nord.map((v) => v + 1), gleich(70)], ['Dfb', nord.map((v) => v - 1), gleich(70)], ['Cfa', nord.map((v) => v + 7), gleich(100)], ['Csa', nord.map((v) => v + 7), [120, 100, 90, 60, 30, 5, 2, 5, 30, 80, 110, 130]],
    ['Dwa', [-10, -6, 1, 10, 17, 22, 25, 24, 18, 10, 0, -8], [2, 4, 10, 25, 50, 90, 190, 170, 60, 25, 9, 3]], ['Dfc', [-15, -13, -7, 0, 6, 12, 15, 13, 7, 0, -8, -13], gleich(45)], ['Dfd', [-42, -37, -24, -9, 5, 14, 18, 14, 5, -10, -30, -40], gleich(25)],
  ])('%s', (code, t, p) => { const k = koeppen(t, p); expect(k.code).toBe(code); expect(klimazonen.find((z) => z.nr === k.nr)?.code).toBe(code); expect(k.gruende.length).toBeGreaterThan(0); });
  it('gilt auf der Südhalbkugel ebenso, wenn das Jahr um sechs Monate verschoben ist', () => { const dreh = (a: number[]) => [...a.slice(6), ...a.slice(0, 6)]; const t = nord.map((v) => v + 7), p = [120, 100, 90, 60, 30, 5, 2, 5, 30, 80, 110, 130]; expect(koeppen(dreh(t), dreh(p)).code).toBe(koeppen(t, p).code); });
  it('kennt jede berechenbare Zone', () => { for (const z of klimazonen) expect(z.code).toMatch(/^(A[fmw]|B[WS][hk]|C[swf][abc]|D[swf][abcd]|E[TF])$/); });
});
describe('Klimawerte', () => {
  it('stimmen grob mit bekannten Orten überein', () => {
    const mittel = (a: number[]) => a.reduce((x, y) => x + y) / 12, summe = (a: number[]) => a.reduce((x, y) => x + y);
    // Spannen um langjährige Stationswerte, großzügig wegen der Zellgröße
    for (const [n, lon, lat, t0, t1, p0, p1] of [['Berlin', 13.4, 52.5, 8, 11, 480, 680], ['Singapur', 103.85, 1.35, 26, 29, 1900, 3000], ['Kairo', 31.24, 30.05, 20, 24, 0, 60], ['Jakutsk', 129.73, 62.03, -11, -7, 180, 330], ['Manaus', -60.02, -3.1, 25.5, 28.5, 1900, 2900], ['Bergen', 5.33, 60.39, 4, 8.5, 1700, 3300]] as const) { const k = bei(lon, lat); expect(mittel(k.t), n).toBeGreaterThan(t0); expect(mittel(k.t), n).toBeLessThan(t1); expect(summe(k.p), n).toBeGreaterThan(p0); expect(summe(k.p), n).toBeLessThan(p1); }
  });
  it('kehren die Jahreszeiten auf der Südhalbkugel um', () => { expect(bei(13.4, 52.5).t[6]).toBeGreaterThan(bei(13.4, 52.5).t[0] + 12); expect(bei(151.2, -33.9).t[0]).toBeGreaterThan(bei(151.2, -33.9).t[6] + 5); });
  it('Jahreskarten passen zu den Monaten', () => { const t = monat('t', 0), p = monat('p', 0); for (let i = 5; i < KB * KH; i += 9973) { if (T[0][i] === OHNE) { expect(t[i]).toBe(OHNE); continue; } expect(Math.abs(t[i] - T.reduce((s, w) => s + w[i], 0) / 12)).toBeLessThanOrEqual(0.51); expect(Math.abs(p[i] - P.reduce((s, w) => s + w[i], 0) / 10)).toBeLessThanOrEqual(0.51); } });
  it('fehlen nur nördlich von 84°', () => { const bis = 24 * KB; for (const w of [...T, ...P]) for (let i = 0; i < w.length; i += 311) expect(w[i] === OHNE).toBe(i < bis); });
  it('ergeben überwiegend dieselben Klimazonen wie die Karte von Beck et al.', () => {
    let gleich = 0, gruppe = 0, alle = 0; const g = (nr: number) => klimazonen[nr - 1].gruppe;
    for (let lat = -55; lat < 80; lat += 1.25) for (let lon = -180; lon < 180; lon += 1.25) { const x = Math.floor((lon + 180.05) * 10), y = Math.floor((89.95 - lat) * 10), b = beck.werte[y * 3600 + x]; if (!b) continue; const k = bei(lon, lat), w = Math.cos((lat * Math.PI) / 180), nr = koeppen(k.t, k.p).nr; alle += w; if (nr === b) gleich += w; if (g(nr) === g(b)) gruppe += w; }
    console.log(`Übereinstimmung mit Beck et al.: Zone ${((gleich / alle) * 100).toFixed(1)} %, Hauptgruppe ${((gruppe / alle) * 100).toFixed(1)} %`);
    expect(gleich / alle).toBeGreaterThan(0.75); expect(gruppe / alle).toBeGreaterThan(0.88);
  });
});
describe('Druck und Wind', () => {
  const w = entrolle16(lies('klima/wind.dat'), WB), n = 12 * WB * WH, feld = (k: number, m: number) => w.subarray(k * n + m * WB * WH, k * n + (m + 1) * WB * WH);
  it('zeigen Sibirienhoch, Islandtief und Passat an der richtigen Stelle', () => {
    expect(feldBei(feld(0, 0), 95, 50) / 10).toBeGreaterThan(1028); expect(feldBei(feld(0, 0), -35, 61) / 10).toBeLessThan(1004);
    expect(feldBei(feld(1, 6), -150, 12)).toBeLessThan(-400); expect(feldBei(feld(1, 6), 60, -50)).toBeGreaterThan(500);
  });
  it('drehen im Arabischen Meer mit dem Monsun', () => { expect(feldBei(feld(2, 6), 62, 14)).toBeGreaterThan(400); expect(feldBei(feld(2, 0), 62, 14)).toBeLessThan(-200); });
  it('gehen über die Datumsgrenze ohne Sprung', () => expect(Math.abs(feldBei(feld(0, 3), 179.99, 30) - feldBei(feld(0, 3), -179.99, 30))).toBeLessThan(1));
});
describe('Karte und Diagramm', () => {
  it('findet zu jedem Bildpunkt den Ort, den die Projektion dorthin zeichnet', () => { const b = 900, h = kartenhoehe(b), p = projektion(b, h), s = nachschlag(p, b, h); for (const o of [[0, 0], [13.4, 52.5], [-150, -60], [170, 75], [-70, 10]] as [number, number][]) { const [x, y] = p(o)!, r = s.bei(x, y)!; expect(Math.abs(r[0] - o[0])).toBeLessThan(1.2); expect(Math.abs(r[1] - o[1])).toBeLessThan(0.5); } expect(s.bei(2, 2)).toBeNull(); expect(s.bei(b - 2, h - 2)).toBeNull(); });
  it('koppelt 10 °C an 20 mm und staucht über 100 mm', () => { expect(inGrad(20)).toBe(10); expect(inGrad(100)).toBe(50); expect(inGrad(300)).toBe(60); expect(rahmen([{ t: [-12, 18], p: [30, 250] }])).toEqual({ unten: -20, oben: 60 }); });
  it('ordnet Werte lückenlos in Klassen', () => { for (const f of Object.values(FELDER)) for (const j of [true, false]) { const k = f.klassen(j); for (let i = 1; i < k.length; i++) expect(k[i].bis).toBeGreaterThan(k[i - 1].bis); expect(klasse(k, k[0].bis)).toBe(1); expect(klasse(k, 1e9)).toBe(k.length - 1); expect(klassenText(k, 0, String)).toMatch(/^unter/); expect(new Set(k.map((x) => x.farbe)).size).toBe(k.length); } });
});
describe('Messreihen und Texte', () => {
  const r = json<{ temp: [number, number][]; co2: [number, number][]; oni: [number, number][] }>('klima/reihen.json'), a = json<Record<string, number[]>>('klima/anteile.json');
  it('sind lückenlos und plausibel', () => { for (const x of Object.values(r)) for (let i = 1; i < x.length; i++) expect(x[i][0]).toBe(x[i - 1][0] + 1); expect(r.temp[0][0]).toBe(1880); expect(new Map(r.co2).get(1959)).toBeCloseTo(315.98, 1); expect(new Map(r.oni).get(1998)).toBeGreaterThan(2); });
  it('haben Klimaanteile, die 100 % ergeben', () => { expect(Object.keys(a)).toHaveLength(12); for (const x of Object.values(a)) expect(Math.abs(x.reduce((s, v) => s + v, 0) - 100)).toBeLessThan(0.3); expect(a['2071-585'][4]).toBeLessThan(a['1991'][4]); });
  it('nennen je Thema Quellen, eine einfache Fassung und gültige Kartenziele', () => { expect(klimathemen.length).toBeGreaterThan(10); for (const t of klimathemen) { expect(t.einfach.length).toBeLessThan(t.text.length); for (const o of t.zeige?.orte ?? []) expect(T[0][zelle(o[0], o[1])], o[2]).not.toBe(OHNE); } });
});
