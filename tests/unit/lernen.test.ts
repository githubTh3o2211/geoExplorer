import { describe, expect, it } from 'vitest';
import { bereinige } from '../../src/app/store.ts';
import { MODULE, aufgabensaetze, gelaende, klimaorte, klimazonen, lehrplaene, lernpfade, simulationen } from '../../src/content/index.ts';
import { KENNZAHLEN } from '../../src/content/kennzahlen.ts';
import type { Land } from '../../src/content/laender.ts';
import type { Punkt } from '../../src/geo/geodaesie.ts';
import type { Ort } from '../../src/geo/suche.ts';
import { erdteile } from '../../src/lernen/Aufgabenfeld.tsx';
import { PAUSE, faellige, heute, liesZahl, naechste, reihe, textStimmt, verdreht, zufall, type Aufgabe, type Bildung, type Kartei } from '../../src/lernen/aufgaben.ts';
import { feldVon, feldaufgaben, zaehle, zielname } from '../../src/lernen/lehrplan.ts';
import { abstandZu, baueFormen, trifftForm } from '../../src/lernen/gelaende.ts';
import { OZEANE, ozeanBei } from '../../src/lernen/meere.ts';
import { QUIZ, RUNDE, ausKennung, baueRunde, gebietFuer, gebieteVon, quizVon, type Vorrat } from '../../src/lernen/quiz.ts';
import { klimaAus, json, raster16 } from './hilfe.ts';

const v: Vorrat = { laender: json<{ laender: Land[] }>('laender.json').laender, orte: json<Ort[]>('karten/orte.json'), klima: new Map(klimaorte.map((o) => [o.id, klimaAus(o.ort)!])), klimaorte, klimazonen, gelaende: baueFormen(gelaende, json('karten/gewaesser.json'), json('karten/landschaften.json')) };
const STUFEN: Bildung[] = [1, 2, 3, 4], laender = new Set(v.laender.map((l) => l.id));
/** Was für jede gestellte Aufgabe gelten muss */
function pruefe(a: Aufgabe) {
  expect(a.frage.length, a.id).toBeGreaterThan(5); expect(a.erklaerung.length, a.id).toBeGreaterThan(10); expect(`${a.frage} ${a.erklaerung}`, a.id).not.toMatch(/undefined|NaN|\bInfinity|\[object/);
  if (a.art === 'wahl') { expect(a.antworten.filter((x) => x.richtig), a.id).toHaveLength(1); expect(new Set(a.antworten.map((x) => x.text)).size, a.id).toBe(a.antworten.length); expect(a.antworten.length, a.id).toBeGreaterThanOrEqual(3); for (const x of a.antworten) if (!x.richtig) expect(x.warum, `${a.id} ${x.text}`).toBeTruthy(); }
  if (a.art === 'zuordnung') { expect(new Set(a.paare.map((p) => p[0])).size, a.id).toBe(a.paare.length); for (const p of a.paare) expect(a.auswahl, a.id).toContain(p[1]); expect(a.auswahl.length, a.id).toBeGreaterThan(1); }
  if (a.art === 'folge') { expect(new Set(a.richtig).size, a.id).toBe(a.richtig.length); expect([...a.gemischt].sort(), a.id).toEqual([...a.richtig].sort()); expect(a.gemischt, a.id).not.toEqual(a.richtig); }
  if (a.art === 'text') { expect(a.loesungen.length, a.id).toBeGreaterThan(0); for (const l of a.loesungen) expect(textStimmt(l, a.loesungen), a.id).toBe(true); }
  if (a.art === 'karte' && 'land' in a.ziel) expect(laender, a.id).toContain(a.ziel.land);
}

describe('Antworten lesen', () => {
  it.each([['12,5', 12.5], ['12.5', 12.5], ['1.234', 1234], ['1.234,5', 1234.5], ['−3', -3], ['50 000', 50000], ['0,67', 0.67], ['0.125', 0.125], ['431.000', 431000]])('liest %s als Zahl', (s, n) => expect(liesZahl(s)).toBe(n));
  it.each(['', 'zwölf', '1,2,3', '-', '3 km'])('weist „%s“ zurück', (s) => expect(liesZahl(s)).toBeNull());
  it('verzeiht kleine Tippfehler, aber keine andere Stadt', () => {
    for (const [e, l] of [['berlin', 'Berlin'], ['Kopenhagn', 'Kopenhagen'], ['Bogota', 'Bogotá'], ['sao tome', 'São Tomé'], ['Reykjavik', 'Reykjavík']]) expect(textStimmt(e, [l]), e).toBe(true);
    for (const [e, l] of [['', 'Rom'], ['Ram', 'Rom'], ['Bukarest', 'Budapest'], ['Oslo', 'Rom'], ['Paris', 'Prag']]) expect(textStimmt(e, [l]), e).toBe(false);
  });
});
describe('Karteikasten', () => {
  it('rückt bei richtigen Antworten vor und beginnt nach einem Fehler von vorn', () => {
    let k: Kartei = naechste(undefined, true, 100); expect(k).toEqual([1, 101, 1, 0]);
    for (let f = 2; f <= 5; f++) { const tag = k[1]; k = naechste(k, true, tag); expect(k.slice(0, 2)).toEqual([f, tag + PAUSE[f]]); }
    k = naechste(k, true, k[1]); expect(k[0]).toBe(5); expect(naechste(k, false, 500)).toEqual([0, 500, 6, 1]);
  });
  it('lässt sich an einem Tag nicht durch Wiederholen hochtreiben', () => { const k = naechste(undefined, true, 100); expect(naechste(k, true, 100)).toEqual([1, 101, 2, 0]); expect(naechste([0, 100, 0, 1], true, 100)[0]).toBe(1); });
  it('nennt Fälliges und stellt es nach vorn', () => {
    const k: Record<string, Kartei> = { a: [2, 90, 2, 0], b: [0, 100, 0, 1], c: [1, 101, 1, 0] }; expect(faellige(k, 100)).toEqual(['b', 'a']); expect(reihe(['c', 'a', 'b', 'neu'], k, 100, zufall(1)).at(-1)).toBe('c');
  });
  it('zählt Tage nach der Uhr des Rechners', () => { const mittag = new Date(2026, 11, 28, 12); expect(heute(new Date(2026, 11, 28, 0, 5))).toBe(heute(mittag)); expect(heute(new Date(2026, 11, 29, 0, 5))).toBe(heute(mittag) + 1); });
  it('übersteht Speichern und verwirft Unsinn', () => {
    const x = bereinige({ bildung: 3, kartei: { 'laender.FRA': [1, 20000, 1, 0], kaputt: [9, 1, 1, 1], halb: [1.5, 1, 1, 1], text: 'x' }, runden: { 'laender:welt:2': { best: 7, von: 10, mal: 1 }, x: null }, erledigt: ['a/1', 5] });
    expect(x.bildung).toBe(3); expect(Object.keys(x.kartei)).toEqual(['laender.FRA']); expect(Object.keys(x.runden)).toEqual(['laender:welt:2']); expect(x.erledigt).toEqual(['a/1']); expect(bereinige({ bildung: 7, kartei: [], runden: 'x' })).toMatchObject({ bildung: 2, kartei: {}, runden: {} });
  });
  it('mischt nie zufällig in die richtige Reihenfolge', () => { for (let i = 0; i < 200; i++) expect(verdreht(['a', 'b', 'c'], zufall(i))).not.toEqual(['a', 'b', 'c']); });
});
describe('Quiz aus den Daten', () => {
  for (const q of QUIZ) it(`${q.id}: jede Frage ist lösbar und eindeutig, in jeder Stufe und jedem Gebiet`, () => {
    for (const s of STUFEN) for (const b of gebieteVon(q)) {
      const keys = q.schluessel(v, b, s); expect(keys.length, `${b} ${s}`).toBeGreaterThanOrEqual(5); expect(new Set(keys).size, `${b} ${s}`).toBe(keys.length); let fehlt = 0;
      for (const [i, k] of keys.entries()) { const a = q.baue(v, k, s, zufall(i + s), b); if (!a) { fehlt++; continue; } expect(a.id).toBe(`${q.id}.${k}`); pruefe(a); }
      // Beim Ordnen liegen manche Werte zu dicht beieinander. Dann muss es genug andere Fragen geben.
      if (q.id === 'vergleich') expect(keys.length - fehlt, `${b} ${s}`).toBeGreaterThanOrEqual(RUNDE); else expect(fehlt, `${b} ${s}: ${fehlt} von ${keys.length} ohne Aufgabe`).toBe(0);
    }
  });
  it('Nachbarn: keine falsche Antwort grenzt doch an', () => { const q = quizVon('nachbarn')!; for (const k of q.schluessel(v, 'welt', 4)) { const a = q.baue(v, k, 4, zufall(3), 'welt'), l = v.laender.find((x) => x.id === k)!, n = new Set(l.nachbarn.map(([id]) => v.laender.find((x) => x.id === id)?.name)); if (a?.art !== 'wahl') throw new Error(k); for (const x of a.antworten) expect(n.has(x.text), `${k} ${x.text}`).toBe(!!x.richtig); } });
  it('Vergleich: benachbarte Werte liegen klar auseinander', () => { const q = quizVon('vergleich')!; for (const k of q.schluessel(v, 'welt', 4).slice(0, 400)) { const a = q.baue(v, k, 4, zufall(5), 'welt'); if (a?.art !== 'folge') continue; const w = a.richtig.map((n) => v.laender.find((l) => l.name === n)!.werte[k.split('-')[0] as 'bev']![1]); for (let i = 1; i < w.length; i++) expect(w[i - 1], k).toBeGreaterThan(w[i]); } });
  it('Klimadiagramme: die Erklärung nennt die richtige Halbkugel', () => { const q = quizVon('klimadiagramme')!; for (const o of klimaorte) { const a = q.baue(v, o.id, 2, zufall(1), 'welt')!, m = a.erklaerung.match(/auf der (Süd|Nord)halbkugel/); if (m) expect(m[1], o.name).toBe(o.ort[1] < 0 ? 'Süd' : 'Nord'); else expect(Math.abs(o.ort[1]), o.name).toBeLessThan(24); } });
  it('Flüsse und Gebirge liegen dort, wo sie hingehören', () => {
    const f = (id: string) => v.gelaende.find((x) => x.id === id)!; for (const x of v.gelaende) expect(x.flaeche || x.linien.length, x.id).toBeTruthy();
    for (const [id, name, ort, km] of [['rhein', 'Köln', [6.96, 50.94], 8], ['rhein', 'Basel', [7.59, 47.56], 8], ['elbe', 'Dresden', [13.74, 51.05], 8], ['elbe', 'Hamburg', [9.99, 53.54], 12], ['donau', 'Passau', [13.46, 48.57], 8], ['donau', 'Budapest', [19.05, 47.5], 12], ['main', 'Würzburg', [9.93, 49.79], 8], ['weser', 'Bremen', [8.8, 53.08], 8], ['mosel', 'Trier', [6.64, 49.76], 8], ['neckar', 'Stuttgart', [9.22, 48.8], 10], ['saar', 'Saarbrücken', [7, 49.23], 8], ['isar', 'München', [11.58, 48.13], 8], ['inn', 'Innsbruck', [11.4, 47.27], 8], ['saale', 'Halle', [11.95, 51.48], 8], ['ruhr', 'Essen', [7.05, 51.4], 8], ['spree', 'Berlin', [13.4, 52.52], 8], ['ems', 'Rheine', [7.44, 52.28], 8], ['oder', 'Frankfurt (Oder)', [14.55, 52.34], 8], ['lippe', 'Hamm', [7.82, 51.68], 8], ['neisse', 'Görlitz', [15, 51.15], 8], ['weichsel', 'Warschau', [21.03, 52.24], 12], ['loire', 'Orléans', [1.9, 47.9], 12], ['seine', 'Paris', [2.35, 48.86], 12], ['rhone', 'Lyon', [4.84, 45.75], 12], ['garonne', 'Toulouse', [1.44, 43.6], 12], ['po', 'Turin', [7.7, 45.06], 12], ['tiber', 'Rom', [12.47, 41.9], 12], ['ebro', 'Saragossa', [-0.88, 41.66], 12], ['tajo', 'Toledo', [-4.02, 39.86], 12], ['guadalquivir', 'Sevilla', [-6, 37.39], 12], ['themse', 'London', [-0.12, 51.5], 12], ['wolga', 'Wolgograd', [44.5, 48.7], 15], ['don', 'Rostow', [39.7, 47.2], 15], ['dnepr', 'Kiew', [30.55, 50.45], 15], ['dueina', 'Riga', [24.1, 56.95], 15], ['nil', 'Kairo', [31.23, 30.05], 15], ['kongo', 'Kisangani', [25.2, 0.52], 20], ['niger', 'Timbuktu', [-3, 16.7], 25], ['sambesi', 'Victoriafälle', [25.86, -17.92], 20], ['amazonas', 'Santarém', [-54.7, -2.4], 25], ['parana', 'Rosario', [-60.63, -32.95], 20], ['orinoco', 'Ciudad Bolívar', [-63.55, 8.15], 20], ['mississippi', 'New Orleans', [-90.06, 29.95], 20], ['missouri', 'Omaha', [-95.92, 41.26], 20], ['colorado', 'Grand Canyon', [-112.1, 36.1], 20], ['rio-grande', 'El Paso', [-106.5, 31.75], 20], ['yukon', 'Dawson', [-139.43, 64.06], 25], ['jangtse', 'Wuhan', [114.3, 30.58], 20], ['gelber-fluss', 'Lanzhou', [103.8, 36.07], 20], ['mekong', 'Vientiane', [102.6, 17.95], 20], ['ganges', 'Varanasi', [83.01, 25.3], 20], ['indus', 'Sukkur', [68.87, 27.7], 20], ['euphrat', 'Raqqa', [39.02, 35.94], 20], ['ob', 'Nowosibirsk', [82.9, 55], 20], ['jenissei', 'Turuchansk', [87.97, 65.8], 25], ['lena', 'Jakutsk', [129.75, 62.03], 30], ['amur', 'Chabarowsk', [135.05, 48.48], 25], ['murray', 'Mildura', [142.15, -34.18], 20]] as const) expect(abstandZu(f(id), [...ort]), `${name} an ${id}`).toBeLessThan(km);
    // Höchste Berge liegen im Gebirge, Städte im Tiefland nicht.
    for (const [id, ort] of [['alpen', [6.86, 45.83]], ['harz', [10.62, 51.8]], ['erzgebirge', [12.95, 50.4]], ['schwarzwald', [8, 47.87]], ['schwaebische-alb', [8.75, 48.15]], ['bayerischer-wald', [13.14, 49.11]], ['fichtelgebirge', [11.85, 50.05]], ['thueringer-wald', [10.75, 50.66]], ['rhoen', [9.94, 50.5]], ['vogelsberg', [9.24, 50.52]], ['spessart', [9.42, 49.9]], ['odenwald', [9.04, 49.47]], ['taunus', [8.46, 50.23]], ['hunsrueck', [7.09, 49.73]], ['eifel', [7.01, 50.39]], ['westerwald', [8.09, 50.66]], ['rothaargebirge', [8.56, 51.28]], ['teutoburger-wald', [8.84, 51.91]], ['pyrenaeen', [0.66, 42.63]], ['skanden', [8.31, 61.64]], ['kaukasus', [42.44, 43.35]], ['sierra-nevada', [-3.31, 37.05]], ['sudeten', [15.74, 50.74]], ['himalaya', [86.93, 27.99]], ['anden', [-70.01, -32.65]], ['rocky-mountains', [-106.45, 39.12]], ['atlas', [-7.92, 31.06]], ['hindukusch', [71.84, 36.26]], ['neuseelaendische-alpen', [170.14, -43.6]]] as const) expect(abstandZu(f(id), [...ort]), id).toBeLessThan(['alpen', 'pyrenaeen', 'skanden', 'kaukasus', 'himalaya', 'anden', 'rocky-mountains', 'atlas', 'hindukusch', 'neuseelaendische-alpen'].includes(id) ? 30 : 8);
    for (const ort of [[13.4, 52.5], [10, 53.55], [12.37, 51.34]] as Punkt[]) for (const x of v.gelaende) if (x.art === 'gebirge') expect(abstandZu(x, ort), x.id).toBeGreaterThan(20);
  });
  it('Mittelgebirge ragen wenigstens auf einer Seite über ihre Umgebung', () => {
    const r = raster16('relief/hoehe.dat'), h = ([lon, lat]: Punkt) => r.werte[Math.floor(((90 - lat) / 180) * r.hoehe) * r.breite + Math.floor(((lon + 180) / 360) * r.breite)];
    for (const g of gelaende) if (g.achse) { const f = v.gelaende.find((x) => x.id === g.id)!, innen: number[] = [], rand: number[] = []; for (let lon = 5.5; lon < 15; lon += 0.05) for (let lat = 47; lat < 53; lat += 0.05) { const d = abstandZu(f, [lon, lat]); if (d === 0) innen.push(h([lon, lat])); else if (d > 10 && d < 30) rand.push(h([lon, lat])); } const m = (l: number[]) => l.reduce((a, b) => a + b) / l.length; rand.sort((a, b) => a - b); expect(m(innen), g.name).toBeGreaterThan(rand[Math.floor(rand.length / 4)] + 50); }
  });
  it('Flussklick: der nähere Fluss zählt, knapp daneben gilt noch', () => {
    const f = (id: string) => v.gelaende.find((x) => x.id === id)!, de = v.gelaende.filter((x) => x.gebiete.includes('deutschland')); expect(trifftForm(f('ruhr'), de, [7.05, 51.42], 30).richtig).toBe(true); const daneben = trifftForm(f('ruhr'), de, [7.6, 51.66], 30); expect(daneben.richtig).toBe(false); expect(daneben.naechste.id).toBe('lippe');
    expect(trifftForm(f('rhein'), de, [6.7, 50.94], 30).richtig).toBe(true); expect(trifftForm(f('rhein'), de, [10, 50.94], 30).richtig).toBe(false); expect(trifftForm(f('harz'), de, [10.6, 51.75], 30)).toMatchObject({ richtig: true, km: 0 });
  });
  it('Gebiete: Deutschland nur, wo es genug Fragen gibt', () => { expect(gebietFuer(quizVon('gelaende'), 'deutschland')).toBe('deutschland'); expect(gebietFuer(quizVon('staedte'), 'deutschland')).toBe('deutschland'); expect(gebietFuer(quizVon('laender'), 'deutschland')).toBe('europa'); expect(gebietFuer(quizVon('koordinaten'), 'deutschland')).toBe('welt'); expect(gebietFuer(quizVon('gelaende'), 'asien')).toBe('welt'); });
  it('Kontinente und Ozeane stimmen an bekannten Stellen', () => {
    for (const [k, o] of Object.entries(OZEANE)) expect(ozeanBei(o.ort), k).toBe(k);
    for (const [name, ort, o] of [['Nordsee', [3, 56], 'atlantik'], ['Karibik', [-75, 15], 'atlantik'], ['Golf von Mexiko', [-90, 25], 'atlantik'], ['vor Peru', [-80, -12], 'pazifik'], ['vor Panama', [-79.5, 7.5], 'pazifik'], ['vor Kalifornien', [-125, 35], 'pazifik'], ['Mittelmeer', [30, 34], 'atlantik'], ['Rotes Meer', [38, 20], 'indik'], ['Persischer Golf', [51, 27], 'indik'], ['Golf von Bengalen', [88, 15], 'indik'], ['Südchinesisches Meer', [114, 14], 'pazifik'], ['vor Perth', [112, -32], 'indik'], ['Tasmansee', [160, -38], 'pazifik'], ['Beringstraße', [-172, 63], 'pazifik'], ['Grönlandsee', [-5, 75], 'arktis'], ['Weddellmeer', [-40, -70], 'suedmeer']] as const) expect(ozeanBei([...ort]), name).toBe(o);
    const l = (id: string) => v.laender.find((x) => x.id === id)!; expect(erdteile(l('RUS'), [37, 55])).toEqual(['europa']); expect(erdteile(l('RUS'), [100, 60])).toEqual(['asien']); expect(erdteile(l('TUR'), [35, 39])).toContain('asien'); expect(erdteile(l('DEU'), [10, 51])).toEqual(['europa']);
  });
  it('stellt volle Runden zusammen, ohne Doppelte und zuerst Neues', () => {
    for (const s of STUFEN) for (const id of [...QUIZ.map((q) => q.id), 'alle']) { const a = baueRunde(id, v, aufgabensaetze, MODULE, { bereich: 'welt', stufe: s, kartei: {}, tag: 100 }, zufall(7)); expect(a, `${id} ${s}`).toHaveLength(RUNDE); expect(new Set(a.map((x) => x.id)).size, id).toBe(RUNDE); a.forEach(pruefe); }
    const kartei: Record<string, Kartei> = Object.fromEntries(quizVon('kontinente')!.schluessel(v, 'welt', 1).slice(0, 2).map((k) => [`kontinente.${k}`, [1, 101, 1, 0]])), a = baueRunde('kontinente', v, aufgabensaetze, MODULE, { bereich: 'welt', stufe: 1, kartei, tag: 100 }, zufall(2)); expect(a.slice(0, 8).filter((x) => kartei[x.id])).toEqual([]);
    const w = baueRunde('wiederholen', v, aufgabensaetze, MODULE, { bereich: 'welt', stufe: 2, kartei: { 'laender.FRA': [0, 100, 0, 1], 'klima.regenschatten': [1, 100, 1, 0], 'klima.gibtsnicht': [0, 90, 0, 1], 'weg.x': [0, 90, 0, 1], 'laender.DEU': [1, 101, 1, 0] }, tag: 100 }, zufall(1)); expect(w.map((x) => x.id)).toEqual(['laender.FRA', 'klima.regenschatten']);
  });
});
describe('Geschriebene Aufgaben', () => {
  it('jeder Satz hat Aufgaben für alle Stufen, gültige Themen und Belege', () => {
    for (const s of aufgabensaetze) {
      for (const n of STUFEN) expect(s.aufgaben.filter((a) => a.stufe === n).length, `${s.id} Stufe ${n}`).toBeGreaterThanOrEqual(2); const m = MODULE.find((x) => x.pfad === s.modul); if (s.modul) expect(m, s.id).toBeTruthy(); else expect(s.quellen?.length, s.id).toBeGreaterThan(0);
      for (const a of s.aufgaben) { if (a.thema) expect(m?.themen.map((t) => t.id), `${s.id} ${a.id}`).toContain(a.thema); else expect(s.quellen, `${s.id} ${a.id} braucht einen Beleg`).toBeTruthy(); const x = ausKennung(`${s.id}.${a.id}`, v, aufgabensaetze, MODULE, a.stufe, zufall(1)); expect(x).toBeTruthy(); pruefe(x!); if (a.thema) expect(x!.mehr?.pfad).toBe(`${s.modul}#${a.thema}`); }
    }
    expect(new Set([...aufgabensaetze.map((s) => s.id), ...QUIZ.map((q) => q.id)]).size).toBe(aufgabensaetze.length + QUIZ.length); for (const m of MODULE) expect(aufgabensaetze.some((s) => s.modul === m.pfad), m.pfad).toBe(true);
  });
  it('stellt in der Grundschule keine Aufgaben der Oberstufe', () => { for (const s of aufgabensaetze) for (const a of baueRunde(s.id, v, aufgabensaetze, MODULE, { bereich: 'welt', stufe: 1, kartei: {}, tag: 1 }, zufall(1))) expect(a.stufe, a.id).toBeLessThanOrEqual(2); });
  it('verrät die richtige Antwort nicht durch ihre Länge', () => { const w = aufgabensaetze.flatMap((s) => s.aufgaben).filter((a) => a.art === 'wahl'), laengste = w.filter((a) => { const r = a.antworten.find((x) => x.richtig)!.text.length; return a.antworten.every((x) => x.richtig || x.text.length < r); }); expect(laengste.length / w.length).toBeLessThan(0.45); });
  // Die Rechenaufgaben noch einmal unabhängig gerechnet
  it.each([['klima.jahresamplitude', 18 - -20], ['deutschland.massengut-anteil', (32.4 / 114.6) * 100], ['bevoelkerung.china-stadt', (68 - 19) / 4.5], ['wirtschaft.oda-luecke', (29.1 / 0.56) * 0.7], ['wirtschaft.usa-china-kopf', 19500 / 1.407], ['wirtschaft.rumaenien-kaufkraft', (32353 / 41566) * 100], ['kartenkunde.massstab', (4 * 50000) / 1e5], ['kartenkunde.wanderkarte-messen', (6 * 25000) / 100], ['kartenkunde.ueberhoehung', 1000 / 100], ['geologie.landhebung', 630 / 9], ['klima.sonne-flach', 1000 * Math.sin(Math.PI / 6)], ['geologie.pinatubo-menge', (5 / 2570) * 1000], ['geologie.ozean-schliesst-sich', 3000 / ((8 - 3) * 10)], ['ozeane.relativer-anstieg', ((4 + 11) * 20) / 10], ['wasser.wasserbilanz-rechnen', ((790 - 490) / 790) * 100], ['geologie.niagara-tempo', (11 * 1e5) / 12000], ['wirtschaft.tot-index', (120 / 150) * 100], ['wirtschaft.oeko-flaeche', (1 / (1 - 0.31) - 1) * 100], ['wirtschaft.reichweite-rechnen', 120 / 4], ['wirtschaft.bali-sickerrate', 2e6 * (1 - 0.51)], ['bevoelkerung.primacy-lima', 10.6 / 1], ['wirtschaft.dreieck-rest', 100 - 12 - 25], ['wirtschaft.region-verhaeltnis', 268 / 42], ['wirtschaft.drei-erden', 4.7 / 1.55], ['leben.palmoel-flaeche', 3.4 / 0.68], ['wasser.salz-im-feld', 1000 * 0.5], ['wasser.virtuell-anteil', 7200 * 0.86], ['kartenkunde.ortszeit', 45 / (360 / 24)], ['kartenkunde.breitengrade', (40000 / 360) * 10], ['kartenkunde.laengengrad-60', 111.3 * Math.cos(Math.PI / 3)], ['kartenkunde.ndvi', 0.4 / 0.6], ['geologie.plattentempo', 45e6 / 5e6], ['geologie.boden-nachwachsen', 4 / (1000 / 12500)], ['erdgeschichte.zerfall-rechnen', 4.5 * Math.log2(4 / 3)], ['klima.sonnenhoehe', 90 - (49 - 23.5)], ['klima.berggipfel', 20 - 6.5 * 2], ['klima.wasserdampf', (1.07 ** 3 - 1) * 100], ['klima.treibhaus-differenz', 15 + 18], ['ozeane.tsunami-tempo', Math.sqrt(9.81 * 4000) * 3.6], ['ozeane.ph-wert', (10 ** 0.1 - 1) * 100], ['wasser.abfluss-messen', 80 * 2.5 * 1.5], ['wasser.wasserbilanz', (0.3 * 1e10) / (365.25 * 86400)], ['wasser.hochwasser-30-jahre', (1 - 0.99 ** 30) * 100], ['leben.art-flaeche', (1 / 16) ** 0.25 * 100], ['bevoelkerung.dichte', 8e6 / 4e4], ['bevoelkerung.binnenvertriebene', (68.7 / 117.8) * 100], ['bevoelkerung.verdopplung', Math.log(2) / Math.log(1.02)], ['wirtschaft.bip-je-kopf', 600e9 / 12e6], ['wirtschaft.primaerenergie', 100 / 0.4], ['wirtschaft.konzentration', 70 ** 2 + 20 ** 2 + 10 ** 2], ['politik.seemeilen', 200 * 1.852], ['politik.inselzone', Math.PI * 370 ** 2]])('%s stimmt', (id, soll) => {
    const [s, k] = id.split('.'), a = aufgabensaetze.find((x) => x.id === s)!.aufgaben.find((x) => x.id === k)!; if (a.art !== 'zahl') throw new Error(id); expect(Math.abs(a.loesung - soll)).toBeLessThanOrEqual(Math.max(a.toleranz * 0.5, 0.001));
  });
  it('Lernpfade führen zu Seiten, Themen und Quiz, die es gibt', () => {
    const seiten = new Set(['/globus', '/karte', '/laender', '/kontinente', '/themen', '/vergleich', '/quellen', '/lernen', ...MODULE.map((m) => m.pfad)]);
    for (const p of lernpfade) for (const { pfad } of p.schritte) { const [weg, anker] = pfad.split('?')[0].split('#'), [, art, id] = weg.split('/'); if (art === 'quiz') expect(quizVon(id) ?? aufgabensaetze.find((s) => s.id === id), pfad).toBeTruthy(); else if (art === 'land') expect(laender, pfad).toContain(id); else expect(seiten, pfad).toContain(weg); if (anker) expect(MODULE.find((m) => m.pfad === weg)?.themen.map((t) => t.id), pfad).toContain(anker); const b = pfad.match(/bereich=(\w+)/)?.[1]; if (b) expect(gebieteVon(quizVon(id)), pfad).toContain(b); }
    for (const n of STUFEN) expect(lernpfade.filter((p) => p.stufe === n).length).toBeGreaterThan(0);
  });
});
describe('Lehrplan', () => {
  const namen = { module: MODULE, simulationen, quiz: [...QUIZ, ...aufgabensaetze] }, felder = lehrplaene.flatMap((p) => p.felder);
  it('verweist nur auf Ziele, die es gibt, und nennt jedes beim Namen', () => {
    expect(new Set(felder.map((f) => f.id)).size).toBe(felder.length);
    const seiten = new Set(['/karte', '/vergleich', '/globus', '/kontinente', '/laender', ...MODULE.map((m) => m.pfad)]);
    for (const f of felder) for (const i of f.inhalte) for (const x of i.pfade ?? []) {
      if (typeof x === 'string') { expect(zielname(x, namen), `${f.id}: ${x}`).toBeTruthy(); const [, art, id] = x.split('?')[0].split('/'); if (art === 'quiz') expect(quizVon(id) ?? aufgabensaetze.find((s) => s.id === id), x).toBeTruthy(); continue; }
      const u = new URL(x.pfad, 'http://x'), [, art, id] = u.pathname.split('/'); if (art === 'land') expect(laender, x.pfad).toContain(id); else expect(seiten, x.pfad).toContain(u.pathname);
      if (u.pathname === '/karte') expect(Object.keys(KENNZAHLEN), x.pfad).toContain(u.searchParams.get('wert')); for (const l of u.searchParams.get('laender')?.split(',') ?? []) expect(laender).toContain(l);
    }
  });
  it('stellt Runden nur aus Aufgaben des Themenfelds, die gewählte Stufe zuerst', () => {
    const f = feldVon(lehrplaene, 'lehrplan-ep-klima')!, nur = feldaufgaben(f, aufgabensaetze); expect(nur.size).toBeGreaterThan(3); const runde = baueRunde('lehrplan-ep-klima', v, aufgabensaetze, MODULE, { bereich: 'welt', stufe: 3, nur, kartei: {}, tag: 1 }, zufall(1));
    expect(runde.length).toBe(Math.min(10, nur.size)); for (const a of runde) expect(nur).toContain(a.id); expect(runde[0].stufe).toBe(3); expect(feldVon(lehrplaene, 'lehrplan-gibtesnicht')).toBeUndefined(); expect(feldVon(lehrplaene, 'klima')).toBeUndefined();
  });
  it('zählt den Stand richtig', () => { for (const p of lehrplaene) { const alle = p.felder.flatMap((f) => f.inhalte), z = zaehle(alle); expect(z.da + z.teils + z.fehlt).toBe(alle.length); expect(z.da).toBeGreaterThan(0); } });
});
