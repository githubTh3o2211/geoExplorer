import { describe, expect, it } from 'vitest';
import { arten, lebensraeume, lebensthemen } from '../../src/content/index.ts';
import type { Punkt } from '../../src/geo/geodaesie.ts';
import { entrolle16, NB, NH } from '../../src/geo/raster.ts';
import { NUTZUNGEN, REICHE, anteilBei, biomeBei, regionBei, trenneFunde, type Fund, type Leben, type Nutzung, type Regionen } from '../../src/leben/daten.ts';
import { json, lies } from './hilfe.ts';

const t = json<Regionen>('leben/regionen.json'), l: Leben = { t, raster: entrolle16(lies('leben/regionen.dat'), NB) }, funde = json<Record<string, Fund[]>>('leben/arten.json');
const raum = (...o: Punkt) => { const g = regionBei(l, o); return g < 0 ? null : lebensraeume.find((b) => b.nr === t.biom[g])!.name; }, bei = (n: string) => t.biome[lebensraeume.find((b) => b.name === n)!.nr];
const nutzung = (j: number) => { const b = lies(`leben/nutzung-${j}.dat`), n = 1440 * 720; expect(b.length).toBe(NUTZUNGEN.length * n); return Object.fromEntries(NUTZUNGEN.map((k, i) => [k, b.subarray(i * n, (i + 1) * n)])) as Record<Nutzung, Uint8Array>; };

describe('Ökoregionen und Lebensräume', () => {
  it('sind vollständig und in sich stimmig', () => {
    const N = t.name.length; expect(N).toBe(847); expect(l.raster.length).toBe(NB * NH); for (const k of ['biom', 'reich', 'schutz', 'flaeche', 'baum'] as const) expect(t[k].length, k).toBe(N);
    expect(t.biome.length).toBe(15); expect(new Set(lebensraeume.map((b) => b.nr)).size).toBe(15); expect(REICHE.length).toBe(8);
    const land = t.biome.reduce((s, b) => s + b.flaeche, 0) / 1e6; expect(land).toBeGreaterThan(143); expect(land).toBeLessThan(150);
    // Schmale Mangrovensäume geraten im Raster zu breit, das steht als Einschränkung in der Quelle. Das Innere der Eisschilde (Nummer 0) ist kälter als das Diagramm reicht.
    t.biome.forEach((b, nr) => { if (nr === 0) return; const s = b.klima.reduce((a, k) => a + k[2], 0) / b.flaeche; expect(s, String(nr)).toBeGreaterThan(0.95); expect(s, String(nr)).toBeLessThan(nr === 14 ? 2.3 : 1.05); });
  });
  it.each([['Bostalsee', 7.09, 49.56, 'Laub- und Mischwald'], ['Manaus', -60, -3.1, 'Tropischer Regenwald'], ['Sahara', 10, 24, 'Wüste und Halbwüste'], ['Serengeti', 34.8, -2.3, 'Savanne'], ['Kansas', -98.5, 38.5, 'Steppe und Prärie'], ['Jakutsk', 129.7, 62, 'Taiga'], ['Taimyr', 100, 74, 'Tundra'], ['Rom', 12.5, 41.9, 'Hartlaubwald und Macchie'], ['Grönland', -40, 72, 'Fels und Eis'], ['Alpen', 11, 46.8, 'Nadelwald der gemäßigten Zone']] as const)('%s liegt im erwarteten Lebensraum', (_, lon, lat, name) => { expect(raum(lon, lat)).toBe(name); });
  it('kennt im offenen Meer nichts', () => { expect(raum(-30, 30)).toBeNull(); expect(raum(-150, 0)).toBeNull(); });
  it('liegt jeder Beispielort im eigenen Lebensraum', () => { for (const b of lebensraeume) expect(raum(b.ort[0], b.ort[1]), b.name).toBe(b.name); });
  it('trennt die Wallace-Linie Borneo und Sulawesi', () => { const r = (...o: Punkt) => REICHE[t.reich[regionBei(l, o)]].name; expect(r(116, 0)).toBe('Indomalaya'); expect(r(121, -2)).toBe('Australasien'); expect(r(115.2, -8.4)).toBe('Indomalaya'); expect(r(116.4, -8.6)).toBe('Australasien'); });
  it('haben Klimawerte in der bekannten Ordnung', () => { expect(bei('Tropischer Regenwald').p[1]).toBeGreaterThan(1800); expect(bei('Wüste und Halbwüste').p[1]).toBeLessThan(250); expect(bei('Tundra').t[1]).toBeLessThan(bei('Taiga').t[1]); expect(bei('Taiga').t[1]).toBeLessThan(bei('Laub- und Mischwald').t[1]); expect(bei('Laub- und Mischwald').t[1]).toBeLessThan(bei('Savanne').t[1]); });
  it('stimmen die Baumzahlen im Text', () => { expect(Math.max(...t.baum.map((v) => v ?? 0))).toBeGreaterThan(4500); expect(t.baum[t.name.findIndex((n) => n.includes('Southwest Amazon'))]).toBeGreaterThan(4500); const w = t.baum[regionBei(l, [7.09, 49.56])]!; expect(w).toBeGreaterThan(130); expect(w).toBeLessThan(170); });
});
describe('Klimaraum', () => {
  it('nennt den passenden Lebensraum zuerst und ergibt zusammen 100 %', () => { for (const [T, P, name] of [[26, 2600, 'Tropischer Regenwald'], [24, 30, 'Wüste und Halbwüste'], [-5, 450, 'Taiga'], [27, 1000, 'Savanne']] as const) { const e = biomeBei(t, T, P); expect(lebensraeume.find((b) => b.nr === e[0][0])!.name).toBe(name); expect(e.reduce((s, x) => s + x[1], 0)).toBeCloseTo(100); } });
  it('bleibt leer, wo es kein solches Klima gibt', () => { expect(biomeBei(t, -28, 4500)).toEqual([]); });
});
describe('Landnutzung', () => {
  const welt = (k: keyof Regionen['welt'], j: number) => t.welt[k][t.jahre.indexOf(j)];
  it('hat je Jahr einen Wert und plausible Größen', () => {
    for (const k of Object.keys(t.welt) as (keyof Regionen['welt'])[]) expect(t.welt[k].length).toBe(t.jahre.length);
    // FAO: Acker mit Dauerkulturen rund 15 bis 16 und Weide 32 bis 34 Millionen km². Im Thementext stehen 12 % und rund ein Viertel des eisfreien Landes (134 Millionen km²).
    expect(welt('acker', 2020)).toBeGreaterThan(14); expect(welt('acker', 2020)).toBeLessThan(17); expect(welt('weide', 2020)).toBeGreaterThan(29); expect(welt('weide', 2020)).toBeLessThan(36); expect((welt('acker', 2024) / 134) * 100).toBeCloseTo(12, 0); expect((welt('weide', 2024) / 134) * 100).toBeCloseTo(24, 0);
  });
  it('zeigt Prärie und Sahara richtig', () => { const alt = nutzung(1800), neu = nutzung(2024); expect(anteilBei(alt.acker, [-94, 42])!).toBeLessThan(5); expect(anteilBei(neu.acker, [-94, 42])!).toBeGreaterThan(60); expect(anteilBei(neu.acker, [10, 24])!).toBeLessThan(1); expect(anteilBei(neu.acker, [7.1, 49.5])!).toBeGreaterThan(5); expect(anteilBei(neu.acker, [-30, 30])).toBeNull(); });
  it('überschreitet nie die ganze Zelle', () => { const n = nutzung(2024); let zuviel = 0; for (let i = 0; i < n.acker.length; i++) if (n.acker[i] !== 255 && n.acker[i] + n.weide[i] > 202) zuviel++; expect(zuviel).toBe(0); });
});
describe('Arten und Themen', () => {
  it('gibt es zu jeder Art Funde im natürlichen Gebiet, wenige fallen weg', () => { for (const a of arten) { const f = trenneFunde(a, funde[a.latein]); expect(f.heimat.length, a.name).toBeGreaterThan(5); if (a.fremd) expect(f.fremd.length, a.name).toBeGreaterThan(0); expect(f.weg / funde[a.latein].length, a.name).toBeLessThan(0.12); } });
  it('trennt Heimat und Einfuhr am bekannten Ort', () => { const a = (id: string) => arten.find((x) => x.id === id)!, wo = (id: string, lon: number, lat: number) => { const f = trenneFunde(a(id), [[lon, lat, 1]]); return f.heimat.length ? 'heimat' : f.fremd.length ? 'fremd' : 'weg'; };
    expect(wo('wildkaninchen', -4, 40)).toBe('heimat'); expect(wo('wildkaninchen', 145, -37)).toBe('fremd'); expect(wo('waschbaer', 9.5, 51.3)).toBe('fremd'); expect(wo('waschbaer', -80, 40)).toBe('heimat'); expect(wo('aga-kroete', 146, -19)).toBe('fremd'); expect(wo('aga-kroete', -60, -3)).toBe('heimat'); expect(wo('rentier', -36, -54)).toBe('fremd'); expect(wo('koala', 0, 50)).toBe('weg'); });
  it('leben Eisbär und Kaiserpinguin an entgegengesetzten Enden', () => { const f = (id: string) => { const a = arten.find((x) => x.id === id)!; return trenneFunde(a, funde[a.latein]).heimat.map((x) => x[1]); }; expect(Math.min(...f('eisbaer'))).toBeGreaterThan(45); expect(Math.max(...f('kaiserpinguin'))).toBeLessThan(-50); });
  it('zeigen Themen auf vorhandene Jahre und Orte an Land', () => { for (const x of lebensthemen) { if (x.zeige?.jahr) expect(t.jahre, x.id).toContain(x.zeige.jahr); if (x.zeige?.ort) expect(regionBei(l, [x.zeige.ort[0], x.zeige.ort[1]]), x.id).toBeGreaterThanOrEqual(0); } });
});
