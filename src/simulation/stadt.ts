import type { Werte } from './modell';

/**
 * Stadtmodell nach Alonso, Muth und Mills auf einem Raster mit Bahnachsen. Alle Arbeitsplätze liegen im Zentrum, die Haushalte tauschen Weg gegen Wohnfläche.
 * Neu gegenüber dem Lehrbuch: Gebäude bleiben stehen. Gebaut wird nur, was sich zu den Preisen des Jahres lohnt, und auch das nur nach und nach.
 * Geld in Euro von heute, Längen in km, Flächen in km², Wohnfläche `f` in m² je m² Stadtfläche einschließlich Straßen und Grün.
 */
export const VON = 1950, BIS = 2025, BAHN_AB = 1975, ZELLE = 0.5, WEIT = 44, OHNE_GRENZE = 21, EINWOHNER_1950 = 400_000;
/** Reales Bruttoinlandsprodukt je Einwohner von 1950 bis 2022, 2015 = 100 (Bundesbank 2023, vor 1991 Westdeutschland). Danach bleibt der letzte Wert stehen. */
const BIP = [16.2, 17.6, 19.1, 20.6, 21.9, 24.3, 25.8, 27, 27.8, 29.6, 31.9, 32.9, 34, 34.7, 36.6, 38.1, 38.8, 38.6, 40.6, 43.2, 44.9, 45.9, 47.6, 49.6, 50, 49.7, 52.4, 54.3, 56, 58.3, 58.9, 59.1, 58.9, 60.1, 62, 63.6, 65, 65.8, 67.9, 69.9, 72.2, 74.9, 75.8, 74.7, 76.3, 77.3, 77.8, 79.1, 80.8, 82.3, 84.7, 86.1, 85.8, 85.2, 86.3, 87.1, 90.6, 93.5, 94.7, 89.6, 93.6, 97.3, 97.5, 97.6, 99.4, 100, 101.4, 103.7, 104.4, 105.3, 101.3, 104, 105.1];
export const WOHLSTAND = BIP.at(-1)! / BIP[0];
/** Anteil des Einkommens für Wohnen und Anteil des Bodens an den Baukosten, beide wie bei Ahlfeldt und anderen (2015) für Berlin */
export const WOHNANTEIL = 0.25, BODENANTEIL = 0.25;
const EINKOMMEN = 28_000, /** Fahrten je Person und Jahr in eine Richtung */ FAHRTEN = 330, /** Wert einer Stunde als Anteil am Jahreseinkommen, heute 10 Euro */ ZEITWERT = 10 / EINKOMMEN, ZU_FUSS = 12, FAHRGELD = 0.03, VORLAUF = 5 / 60, AUTO_1950 = 20, BAHNGELD = 0.08, NEUBAU = 0.08, ABRISS = 0.01;
/** An vier Werte angepasst: Wohnfläche und Siedlungsfläche je Person, je 1950 und heute. Baukosten und Bodenpreis am Stadtrand in Euro von heute, dazu wie stark sie mit dem Einkommen steigen. */
export const P = { BAU: 184, BAU_MIT: 0.223, RAND: 4.76, RAND_MIT: 0.683 };

export interface Jahr {
  jahr: number; einwohner: number; einkommen: number; /** je Zelle: Wohnfläche je m², Einwohner je km², Jahrespreis je m² Wohnfläche, bebauter Anteil, Verkehrsmittel */ bau: number[]; dichte: number[]; preis: number[]; bebaut: number[]; mittel: Mittel[];
  /** Preis je m² Wohnfläche und Jahr, zu dem sich am Stadtrand gerade noch das Bauen lohnt */ preisAmRand: number; /** Siedlungsfläche in km² */ flaeche: number; /** Wohnfläche je Person in m² */ wohnen: number; /** mittlere Entfernung zum Zentrum in km */ weg: number; /** Anteil der Fahrten je Verkehrsmittel */ anteil: Record<Mittel, number>; /** äußerste Zelle mit Häusern in km */ rand: number;
}
export type Mittel = 'nah' | 'auto' | 'bahn';
/** Ein Achtel der Stadt genügt, der Rest ist gespiegelt. `n` sagt, wie viele gleiche Zellen es gibt. */
export const ZELLEN = (() => { const l: { i: number; j: number; x: number; y: number; r: number; n: number }[] = []; for (let i = 0; i <= WEIT; i++) for (let j = 0; j <= i; j++) { const r = Math.hypot(i, j) * ZELLE; if (r <= WEIT * ZELLE) l.push({ i, j, x: i * ZELLE, y: j * ZELLE, r, n: i === 0 ? 1 : j === 0 || i === j ? 4 : 8 }); } return l; })();
const KM2 = ZELLE * ZELLE;
export const wohlstand = (jahr: number, faktor: number) => faktor ** (Math.log(BIP[Math.min(BIP.length - 1, jahr - VON)] / BIP[0]) / Math.log(WOHLSTAND));

/** Kosten aller Fahrten einer Person ins Zentrum im Jahr, Zeit und Geld zusammen, mit dem günstigsten Verkehrsmittel */
export function fahrtkosten(x: number, y: number, jahr: number, einkommen: number, w: Werte): { kosten: number; mittel: Mittel } {
  const stunde = einkommen * ZEITWERT, r = Math.hypot(x, y), nah = stunde / ZU_FUSS + FAHRGELD, tempo = AUTO_1950 + (w.auto - AUTO_1950) * Math.min(1, (jahr - VON) / 20);
  let kosten = nah * r, mittel: Mittel = 'nah'; const auto = stunde * VORLAUF + r * (stunde / tempo + w.kosten / 100); if (auto < kosten) { kosten = auto; mittel = 'auto'; }
  if (w.bahn && jahr >= BAHN_AB) {
    // Zur Bahnlinie führt der günstigste schräge Weg, wie bei einer Welle an einer schnellen Schicht. Wohnt man zu weit innen, lohnt das Einsteigen nicht.
    const b = stunde / w.bahn + BAHNGELD, [lang, quer] = x >= y ? [x, y] : [y, x];
    if (b < nah) { const s = Math.sqrt(nah * nah - b * b), bahn = stunde * VORLAUF + b * lang + s * quer; if (lang >= (quer * b) / s && bahn < kosten) { kosten = bahn; mittel = 'bahn'; } }
  }
  return { kosten: kosten * FAHRTEN, mittel };
}
/** Wohnfläche, die sich zum Preis `p` zu bauen lohnt, und was der Boden dabei abwirft. Unter dem Bodenpreis am Stadtrand bleibt Feld. */
export function neubau(p: number, einkommen: number): { bau: number; boden: number } { const k = P.BAU * (einkommen / EINKOMMEN) ** P.BAU_MIT, bau = (((1 - BODENANTEIL) * p) / k) ** ((1 - BODENANTEIL) / BODENANTEIL); return { bau, boden: BODENANTEIL * p * bau }; }
export const bodenAmRand = (einkommen: number) => P.RAND * (einkommen / EINKOMMEN) ** P.RAND_MIT;

export function rechneStadt(w: Werte): Jahr[] {
  const hoch = 1 / WOHNANTEIL, aus: Jahr[] = []; let bau: number[] = [], bebaut = ZELLEN.map(() => 0);
  for (let jahr = VON; jahr <= BIS; jahr++) {
    const einwohner = EINWOHNER_1950 * ((w.einwohner * 1000) / EINWOHNER_1950) ** ((jahr - VON) / (BIS - VON)), einkommen = (EINKOMMEN / WOHLSTAND) * wohlstand(jahr, w.wohlstand), fahrt = ZELLEN.map((z) => fahrtkosten(z.x, z.y, jahr, einkommen, w)), rest = fahrt.map((f) => Math.max(1, einkommen - f.kosten));
    const soll = (p: number, k: number) => { const n = neubau(p, einkommen); return n.boden < bodenAmRand(einkommen) || (jahr > VON && w.grenze < OHNE_GRENZE && ZELLEN[k].r > w.grenze) ? 0 : n.bau; };
    // Überall lebt es sich gleich gut: Der Preis steigt mit dem, was nach den Fahrten übrig bleibt. Wie hoch er insgesamt liegt, folgt daraus, dass alle Einwohner unterkommen.
    if (jahr === VON) { // Die Stadt von 1950 ist im Gleichgewicht: Überall steht, was sich lohnt.
      let lo = 1e8, hi = 1e20; for (let s = 0; s < 80; s++) { const v = Math.sqrt(lo * hi); let n = 0; ZELLEN.forEach((z, k) => { const p = rest[k] ** hoch / v; n += (soll(p, k) * z.n * KM2 * 1e6 * p) / (WOHNANTEIL * rest[k]); }); if (n > einwohner) lo = v; else hi = v; }
      bau = ZELLEN.map((_, k) => soll(rest[k] ** hoch / hi, k));
    }
    let v = 0; ZELLEN.forEach((z, k) => { v += bau[k] * z.n * KM2 * 1e6 * rest[k] ** (hoch - 1); }); v /= WOHNANTEIL * einwohner;
    const preis = rest.map((r) => r ** hoch / v), dichte = bau.map((b, k) => ((b * preis[k]) / (WOHNANTEIL * rest[k])) * 1e6);
    // Am Rand sind Zellen erst zum Teil bebaut. Einmal erschlossenes Land bleibt Siedlungsfläche.
    const amRand = (4 * bodenAmRand(einkommen) * ((P.BAU * (einkommen / EINKOMMEN) ** P.BAU_MIT) / (1 - BODENANTEIL)) ** 3) ** 0.25, locker = neubau(amRand, einkommen).bau; bebaut = bebaut.map((b, k) => Math.max(b, Math.min(1, bau[k] / locker)));
    const summe = (f: (k: number) => number) => ZELLEN.reduce((s, z, k) => s + f(k) * z.n * KM2, 0), anteil = { nah: 0, auto: 0, bahn: 0 }; ZELLEN.forEach((z, k) => { anteil[fahrt[k].mittel] += (dichte[k] * z.n * KM2) / einwohner; });
    aus.push({ jahr, einwohner, einkommen, bau, dichte, preis, bebaut, mittel: fahrt.map((f) => f.mittel), preisAmRand: amRand, flaeche: summe((k) => bebaut[k]), wohnen: (summe((k) => bau[k]) * 1e6) / einwohner, weg: summe((k) => dichte[k] * ZELLEN[k].r) / einwohner, anteil, rand: Math.max(...ZELLEN.map((z, k) => (bebaut[k] > 0.05 ? z.r : 0))) });
    bau = bau.map((b, k) => { const d = soll(preis[k], k) - b; return b + (d > 0 ? NEUBAU : ABRISS) * d; });
  }
  return aus;
}
/** Vorgabe: Einwohner wie in Westdeutschland gewachsen, Wohlstand wie gemessen */
export const VORGABE: Werte = { einwohner: 550, wohlstand: 6.5, auto: 35, kosten: 15, bahn: 0, grenze: OHNE_GRENZE };
/** Preis je m² und Monat im Zentrum, am Stadtrand und im Mittel aller Wohnungen */
export const mietpreis = (z: Jahr) => ({ zentrum: z.preis[0] / 12, rand: z.preisAmRand / 12, mittel: ZELLEN.reduce((s, c, k) => s + z.preis[k] * z.bau[k] * c.n, 0) / ZELLEN.reduce((s, c, k) => s + z.bau[k] * c.n, 0) / 12 });
