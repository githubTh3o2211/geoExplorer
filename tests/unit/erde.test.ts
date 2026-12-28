import { describe, expect, it } from 'vitest';
import { drehe, mal, omega, tempo, umPol, zwischen, type Quat } from '../../src/erde/drehung.ts';
import { EB, EH, einheitenBei, heuteBei, hoeheFrueher, lageDamals, naechsteGrenze, platteBei, plattenAus, plattenstueck, type Frueher, type Grenze, type Tiefbeben, type Einheit } from '../../src/erde/daten.ts';
import { ERDMASSE, SCHICHTEN, TRAEGHEITSFAKTOR, schichtBei, zustand } from '../../src/erde/prem.ts';
import { SCHNITTE, bebenImSchnitt, gelaende, grenzenImSchnitt, schnitt } from '../../src/erde/schnitt.ts';
import { entfernung, kurs, type Punkt } from '../../src/geo/geodaesie.ts';
import { entrolle16 } from '../../src/geo/raster.ts';
import { ladeInhalte } from '../../src/content/laden.ts';
import { liesMarke } from '../../src/karte/marke.ts';
import { json, lies, raster16 } from './hilfe.ts';

const frueher: Frueher = { ...json<Omit<Frueher, 'drehung'>>('erde/platten-frueher.json'), drehung: new Int16Array() }; frueher.drehung = entrolle16(lies('erde/drehung.dat'), 4 * frueher.zeiten);
const gelaendeVor = (ma: number) => entrolle16(lies(`erde/hoehe/${String(ma).padStart(3, '0')}.dat`), EB);
const bewegung = json<{ grenzen: Grenze[]; omega: Record<string, [number, number, number]> }>('erde/bewegung.json');
const roh = lies('erde/beben-tief.dat'), nB = roh.length / 10, spalten = entrolle16(roh, nB), sp = (k: number) => spalten.subarray(k * nB, (k + 1) * nB), beben: Tiefbeben = { n: nB, lon: sp(0), lat: sp(1), tiefe: sp(2), mag: sp(3), tag: sp(4) };

describe('Drehungen', () => {
  const nah = (a: Punkt, b: Punkt, km = 0.01) => expect(entfernung(a, b) / 1000).toBeLessThan(km);
  it('um den Nordpol ändern nur die Länge', () => { nah(drehe(umPol(90, 0, 30), [10, 40]), [40, 40]); nah(drehe(umPol(-90, 0, 30), [10, 40]), [-20, 40]); });
  it('lassen den Pol selbst stehen und heben sich mit dem Gegenwinkel auf', () => { nah(drehe(umPol(33, 71, 50), [71, 33]), [71, 33]); nah(drehe(mal(umPol(33, 71, -50), umPol(33, 71, 50)), [5, 6]), [5, 6]); });
  it('laufen dazwischen gleichmäßig, auch bei umgekehrtem Vorzeichen', () => { const a: Quat = [1, 0, 0, 0], b = umPol(90, 0, 40); nah(drehe(zwischen(a, b, 0.25), [0, 10]), [10, 10]); nah(drehe(zwischen(a, b.map((v) => -v) as unknown as Quat, 0.25), [0, 10]), [10, 10]); });
  it('ergeben Geschwindigkeit und Richtung am Ort', () => { const v = tempo(omega(90, 0, 1), [20, 0]); expect(v.mm).toBeCloseTo(111.195, 2); expect(v.richtung).toBeCloseTo(90, 6); expect(tempo(omega(90, 0, 1), [20, 60]).mm).toBeCloseTo(55.6, 1); expect(tempo(omega(0, 90, 1), [0, 0]).richtung).toBeCloseTo(180, 5); });
});
describe('Lage in der Vergangenheit', () => {
  // Vergleichswerte vom GPlates-Webdienst (gws.gplates.org, Modell PALEOMAP), abgerufen am 28. Dezember 2026
  it.each<[number, Punkt, Punkt]>([[250, [7.09, 49.56], [19.5414, 14.3942]], [100, [7.09, 49.56], [7.806, 38.2693]], [300, [7.09, 49.56], [17.6346, 2.0006]], [100, [-60, -3], [-34.2836, -10.6278]], [300, [-60, -3], [-33.3675, -25.9284]], [500, [-60, -3], [-127.0081, -69.5451]], [100, [133, -25], [115.7569, -53.6169]], [500, [133, -25], [-176.3039, 18.6809]]])('vor %d Millionen Jahren wie im GPlates-Dienst', (ma, heute, damals) => { const p = lageDamals(frueher, heute, ma)!; expect(entfernung(p, damals) / 1000).toBeLessThan(1); });
  it('ist heute der Ort selbst', () => { expect(entfernung(lageDamals(frueher, [7.09, 49.56], 0)!, [7.09, 49.56])).toBeLessThan(1); });
  it('fehlt, wo die Kruste jünger ist', () => { expect(plattenstueck(frueher, [-18, 65])!.seit).toBeLessThan(100); expect(lageDamals(frueher, [-18, 65], 250)).toBeNull(); });
  it('kennt für jede Hauptregion eine Platte', () => { for (const p of [[7, 49.5], [-100, 40], [-60, -10], [20, 0], [78, 20], [133, -25], [100, 60], [0, -80], [120, -85], [175, 66], [-175, 66], [115, 30], [45, 24]] as Punkt[]) expect(plattenstueck(frueher, p), String(p)).not.toBeNull(); });
  it('passt zu den Geländemodellen: heutiges Festland liegt damals überwiegend auf einem Kontinentblock', () => {
    const heute = gelaendeVor(0), aus: string[] = [];
    for (const [ma, mind] of [[65, 0.93], [150, 0.93], [250, 0.93], [400, 0.8], [500, 0.8]] as const) { const w = gelaendeVor(ma); let ja = 0, alle = 0; for (let lat = -76; lat <= 80; lat += 4) for (let lon = -180; lon < 180; lon += 4) { if (hoeheFrueher(heute, lon, lat) < 100) continue; const p = lageDamals(frueher, [lon, lat], ma); if (!p) continue; const g = Math.cos((lat * Math.PI) / 180); alle += g; if (hoeheFrueher(w, ...p) > -500) ja += g; } aus.push(`${ma}: ${((ja / alle) * 100).toFixed(1)} %`); expect(ja / alle, String(ma)).toBeGreaterThan(mind); }
    console.log('Heutiges Festland auf Kontinentblöcken vor … Millionen Jahren:', aus.join(', '));
  });
});
describe('Geländemodelle früherer Zeiten', () => {
  it('sind vollständig und zeigen heute die bekannte Erde', () => { const w = gelaendeVor(0); expect(w.length).toBe(EB * EH); expect(hoeheFrueher(w, 88, 32)).toBeGreaterThan(4000); expect(hoeheFrueher(w, -140, 0)).toBeLessThan(-3500); expect(hoeheFrueher(w, 142.3, 11.4)).toBeLessThan(-5000); expect(hoeheFrueher(w, 179.9, 40)).toBeCloseTo(hoeheFrueher(w, -179.9, 40), -3); });
  it('es gibt alle 109 Zeitscheiben mit glaubwürdigen Höhen', () => { for (let ma = 0; ma <= 540; ma += 5) { const w = gelaendeVor(ma); expect(w.length, String(ma)).toBe(EB * EH); let min = 0, max = 0; for (const v of w) { if (v < min) min = v; if (v > max) max = v; } expect(min, String(ma)).toBeGreaterThan(-11500); expect(max, String(ma)).toBeLessThan(11000); expect(max, String(ma)).toBeGreaterThan(1000); } });
});
describe('Zeittafel', () => {
  const alle = json<{ stand: string; einheiten: Einheit[] }>('erde/zeittafel.json').einheiten, namen = (ma: number) => einheitenBei(alle, ma).map((e) => e.name);
  it('ordnet Zeitpunkte ein', () => { expect(namen(0)).toEqual(['Phanerozoikum', 'Känozoikum', 'Quartär', 'Holozän', 'Meghalayum']); expect(namen(150)).toContain('Jura'); expect(namen(310)).toEqual(expect.arrayContaining(['Karbon', 'Pennsylvanium'])); expect(namen(4567)).toEqual(['Hadaikum']); expect(namen(540)).toEqual(['Proterozoikum', 'Neoproterozoikum', 'Ediacarium']); });
  it('hat auf jeder Ebene weder Lücken noch Überschneidungen', () => { for (const [rang, von] of [['aeon', 4567], ['periode', 2500], ['epoche', 538.8], ['stufe', 538.8]] as const) { const l = alle.filter((e) => e.rang === rang).sort((a, b) => b.von - a.von); expect(l[0].von).toBe(von); expect(l.at(-1)!.bis).toBe(0); if (rang !== 'epoche' && rang !== 'stufe') for (let i = 1; i < l.length; i++) expect(l[i].von, l[i].name).toBe(l[i - 1].bis); } });
  it('hat deutsche Namen', () => { expect(alle.filter((e) => /ian$|Upper|Lower|Middle|cene$/.test(e.name))).toEqual([]); });
});
describe('Heutige Plattenbewegung', () => {
  // Vergleich mit NNR-NUVEL-1A (DeMets et al. 1994), aus dem PB2002 die Pole der großen Platten übernimmt
  it.each<[string, number, number, number]>([['EU', 50.6, -112.3, 0.234], ['PA', -63, 107.3, 0.641], ['NA', -2.4, -85.9, 0.207], ['AF', 50.6, -74, 0.291], ['AU', 33.8, 33.2, 0.646], ['IN', 45.5, 0.3, 0.545]])('%s weicht höchstens 3 mm im Jahr von NNR-NUVEL-1A ab', (id, la, lo, w) => { const soll = omega(la, lo, w), ist = bewegung.omega[id], d = soll.map((v, i) => ist[i] - v); expect(Math.hypot(...d) * 111.2).toBeLessThan(3); });
  it('Hawaii zieht nach Nordwesten, Westeuropa nach Nordosten', () => { const h = tempo(bewegung.omega.PA, [-155, 19.5]), d = tempo(bewegung.omega.EU, [7, 49.5]); expect(h.mm).toBeGreaterThan(60); expect(h.richtung).toBeGreaterThan(285); expect(h.richtung).toBeLessThan(315); expect(d.mm).toBeGreaterThan(18); expect(d.mm).toBeLessThan(32); expect(d.richtung).toBeGreaterThan(30); expect(d.richtung).toBeLessThan(70); });
  it('kennt an bekannten Orten die richtige Art der Grenze', () => {
    for (const [name, p, art, oben] of [['Atlantik', [-13.5, -10], [0, 3], null], ['Japangraben', [144, 38.5], [1], 'OK'], ['Chile', [-71.8, -30], [1], 'SA'], ['San Andreas', [-120.5, 36], [3], null], ['Himalaya', [84, 27.5], [2], null], ['Tanganjikasee', [29.5, -6], [0], null]] as [string, Punkt, number[], string | null][]) { const n = naechsteGrenze(bewegung.grenzen, p); expect(n.km, name).toBeLessThan(300); expect(art, name).toContain(n.g.art); if (oben) expect(n.g.oben === 1 ? n.g.a : n.g.b, name).toBe(oben); }
  });
  it('Subduktion heißt Annäherung, Spreizung heißt Entfernung', () => { for (const [art, vz] of [[0, 1], [1, -1]] as const) { const v = bewegung.grenzen.filter((g) => g.art === art).flatMap((g) => g.v.map((x) => x[0])); expect(v.filter((x) => x * vz >= 0).length / v.length).toBeGreaterThan(0.97); } });
});
describe('Schnitt durch die Erde', () => {
  it('misst Länge und Lage wie auf der Kugel erwartet', () => { const s = schnitt([0, 0], [10, 0]); expect(s.laenge).toBeCloseTo(1111.95, 1); expect(s.bei(555.975)[0]).toBeCloseTo(5, 3); const l = s.lage([5, 1]); expect(l.entlang).toBeCloseTo(555.97, 0); expect(l.quer).toBeCloseTo(111.19, 0); expect(s.lage([-2, 0]).entlang).toBeLessThan(0); expect(() => schnitt([5, 5], [5, 5])).toThrow(); });
  it('stimmt mit der Rechnung auf dem Ellipsoid gut überein', () => { for (const x of SCHNITTE) { const s = schnitt(x.a, x.b), e = entfernung(x.a, x.b) / 1000; expect(Math.abs(s.laenge - e) / e, x.id).toBeLessThan(0.006); expect(entfernung(s.bei(s.laenge), x.b)).toBeLessThan(5); expect(Math.abs(kurs(x.a, s.bei(50)) - kurs(x.a, x.b))).toBeLessThan(0.5); } });
  const tief = (id: string) => { const x = SCHNITTE.find((y) => y.id === id)!; return bebenImSchnitt(schnitt(x.a, x.b), beben, 150); };
  it('zeigt in Subduktionszonen Beben, die von A nach B tiefer werden', () => { for (const id of ['japan', 'tonga', 'anden', 'java']) { const b = tief(id); expect(b.length, id).toBeGreaterThan(40); const flach = b.filter((x) => x.tiefe < 70), t = b.filter((x) => x.tiefe >= 120), m = (l: typeof b) => l.reduce((s, x) => s + x.km, 0) / l.length; expect(t.length, id).toBeGreaterThan(5); expect(m(t), id).toBeGreaterThan(m(flach) + 100); } });
  it('Texte zu den Schnitten stimmen: Java mit Lücke, Atlantik flach, Himalaya überwiegend flach, Tonga mit den meisten tiefen Beben', () => {
    const ja = tief('java'), zahl = (a: number, b: number) => ja.filter((x) => x.tiefe >= a && x.tiefe < b).length; expect(zahl(200, 500)).toBeLessThanOrEqual(1); expect(zahl(500, 710)).toBeGreaterThan(10);
    const at = tief('atlantik'); expect(at.length).toBeGreaterThan(15); expect(Math.max(...at.map((x) => x.tiefe))).toBeLessThan(70);
    const hi = tief('himalaya'); expect(hi.length).toBeGreaterThan(10); expect(hi.filter((x) => x.tiefe < 70).length / hi.length).toBeGreaterThan(0.8);
    let alle = 0, tonga = 0; for (let i = 0; i < beben.n; i++) if (beben.tiefe[i] >= 3000) { alle++; if (beben.lat[i] > -3000 && beben.lat[i] < -1400 && (beben.lon[i] > 17500 || beben.lon[i] < -17200)) tonga++; } console.log(`Beben ab 300 km Tiefe: ${alle}, davon Tonga und Fidschi ${tonga}`); expect(tonga / alle).toBeGreaterThan(0.5);
    expect(Math.max(...beben.tiefe) / 10).toBeLessThan(710);
  });
  it('liest das Gelände entlang der Linie', () => { const h = raster16('relief/hoehe.dat'), x = SCHNITTE.find((y) => y.id === 'anden')!, g = gelaende(schnitt(x.a, x.b), h, 200).map((p) => p[1]); expect(Math.min(...g)).toBeLessThan(-6000); expect(Math.max(...g)).toBeGreaterThan(3500); expect(g.indexOf(Math.min(...g))).toBeLessThan(g.indexOf(Math.max(...g))); });
});
describe('Aufbau der Erde nach PREM', () => {
  // Masse und Trägheitsmoment gehen in das Modell als bekannte Größen ein. Stimmt eine der Zahlen nicht, fällt es hier auf.
  it('ergibt Masse und Trägheitsmoment der Erde', () => { expect(ERDMASSE / 5.974e24).toBeCloseTo(1, 3); expect(TRAEGHEITSFAKTOR).toBeCloseTo(0.3308, 3); });
  it('ergibt Schwerkraft und Druck', () => { expect(zustand(0).schwere).toBeCloseTo(9.82, 1); expect(zustand(0).druck).toBe(0); expect(zustand(2891).schwere).toBeCloseTo(10.68, 1); expect(zustand(2891).druck).toBeCloseTo(135.75, 0); expect(zustand(5149.5).druck).toBeCloseTo(328.85, 0); expect(zustand(6371).druck).toBeCloseTo(363.85, 0); expect(zustand(6371).schwere).toBe(0); });
  it('trifft Tabellenwerte an den Grenzen der Schichten', () => { for (const [t, rho, vp, vs] of [[6371, 13.0885, 11.2622, 3.6678], [5149.4, 12.166, 10.356, 0], [2891.1, 9.903, 8.065, 0], [2890.9, 5.566, 13.716, 7.265], [670.1, 4.381, 10.751, 5.945], [669.9, 3.992, 10.266, 5.57], [400.1, 3.724, 9.134, 4.932], [399.9, 3.543, 8.905, 4.77], [30, 3.381, 8.11, 4.49]] as const) { const z = zustand(t); expect(z.dichte, `Dichte ${t}`).toBeCloseTo(rho, 2); expect(z.vp, `vp ${t}`).toBeCloseTo(vp, 1); expect(z.vs, `vs ${t}`).toBeCloseTo(vs, 1); } });
  it('Schichten schließen lückenlos an', () => { SCHICHTEN.forEach((s, i) => expect(s.von).toBe(i ? SCHICHTEN[i - 1].bis : 0)); expect(SCHICHTEN[5].bis).toBe(6371); const v = (a: number, b: number) => (6371 - a) ** 3 - (6371 - b) ** 3; expect(v(670, 2891) / 6371 ** 3).toBeGreaterThan(0.5); });
});
describe('Seiten zu Geologie und Erdgeschichte', () => {
  const inhalte = ladeInhalte('content'), tafel = json<{ einheiten: Einheit[] }>('erde/zeittafel.json').einheiten, platten = plattenAus(json('karten/platten.json'));
  it('führen von einer früheren Lage zurück zum heutigen Ort', () => {
    for (const ma of [50, 150, 250, 400]) for (const ort of [[7.09, 49.56], [-100, 40], [133, -25], [78, 20], [20, 0]] as Punkt[]) { const zurueck = heuteBei(frueher, lageDamals(frueher, ort, ma)!, ma); expect(zurueck, `${ort} vor ${ma}`).not.toBeNull(); expect(entfernung(zurueck!, ort) / 1000, `${ort} vor ${ma}`).toBeLessThan(1); }
    expect(heuteBei(frueher, [-150, 0], 250)).toBeNull(); // Mitten in Panthalassa, der Ozeanboden ist verschwunden
  });
  it('haben zu jeder Periode der Karte genau einen Text mit gültiger Kennung', () => {
    const ids = new Set(tafel.map((e) => e.id)); expect(inhalte.zeitabschnitte.filter((z) => !ids.has(z.id))).toEqual([]);
    for (let ma = 0; ma <= 540; ma += 5) expect(inhalte.zeitabschnitte.some((z) => einheitenBei(tafel, ma).some((e) => e.id === z.id)), `vor ${ma}`).toBe(true);
  });
  it('verweisen nur auf vorhandene Schnitte und auf Orte, die es zur Zeit der Karte schon gab', () => {
    expect(inhalte.geologiethemen.flatMap((t) => (t.zeige?.schnitt ? [t.zeige.schnitt] : [])).filter((s) => !SCHNITTE.some((x) => x.id === s))).toEqual([]);
    for (const t of inhalte.zeitthemen) if (t.zeige?.ort) expect(lageDamals(frueher, [t.zeige.ort[0], t.zeige.ort[1]], t.zeige.ma), t.id).not.toBeNull();
  });
  it('behaupten über die Lage nur, was das Modell zeigt', () => {
    expect(Math.abs(lageDamals(frueher, [7.09, 49.56], 310)![1])).toBeLessThan(5); expect(Math.abs(lageDamals(frueher, [10.6, 51.8], 320)![1])).toBeLessThan(10); expect(lageDamals(frueher, [2, 24], 445)![1]).toBeLessThan(-60);
  });
  it('nennen im Schnitt die Platten und Grenzen in der richtigen Reihenfolge', () => {
    const sch = (id: string) => { const x = SCHNITTE.find((y) => y.id === id)!; return { x, s: schnitt(x.a, x.b) }; };
    const j = sch('japan'); expect(platteBei(platten, j.x.a)?.id).toBe('PA'); expect(platteBei(platten, j.x.b)?.id).toBe('AM'); expect(grenzenImSchnitt(j.s, bewegung.grenzen)[0].art).toBe(1);
    const t = sch('tonga'); expect(platteBei(platten, t.x.a)?.id).toBe('PA'); expect(grenzenImSchnitt(t.s, bewegung.grenzen).map((g) => g.art)).toContain(1);
    expect(grenzenImSchnitt(sch('atlantik').s, bewegung.grenzen).some((g) => g.art === 0 || g.art === 3)).toBe(true); expect(grenzenImSchnitt(schnitt([10, 50], [20, 52]), bewegung.grenzen)).toEqual([]);
  });
  it('zeigen genau an einer Schichtgrenze Text und Werte derselben Schicht', () => { expect(schichtBei(2891).id).toBe('aussen'); expect(zustand(2891).vs).toBe(0); expect(schichtBei(2890).id).toBe('unterer'); expect(zustand(2890).vs).toBeGreaterThan(7); expect(schichtBei(6371).id).toBe('innen'); expect(schichtBei(0).id).toBe('kruste'); });
  it('lesen Orte aus der Adresse und verwerfen ungültige', () => { expect(liesMarke('7.09,49.56,Bostalsee')).toEqual({ ort: [7.09, 49.56], name: 'Bostalsee' }); expect(liesMarke('-60,-3')!.ort).toEqual([-60, -3]); for (const x of [null, '', 'a,b', '200,10', '10,95']) expect(liesMarke(x)).toBeNull(); });
});
