import { klimazonen } from '../content';
import { zahl } from '../geo/format';

const NR = new Map(klimazonen.map((k) => [k.code, k.nr])), mm = (v: number) => `${zahl(Math.round(v))} mm`, grad = (v: number) => `${zahl(Math.round(v * 10) / 10)} °C`;
const min = (a: number[]) => Math.min(...a), max = (a: number[]) => Math.max(...a), summe = (a: number[]) => a.reduce((x, y) => x + y, 0);
export interface Klimabefund { code: string; nr: number; gruende: string[]; mittel: number; jahr: number }

/**
 * Klimazone nach Köppen und Geiger aus zwölf Monatsmitteln (°C) und Monatssummen (mm), Januar zuerst.
 * Regeln wie Beck et al. (2023), Tabelle 1: Die Grenze zwischen C und D liegt bei 0 °C, trockene Klimate haben Vorrang.
 */
export function koeppen(t: number[], p: number[]): Klimabefund {
  const mittel = summe(t) / 12, jahr = summe(p), kalt = min(t), warm = max(t), ueber10 = t.filter((v) => v > 10).length;
  // Sommer ist das wärmere der beiden Halbjahre April bis September und Oktober bis März
  const nord = [3, 4, 5, 6, 7, 8], sued = [9, 10, 11, 0, 1, 2], istNord = summe(nord.map((m) => t[m])) >= summe(sued.map((m) => t[m])), ps = (istNord ? nord : sued).map((m) => p[m]), pw = (istNord ? sued : nord).map((m) => p[m]);
  const sommer = summe(ps), winter = summe(pw), schwelle = 10 * (2 * mittel + (winter > 0.7 * jahr ? 0 : sommer > 0.7 * jahr ? 28 : 14));
  const befund = (code: string, gruende: string[]): Klimabefund => ({ code, nr: NR.get(code)!, gruende, mittel, jahr });

  if (warm <= 10) return warm > 0 ? befund('ET', [`Der wärmste Monat bleibt mit ${grad(warm)} unter 10 °C, liegt aber über null.`]) : befund('EF', [`Selbst der wärmste Monat bleibt mit ${grad(warm)} unter null.`]);
  if (jahr < schwelle) {
    const wueste = jahr < schwelle / 2;
    return befund(`B${wueste ? 'W' : 'S'}${mittel >= 18 ? 'h' : 'k'}`, [`Es fallen ${mm(jahr)} im Jahr. Bei dieser Temperatur und Verteilung beginnt feuchtes Klima erst bei ${mm(schwelle)}.`, wueste ? 'Der Niederschlag erreicht nicht einmal die Hälfte davon: Wüste.' : 'Der Niederschlag erreicht mindestens die Hälfte davon: Steppe.', `Im Jahresmittel sind es ${grad(mittel)}, ${mittel >= 18 ? 'mindestens' : 'weniger als'} 18 °C.`]);
  }
  if (kalt >= 18) {
    const duerr = min(p), g = `Auch der kühlste Monat hat ${grad(kalt)}, mindestens 18 °C.`;
    if (duerr >= 60) return befund('Af', [g, `Im trockensten Monat fallen noch ${mm(duerr)}, mindestens 60 mm.`]);
    const grenze = 100 - jahr / 25;
    return duerr >= grenze ? befund('Am', [g, `Im trockensten Monat fallen nur ${mm(duerr)}. Die hohe Jahressumme von ${mm(jahr)} gleicht das aus.`]) : befund('Aw', [g, `Im trockensten Monat fallen nur ${mm(duerr)}, es gibt eine deutliche Trockenzeit.`]);
  }
  const gruppe = kalt > 0 ? 'C' : 'D', sd = min(ps), wd = min(pw);
  const trockenerSommer = sd < 40 && sd < max(pw) / 3, trockenerWinter = wd < max(ps) / 10;
  const f = trockenerSommer && (!trockenerWinter || winter > sommer) ? 's' : trockenerWinter ? 'w' : 'f';
  const w = warm >= 22 ? 'a' : ueber10 >= 4 ? 'b' : gruppe === 'D' && kalt < -38 ? 'd' : 'c';
  return befund(gruppe + f + w, [
    `Der kälteste Monat hat ${grad(kalt)}, ${gruppe === 'C' ? 'über' : 'höchstens'} 0 °C. Der wärmste hat ${grad(warm)}, mehr als 10 °C.`,
    f === 's' ? `Der trockenste Sommermonat bringt nur ${mm(sd)}, weniger als ein Drittel des nassesten Wintermonats.` : f === 'w' ? `Der trockenste Wintermonat bringt nur ${mm(wd)}, weniger als ein Zehntel des nassesten Sommermonats.` : 'Es gibt keine ausgeprägte Trockenzeit.',
    w === 'a' ? 'Der wärmste Monat erreicht mindestens 22 °C.' : w === 'b' ? `Der wärmste Monat bleibt unter 22 °C, ${ueber10} Monate sind wärmer als 10 °C.` : w === 'c' ? `Nur ${ueber10} ${ueber10 === 1 ? 'Monat ist' : 'Monate sind'} wärmer als 10 °C.` : `Nur ${ueber10} Monate sind wärmer als 10 °C, der kälteste liegt unter −38 °C.`,
  ]);
}
