import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { beforeAll, describe, expect, it } from 'vitest';
import { utm32 } from '../../scripts/daten/projektion.mjs';
import { deutschlandthemen, quelle, saarlandthemen } from '../../src/content/index.ts';
import { sucheAus, type Heimatverzeichnis } from '../../src/geo/suche.ts';
import { BEREICHE, FELDER, FELDINFO, FELDNAMEN, PUNKTARTEN, platz, rangliste, uebergeordnet, type Gebiet, type Heimatwerte, type Ortsteil, type Punktzeile, type ladeReihen } from '../../src/heimat/daten.ts';
import { LAGEN_VON, NUTZUNG, SCHUTZARTEN } from '../../src/heimat/Heimatwerk.ts';
import { alsIndex, anteile } from '../../src/heimat/Teile.tsx';
import { abstandZumUfer, uferVon } from '../../src/heimat/ufer.ts';
import { SEEORTE } from '../../src/pages/Saarland.tsx';
import { json } from './hilfe.ts';

type Topo = Topology<Record<string, GeometryCollection<Record<string, string | number>>>>;
type Roh = { felder: string[] } & Record<'bund' | 'laender' | 'kreise' | 'gemeinden', Record<string, [string, string, number, number, ...(number | null)[]]>>;
const roh = json<Roh>('deutschland/werte.json'), reihen = json<Awaited<ReturnType<typeof ladeReihen>>>('deutschland/reihen.json'), namen = json<{ ortsteile: Ortsteil[]; punkte: Punktzeile[] }>('deutschland/saarland-namen.json'), saar = json<Topo>('deutschland/saarland.json');
const alle = new Map<string, Gebiet>(), baue = (e: Gebiet['ebene']) => Object.entries(roh[e]).map(([id, [name, art, einwohner, km2, ...v]]) => { const g = { id, ebene: e, name, langname: name, art, einwohner, km2, werte: { dichte: einwohner ? einwohner / km2 : null, ...Object.fromEntries(roh.felder.map((f, i) => [f, v[i]])) } } as Gebiet; alle.set(id, g); return g; });
let w: Heimatwerte; const summe = (l: Gebiet[], f: 'einwohner' | 'km2') => l.reduce((a, g) => a + g[f], 0);
beforeAll(() => { const [bund] = baue('bund'); w = { stand: { bilanz: [], wanderung: [], bip: 2023, arbeit: 2023 }, alle, bund, ebenen: { laender: baue('laender'), kreise: baue('kreise'), gemeinden: baue('gemeinden') } }; });

describe('Gebiete', () => {
  it('sind vollständig, und jede Ebene ergibt dieselbe Summe', () => {
    expect([w.ebenen.laender.length, w.ebenen.kreise.length]).toEqual([16, 400]); expect(w.ebenen.gemeinden.length).toBe(10949); expect(w.ebenen.gemeinden.filter((g) => g.id.startsWith('10'))).toHaveLength(52); expect(w.ebenen.gemeinden.filter((g) => g.id.startsWith('10046'))).toHaveLength(8);
    for (const e of ['laender', 'kreise', 'gemeinden'] as const) { expect(summe(w.ebenen[e], 'einwohner'), e).toBe(w.bund.einwohner); expect(summe(w.ebenen[e], 'km2') / w.bund.km2, e).toBeCloseTo(1, 4); }
  });
  it('jeder Kreis und jede Gemeinde gehört zu einem höheren Gebiet', () => { for (const g of [...w.ebenen.kreise, ...w.ebenen.gemeinden]) { expect(alle.has(g.id.slice(0, 2)), g.id).toBe(true); if (g.id.length === 8) expect(alle.has(g.id.slice(0, 5)), g.id).toBe(true); } expect(uebergeordnet(w, alle.get('10046114')!).map((g) => g.name)).toEqual(['St. Wendel', 'Saarland']); });
  it('Kennwerte liegen in möglichen Bereichen, Länder und Kreise haben alle', () => {
    const prozent = ['alt', 'jung', 'ausland', 'abitur', 'leer', 'eigentum', 'oel', 'fernwaerme', 'wald', 'industrie'] as const;
    for (const g of alle.values()) { for (const f of prozent) { const v = g.werte[f]; if (v !== null) { expect(v, `${g.id} ${f}`).toBeGreaterThanOrEqual(0); expect(v, `${g.id} ${f}`).toBeLessThanOrEqual(100); } } if (g.ebene !== 'gemeinden') for (const f of FELDNAMEN) expect(g.werte[f], `${g.id} ${f}`).not.toBeNull(); else for (const f of FELDNAMEN) if (FELDINFO[f].grob) expect(g.werte[f], `${g.id} ${f}`).toBeNull(); }
  });
  it('stimmen mit veröffentlichten Werten überein', () => {
    // Destatis nennt 15 % Fernwärme im Bund, 43 % in Berlin und 35 % in Hamburg. Der Wetterdienst nennt 9,3 °C und 791 mm für 1991 bis 2020.
    expect(Math.round(w.bund.werte.fernwaerme!)).toBe(15); expect(Math.round(alle.get('11')!.werte.fernwaerme!)).toBe(43); expect(Math.round(alle.get('02')!.werte.fernwaerme!)).toBe(35); expect(w.bund.werte.temperatur).toBeCloseTo(9.3, 1); expect(Math.abs(w.bund.werte.regen! - 791)).toBeLessThan(5);
  });
  it('Klassen steigen, treffen jeden Wert und nennen eine vorhandene Quelle', () => { for (const f of FELDNAMEN) { const k = FELDER[f].klassen.map((x) => x.bis); expect(k.at(-1)).toBe(Infinity); expect([...k].sort((a, b) => a - b)).toEqual(k); expect(quelle.has(FELDINFO[f].quelle), f).toBe(true); } for (const id of ['bkg-gn250', 'copernicus-dem']) expect(quelle.has(id)).toBe(true); });
  it('Zusammenhänge aus den Aufgaben stimmen mit den Daten überein', () => {
    const r = (l: Gebiet[], a: 'miete' | 'alt', b: 'leer') => { const p = l.flatMap((g) => (g.werte[a] === null || g.werte[b] === null ? [] : [[g.werte[a], g.werte[b]]])), m = [0, 1].map((i) => p.reduce((s, z) => s + z[i], 0) / p.length), k = (i: number, j: number) => p.reduce((s, z) => s + (z[i] - m[i]) * (z[j] - m[j]), 0); return k(0, 1) / Math.sqrt(k(0, 0) * k(1, 1)); };
    expect(r(w.ebenen.kreise, 'alt', 'leer')).toBeCloseTo(0.74, 2); expect((['laender', 'kreise', 'gemeinden'] as const).map((e) => r(w.ebenen[e], 'miete', 'leer').toFixed(2))).toEqual(['-0.78', '-0.62', '-0.43']);
  });
  it('Zahlen aus den Texten stimmen mit den Daten überein', () => {
    const k = w.ebenen.kreise, dicht = [...k].sort((a, b) => b.werte.dichte! - a.werte.dichte!); let menschen = 0, flaeche = 0; for (const g of dicht) { if (menschen > w.bund.einwohner / 2) break; menschen += g.einwohner; flaeche += g.km2; } expect(Math.round((100 * flaeche) / w.bund.km2)).toBe(12);
    const gross = w.ebenen.gemeinden.filter((g) => g.einwohner >= 1e5), klein = w.ebenen.gemeinden.filter((g) => g.einwohner < 5000); expect(gross).toHaveLength(79); expect(Math.round((100 * summe(gross, 'einwohner')) / w.bund.einwohner)).toBe(32); expect(Math.round((100 * summe(klein, 'einwohner')) / w.bund.einwohner)).toBe(14); expect(w.ebenen.gemeinden.filter((g) => !g.einwohner)).toHaveLength(196);
    expect(k.filter((g) => g.werte.natur! > 0)).toHaveLength(20); expect(k.filter((g) => g.werte.wanderung! < 0)).toHaveLength(9); expect(rangliste(k, 'industrie')[0].name).toBe('Wolfsburg'); expect(rangliste(k, 'bip').at(-1)!.name).toBe('Südwestpfalz'); expect(rangliste(k, 'regen')[0].name).toBe('Oberallgäu'); expect(rangliste(k, 'regen').at(-1)!.name).toBe('Magdeburg');
    const mittel = (ids: (id: number) => boolean, f: 'fernwaerme' | 'alt') => { const l = w.ebenen.laender.filter((g) => ids(Number(g.id))); return l.reduce((s, g) => s + g.werte[f]! * g.einwohner, 0) / summe(l, 'einwohner'); }; expect([mittel((i) => i > 11, 'fernwaerme'), mittel((i) => i < 11, 'fernwaerme'), mittel((i) => i > 11, 'alt'), mittel((i) => i < 11, 'alt')].map(Math.round)).toEqual([27, 11, 24, 19]);
    const wnd = alle.get('10046')!; expect([wnd.einwohner, Math.round(wnd.werte.dichte!), wnd.werte.hoehe, wnd.werte.regen]).toEqual([87372, 183, 393, 1008]);
  });
  it('Rangliste und Platz passen zusammen', () => { const l = rangliste(w.ebenen.laender, 'eigentum'); expect(l[0].name).toBe('Saarland'); expect(l.at(-1)!.name).toBe('Berlin'); expect(platz(w.ebenen.laender, 'eigentum', alle.get('10')!.werte.eigentum!)).toEqual({ platz: 1, von: 16 }); });
});
describe('Zeitreihen', () => {
  it('gibt es für Bund, Länder und Kreise bis zum aktuellen Stand', () => { for (const g of [w.bund, ...w.ebenen.laender, ...w.ebenen.kreise]) { const r = reihen[g.id]; expect(r, g.id).toBeTruthy(); expect(r.ew.at(-1)![0]).toBeGreaterThanOrEqual(2024); expect(Math.abs(r.ew.at(-1)![1] / g.einwohner - 1), g.name).toBeLessThan(0.03); } });
  it('Erwerbstätige ergeben in jedem Jahr 100 %', () => { for (const id of ['00', '10', '10046']) { const a = anteile(reihen[id].arbeit); expect(a.length).toBeGreaterThan(15); for (const z of a) { expect(z).toHaveLength(BEREICHE.length + 1); expect(z.slice(1).reduce((x, y) => x + y, 0)).toBeCloseTo(100, 6); } } });
  it('der Index beginnt im ersten gemeinsamen Jahr bei 100', () => { const r = alsIndex([{ name: 'a', punkte: [[1990, 50], [2000, 100], [2010, 150]] }, { name: 'b', punkte: [[2000, 10], [2010, 5]] }]); expect(r.jahr).toBe(2000); expect(r.reihen.map((x) => x.punkte)).toEqual([[[2000, 100], [2010, 150]], [[2000, 100], [2010, 50]]]); });
});
describe('Saarland', () => {
  it('Ortsteile und Punkte liegen in bekannten Gemeinden und Arten', () => {
    for (const o of namen.ortsteile) { expect(alle.has(o[3]), o[0]).toBe(true); expect(o[1]).toBeGreaterThan(6.3); expect(o[1]).toBeLessThan(7.5); } for (const p of namen.punkte) expect(p[3] in PUNKTARTEN, p[0]).toBe(true); expect(new Set(namen.punkte.map((p) => p[0])).size).toBe(namen.punkte.length);
    for (const [e, arten] of [['nutzung', NUTZUNG], ['schutz', SCHUTZARTEN]] as const) for (const g of saar.objects[e].geometries) expect((g.properties as { art: string }).art in arten).toBe(true);
  });
  it('Bostalsee: Fläche aus dem Umriss, und jedes Dorf liegt in seiner Nähe', () => {
    const see = uferVon(saar as never, 'Bostalsee'); expect(see.ha).toBeCloseTo(113, 0); const r = see.ringe[0], kx = 111.32 * Math.cos((49.56 * Math.PI) / 180), a = Math.abs(r.slice(1).reduce((s, p, i) => s + (r[i][0] * p[1] - p[0] * r[i][1]) * kx * 111.2, 0)) / 2; expect(Math.abs((a * 100) / see.ha - 1)).toBeLessThan(0.05);
    for (const n of SEEORTE) { const o = namen.ortsteile.find((x) => x[0] === n && x[3] === '10046114')!; expect(o, n).toBeTruthy(); const d = abstandZumUfer([o[1], o[2]], see.ringe); expect(d, n).toBeGreaterThan(50); expect(d, n).toBeLessThan(3000); }
  });
  it('misst Abstände zum Ufer richtig', () => { const quadrat = [[[7, 49.5], [7.01, 49.5], [7.01, 49.51], [7, 49.51], [7, 49.5]]]; expect(abstandZumUfer([7.005, 49.49], quadrat)).toBeCloseTo(1112, 0); });
  it('Umrisse und Kennwerte kennen dieselben Gemeinden', () => { const f = feature(saar, saar.objects.gemeinden) as unknown as { features: { properties: { id: string } }[] }; expect(f.features.map((x) => x.properties.id).sort()).toEqual(w.ebenen.gemeinden.filter((g) => g.id.startsWith('10')).map((g) => g.id).sort()); });
});
describe('Themen und Suche', () => {
  it('Themen stellen nur ein, was die Karte kennt', () => {
    for (const [themen, bereich] of [[deutschlandthemen, 'deutschland'], [saarlandthemen, 'saarland']] as const) for (const t of themen) if (t.zeige) { const z = t.zeige; for (const id of [z.gebiet, z.mit]) if (id) { expect(alle.has(id), `${t.id} ${id}`).toBe(true); if (bereich === 'saarland') expect(id.startsWith('10')).toBe(true); } for (const l of z.lagen?.split(',') ?? []) expect(LAGEN_VON[bereich] as string[], t.id).toContain(l); if (z.feld && z.ebene === 'gemeinden') expect(FELDINFO[z.feld].grob, t.id).toBeUndefined(); if (bereich === 'saarland' && z.feld) expect(FELDINFO[z.feld].grob, t.id).toBeUndefined(); }
    expect([deutschlandthemen.length, saarlandthemen.length]).toEqual([11, 12]);
  });
  it('findet Kreise, Gemeinden und Ortsteile', () => {
    const f = sucheAus([], [], [], [], [], [], json<Heimatverzeichnis>('deutschland/suche.json')); expect(f('Bosen')[0]).toMatchObject({ titel: 'Bosen', art: 'Ortsteil' }); expect(f('Bosen')[0].url).toContain('/saarland?ort=7.0'); expect(f('Nohfelden')[0].url).toBe('/saarland?gebiet=10046114'); expect(f('Saarland')[0]).toMatchObject({ url: '/deutschland?gebiet=10', art: 'Bundesland' }); expect(f('Berlin').filter((t) => t.titel === 'Berlin')).toHaveLength(1);
    expect(f('Neunkirchen', 20).filter((t) => t.titel === 'Neunkirchen').map((t) => t.art)).toEqual(expect.arrayContaining(['Landkreis', 'Stadt', 'Ortsteil']));
  });
  it('UTM Zone 32 geht hin und zurück', () => { const [x, y] = utm32.hin(9, 50); expect(x).toBeCloseTo(500000, 2); expect(y).toBeCloseTo(5538630.7, 0); for (const [lon, lat] of [[7.07, 49.56], [6.4, 54.9], [14.9, 51]]) { const [ost, nord] = utm32.hin(lon, lat), r = utm32.her(ost, nord); expect(r[0]).toBeCloseTo(lon, 7); expect(r[1]).toBeCloseTo(lat, 7); } });
});
