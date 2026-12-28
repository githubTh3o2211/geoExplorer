import { describe, expect, it } from 'vitest';
import { bevoelkerungsthemen } from '../../src/content/index.ts';
import { NB, NH } from '../../src/geo/raster.ts';
import { DICHTEJAHRE, altersanteile, balken, dichteAus, dichteBei, naechstes, type Kartendaten, type Landwerte, type Rasterjahr, type Stadt } from '../../src/mensch/daten.ts';
import { landrahmen } from '../../src/mensch/Menschenkarte.tsx';
import { json, lies } from './hilfe.ts';

const land = (id: string) => json<Landwerte>(`mensch/land/${id}.json`), welt = land('WLD'), karte = json<Kartendaten>('mensch/karte.json'), st = json<{ jahre: number[]; staedte: Stadt[] }>('mensch/staedte.json'), raster = json<Rasterjahr[]>('mensch/raster.json');
const laender = json<{ laender: { id: string }[] }>('laender.json').laender.map((l) => l.id), summe = (l: number[]) => l.reduce((a, b) => a + b, 0);

describe('Bevölkerungszahlen', () => {
  it('ergeben für die Welt die Aussagen im Text', () => {
    const h = Math.max(...welt.bev), j = 1950 + welt.bev.indexOf(h); expect(h / 1e6).toBeCloseTo(10.3, 1); expect(j).toBeGreaterThanOrEqual(2080); expect(j).toBeLessThanOrEqual(2089);
    expect(welt.bev[0] / 1e6).toBeCloseTo(2.5, 1); expect(welt.bev[74] / welt.bev[0]).toBeGreaterThan(3); expect(welt.kinder[0]).toBeGreaterThan(4.7); expect(welt.kinder[74]).toBeCloseTo(2.2, 1);
    expect(land('NGA').median[74]).toBeLessThan(18); expect(land('JPN').median[74]).toBeGreaterThan(49);
  });
  it('stimmen zwischen Ländern und Welt überein', () => { for (const j of [0, 50, 74, 150]) expect(summe(Object.keys(karte.median).map((id) => land(id).bev[j])) / welt.bev[j]).toBeCloseTo(1, 2); });
  it.each(['WLD', 'DEU', 'NGA', 'VAT', 'CHN'])('%s: Altersaufbau ergibt die Einwohnerzahl', (id) => { const l = land(id); expect(l.pyramide.length).toBe(151); for (const j of [0, 75, 150]) { expect(l.pyramide[j].length).toBe(42); expect(Math.abs(summe(l.pyramide[j]) - l.bev[j])).toBeLessThan(Math.max(0.05, l.bev[j] * 0.005)); } });
  it('haben nur bekannte Länder und 31 Kartenjahre', () => { expect(karte.jahre).toEqual(Array.from({ length: 31 }, (_, i) => 1950 + 5 * i)); for (const f of ['median', 'kinder', 'netto'] as const) for (const [id, l] of Object.entries(karte[f])) { expect(laender).toContain(id); expect(l.length).toBe(31); } });
  it('rechnen Anteile richtig', () => { const p = Array<number>(42).fill(0); p[0] = 10; p[21] = 10; p[3] = 50; p[33] = 10; p[34] = 20; expect(altersanteile(p)).toEqual([20, 60, 20]); expect(summe(balken(p))).toBeCloseTo(100); });
});
describe('Wanderung', () => {
  it('nennt die bekannten Größen', () => { const d = land('DEU').wanderung!; expect(d.hier![1]).toBeGreaterThan(16e6); expect(d.von.slice(0, 3).map((x) => x[0])).toEqual(['POL', 'TUR', 'UKR']); expect(land('USA').wanderung!.hier![1]).toBeGreaterThan(52e6); });
  it('führt in beiden Richtungen dieselbe Zahl', () => { const a = land('POL').wanderung!.nach.find((x) => x[0] === 'DEU')!, b = land('DEU').wanderung!.von.find((x) => x[0] === 'POL')!; expect(a.slice(1)).toEqual(b.slice(1)); });
});
describe('Städte', () => {
  it('ergeben die Zahl der Megastädte im Text', () => { const n = (j: number) => st.staedte.filter((s) => s[5][st.jahre.indexOf(j)] >= 10000).length; expect([n(1975), n(2025), n(2050)]).toEqual([8, 33, 37]); expect(st.staedte[0][0]).toBe('Jakarta'); });
  it('haben eindeutige Namen und bekannte Länder', () => { expect(new Set(st.staedte.map((s) => s[0])).size).toBe(st.staedte.length); for (const s of st.staedte) { expect(laender).toContain(s[1]); expect(s[5].length).toBe(st.jahre.length); } });
});
describe('Dichtekarte', () => {
  const r = lies('mensch/dichte-2025.dat');
  it('liegt für alle Jahre vor und wächst mit der Menschheit', () => { expect(raster.map((x) => x.jahr)).toEqual(DICHTEJAHRE); for (const x of raster) expect(x.menschen / 1000 / welt.bev[x.jahr - 1950]).toBeCloseTo(1, 1); for (const j of DICHTEJAHRE) expect(lies(`mensch/dichte-${j}.dat`).length).toBe(NB * NH); });
  it('kennt volle, leere und nasse Orte', () => { expect(dichteBei(r, [31.25, 30.05])).toBeGreaterThan(5000); expect(dichteBei(r, [90.4, 23.75])).toBeGreaterThan(8000); expect(dichteBei(r, [25, 24])).toBeLessThan(1); expect(dichteBei(r, [-30, 30])).toBeNull(); expect(dichteBei(r, [7.1, 49.5])).toBeGreaterThan(50); });
  it('rechnet Stufen zurück', () => { expect(dichteAus(255)).toBeNull(); expect(dichteAus(0)).toBe(0); expect(dichteAus(1)).toBeCloseTo(0.05); expect(dichteAus(12)).toBeCloseTo(0.1); });
});
describe('Themen und Karte', () => {
  it('verweisen auf vorhandene Jahre und Länder', () => { for (const t of bevoelkerungsthemen) if (t.zeige) { const z = t.zeige; for (const id of [z.land, z.mit]) if (id) expect(Object.keys(karte.median), t.id).toContain(id); if (z.jahr) expect(z.feld === 'dichte' ? DICHTEJAHRE : karte.jahre, t.id).toContain(z.jahr); if (z.nah) expect(z.land, t.id).toBeTruthy(); } });
  it('findet nächste Jahre und einen Rahmen für kleine Länder', () => { expect(naechstes(DICHTEJAHRE, 2021)).toBe(2025); expect(naechstes(DICHTEJAHRE, 1950)).toBe(1975); const [w, s, o, n] = landrahmen([7.4, 43.7, 7.44, 43.75]); expect(o - w).toBeCloseTo(6); expect(n - s).toBeCloseTo(4); });
});
