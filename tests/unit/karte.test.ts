import { describe, expect, it } from 'vitest';
import { bereinige } from '../../src/app/store.ts';
import { achse } from '../../src/components/Linien.tsx';
import { alsGeoJSON, messLinie, messObjekt } from '../../src/karte/ausfuhr.ts';

describe('Ausfuhr als GeoJSON', () => {
  it('schreibt Punkte und Strecke', () => { const f = alsGeoJSON([{ id: 'a', name: 'Bostalsee', lon: 7.07, lat: 49.56 }], { art: 'strecke', punkte: [[0, 0], [1, 0]] }); expect(f.features.map((x) => x.geometry.type)).toEqual(['Point', 'LineString']); expect(f.features[0]).toMatchObject({ properties: { name: 'Bostalsee' }, geometry: { coordinates: [7.07, 49.56] } }); expect(f.features[1].properties!.meter).toBe(111319); });
  it('schließt den Ring einer Fläche', () => { const o = messObjekt({ art: 'flaeche', punkte: [[0, 0], [2, 0], [2, 2]] })!; expect(o.geometry.type).toBe('Polygon'); const r = (o.geometry as unknown as { coordinates: number[][][] }).coordinates[0]; expect(r[0]).toEqual(r.at(-1)); expect(o.properties!.quadratmeter).toBeGreaterThan(2.4e10); });
  it('zeichnet mehrteilige Linien ohne Sprung über die Datumsgrenze', () => { const m = messLinie({ art: 'strecke', punkte: [[170, 0], [-175, 5], [-160, 0], [175, -5]] }); for (let i = 1; i < m.length; i++) expect(Math.abs(m[i][0] - m[i - 1][0])).toBeLessThan(10); });
  it('gibt ohne genug Punkte nichts aus', () => { expect(messObjekt({ art: 'strecke', punkte: [[0, 0]] })).toBeNull(); expect(alsGeoJSON([], null).features).toEqual([]); });
});
describe('Gespeicherter Stand', () => {
  it('übernimmt Gültiges und verwirft Kaputtes', () => {
    const s = bereinige({ darstellung: 'hell', stufe: 'xx', ruhig: 'ja', vergleich: ['DEU', 'deu', 5, 'FRA', 'A', 'B'], punkte: [{ id: 1, name: 'x'.repeat(200), lon: 7, lat: 49 }, { lon: 999, lat: 0 }, null], ansichten: [{ name: 'A', lon: 1, lat: 2, zoom: 3, ebenen: ['grenzen'] }, { name: 'B', zoom: 'drei' }] });
    expect(s).toMatchObject({ darstellung: 'hell', stufe: 'ausfuehrlich', ruhig: false, vergleich: ['DEU', 'FRA'] }); expect(s.punkte.length).toBe(1); expect(s.punkte[0].name.length).toBe(80); expect(s.ansichten).toEqual([{ name: 'A', lon: 1, lat: 2, zoom: 3, drehung: 0, neigung: 0, kugel: false, stil: '', ebenen: ['grenzen'], wert: '' }]);
  });
  it('kommt mit leeren und fremden Daten zurecht', () => { for (const d of [{}, { punkte: 'x', ansichten: 5, vergleich: null }]) expect(bereinige(d)).toMatchObject({ version: 1, punkte: [], ansichten: [], vergleich: [] }); });
});
describe('Achsen', () => { it('umfassen die Werte mit runden Schritten', () => { for (const [a, b] of [[0, 83.5e6], [46.2, 81], [-3, 7], [0, 0.004], [5, 5]]) { const t = achse(a, b); expect(t[0]).toBeLessThanOrEqual(a); expect(t.at(-1)!).toBeGreaterThanOrEqual(b); expect(t.length).toBeLessThan(9); } }); });
