import { describe, expect, it } from 'vitest';
import { ladeInhalte } from '../../src/content/laden.ts';
import { KARTENWERTE, KENNZAHLEN, klassenfarben, klasseVon, wertText } from '../../src/content/kennzahlen.ts';
import { istStaat, summe, type Kennzahl, type LaenderDaten, type Reihen } from '../../src/content/laender.ts';
import { geoArea } from 'd3-geo';
import { flaechenVon, staatSuche, type StaatenTopo } from '../../src/geo/staaten.ts';
import { sucheAus, type Gipfel, type Ort } from '../../src/geo/suche.ts';
import { da, json } from './hilfe.ts';

const d = json<LaenderDaten>('laender.json'), l = d.laender, nach = new Map(l.map((x) => [x.id, x])), inhalte = ladeInhalte('content'), orte = json<Ort[]>('karten/orte.json');
describe('Ländergrenzen', () => {
  // Ein umgeklappter Ring gilt als Kugel ohne diese Fläche und übermalt beim Zeichnen die ganze Karte
  it.each(['staaten', 'staaten-grob'])('%s enthält keine umgeklappte Fläche', (n) => { const f = flaechenVon(json<StaatenTopo>(`karten/${n}.json`)); expect(f.length).toBeGreaterThan(230); for (const g of f) for (const c of g.geometry.type === 'Polygon' ? [g.geometry.coordinates] : g.geometry.coordinates) expect(geoArea({ type: 'Polygon', coordinates: c }), g.properties.id).toBeLessThan(Math.PI); });
});
const bei = staatSuche(flaechenVon(json<StaatenTopo>('karten/staaten.json'))), jahr = new Date().getFullYear();
describe('Länder', () => {
  it('rahmt Länder ohne ferne Überseegebiete', () => { const breit = (id: string) => { const r = nach.get(id)!.rahmen; return r[2] - r[0]; }; for (const id of ['FRA', 'NLD', 'CHL']) expect(breit(id), id).toBeLessThan(16); expect(nach.get('NOR')!.rahmen[1]).toBeGreaterThan(55); expect(breit('USA')).toBeGreaterThan(100); expect(breit('KIR')).toBeGreaterThan(20); });
  it('sind 193 Mitglieder, zwei Beobachter und zwei weitere Staaten', () => { const n = (a: string) => l.filter((x) => x.art === a).length; expect([n('un'), n('beobachter'), n('weitere')]).toEqual([193, 2, 2]); expect(l.filter(istStaat).length).toBe(197); expect(nach.size).toBe(l.length); });
  it('haben alle Hauptstadt, Sprache, Währung und Staatsform', () => expect(l.filter(istStaat).filter((x) => !x.hauptstadt.length || !x.sprachen.length || !x.waehrung.length || !x.staatsform).map((x) => x.id)).toEqual([]));
  it('haben eine Flagge oder den Vermerk, dass sie fehlt', () => expect(l.filter((x) => !x.ohneFlagge && !da(`flaggen/${x.id}.svg`)).map((x) => x.id)).toEqual([]));
  it('haben eine Zeitreihe und bekannte Zugehörigkeit', () => { expect(l.filter((x) => Object.values(x.werte).some((w) => w[2] !== 'f') && !da(`reihen/${x.id}.json`)).map((x) => x.id)).toEqual([]); expect(l.filter((x) => x.zu && !nach.has(x.zu)).map((x) => x.id)).toEqual([]); });
  it('sind gegenseitig Nachbarn, mit fast gleicher Grenzlänge', () => {
    // Bei drei Paaren nennt das World Factbook je nach Seite verschiedene Längen.
    const bekannt = new Set(['DEU-POL', 'ISR-PSE', 'ISR-JOR']);
    const f: string[] = [];
    for (const x of l) for (const [n, km] of x.nachbarn) { const z = nach.get(n)?.nachbarn.find((y) => y[0] === x.id); if (!z) f.push(`${x.id}-${n} nur einseitig`); else if (!bekannt.has([x.id, n].sort().join('-')) && Math.abs(z[1] - km) > Math.max(5, km * 0.02)) f.push(`${x.id}-${n}: ${km} und ${z[1]} km`); }
    expect(f).toEqual([]);
  });
  it('haben ihre Hauptstadt im eigenen Land', () => {
    const f = l.filter(istStaat).flatMap((x) => x.hauptstadt.filter((h) => h.lon !== undefined && ![[0, 0], [-0.005, 0], [0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]].some(([a, b]) => bei([h.lon! + a, h.lat! + b]) === x.id)).map((h) => `${x.id} ${h.name}`));
    expect(f).toEqual([]);
  });
});
describe('Kennzahlen', () => {
  it('haben ein glaubwürdiges Jahr und liegen im möglichen Bereich', () => {
    const f: string[] = [], prozent = new Set<Kennzahl>(['stadt', 'a0', 'a15', 'a65', 'wald', 'agrar', 'strom', 'erneuerbar', 'internet', 'wasser', 'schutz']);
    for (const x of l) for (const [k, w] of Object.entries(x.werte) as [Kennzahl, [number, number]][]) { if (w[0] !== 0 && (w[0] < 2005 || w[0] > jahr)) f.push(`${x.id} ${k}: Jahr ${w[0]}`); if (!Number.isFinite(w[1]) || (prozent.has(k) && (w[1] < 0 || w[1] > 100.01)) || (k === 'leben' && (w[1] < 40 || w[1] > 92))) f.push(`${x.id} ${k}: ${w[1]}`); }
    expect(f).toEqual([]);
  });
  it('passen untereinander: Altersgruppen ergeben 100 %, Dichte ist Bevölkerung durch Fläche', () => {
    for (const x of l.filter(istStaat)) { const { a0, a15, a65, bev, land, dichte } = x.werte; if (a0 && a15 && a65 && a0[0] === a65[0]) expect(a0[1] + a15[1] + a65[1], x.id).toBeCloseTo(100, 0); /* Georgien: Die Weltbank rechnet die Dichte ohne Abchasien und Südossetien, die Fläche aber mit ihnen. */ if (x.id !== 'GEO' && bev && land && dichte && !dichte[2] && !land[2]) expect(Math.abs(bev[1] / land[1] / dichte[1] - 1), x.id).toBeLessThan(0.15); }
  });
  it('enthalten HDI und Gini im gültigen Bereich, mit Quelle und Rangfolge aus dem Bericht 2026', () => {
    const h = l.filter((x) => x.werte.hdi), wert = (id: string) => nach.get(id)!.werte.hdi![1]; expect(h.length).toBe(193); for (const x of h) { expect(x.werte.hdi![2], x.id).toBe('u'); expect(x.werte.hdi![1]).toBeGreaterThan(0.35); expect(x.werte.hdi![1]).toBeLessThan(1); }
    expect([wert('ISL'), wert('DEU'), wert('SSD')]).toEqual([0.975, 0.963, 0.41]); expect(h.every((x) => x.werte.hdi![1] <= wert('ISL'))).toBe(true);
    const g = l.filter((x) => x.werte.gini).map((x) => x.werte.gini![1]); expect(g.length).toBeGreaterThan(150); expect(Math.min(...g)).toBeGreaterThan(20); expect(Math.max(...g)).toBeLessThan(65);
  });
  it('summieren sich zur Weltbevölkerung', () => { const welt = d.welt.bev!.at(-1)![1], s = summe(l, 'bev'); expect(Math.abs(s.wert / welt - 1)).toBeLessThan(0.01); expect(s.von).toBeGreaterThan(jahr - 8); });
  it('enden in der Zeitreihe beim gezeigten Wert', () => { const r = json<Reihen>('reihen/DEU.json'); for (const [k, w] of Object.entries(nach.get('DEU')!.werte) as [Kennzahl, [number, number, string?]][]) if (!w[2]) expect(r[k]?.at(-1), k).toEqual([w[0], w[1]]); });
  it('haben für jede Klasse der Karte eine eigene Farbe', () => { for (const k of KARTENWERTE) { const f = klassenfarben(k); expect(f.length).toBe(KENNZAHLEN[k].klassen!.length + 1); expect(new Set(f).size, k).toBe(f.length); expect([...KENNZAHLEN[k].klassen!].sort((a, b) => a - b)).toEqual(KENNZAHLEN[k].klassen); } expect([klasseVon([10, 20], 5), klasseVon([10, 20], 10), klasseVon([10, 20], 20)]).toEqual([0, 1, 2]); });
  it('schreiben jeden Wert lesbar', () => { for (const x of l) for (const [k, w] of Object.entries(x.werte) as [Kennzahl, [number, number]][]) expect(wertText(k, w[1])).toMatch(/\d/); });
});
describe('Kontinente und Karten', () => {
  it('ergeben zusammen die Landfläche der Erde', () => { const s = Object.values(d.kontinente).reduce((a, k) => a + k.flaeche, 0) / 1e6; expect(s).toBeGreaterThan(145); expect(s).toBeLessThan(150); });
  it('beschreiben jeden Kontinent und jede Klimazone', () => { expect(inhalte.kontinente.map((k) => k.id).sort()).toEqual(Object.keys(d.kontinente).sort()); expect(inhalte.klimazonen.map((k) => k.nr)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1)); });
  it('ordnen Orte dem richtigen Staat zu', () => { expect(bei([7.17, 49.47])).toBe('DEU'); expect(bei([-0.12, 51.5])).toBe('GBR'); expect(bei([28.2, -29.6])).toBe('LSO'); expect(bei([12.45, 43.94])).toBe('SMR'); expect(bei([-30, 30])).toBeNull(); });
  it('kennen alle Hauptstädte im Ortsverzeichnis', () => expect(orte.filter((o) => o[6] === 1).length).toBeGreaterThan(190));
});
describe('Suche', () => {
  const finde = sucheAus(l, inhalte.kontinente, orte, json<Gipfel[]>('karten/gipfel.json'));
  it.each([['kenia', '/land/KEN'], ['DEU', '/land/DEU'], ['asien', '/kontinent/asien'], ['zurich', '/karte?ort=8.'], ['Österreich', '/land/AUT'], ['osterreich', '/land/AUT'], ['everest', '/karte?ort=86.8'], ['49,5 7,1', '/karte?ort=7.1000,49.5000']])('%s', (t, url) => expect(finde(t)[0]?.url).toContain(url));
  it('findet Themen auch unter ihren Fachbegriffen', () => { const mit = sucheAus(l, inhalte.kontinente, orte, [], [{ pfad: '/geologie', titel: 'Geologie', themen: inhalte.geologiethemen }]); for (const b of ['Tschernosem', 'bodenerosion', 'Kationenaustauschkapazität']) expect(mit(b)[0]?.url, b).toMatch(/^\/geologie#boden/); });
  it('findet Hauptstädte vor gleichnamigen Orten', () => expect(finde('paris')[0]).toMatchObject({ titel: 'Paris', art: 'Hauptstadt' }));
  it('bleibt bei Unsinn leer und begrenzt die Liste', () => { expect(finde('xqzzy')).toEqual([]); expect(finde('a')).toEqual([]); expect(finde('san', 5).length).toBe(5); });
});
