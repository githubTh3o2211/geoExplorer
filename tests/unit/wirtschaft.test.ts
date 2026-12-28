import { ablesen, lage } from '../../src/wirtschaft/dreieckslage.ts';
import { describe, expect, it } from 'vitest';
import { wirtschaftsthemen } from '../../src/content/index.ts';
import type { Netz, Netztopo, Verkehrsort } from '../../src/karte/verkehr.ts';
import { AB, ARBEIT, STROM, type Anteile, type Kartendaten, type Profile } from '../../src/wirtschaft/daten.ts';
import { FELDER, WEGE } from '../../src/wirtschaft/Wirtschaftskarte.tsx';
import { json } from './hilfe.ts';

const profile = json<Profile>('wirtschaft/profile.json'), karte = json<Kartendaten>('wirtschaft/karte.json'), laender = json<{ laender: { id: string }[] }>('laender.json').laender.map((l) => l.id);
const jahr = (a: Anteile, j: number) => a.find((z) => z[0] === j)!.slice(1), summe = (l: number[]) => l.reduce((a, b) => a + b, 0);

describe('Anteile', () => {
  it.each([['strom', STROM, 1990, 2021], ['arbeit', ARBEIT, 1991, 2025]] as const)('%s: jedes Jahr ist vollständig und ergibt 100 %%', (art, teile, von, bis) => {
    expect(Object.keys(profile[art]).length).toBeGreaterThan(130);
    for (const [id, l] of Object.entries(profile[art])) {
      expect([...laender, 'WLD']).toContain(id); expect(l.map((z) => z[0]), id).toEqual([...new Set(l.map((z) => z[0]))].sort((a, b) => a - b));
      for (const [j, ...w] of l) { expect(w.length).toBe(teile.length); expect(j).toBeGreaterThanOrEqual(von); expect(j).toBeLessThanOrEqual(bis); expect(Math.min(...w)).toBeGreaterThanOrEqual(0); expect(Math.abs(summe(w) - 100), `${id} ${j}`).toBeLessThanOrEqual(3.1); }
    }
  });
  it('tragen die Aussagen im Text', () => {
    const w = profile.arbeit.WLD; expect(jahr(w, 1991)[0]).toBeCloseTo(42.8, 0); expect(jahr(w, 2025)[0]).toBeCloseTo(25.8, 0);
    expect(jahr(profile.strom.NOR, 2021)[4]).toBeGreaterThan(90); expect(jahr(profile.strom.FRA, 2021)[3]).toBeGreaterThan(65); expect(jahr(profile.strom.POL, 2021)[0]).toBeGreaterThan(70);
  });
});
describe('Wirtschaftskarten', () => {
  it('haben für jedes Land gleich viele Jahre und genug Länder im letzten gezeigten Jahr', () => {
    expect(karte.ab).toBe(AB); expect(Object.keys(karte.felder).sort()).toEqual(Object.keys(FELDER).sort());
    for (const [f, l] of Object.entries(karte.felder)) {
      const i = FELDER[f as keyof typeof FELDER], voll = (j: number) => Object.values(l).filter((r) => (r[j - AB] ?? null) !== null).length;
      for (const id of Object.keys(l)) expect(laender).toContain(id); expect(voll(i.bis), `${f} ${i.bis}`).toBeGreaterThan(95); expect(voll(i.ab), `${f} ${i.ab}`).toBeGreaterThan(60);
    }
  });
  it('rechnen Energie in kWh je Kopf und Tag um', () => { const e = (id: string) => karte.felder.energie[id].filter((v) => v !== null).at(-1)!; expect(e('DEU')).toBeGreaterThan(80); expect(e('DEU')).toBeLessThan(110); expect(e('ISL')).toBeGreaterThan(400); expect(e('YEM')).toBeLessThan(10); });
  it('halten Anteile zwischen 0 und 100', () => { for (const f of ['bauern', 'fossil'] as const) for (const r of Object.values(karte.felder[f])) for (const v of r) if (v !== null) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(100.5); } });
});
describe('Verkehrsnetz', () => {
  it.each<[Netz, number]>([['strassen', 10000], ['bahnen', 10000]])('%s: Haupt- und Nebennetz mit gültigen Koordinaten', (art, mind) => {
    const t = json<Netztopo>(`karten/${art}.json`), [w, s, o, n] = t.bbox!; expect(t.arcs.length).toBeGreaterThan(mind); expect([...new Set(t.objects[art].geometries.map((g) => (g.properties as { rang: number }).rang))].sort()).toEqual([0, 1]);
    expect(w).toBeGreaterThanOrEqual(-180); expect(o).toBeLessThanOrEqual(180.001); expect(s).toBeGreaterThan(-90); expect(n).toBeLessThan(84);
  });
  it('kennt große Häfen und Flughäfen am richtigen Ort', () => {
    const nahe = (l: Verkehrsort[], name: RegExp, lon: number, lat: number) => { const t = l.find((x) => name.test(x[0])); expect(t, String(name)).toBeTruthy(); expect(Math.hypot(t![1] - lon, t![2] - lat)).toBeLessThan(0.6); return t!; };
    const h = json<Verkehrsort[]>('karten/haefen.json'), f = json<Verkehrsort[]>('karten/flughaefen.json'); expect(h.length).toBeGreaterThan(900); expect(f.length).toBeGreaterThan(700);
    nahe(h, /^Rotterdam/, 4.3, 51.9); nahe(h, /^Singapore|^Singapur/, 103.8, 1.27); expect(nahe(f, /Frankfurt/, 8.56, 50.03)[4]).toBe('FRA');
  });
});
describe('Dreiecksdiagramm', () => {
  const nah = (a: readonly [number, number], b: readonly [number, number]) => { expect(a[0]).toBeCloseTo(b[0], 6); expect(a[1]).toBeCloseTo(b[1], 6); };
  it('setzt die Ecken und die Mitte richtig', () => { nah(lage([100, 0, 0]), [0, 0]); nah(lage([0, 0, 100]), [1, 0]); nah(lage([0, 100, 0]), [0.5, Math.sqrt(3) / 2]); nah(lage([1, 1, 1]), [0.5, Math.sqrt(3) / 6]); });
  it('führt Hilfslinien parallel zur Gegenseite und trifft den Anteil auf der Skala', () => {
    const t = [20, 30, 50] as const, p = lage(t), [l, i, d] = ablesen(t), steigung = (a: readonly [number, number]) => (a[1] - p[1]) / (a[0] - p[0]);
    nah(l, [0.8, 0]); expect(steigung(l)).toBeCloseTo(-Math.sqrt(3), 6); expect(i[1]).toBeCloseTo(p[1], 6); expect(i[1] / (Math.sqrt(3) / 2)).toBeCloseTo(0.3, 6); expect(steigung(d)).toBeCloseTo(Math.sqrt(3), 6); expect(Math.hypot(d[0] - 0.5, d[1] - Math.sqrt(3) / 2)).toBeCloseTo(0.5, 6);
  });
});
describe('Themen', () => {
  it('verweisen auf vorhandene Karten, Jahre, Länder und Netze', () => {
    expect(wirtschaftsthemen.length).toBe(38);
    for (const t of wirtschaftsthemen) if (t.zeige) { const z = t.zeige, i = FELDER[z.feld]; expect(i, t.id).toBeTruthy(); if (z.jahr) { expect(z.jahr).toBeGreaterThanOrEqual(i.ab); expect(z.jahr).toBeLessThanOrEqual(i.bis); } for (const id of [z.land, z.mit]) if (id) expect(Object.keys(karte.felder[z.feld]), t.id).toContain(id); for (const w of z.wege?.split(',') ?? []) expect(Object.keys(WEGE)).toContain(w); if (z.nah) expect(z.land, t.id).toBeTruthy(); }
  });
});
