import { describe, expect, it } from 'vitest';
import { kartenthemen } from '../../src/content/index.ts';
import { entfernung, type Punkt } from '../../src/geo/geodaesie.ts';
import { B, BLAETTER, H, KACHEL, STUFEN, ausWelt, fehlendes, glaette, hoehenlinien, kachelnFuer, ladeHoehen, lage, leiste, massstabszahl, profil, stufe, zuWelt, zwischen } from '../../src/werkstatt/blatt.ts';
import { da, json } from './hilfe.ts';

describe('Kartenblatt', () => {
  it('rechnet Orte in Bildpunkte um und zurück', () => {
    const [x, y] = ausWelt(zuWelt([6.99, 49.23])); expect([x, y].map((v) => v.toFixed(6))).toEqual(['6.990000', '49.230000']);
    for (const b of BLAETTER) { const l = lage(b); expect(l.zuBild(b.mitte).map(Math.round)).toEqual([B / 2, H / 2]); const p: Punkt = [b.mitte[0] + 0.01, b.mitte[1] - 0.01], z = l.vonBild(l.zuBild(p)); expect(entfernung(p, z)).toBeLessThan(0.01); }
  });
  it('gibt Strecken auf weniger als ein halbes Prozent richtig wieder', () => {
    for (const b of BLAETTER) { const l = lage(b), quer = entfernung(l.vonBild([0, H / 2]), l.vonBild([B, H / 2])), hoch = entfernung(l.vonBild([B / 2, 0]), l.vonBild([B / 2, H])); expect(Math.abs(quer / (b.km * 1000) - 1), b.id).toBeLessThan(0.005); expect(Math.abs(hoch / ((b.km * 1000 * H) / B) - 1), b.id).toBeLessThan(0.005); }
  });
  it.runIf(da('deutschland/saarland-namen.json'))('findet auf jedem Blatt Höhenkacheln und die beiden Startorte', () => {
    const { ortsteile } = json<{ ortsteile: [string, number, number, string][] }>('deutschland/saarland-namen.json');
    for (const b of BLAETTER) { for (const [x, y] of kachelnFuer(b)) expect(da(`deutschland/hoehe/sl/${b.z}/${x}/${y}.png`), `${b.id} ${x}/${y}`).toBe(true); for (const n of [b.von, b.nach]) { const o = ortsteile.find((z) => z[0] === n)!; expect(o, n).toBeTruthy(); const [x, y] = lage(b).zuBild([o[1], o[2]]); expect(x > 0 && x < B && y > 0 && y < H, `${b.id} ${n}`).toBe(true); } }
  });
  it('setzt Kacheln ohne Versatz zusammen', async () => {
    // Höhe wächst gleichmäßig nach Osten: 1 m je Bildpunkt der Kacheln. Dann muss auch das Blatt gleichmäßig ansteigen.
    const b = BLAETTER[1], x0 = Math.min(...kachelnFuer(b).map((k) => k[0])), h = await ladeHoehen(b, async (_z, x) => { const w = new Uint8ClampedArray(KACHEL * KACHEL * 4); for (let j = 0; j < KACHEL; j++) for (let i = 0; i < KACHEL; i++) { const v = 32768 + (x - x0) * KACHEL + i, q = (j * KACHEL + i) * 4; w[q] = v >> 8; w[q + 1] = v & 255; } return w; });
    const { s, x0: links } = lage(b), n = 2 ** b.z * KACHEL; for (const x of [5, 300, 700, 955]) expect(h[200 * B + x]).toBeCloseTo((links + (x + 0.5) * s) * n - x0 * KACHEL - 0.5, 1);
  });
});
describe('Höhenlinien', () => {
  const kegel = (b: number, h: number) => Float32Array.from({ length: b * h }, (_, i) => 100 - Math.hypot((i % b) - 50, Math.floor(i / b) - 50));
  it('verlaufen auf einem Kegel als Kreise in der richtigen Höhe', () => {
    const l = hoehenlinien(kegel(101, 101), 101, 20, 2); expect([...l.keys()].sort((a, c) => a - c)).toEqual([40, 60, 80, 100].filter((m) => l.has(m))); expect(l.has(60)).toBe(true);
    for (const [m, p] of l) for (let i = 0; i < p.length; i += 2) expect(Math.abs(Math.hypot(p[i] - 50, p[i + 1] - 50) - (100 - m))).toBeLessThan(1);
    let umfang = 0; const p = l.get(60)!; for (let i = 0; i < p.length; i += 4) umfang += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); expect(umfang / (2 * Math.PI * 40)).toBeCloseTo(1, 1);
  });
  it('trennt an einem Sattel die richtigen Ecken', () => {
    // Ecken hoch, tief, hoch, tief. Die Mitte ist hoch, also bleiben die hohen Ecken verbunden und jede Strecke umschließt eine tiefe.
    const p = hoehenlinien(new Float32Array([30, 9, 9, 30]), 2, 10, 1).get(10)!; expect(p).toHaveLength(8); for (const i of [0, 4]) { const mx = (p[i] + p[i + 2]) / 2, my = (p[i + 1] + p[i + 3]) / 2; expect(mx > 0.5).toBe(my < 0.5); }
  });
  it('Glätten erhält das Mittel und mildert Spitzen', () => { const h = new Float32Array(81); h[40] = 90; const g = glaette(h, 9, 2); expect(g.reduce((a, b) => a + b, 0)).toBeCloseTo(90, 2); expect(g[40]).toBeLessThan(15); });
});
describe('Messen', () => {
  it('liest zwischen Rasterpunkten und entlang einer Linie', () => {
    expect(zwischen(new Float32Array([0, 10, 20, 30]), 2, 0.5, 0.5)).toBe(15); const h = Float32Array.from({ length: B * H }, (_, i) => i % B), p = profil(h, [100.5, 50], [300.5, 400], 10); expect(p).toHaveLength(11); expect(p[0]).toBeCloseTo(100); expect(p[5]).toBeCloseTo(200); expect(p[10]).toBeCloseTo(300);
  });
  it('wählt runde Längen für die Maßstabsleiste', () => { expect(leiste(100, 170)).toEqual({ meter: 10000, breite: 100 }); expect(leiste(8.3, 170).meter).toBe(1000); expect(leiste(12.5, 170).meter).toBe(2000); for (const m of [3, 8, 13, 90, 240]) { const l = leiste(m, 170); expect(l.breite).toBeLessThanOrEqual(170); expect(l.breite).toBeGreaterThan(60); } });
  it('rechnet die Maßstabszahl aus 96 Punkten je Zoll', () => { expect(massstabszahl(2.54 / 96)).toBe(100); expect(massstabszahl(100)).toBe(380000); });
  it('ordnet Höhen den Stufen zu', () => { expect([150, 200, 299, 300, 599, 600, 695].map(stufe)).toEqual([0, 1, 1, 2, 4, 5, 5]); expect(STUFEN).toHaveLength(6); });
  it('nennt, was einer Karte fehlt', () => { expect(fehlendes(new Set(), 'ohne')).toHaveLength(4); expect(fehlendes(new Set(['legende', 'massstab', 'netz']), 'hoehen')).toEqual([]); expect(fehlendes(new Set(['orte', 'legende']), 'ohne')).toEqual(['Maßstab', 'Nordpfeil oder Gradnetz']); });
  it('Themen stellen ein Blatt ein, das es gibt', () => { for (const t of kartenthemen) if (t.zeige) expect(BLAETTER.map((b) => b.id)).toContain(t.zeige.blatt); });
});
