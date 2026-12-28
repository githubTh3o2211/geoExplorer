import { describe, expect, it } from 'vitest';
import { kreislauf, wasserthemen } from '../../src/content/index.ts';
import { entfernung, type Punkt } from '../../src/geo/geodaesie.ts';
import { entrolle16 } from '../../src/geo/raster.ts';
import { projektion, nachschlag } from '../../src/karte/Weltbild.tsx';
import { verweilzeiten } from '../../src/wasser/Kreislauf.tsx';
import { GB, GH, baueWasser, gebietBei, gebietName, naechste, quelle, rahmen, wasserweg, zielText, type Tabelle } from '../../src/wasser/daten.ts';
import { json, lies } from './hilfe.ts';

const l = lies('wasser/laeufe.dat'), w = baueWasser(json<Tabelle>('wasser/gebiete.json'), entrolle16(lies('wasser/gebiete.dat'), GB), entrolle16(l, l.length / 4)), { t } = w, N = t.ab.length;
const fluss = (n: string) => Number(Object.keys(t.gebiet).filter((i) => t.gebiet[i] === n).sort((a, b) => t.flaeche[Number(b)] - t.flaeche[Number(a)])[0]), weg = (...o: Punkt) => wasserweg(w, o)!;

describe('Flussgebiete', () => {
  it('sind in sich stimmig: Jeder Weg endet nach endlich vielen Schritten an seiner Mündung, die Fläche wächst flussabwärts', () => {
    let kleiner = 0; // Wo sich ein Fluss in Arme teilt, kann das nächste Gebiet kleiner sein. Das kommt fünfmal vor.
    expect(w.raster.length).toBe(GB * GH); for (const k of ['haupt', 'flaeche', 'weg', 'q', 'qmin', 'qmax', 'abfluss', 'grund', 'see', 'eis', 'name', 'punkte'] as const) expect(t[k].length, k).toBe(N);
    for (let i = 0; i < N; i++) { let g = i, n = 0; while (t.ab[g] >= 0) { if (t.flaeche[t.ab[g]] < t.flaeche[g]) n < 1 && kleiner++; g = t.ab[g]; if (++n > 1000) throw new Error('Kreis'); } if (g !== t.haupt[i]) throw new Error(`Gebiet ${i} endet nicht an seiner Mündung`); } expect(kleiner).toBeLessThanOrEqual(5);
  });
  // Spannen um verbreitete Angaben, großzügig wegen Modell und Mündungspunkt
  it.each([['Amazonas', 5500, 7200, 170000, 230000], ['Kongo', 3500, 4100, 36000, 45000], ['Mississippi', 2900, 3400, 16000, 24000], ['Rhein', 155, 200, 2000, 3000], ['Donau', 760, 840, 6000, 7500], ['Elbe', 130, 150, 700, 950], ['Wolga', 1300, 1450, 7500, 8800], ['Jangtse', 1700, 2000, 28000, 34000]] as const)('%s hat etwa die bekannte Größe', (n, f0, f1, q0, q1) => { const i = fluss(n); expect(t.flaeche[i] / 1000).toBeGreaterThan(f0); expect(t.flaeche[i] / 1000).toBeLessThan(f1); expect(t.q[i]).toBeGreaterThan(q0); expect(t.q[i]).toBeLessThan(q1); });
  it('stimmen die Aussagen im Text zu Amazonas und Nil', () => { const a = fluss('Amazonas'), n = fluss('Nil'); expect(t.q[a]).toBe(Math.max(...t.q)); expect(t.flaeche[n] / t.flaeche[a]).toBeCloseTo(0.5, 1); expect(t.q[n] / t.q[a]).toBeGreaterThan(0.007); expect(t.q[n] / t.q[a]).toBeLessThan(0.013); });
  it('gehört das größte Gebiet ohne Abfluss zum Weltmeer zum Kaspischen Meer', () => { const f: Record<string, number> = {}; for (const [i, o] of Object.entries(t.ozean)) if (!o) { const n = zielText(t, Number(i)); f[n] = (f[n] ?? 0) + t.flaeche[Number(i)]; } delete f['Senke ohne Abfluss']; expect(Object.entries(f).sort((a, b) => b[1] - a[1])[0][0]).toBe('Kaspisches Meer'); });
  it('trägt kein kleiner Zufluss den Abfluss eines großen Stroms', () => { const q = (n: string) => Math.max(...t.name.map((x, i) => (x === n ? t.q[i] : 0))); expect(q('Neckar')).toBeLessThan(250); expect(q('Mosel')).toBeLessThan(500); for (const [n, max] of [['St.-Maurice', 1500], ['Richelieu', 1500], ['Ogosta', 200], ['Tapajós', 20000]] as const) expect(q(n), n).toBeLessThan(max); });
});
describe('Weg eines Regentropfens', () => {
  it('führt vom Bostalsee über den Rhein in die Nordsee', () => { const x = weg(7.09, 49.56); expect(gebietName(t, x.haupt)).toBe('Rhein'); expect(zielText(t, x.haupt)).toBe('Nordsee'); expect(x.abschnitte.at(-1)!.name).toBe('Rhein'); expect(t.weg[x.start]).toBeGreaterThan(400); expect(t.weg[x.start]).toBeLessThan(700); });
  it.each([['München', 11.57, 48.14, 'Schwarzes Meer'], ['Berlin', 13.4, 52.52, 'Nordsee'], ['Breslau', 17.03, 51.11, 'Ostsee'], ['Moskau', 37.62, 55.75, 'Kaspisches Meer'], ['Denver', -104.99, 39.74, 'Golf von Mexiko'], ['Delhi', 77.21, 28.61, 'Golf von Bengalen'], ['Kampala', 32.58, 0.4, 'Mittelmeer'], ['Taschkent', 69.24, 41.3, 'Nördlicher Aralsee'], ['Lyon', 4.84, 45.76, 'Mittelmeer']] as const)('endet für %s richtig', (_, lon, lat, ziel) => { expect(zielText(t, weg(lon, lat).haupt)).toBe(ziel); });
  it('läuft ohne Sprünge: Die Hauptläufe schließen aneinander an', () => { let gross = 0, alle = 0; for (const o of [[7.09, 49.56], [11.57, 48.14], [-104.99, 39.74], [77.21, 28.61], [32.58, 0.4], [-70, -10], [100, 60], [25, -5]] as Punkt[]) { const x = weg(...o).linie.slice(1); for (let i = 1; i < x.length; i++) { alle++; if (entfernung(x[i - 1], x[i]) > 60_000) gross++; } } expect(alle).toBeGreaterThan(800); expect(gross / alle).toBeLessThan(0.005); });
  it('kennt im Meer und in der Antarktis kein Gebiet', () => { for (const o of [[-30, 30], [0, -80], [-150, 0]] as Punkt[]) { expect(gebietBei(w, o)).toBe(-1); expect(wasserweg(w, o)).toBeNull(); } });
  it('findet den nächsten Punkt auf einer Linie', () => { const [i, p] = naechste([[0, 0], [10, 0], [10, 10]], [4, 1]); expect(i).toBe(0); expect(p[0]).toBeCloseTo(4); expect(p[1]).toBeCloseTo(0); expect(naechste([[0, 0], [10, 0], [10, 10]], [12, 5])[0]).toBe(1); });
  it('beginnt am Oberlauf weit oberhalb der Mündung', () => { const o = quelle(w, fluss('Rhein'))!; expect(o[1]).toBeLessThan(48); expect(o[0]).toBeGreaterThan(6); expect(quelle(w, fluss('Nil'))![1]).toBeLessThan(2); });
  it('umschließt der Rahmen das Gebiet, auch an der Datumsgrenze', () => { const r = rahmen(w, fluss('Rhein')); expect(r[0]).toBeLessThan(5); expect(r[2]).toBeGreaterThan(11); expect(r[1]).toBeLessThan(47); expect(r[3]).toBeGreaterThan(51.5); for (const i of new Set(t.haupt)) if (Math.abs(w.lauf(i)[0]?.[0] ?? 0) > 178) { const x = rahmen(w, i); expect(x[2] - x[0]).toBeLessThan(60); break; } });
});
describe('Kreislauf und Themen', () => {
  const k = (id: string) => [...kreislauf.fluesse, ...kreislauf.speicher].find((x) => x.id === id)!.km3;
  it('liegen alle Werte in ihrer Spanne und sind ungefähr im Gleichgewicht', () => { for (const x of [...kreislauf.fluesse, ...kreislauf.speicher]) if (x.von && x.bis) { expect(x.km3, x.id).toBeGreaterThanOrEqual(x.von); expect(x.km3, x.id).toBeLessThanOrEqual(x.bis); } const auf = k('verdunstung-meer') + k('verdunstung-land'), ab = k('regen-meer') + k('regen-land'); expect(Math.abs(auf / ab - 1)).toBeLessThan(0.02); expect(k('stausee')).toBeGreaterThan(k('fluesse')); });
  it('ergeben sich bekannte Verweilzeiten', () => { const v = Object.fromEntries(verweilzeiten()); expect(v.Luft).toBeGreaterThan(7); expect(v.Luft).toBeLessThan(12); expect(v.Flüsse).toBeGreaterThan(10); expect(v.Flüsse).toBeLessThan(25); expect(v.Meer).toBeGreaterThan(2500); expect(v.Meer).toBeLessThan(4000); });
  it('zeigen die Themen auf vorhandene Flüsse und Orte an Land', () => { for (const x of wasserthemen) { if (x.zeige?.fluss) expect(fluss(x.zeige.fluss), x.id).toBeGreaterThanOrEqual(0); if (x.zeige?.ort) expect(gebietBei(w, [x.zeige.ort[0], x.zeige.ort[1]]), x.id).toBeGreaterThanOrEqual(0); } });
});
it('Der Nachschlag trifft auch in einem gedrehten Ausschnitt', () => { const p = projektion(900, 440).rotate([-170, 0]), n = nachschlag(p, 900, 440); for (const o of [[172, 60], [-175, 10], [120, -30]] as Punkt[]) { const q = p(o)!, z = n.bei(q[0], q[1])!; expect(Math.abs(((z[0] - o[0] + 540) % 360) - 180)).toBeLessThan(0.6); expect(Math.abs(z[1] - o[1])).toBeLessThan(0.6); } });
