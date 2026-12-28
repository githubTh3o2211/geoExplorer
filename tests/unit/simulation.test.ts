import { describe, expect, it } from 'vitest';
import { simulationen } from '../../src/content/index.ts';
import type { LaenderDaten } from '../../src/content/laender.ts';
import { ERDRADIUS, zustand } from '../../src/erde/prem.ts';
import type { Landwerte } from '../../src/mensch/daten.ts';
import { MODELLE } from '../../src/simulation/index.ts';
import { ankunft, stelle, wellenbild } from '../../src/simulation/beben.ts';
import { AUSWAHL, annahmen, anteilAlt, rechneVolk, ueberleben } from '../../src/simulation/bevoelkerung.ts';
import * as fluss from '../../src/simulation/fluss.ts';
import { DX, GLEICHGEWICHT, NX, fliesse, gleichgewicht, rechneGletscher } from '../../src/simulation/gletscher.ts';
import { START, pfad, rechneAnstieg, rechneMeeresspiegel } from '../../src/simulation/meeresspiegel.ts';
import { liesWerte, raste } from '../../src/simulation/modell.ts';
import { C_OBEN, C_TIEF, bodenstrahlung, rechneTreibhaus } from '../../src/simulation/treibhaus.ts';
import { ORTE, OHNE_AENDERUNG, abfluss, rechneJahr, summe as jahr, tageslaenge, verdunstungsbedarf, type Monat, type Ort } from '../../src/simulation/wasserhaushalt.ts';
import { json, klimaAus } from './hilfe.ts';

const volk = (id: string) => ({ name: id, werte: json<Landwerte>(`mensch/land/${id}.json`) }), summe = (l: ArrayLike<number>) => Array.from(l).reduce((a, b) => a + b, 0);

const wasserort = (id: string): Ort => { const o = ORTE.find((x) => x.id === id)!; return { name: o.name, breite: o.ort[1], klima: klimaAus(o.ort)! }; };
/** Auswahl und Startwerte eines Modells, das mit einem Datensatz beginnt */
const auswahl = (id: string): string[] => (id === 'wasserkreislauf' ? ORTE.map((o) => o.id) : AUSWAHL), startwert = (id: string, x: string) => (id === 'wasserkreislauf' ? wasserort(x) : volk(x));

describe('Erdbebenwellen', () => {
  const b = wellenbild(0), min = (l: typeof b.p, g: number) => ankunft(l, g)?.zeit ?? NaN;
  // Laufzeiten der Tabellen zu PREM und zum Referenzmodell ak135, auf wenige Sekunden gleich
  it.each([['p', 30, 370], ['p', 60, 607], ['p', 90, 780], ['s', 30, 670], ['s', 60, 1101], ['s', 90, 1434]] as const)('%s bei %i° braucht rund %i s', (art, grad, soll) => { expect(Math.abs(min(b[art], grad) - soll)).toBeLessThan(5); });
  it('quer durch die Erde stimmt die Laufzeit mit der Summe entlang des Durchmessers überein', () => { let t = 0; for (let z = 0.5; z < ERDRADIUS; z++) t += 2 / zustand(Math.max(z, 3.2)).vp; expect(Math.abs(min(b.p, 178) - t)).toBeLessThan(3); });
  it('lässt hinter dem Kern keine S-Welle durch und bildet eine Schattenzone für P', () => { for (let g = 105; g <= 175; g += 5) expect(ankunft(b.s, g), `S ${g}`).toBeNull(); for (let g = 100; g <= 140; g++) expect(ankunft(b.p, g)?.zweig, `P ${g}`).not.toBe('0'); expect(ankunft(b.p, 110)).toBeNull(); expect(ankunft(b.p, 95)?.zweig).toBe('0'); expect(ankunft(b.p, 150)?.zweig).toBe('2'); });
  it('hat zwischen 15° und dem Schatten keine Lücken, und die Laufzeit wächst mit der Entfernung', () => { for (const h of [0, 10, 30, 100, 300, 700]) { const w = wellenbild(h); for (const a of ['p', 's'] as const) for (let g = 16; g <= 94; g++) expect(min(w[a], g), `${a} ${h} km ${g}°`).toBeGreaterThan(min(w[a], g - 1)); } });
  it('tiefe Beben sind in der Ferne früher da, P immer vor S', () => { expect(min(wellenbild(600).p, 60)).toBeLessThan(min(b.p, 60) - 40); for (const g of [20, 50, 95]) expect(min(b.s, g)).toBeGreaterThan(min(b.p, g) * 1.6); });
  it('Strahlen beginnen am Herd, bleiben in der Erde und enden an der Oberfläche', () => { for (const s of wellenbild(100).p) { expect(stelle(s, 0)![1]).toBeCloseTo(ERDRADIUS - 100, 3); for (const r of s.r) { expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThanOrEqual(ERDRADIUS + 1e-6); } for (let i = 1; i < s.t.length; i++) expect(s.t[i]).toBeGreaterThanOrEqual(s.t[i - 1]); if (s.an) expect(s.r.at(-1)).toBeCloseTo(ERDRADIUS, 3); } });
});

describe('Treibhauseffekt', () => {
  const v = rechneTreibhaus({ zuwachs: 1, ende: 560, ecs: 3 });
  it('liegt bei der Verdopplung nach 70 Jahren in der Spanne des Weltklimarats von 1,4 bis 2,2 °C', () => { expect(v[70].co2).toBeCloseTo(560, 0); expect(v[70].oben).toBeGreaterThan(1.4); expect(v[70].oben).toBeLessThan(2.2); });
  it('erhält die Energie: Der Überschuss steckt vollständig in den beiden Schichten', () => { let rein = 0; for (let i = 1; i < v.length; i++) rein += (v[i].ueberschuss + v[i - 1].ueberschuss) / 2; const drin = C_OBEN * v.at(-1)!.oben + C_TIEF * v.at(-1)!.tief; expect(Math.abs(rein / drin - 1)).toBeLessThan(0.005); });
  it('nähert sich der Klimaempfindlichkeit, ohne sie zu überschreiten', () => { for (const ecs of [2, 3, 5]) { const l = rechneTreibhaus({ zuwachs: 3, ende: 560, ecs }); for (let i = 1; i < l.length; i++) { expect(l[i].oben).toBeGreaterThanOrEqual(l[i - 1].oben); expect(l[i].oben).toBeLessThan(ecs); expect(l[i].tief).toBeLessThanOrEqual(l[i].oben); } expect(l.at(-1)!.oben).toBeGreaterThan(ecs * 0.8); } });
  it('bleibt ohne zusätzliches CO₂ im Gleichgewicht', () => { for (const z of rechneTreibhaus({ zuwachs: 1, ende: 280, ecs: 3 })) { expect(z.oben).toBe(0); expect(z.ueberschuss).toBe(0); } });
  it('der Boden strahlt bei 14 °C knapp 390 W/m² ab', () => { expect(bodenstrahlung(0)).toBeGreaterThan(380); expect(bodenstrahlung(0)).toBeLessThan(390); });
});

describe('Gletscherschmelze', () => {
  it('erhält die Masse: Das Eis ändert sich genau um Schnee minus Schmelze', () => { const h = Float64Array.from(gleichgewicht(15)), vorher = summe(h) * DX, netto = fliesse(h, 15, () => GLEICHGEWICHT + 200, 30); expect(Math.abs(summe(h) * DX - vorher - netto)).toBeLessThan(vorher * 1e-9); expect(netto).toBeLessThan(0); });
  it('beginnt im Gleichgewicht und bleibt dort ohne Erwärmung', () => { for (const n of [8, 15, 25]) { const v = rechneGletscher({ waerme: 0, neigung: n, hub: 150 }); expect(Math.abs(v.at(-1)!.laenge - v[0].laenge), `${n} %`).toBeLessThanOrEqual(0.1); expect(Math.abs(v.at(-1)!.flaeche / v[0].flaeche - 1)).toBeLessThan(0.01); expect(v[0].laenge * 1000).toBeLessThan(NX * DX * 0.8); } });
  it('schrumpft umso stärker, je mehr es sich erwärmt, und wächst bei Abkühlung', () => { const l = [-1, 0, 1, 2, 3, 5].map((waerme) => rechneGletscher({ waerme, neigung: 15, hub: 150 }).at(-1)!.laenge); for (let i = 1; i < l.length; i++) expect(l[i]).toBeLessThan(l[i - 1]); expect(l.at(-1)).toBe(0); });
  it('ein flacher Gletscher braucht länger als ein steiler', () => { const anteil = (n: number) => { const v = rechneGletscher({ waerme: 2, neigung: n, hub: 150 }), a = v[0].flaeche, e = v.at(-1)!.flaeche; return (v[50].flaeche - e) / (a - e); }; expect(anteil(8)).toBeGreaterThan(anteil(25) + 0.1); });
  it('der längste einstellbare Gletscher passt in das Rechengebiet', () => { const v = rechneGletscher({ waerme: -1, neigung: 8, hub: 200 }); expect(Math.max(...v.map((z) => z.laenge)) * 1000).toBeLessThan(NX * DX * 0.92); });
});

describe('Flussentwicklung', () => {
  const lauf = (w: Record<string, number>) => fluss.rechneFluss({ hebung: 0.1, gestein: 3, basis: 0, riegel: 1, ...w }), quelle = (v: fluss.Fluss[]) => v.map((z) => z.hoehe[0]);
  it('das Einzugsgebiet folgt dem Gesetz von Hack, L = 1,4 · A^0,6 in Meilen', () => { for (const km of [5, 40, 120]) expect(1.4 * (fluss.gebiet(km * 1000) / 1609.344 ** 2) ** 0.6 / (km / 1.609344)).toBeCloseTo(1, 2); });
  it('das Gleichgewicht stimmt mit der Lösung durch Integrieren überein', () => { const w = { gestein: 3, riegel: 1 }, z = fluss.gleichgewicht(0.1, w), soll = (((1 + fluss.G) * 1e-4) / 4e-6 / Math.sqrt(6.69)) * 6 * (fluss.FRONT ** (1 / 6) - fluss.X0 ** (1 / 6)); expect(Math.abs((z[0] - z[fluss.RAND]) / soll - 1)).toBeLessThan(0.03); });
  it('jeder Schritt erfüllt die Gleichung an jeder Stelle', () => {
    const w = { gestein: 4, riegel: 5 }, z = fluss.gleichgewicht(0.1, w), alt = Float64Array.from(z), dt = 5000, u = z.map((_, i) => (i <= fluss.RAND ? 4e-4 : 0)), f = z.map((_, i) => (fluss.abtragbarkeit(i, w) * Math.sqrt(fluss.gebiet(fluss.ort(i)))) / fluss.DX), q = fluss.schritt(z, u, f, dt);
    for (let i = 0; i < fluss.NX - 1; i++) expect(Math.abs((z[i] - alt[i]) / dt - (u[i] - f[i] * (z[i] - z[i + 1]) + (fluss.G * q[i]) / fluss.gebiet(fluss.ort(i))))).toBeLessThan(1e-6);
  });
  it('bleibt ohne Änderung stehen und findet nach schnellerer Hebung ein neues Gleichgewicht', () => { const r = quelle(lauf({})); expect(Math.abs(r.at(-1)! - r[0])).toBeLessThan(0.5); const v = lauf({ hebung: 0.4, gestein: 5 }), e = v.at(-1)!; expect(e.abtragung).toBeCloseTo(0.4, 2); expect(e.hoehe[0] / fluss.gleichgewicht(0.4, { gestein: 5, riegel: 1 })[0]).toBeCloseTo(1, 2); });
  it('schottert das Vorland nur auf, wenn sich das Gebirge schneller hebt', () => { expect(lauf({ hebung: 0.3 }).at(-1)!.schotter).toBeGreaterThan(40); for (const w of [{ hebung: 0 }, { basis: 150 }] as Record<string, number>[]) expect(Math.max(...lauf(w).map((z) => z.schotter))).toBeLessThan(1); });
  it('nach dem Absinken des Meeres wandert die Stufe flussaufwärts, ein harter Riegel hält sie auf', () => { const an = (w: Record<string, number>, i: number) => { const v = lauf({ basis: 150, ...w }); return v.find((z) => z.hoehe[i] < v[0].hoehe[i] - 5)!.jahr; }; expect(an({}, fluss.RAND)).toBeLessThan(an({}, 95)); expect(an({}, 95)).toBeLessThan(an({}, 0)); expect(an({ riegel: 8 }, 0)).toBeGreaterThan(an({}, 0) + 5e5); });
  it('ohne Hebung schrumpft das Gebirge, und das Flussbett fällt immer zum Meer hin', () => { const r = quelle(lauf({ hebung: 0 })); for (let i = 1; i < r.length; i++) expect(r[i]).toBeLessThan(r[i - 1]); for (const z of lauf({ hebung: 0.5, basis: 200, riegel: 10 })) for (let i = 1; i < fluss.NX; i++) expect(z.hoehe[i]).toBeLessThanOrEqual(z.hoehe[i - 1]); });
});

describe('Wasserkreislauf', () => {
  const alle = ORTE.map((o) => wasserort(o.id)), lauf = (id: string, w: Record<string, number> = {}) => rechneJahr(wasserort(id), { ...OHNE_AENDERUNG, ...w }), et = (j: Monat[]) => jahr(j, (m) => m.verdunstung), q = (j: Monat[]) => jahr(j, abfluss), p = (j: Monat[]) => jahr(j, (m) => m.regen + m.schnee);
  it('geht an jedem Ort auf: Niederschlag gleich Verdunstung plus Abfluss', () => { for (const o of alle) for (const w of [{}, { versiegelt: 60, waerme: 4 }, { boden: 40, regen: -30 }] as Record<string, number>[]) { const j = rechneJahr(o, { ...OHNE_AENDERUNG, ...w }); expect(Math.abs(p(j) - et(j) - q(j)), o.name).toBeLessThan(0.01); for (const m of j) { expect(m.verdunstung).toBeLessThanOrEqual(m.bedarf + 1e-9); expect(m.boden).toBeGreaterThanOrEqual(-1e-9); } } });
  it('Tageslänge und Verdunstungsbedarf stimmen mit bekannten Werten überein', () => { expect(tageslaenge(2, 0)).toBeCloseTo(12, 5); expect(tageslaenge(5, 49.23)).toBeGreaterThan(15.8); expect(tageslaenge(5, 49.23)).toBeLessThan(16.6); expect(tageslaenge(11, 49.23)).toBeLessThan(8.3); expect(tageslaenge(11, 75)).toBe(0); expect(verdunstungsbedarf(3, 20, 0)).toBeCloseTo(13.97 * 30 * 0.0495 * Math.exp(1.24), 0); });
  it('trifft die Größenordnung der Wasserbilanz von Deutschland, 62 % des Niederschlags verdunsten', () => { const orte = ['saarbruecken', 'hamburg', 'muenchen', 'berlin'].map((x) => lauf(x)), anteil = orte.reduce((a, j) => a + et(j), 0) / orte.reduce((a, j) => a + p(j), 0); expect(anteil).toBeGreaterThan(0.58); expect(anteil).toBeLessThan(0.74); });
  it('in der versiegelten Innenstadt von Berlin wie im Umweltatlas: rund 150 mm Verdunstung, 350 bis 450 mm Abfluss', () => { const j = lauf('berlin', { versiegelt: 80 }); expect(et(j)).toBeGreaterThan(110); expect(et(j)).toBeLessThan(190); expect(q(j)).toBeGreaterThan(350); expect(q(j)).toBeLessThan(450); expect(q(lauf('saarbruecken', { versiegelt: 80 })) / q(lauf('saarbruecken'))).toBeGreaterThan(2); });
  it('der Jahresgang passt: Saarbrücken niedrig im Spätsommer, Moskau hoch nach der Schmelze, Mumbai im Monsun', () => { const monat = (id: string, f: (...x: number[]) => number) => { const l = lauf(id).map(abfluss); return l.indexOf(f(...l)); }; expect([7, 8, 9]).toContain(monat('saarbruecken', Math.min)); expect([2, 3, 4]).toContain(monat('moskau', Math.max)); expect([6, 7]).toContain(monat('mumbai', Math.max)); });
  it('mehr Wärme senkt den Abfluss, mehr Regen und weniger Speicher heben ihn', () => { const n = q(lauf('saarbruecken')); expect(q(lauf('saarbruecken', { waerme: 3 }))).toBeLessThan(n * 0.9); expect(q(lauf('saarbruecken', { regen: 20 }))).toBeGreaterThan(n * 1.2); expect(q(lauf('saarbruecken', { boden: 60 }))).toBeGreaterThan(n); });
});

describe('Meeresspiegelanstieg', () => {
  // Mittlere Erwärmung der Szenarien und Tabelle 9.9 im Weltklimabericht 2021: mittlerer Wert und wahrscheinliche Spanne in m
  const szenarien: [name: string, temp: [number, number][], s2050: number, s2100: [number, number, number], s2150: [number, number, number]][] = [
    ['SSP1-2.6', [[2050, 1.7], [2090, 1.8], [2150, 1.8]], 0.19, [0.44, 0.32, 0.62], [0.68, 0.46, 0.99]], ['SSP2-4.5', [[2050, 2], [2090, 2.7], [2150, 3]], 0.2, [0.56, 0.44, 0.76], [0.92, 0.66, 1.33]],
    ['SSP3-7.0', [[2050, 2.1], [2090, 3.6], [2150, 5]], 0.22, [0.68, 0.55, 0.9], [1.19, 0.89, 1.65]], ['SSP5-8.5', [[2050, 2.4], [2090, 4.4], [2150, 6.3]], 0.23, [0.77, 0.63, 1.01], [1.32, 0.98, 1.88]]];
  it.each(szenarien)('trifft den Weltklimabericht für %s auf wenige Zentimeter', (_n, temp, s50, s100, s150) => { const v = rechneAnstieg(pfad(temp), 0.11), bei = (j: number) => v.find((z) => z.jahr === j)!; expect(Math.abs(bei(2050).summe - s50)).toBeLessThan(0.03); expect(Math.abs(bei(2100).summe - s100[0])).toBeLessThan(0.06); expect(Math.abs(bei(2150).summe - s150[0])).toBeLessThan(0.06); expect(bei(2100).summe).toBeGreaterThan(s100[1]); expect(bei(2100).summe).toBeLessThan(s100[2]); });
  it('ergibt die beobachtete Ausdehnung seit 1901, 63 mm, und liegt bei Gletschern in der Spanne', () => { const v = rechneAnstieg(pfad([]), 0.11), d = (a: number, b: number, k: 'ausdehnung' | 'gletscher') => (v.find((z) => z.jahr === b)![k] - v.find((z) => z.jahr === a)![k]) * 1000; expect(Math.abs(d(1901, 2018, 'ausdehnung') - 63.2)).toBeLessThan(3); expect(d(1971, 2018, 'ausdehnung')).toBeGreaterThan(34); expect(d(1901, 2018, 'gletscher')).toBeGreaterThan(41.8); expect(d(1901, 2018, 'gletscher')).toBeLessThan(92.6); });
  it('steigt nach dem Ende der Erwärmung weiter, aber langsamer', () => { const v = rechneMeeresspiegel({ ziel: 1.5, jahr: 2050, antarktis: 11, land: 0 }), bei = (j: number) => v.find((z) => z.jahr === j)!; for (let i = 1; i < v.length; i++) expect(v[i].summe).toBeGreaterThan(v[i - 1].summe); expect(bei(2150).ausdehnung - bei(2100).ausdehnung).toBeLessThan(bei(2100).ausdehnung - bei(2050).ausdehnung); expect(bei(2100).summe).toBeLessThan(rechneMeeresspiegel({ ziel: 4, jahr: 2100, antarktis: 11, land: 0 }).find((z) => z.jahr === 2100)!.summe * 0.75); });
  it('zählt alle Beiträge zusammen und rechnet das Land dagegen', () => { for (const land of [-10, 9]) for (const z of rechneMeeresspiegel({ ziel: 3, jahr: 2100, antarktis: 20, land })) { expect(z.ausdehnung + z.gletscher + z.groenland + z.antarktis + z.landwasser).toBeCloseTo(z.summe, 9); expect(z.vorOrt).toBeCloseTo(z.summe - (land * (z.jahr - START)) / 1000, 9); expect(z.gletscher).toBeLessThan(0.4); } expect(rechneMeeresspiegel({ ziel: 3, jahr: 2100, antarktis: 34, land: 0 }).find((z) => z.jahr === 2100)!.antarktis).toBeCloseTo(0.34, 6); });
});

describe('Bevölkerungswachstum', () => {
  it('trifft ohne Änderung die Projektion der Vereinten Nationen', () => { for (const id of AUSWAHL) { const d = volk(id), v = rechneVolk(annahmen(d), d), ab = (j: number) => Math.abs(v.find((z) => z.jahr === j)!.summe / d.werte.bev[j - 1950] - 1); expect(ab(2025), id).toBeLessThan(0.001); expect(ab(2050), `${id} 2050`).toBeLessThan(0.02); expect(ab(2100), `${id} 2100`).toBeLessThan(0.1); expect(Math.abs(anteilAlt(v[5].menschen) - anteilAlt(d.werte.pyramide[100])), `${id} Anteil 65+`).toBeLessThan(2); } });
  it('geht in der Bilanz auf: Geburten minus Sterbefälle plus Wanderung', () => { const d = volk('NGA'), v = rechneVolk({ ...annahmen(d), kinder: 3 }, d); for (let i = 1; i < v.length; i++) { const a = v[i - 1]; expect(Math.abs(a.summe + 5 * (a.geburten - a.sterbefaelle + a.saldo) - v[i].summe)).toBeLessThan(a.summe * 1e-9); } });
  it('die Sterbetafel ergibt die vorgegebene Lebenserwartung', () => { for (const e of [55, 65, 75, 85, 95]) { const s = ueberleben(e); let l = 5 * s[0], t = l; for (let g = 1; g < 20; g++) { l *= s[g]; t += l; } expect(Math.abs(t - e), `${e} Jahre`).toBeLessThan(1.6); for (const x of s) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(1); } } });
  it('hält ohne Wanderung mit rund 2,1 Kindern je Frau die Zahl der Geburten auf Dauer', () => { const d = volk('POL'), v = rechneVolk({ kinder: 2.08, leben: annahmen(d).leben, zuzug: 0 }, d), a = v.at(-3)!, b = v.at(-1)!; expect(Math.abs(b.geburten / a.geburten - 1)).toBeLessThan(0.06); });
  it('wächst Nigeria auch mit zwei Kindern je Frau über 2050 hinaus, Südkorea schrumpft trotzdem', () => { const lauf = (id: string) => { const d = volk(id); return rechneVolk({ ...annahmen(d), kinder: 2.1 }, d); }, n = lauf('NGA'), k = lauf('KOR'); expect(n.find((z) => z.jahr === 2075)!.summe).toBeGreaterThan(n.find((z) => z.jahr === 2050)!.summe * 1.1); expect(k.at(-1)!.summe).toBeLessThan(k[0].summe); });
});

describe('Rahmen der Simulationen', () => {
  it('zu jedem Modell gibt es einen Text und umgekehrt', () => { expect(simulationen.map((s) => s.id).sort()).toEqual([...MODELLE.keys()].sort()); });
  it('Vorgaben und Versuche liegen im Bereich der Regler', async () => {
    const laender = json<LaenderDaten>('laender.json').laender.map((l) => l.id); expect(AUSWAHL.filter((x) => !laender.includes(x))).toEqual([]);
    for (const s of simulationen) { const m = MODELLE.get(s.id)!; for (const v of s.versuche) for (const [k, x] of Object.entries(v.werte)) { const r = m.regler.find((y) => y.id === k)!; expect(r, `${s.id}: ${k}`).toBeTruthy(); expect(raste(r, x), `${s.id}: ${v.titel}`).toBeCloseTo(x, 6); if (v.wahl) expect(auswahl(s.id)).toContain(v.wahl); }
      for (const d of m.wahl ? auswahl(m.id).map((x) => startwert(m.id, x)) : [null]) { const w = m.standard(d); for (const r of m.regler) { expect(w[r.id], `${s.id} ${r.id} ${d?.name}`).toBeGreaterThanOrEqual(r.min); expect(w[r.id], `${s.id} ${r.id} ${d?.name}`).toBeLessThanOrEqual(r.max); } } }
  });
  it('rechnet an allen Rändern der Regler ohne ungültige Zahlen', () => { for (const m of MODELLE.values()) { for (const d of m.wahl ? (m.id === 'wasserkreislauf' ? auswahl(m.id) : ['NGA']).map((x) => startwert(m.id, x)) : [null]) { const n = m.regler.length; for (let k = 0; k < 2 ** n; k++) { const w = Object.fromEntries(m.regler.map((r, i) => [r.id, k & (1 << i) ? r.max : r.min])), v = m.rechne(w, d), text = JSON.stringify([m.messwerte(v, v.length - 1, w, d), m.messwerte(v, 0, w, d), m.beschreibung(v, 3, w, d), m.kurven(v, w, d)]); expect(text, `${m.id} ${JSON.stringify(w)}`).not.toMatch(/NaN|Infinity|undefined|null/); } } } });
  it('liest Werte aus der Adresse und verwirft Unsinn', () => { const r = MODELLE.get('gletscherschmelze')!.regler, s = { waerme: 2, neigung: 15, hub: 150 }; expect(liesWerte(r, new URLSearchParams('waerme=99&neigung=abc&hub=163'), s)).toEqual({ waerme: 5, neigung: 15, hub: 160 }); expect(liesWerte(r, new URLSearchParams('waerme='), s)).toEqual(s); });
});
