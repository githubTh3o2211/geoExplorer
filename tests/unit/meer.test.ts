import { describe, expect, it } from 'vitest';
import { meeresthemen, stroemungen } from '../../src/content/index.ts';
import type { Punkt } from '../../src/geo/geodaesie.ts';
import { entrolle16, wertBei } from '../../src/geo/raster.ts';
import { AB, AH, OHNE, SB, SH, atlasBei, nameBei, profilBei, stromBei, tempoUndRichtung, type Meerinfos } from '../../src/meer/daten.ts';
import { json, lies, raster16 } from './hilfe.ts';

const l = (n: string, b: number) => entrolle16(lies(`meer/${n}.dat`), b), infos = json<Meerinfos>('meer/infos.json'), profile = l('profil', AB), namen = l('namen', 1440), jahr = l('strom-00', SB), t = (m: number) => l(`t-${String(m).padStart(2, '0')}`, AB);
const oben = (...o: Punkt) => profilBei(profile, infos.tiefen, o)[0], tief = (tiefe: number, ...o: Punkt) => profilBei(profile, infos.tiefen, o).find((w) => w.tiefe === tiefe)!;

describe('Meeresströmungen', () => {
  const richtungen = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
  it.each(stroemungen.map((s) => [s.name, s] as const))('%s fließt in den Bojendaten in die bekannte Richtung', (_, s) => {
    const v = stromBei(jahr, ...s.ort); expect(v).not.toBeNull(); const { cm, richtung } = tempoUndRichtung(v!), ab = Math.abs(((richtung - richtungen.indexOf(s.nach) * 45 + 540) % 360) - 180);
    expect(ab).toBeLessThanOrEqual(45); expect(cm).toBeGreaterThan(3); expect(cm).toBeLessThan(200);
  });
  it('Golfstrom und Kuroshio sind viel schneller als die Ströme am Ostrand', () => { const c = (id: string) => tempoUndRichtung(stromBei(jahr, ...stroemungen.find((s) => s.id === id)!.ort)!).cm; expect(Math.min(c('golfstrom'), c('kuroshio'))).toBeGreaterThan(3 * Math.max(c('kanarenstrom'), c('kalifornienstrom'))); });
  it('kehrt der Monsun die Strömung vor Somalia um', () => { expect(stromBei(l('strom-01', SB), 52, 8)![0]).toBeLessThan(0); expect(stromBei(l('strom-07', SB), 52, 8)![0]).toBeGreaterThan(0); });
  it('gibt an Land und außerhalb des Rasters keinen Wert', () => { for (const o of [[10, 50], [-60, -5], [0, 88], [0, -85]] as Punkt[]) expect(stromBei(jahr, ...o)).toBeNull(); });
  it('rechnet Richtungen von Norden im Uhrzeigersinn', () => { for (const [v, r] of [[[0, 1], 0], [[1, 0], 90], [[0, -1], 180], [[-1, 0], 270]] as [[number, number], number][]) expect(tempoUndRichtung(v).richtung).toBeCloseTo(r); });
  it('deckt das Raster zusammenhängend über die Datumsgrenze ab', () => { const a = stromBei(jahr, 179.99, 10)!, b = stromBei(jahr, -179.99, 10)!; expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.02); expect(jahr.length).toBe(SB * SH * 2); });
});
describe('Temperatur und Salzgehalt', () => {
  it('stimmen die Aussagen der Texte', () => {
    expect(oben(19.5, 57).s).toBeLessThan(9); expect(oben(38.5, 21).s).toBeGreaterThan(38); // Ostsee und Rotes Meer
    expect(oben(-78.5, -12.5).t).toBeLessThan(oben(165, -12.5).t - 5); // Auftrieb vor Peru
    expect(oben(-25, 0).t - tief(1000, -25, 0).t).toBeGreaterThan(20); expect(Math.abs(oben(0, -62).t - tief(1000, 0, -62).t)).toBeLessThan(3); // Sprungschicht in den Tropen, kaum am Pol
  });
  it('sind rund drei Viertel des Meerwassers kälter als 4 °C, der mittlere Salzgehalt knapp 35 g/kg', () => {
    const d = infos.tiefen, n = AB * AH; let v = 0, kalt = 0, salz = 0;
    for (let k = 0; k < d.length; k++) { const dick = ((d[k + 1] ?? 6000) - (d[k - 1] ?? 0)) / 2; for (let i = 0; i < n; i++) { const w = profile[k * n + i], s = profile[(d.length + k) * n + i]; if (w === OHNE || s === OHNE) continue; const g = dick * Math.cos(((89.5 - Math.floor(i / AB)) * Math.PI) / 180); v += g; salz += (g * s) / 100; if (w < 400) kalt += g; } }
    expect(kalt / v).toBeGreaterThan(0.72); expect(kalt / v).toBeLessThan(0.78); expect(salz / v).toBeGreaterThan(34.4); expect(salz / v).toBeLessThan(35);
  });
  it('folgen die Monate den Jahreszeiten', () => { const jan = t(2), aug = t(8); expect(atlasBei(aug, -40, 40)! - atlasBei(jan, -40, 40)!).toBeGreaterThan(5); expect(atlasBei(jan, 80, -35)! - atlasBei(aug, 80, -35)!).toBeGreaterThan(3); });
  // Obergrenze: Der Persische Golf erreicht im Spätsommer 35 bis 36 °C
  it('bleiben alle Werte im möglichen Bereich', () => { for (let m = 0; m <= 12; m++) for (const v of t(m)) if (v !== OHNE && (v < -220 || v > 3600)) throw new Error(`Monat ${m}: ${v / 100} °C`); });
});
describe('Meeresboden, Namen, Meeresspiegel', () => {
  it('ergeben die Tiefenstufen zusammen 100 Prozent', () => { expect(infos.boden.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 0); expect(infos.anteil).toBeGreaterThan(70); expect(infos.anteil).toBeLessThan(71.5); });
  it('steigt der Meeresspiegel um etwa 3 mm im Jahr', () => { const r = infos.spiegel, n = r.length, mx = r.reduce((s, p) => s + p[0], 0) / n, my = r.reduce((s, p) => s + p[1], 0) / n, steig = r.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / r.reduce((s, p) => s + (p[0] - mx) ** 2, 0); expect(r[0]).toEqual([1993, 0]); expect(steig).toBeGreaterThan(2.8); expect(steig).toBeLessThan(3.6); });
  it('heißen bekannte Meere richtig', () => { for (const [n, ...o] of [['Nordsee', 3, 56], ['Ostsee', 19.5, 57], ['Rotes Meer', 38.5, 21], ['Schwarzes Meer', 34, 43], ['Südlicher Ozean', 0, -62]] as [string, number, number][]) expect(nameBei(namen, infos.namen, o as unknown as Punkt)).toBe(n); });
  it('liegen alle Stellen der Themen im Meer und haben ein Profil', () => { const h = raster16('relief/hoehe.dat'); for (const x of meeresthemen) for (const [lon, lat, n] of x.zeige?.orte ?? []) { expect(wertBei(h, lon, lat), n).toBeLessThan(0); expect(profilBei(profile, infos.tiefen, [lon, lat]).length, n).toBeGreaterThan(0); } });
});
