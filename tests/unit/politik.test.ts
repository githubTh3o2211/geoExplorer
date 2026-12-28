import { geoContains } from 'd3-geo';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import { describe, expect, it } from 'vitest';
import { konflikte, organisationen, politikthemen } from '../../src/content/index.ts';
import type { Land } from '../../src/content/laender.ts';
import { staatSuche } from '../../src/geo/staaten.ts';
import { FORMEN, GRENZEN_AB, GRENZEN_BIS, HEUTE, SEKTOREN, STATUS, aenderungen, amJahresende, anzahl, formVon, istBundesstaat, jahresende, meeresflaeche, mitglieder, nameAm, zaehle, type Anspruch, type Gebiet, type Grenzdaten, type Phase, type Zone } from '../../src/politik/daten.ts';
import { json } from './hilfe.ts';

const laender = json<{ laender: Land[] }>('laender.json').laender, ids = new Set(laender.map((l) => l.id)), land = (id: string) => laender.find((l) => l.id === id)!, bund = (id: string) => organisationen.find((o) => o.id === id)!, in_ = (o: string, j: number) => mitglieder(bund(o), laender, j);
const roh = json<{ namen: Grenzdaten['namen']; karte: Topology<{ gebiete: GeometryCollection<Phase> }> }>('politik/grenzen.json'), d: Grenzdaten = { namen: roh.namen, gebiete: (feature(roh.karte, roh.karte.objects.gebiete) as FeatureCollection<Polygon | MultiPolygon, Phase>).features as Gebiet[] };
const meer = json<Topology<{ zonen: GeometryCollection<Zone> }>>('politik/meer.json'), zonen = (feature(meer, meer.objects.zonen) as FeatureCollection<Polygon | MultiPolygon, Zone>).features;
const dort = (jahr: number, lon: number, lat: number) => { const l = amJahresende(d.gebiete, jahr), id = staatSuche(l)([lon, lat]), p = l.find((g) => g.properties.id === id)?.properties; return p && { ...p, name: nameAm(d.namen, p.id, jahresende(jahr)), wer: p.herr ? nameAm(d.namen, p.herr, jahresende(jahr)) : null }; };

describe('Organisationen', () => {
  it.each([['un', 193], ['eu', 27], ['nato', 32], ['europarat', 46], ['au', 55], ['liga', 22], ['asean', 11], ['mercosur', 6], ['opec', 11], ['oecd', 38], ['g20', 19], ['brics', 10]])('%s hat Ende 2026 %i Mitgliedsländer', (id, n) => expect(anzahl(in_(id, HEUTE))).toBe(n));
  it('nennen nur bekannte Länder und Jahre innerhalb ihrer Zeit, Austritte folgen auf Beitritte', () => {
    for (const o of organisationen) for (const [art, l] of [['rein', o.mitglieder], ['raus', o.ausgetreten]] as const) for (const [j, wer] of Object.entries(l ?? {})) {
      expect(Number(j), o.id).toBeGreaterThanOrEqual(o.seit); expect(Number(j), o.id).toBeLessThanOrEqual(HEUTE); for (const id of wer) { expect(ids, `${o.id} ${id}`).toContain(id); if (art === 'raus') expect(Object.entries(o.mitglieder!).some(([k, v]) => Number(k) <= Number(j) && v.includes(id)), `${o.id} ${id}`).toBe(true); }
    }
  });
  it('folgen den Beitritten über die Jahre', () => {
    expect(anzahl(in_('un', 1945))).toBeLessThanOrEqual(51); expect(anzahl(in_('eu', 1958))).toBe(6); expect(anzahl(in_('eu', 2004))).toBe(25); expect(anzahl(in_('eu', 2013))).toBe(28); expect(in_('eu', 2004).get('POL')).toEqual({ lage: 'neu', seit: 2004 }); expect(in_('eu', 2019).get('GBR')!.lage).toBe('mitglied'); expect(in_('eu', 2020).get('GBR')).toEqual({ lage: 'ehemals', seit: 2020 });
    expect(anzahl(in_('nato', 1949))).toBe(12); expect(in_('nato', 1955).get('DEU')!.lage).toBe('neu'); expect(in_('un', 2011).get('SSD')!.lage).toBe('neu'); expect(in_('au', 2000).get('MAR')!.lage).toBe('ehemals'); expect(in_('au', 2017).get('MAR')!.lage).toBe('neu');
  });
});
describe('Staatsformen', () => {
  it('ordnen jeden Staat einer Gruppe zu, die Restgruppe bleibt klein', () => {
    const n = (id: string) => laender.filter((l) => l.art !== 'gebiet' && formVon(l)?.id === id).map((l) => l.id); for (const f of FORMEN) expect(n(f.id).length, f.id).toBeGreaterThan(0); expect(n('andere').length).toBeLessThan(15);
    for (const [id, f] of [['USA', 'praesident'], ['FRA', 'halb'], ['DEU', 'parlament'], ['GBR', 'verfassung'], ['ESP', 'verfassung'], ['SAU', 'absolut'], ['ARE', 'absolut'], ['CHN', 'partei']]) expect(formVon(land(id))?.id, id).toBe(f);
  });
  it('erkennen Bundesstaaten', () => { for (const id of ['DEU', 'USA', 'CHE', 'AUT', 'IND', 'BRA', 'BEL']) expect(istBundesstaat(land(id)), id).toBe(true); for (const id of ['FRA', 'JPN', 'ESP', 'POL']) expect(istBundesstaat(land(id)), id).toBe(false); });
});
describe('Grenzen seit 1886', () => {
  it('haben je Gebiet lückenlos geordnete Zeiträume, Namen und gültige Herrscher', () => {
    const nach = new Map<string, Phase[]>(); for (const { properties: p } of d.gebiete) { expect(p.von).toBeLessThanOrEqual(p.bis); expect(p.km2).toBeGreaterThan(0); expect(Object.keys(STATUS)).toContain(p.art); expect(d.namen[p.id], p.id).toBeTruthy(); if (p.herr) expect(d.namen[p.herr], String(p.herr)).toBeTruthy(); nach.set(p.id, [...(nach.get(p.id) ?? []), p]); }
    for (const [id, l] of nach) { l.sort((a, b) => a.von - b.von); for (let i = 1; i < l.length; i++) expect(l[i].von, id).toBeGreaterThan(l[i - 1].bis); }
  });
  it('zeigen bekannte Zustände', () => {
    expect(dort(1914, 16.37, 48.2)!.name).toBe('Österreich-Ungarn'); expect(dort(1914, 77.2, 28.6)).toMatchObject({ art: 'kolonie', wer: 'Vereinigtes Königreich' }); expect(dort(1960, 8.5, 12)).toMatchObject({ name: 'Nigeria', art: 'frei' });
    expect(dort(1980, 37.6, 55.75)!.name).toBe('Sowjetunion'); expect(dort(1980, 13.7, 51.05)!.name).toMatch(/Deutsche Demokratische Republik|DDR/); expect(dort(1990, 13.7, 51.05)!.name).toBe('Deutschland'); expect(dort(1995, 30.5, 50.45)).toMatchObject({ name: 'Ukraine', art: 'frei' }); expect(dort(2010, 31.6, 4.85)!.name).toBe('Sudan'); expect(dort(2011, 31.6, 4.85)!.name).toBe('Südsudan');
  });
  it('nennen die Veränderungen eines Jahres', () => {
    const km = String, a = (j: number) => aenderungen(d, j, km), hat = (j: number, name: string, art: string) => a(j).some((x) => x.name === name && x.art === art); expect(a(GRENZEN_AB)).toEqual([]);
    expect(hat(2011, 'Südsudan', 'neu')).toBe(true); expect(a(1960).filter((x) => x.text.startsWith('jetzt unabhängiger Staat') || x.text.endsWith('unabhängiger Staat')).length).toBeGreaterThanOrEqual(15); expect(hat(1990, 'Namibia', 'status')).toBe(true); expect(hat(1993, 'Eritrea', 'neu')).toBe(true); for (let j = GRENZEN_AB; j <= GRENZEN_BIS; j++) for (const x of a(j)) expect(x.text).not.toMatch(/unbekannt|undefined|NaN/);
  });
  it('zählen Staaten und abhängige Gebiete', () => { const z = zaehle(d); expect(z.length).toBe(134); expect(z.at(-1)).toEqual({ jahr: 2019, frei: 174, abhaengig: 7 }); expect(z[0].abhaengig).toBeGreaterThan(z[0].frei); });
});
describe('Meereszonen und Antarktis', () => {
  it('haben plausible Flächen und bekannte Kürzel', () => {
    for (const { properties: p } of zonen) for (const id of [...p.staaten, ...p.orte]) expect(ids, p.id).toContain(id);
    const mio = (id: string) => meeresflaeche(zonen, id) / 1e6; expect(mio('FRA')).toBeGreaterThan(9); expect(mio('FRA')).toBeLessThan(11); expect(mio('USA')).toBeGreaterThan(11); expect(mio('USA')).toBeLessThan(12.5); expect(mio('DEU')).toBeCloseTo(0.057, 2); expect(mio('CHE')).toBe(0); expect(zonen.map((z) => z.properties.km2)).toEqual(zonen.map((z) => z.properties.km2).sort((a, b) => b - a));
  });
  it('kennen die sieben Ansprüche mit ihrer Überlappung', () => {
    const a = json<FeatureCollection<Polygon | MultiPolygon, Anspruch['properties']>>('politik/antarktis.json').features, wer = (lon: number, lat: number) => a.filter((f) => geoContains(f, [lon, lat])).map((f) => f.properties.id).sort();
    expect([...new Set(a.map((f) => f.properties.id))].sort()).toEqual(Object.keys(SEKTOREN).sort()); expect(wer(-60, -75)).toEqual(['ARG', 'CHL', 'GBR']); expect(wer(80, -75)).toEqual(['AUS']); expect(wer(-120, -80)).toEqual([]);
  });
});
describe('Texte', () => {
  it('Themen verweisen auf vorhandene Länder und erlaubte Jahre', () => {
    expect(politikthemen.length).toBe(13); for (const t of politikthemen) if (t.zeige) { const z = t.zeige; if (z.land) expect(ids, t.id).toContain(z.land); if (z.feld === 'bund') expect(bund(z.bund!), t.id).toBeTruthy(); if (z.jahr) { expect(['bund', 'grenzen']).toContain(z.feld); expect(z.jahr).toBeGreaterThanOrEqual(z.feld === 'bund' ? bund(z.bund!).seit : GRENZEN_AB); expect(z.jahr).toBeLessThanOrEqual(z.feld === 'bund' ? HEUTE : GRENZEN_BIS); } }
  });
  it('Umstrittene Gebiete nennen mindestens zwei Sichten und liegen auf der Karte', () => {
    expect(konflikte.length).toBe(14); expect(new Set([...konflikte, ...politikthemen].map((k) => k.id)).size).toBe(27); for (const k of konflikte) { for (const id of k.laender) expect(ids, k.id).toContain(id); expect(Math.abs(k.ort[0])).toBeLessThanOrEqual(180); expect(Math.abs(k.ort[1])).toBeLessThan(85); expect(k.ort[2]).toBeGreaterThan(1); expect(new Set(k.sichten.map((s) => s.wer)).size).toBe(k.sichten.length); }
  });
});
