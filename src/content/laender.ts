import { ladeJson } from '../geo/raster';
import type { KontinentId } from './schema';

/** [Jahr, Wert, Quelle]. Quelle „f“ steht für das World Factbook, „u“ für das UNDP, sonst Weltbank. Jahr 0: kein Bezugsjahr angegeben. */
export type Wert = [jahr: number, wert: number, quelle?: 'f' | 'u'];
export type Kennzahl = 'bev' | 'wachstum' | 'dichte' | 'stadt' | 'leben' | 'kinder' | 'geburten' | 'sterbe' | 'a0' | 'a15' | 'a65' | 'wander' | 'flaeche' | 'land' | 'wald' | 'agrar' | 'bip' | 'bipk' | 'bipp' | 's1' | 's2' | 's3' | 'renten' | 'strom' | 'erneuerbar' | 'internet' | 'pm25' | 'co2' | 'wasser' | 'schutz' | 'stress' | 'vorrat' | 'gini' | 'hdi';
export interface Land {
  id: string; iso2: string; name: string; art: 'un' | 'beobachter' | 'weitere' | 'gebiet'; status?: string; zu?: string; kontinent: KontinentId; region: string;
  hauptstadt: { name: string; lon?: number; lat?: number }[]; hauptstadtHinweis?: string; sprachen: string[]; sprachenHinweis?: string; waehrung: string[]; staatsform?: string; unSeit?: number;
  punkt: [number, number]; rahmen: [number, number, number, number]; nachbarn: [string, number][]; nachbarnHinweis?: string; kueste: number | null; hoch?: { name: string; m: number }; hoeheMittel?: number;
  klima: [number, number][]; klimaPunkt?: boolean; rohstoffe: string[]; ohneFlagge?: boolean; werte: Partial<Record<Kennzahl, Wert>>;
}
export interface LaenderDaten { stand: { weltbank: string }; laender: Land[]; kontinente: Record<KontinentId, { flaeche: number; hoehe: number; klima: [number, number][] }>; welt: Partial<Record<Kennzahl, [number, number][]>> }
export type Reihen = Partial<Record<Kennzahl, [number, number][]>>;

export const ladeLaender = () => ladeJson<LaenderDaten>('laender.json');
export const ladeReihen = (id: string) => ladeJson<Reihen>(`reihen/${id}.json`);
/** 193 UN-Mitglieder, zwei Beobachter, Kosovo und Taiwan. Alles andere sind abhängige oder besondere Gebiete. */
export const istStaat = (l: Land) => l.art !== 'gebiet';
export const ART: Record<Land['art'], string> = { un: 'Mitglied der Vereinten Nationen', beobachter: 'Beobachter bei den Vereinten Nationen', weitere: 'Staat ohne UN-Mitgliedschaft, Status umstritten', gebiet: 'Abhängiges oder besonderes Gebiet' };
export const KONTINENTNAME: Record<KontinentId, string> = { europa: 'Europa', asien: 'Asien', afrika: 'Afrika', nordamerika: 'Nordamerika', suedamerika: 'Südamerika', ozeanien: 'Australien und Ozeanien', antarktis: 'Antarktis' };

/** Summe über Staaten und Gebiete, mit der Spanne der Bezugsjahre */
export function summe(l: Land[], k: Kennzahl): { wert: number; von: number; bis: number; anzahl: number } {
  const w = l.flatMap((x) => (x.werte[k] ? [x.werte[k]] : [])), j = w.map((x) => x[0]).filter(Boolean);
  return { wert: w.reduce((s, x) => s + x[1], 0), von: Math.min(...j), bis: Math.max(...j), anzahl: w.length };
}
