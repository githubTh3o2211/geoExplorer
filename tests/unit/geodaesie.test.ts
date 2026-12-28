import { describe, expect, it } from 'vitest';
import { flaechenmass, gross, hoehenText, kurzZahl, strecke, suchform, zahl } from '../../src/geo/format.ts';
import { entfernung, flaeche, geodaete, gradMinuten, koordinaten, kurs, laenge, liesKoordinaten, type Punkt } from '../../src/geo/geodaesie.ts';

describe('Entfernung auf dem Ellipsoid', () => {
  it('trifft bekannte Bogenlängen von WGS84', () => {
    // Quadrant des Meridians 10 001 965,729 m, ein Grad am Äquator 111 319,491 m
    expect(entfernung([0, 0], [0, 90])).toBeCloseTo(10001965.729, 2);
    expect(entfernung([0, 0], [1, 0])).toBeCloseTo(111319.491, 2);
  });
  it('stimmt mit der veröffentlichten Beispielrechnung Wellington nach Salamanca überein', () => {
    // Beispiel aus der Dokumentation von GeographicLib: 19 959 679,267 m
    expect(entfernung([174.81, -41.32], [-5.5, 40.96])).toBeCloseTo(19959679.267, 2);
  });
  it('misst über die Datumsgrenze auf dem kurzen Weg', () => expect(entfernung([179, 0], [-179, 0])).toBeCloseTo(2 * 111319.491, 1));
  it('gibt den Kurs von Nord im Uhrzeigersinn an', () => { expect(kurs([0, 0], [0, 1])).toBeCloseTo(0, 6); expect(kurs([0, 0], [1, 0])).toBeCloseTo(90, 6); expect(kurs([0, 0], [-1, 0])).toBeCloseTo(270, 6); });
  it('addiert Teilstrecken', () => expect(laenge([[0, 0], [1, 0], [2, 0]])).toBeCloseTo(2 * 111319.491, 1));
});
describe('Fläche', () => {
  it('ergibt für ein Achtel der Erde ein Achtel der Oberfläche', () => expect(flaeche([[0, 0], [90, 0], [0, 90]]).m2).toBeCloseTo(510065621724088 / 8, -3));
  it('hängt nicht vom Umlaufsinn ab', () => { const p: Punkt[] = [[7, 49], [8, 49], [8, 50], [7, 50]]; expect(flaeche(p).m2).toBeCloseTo(flaeche([...p].reverse()).m2, 3); });
  it('ist ohne drei Punkte null', () => expect(flaeche([[0, 0], [1, 1]])).toEqual({ m2: 0, umfang: 0 }));
});
describe('Kürzeste Linie', () => {
  it('beginnt und endet an den Punkten und läuft ohne Sprung über 180°', () => {
    const g = geodaete([170, 10], [-170, 20]); expect(g[0]).toEqual([170, 10]); expect(g.at(-1)![0]).toBeCloseTo(190, 6); expect(g.at(-1)![1]).toBeCloseTo(20, 6);
    for (let i = 1; i < g.length; i++) expect(Math.abs(g[i][0] - g[i - 1][0])).toBeLessThan(10);
  });
});
describe('Koordinaten', () => {
  it.each<[string, Punkt]>([['49,5 7,1', [7.1, 49.5]], ['49.5, 7.1', [7.1, 49.5]], ['-33.9, 18.4', [18.4, -33.9]], ['49° 28′ N 7° 06′ O', [7.1, 49 + 28 / 60]], ['S 33.9 E 18.4', [18.4, -33.9]], ['33,9 S 70,7 W', [-70.7, -33.9]], ['7,1 O 49,5 N', [7.1, 49.5]], ['90;180', [180, 90]]])('liest %s', (t, [lon, lat]) => { const p = liesKoordinaten(t)!; expect(p[0]).toBeCloseTo(lon, 6); expect(p[1]).toBeCloseTo(lat, 6); });
  it.each(['Bonn', '49,5', '91, 10', '10, 181', '49° 75′ N 7° O', 'N O', '', '1 2 3 4 5'])('lehnt „%s“ ab', (t) => expect(liesKoordinaten(t)).toBeNull());
  it('schreibt Grad, Minuten und Himmelsrichtung', () => { expect(gradMinuten(49.4667, 'breite')).toBe('49° 28′ 00″ N'); expect(gradMinuten(-70.5, 'laenge')).toBe('70° 30′ 00″ W'); expect(koordinaten([-70.5, -33.25])).toBe('33,25° S, 70,50° W'); });
});
describe('Schreibweise von Zahlen', () => {
  it('nutzt deutsche Trennzeichen und echte Minuszeichen', () => { expect(zahl(1234.5)).toBe('1.235'); expect(zahl(-2.345)).toBe('−2,35'); expect(gross(1e6)).toBe('1\u00a0Million'); expect(gross(1.1e6)).toBe('1,1\u00a0Millionen'); expect(gross(1e9)).toBe('1\u00a0Milliarde'); expect(gross(2e9)).toBe('2\u00a0Milliarden'); expect(gross(83522130).replace(/\u00a0/g, ' ')).toBe('83,5 Millionen'); expect(kurzZahl(1.5e9)).toBe('1,5 Mrd.'); });
  it('wählt passende Einheiten', () => { const f = (s: string) => s.replace(/\u00a0/g, ' '); expect(f(strecke(950))).toBe('950 m'); expect(f(strecke(12340))).toBe('12,3 km'); expect(f(flaechenmass(25000))).toBe('2,5 ha'); expect(f(flaechenmass(2.57e9))).toBe('2.570 km²'); expect(f(hoehenText(-10))).toBe('10 m unter dem Meeresspiegel'); });
  it('macht Namen vergleichbar', () => { expect(suchform('Côte d’Ivoire')).toBe('cote d ivoire'); expect(suchform('Straße')).toBe('strasse'); });
});
