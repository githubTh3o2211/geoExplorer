import type { Aufgabensatz, Lehrplan } from '../content/schema';

type Feld = Lehrplan['felder'][number];
type Inhalt = Feld['inhalte'][number];
export const STAND: Record<Inhalt['stand'], string> = { da: 'Vorhanden', teils: 'Teilweise', fehlt: 'Fehlt noch' };
export const adresse = (z: NonNullable<Inhalt['pfade']>[number]) => (typeof z === 'string' ? z : z.pfad);
/** Übungsrunde zu einem Themenfeld, Adresse `/quiz/lehrplan-<feld>` */
export const FELDRUNDE = 'lehrplan-';
export const feldVon = (plaene: Lehrplan[], id: string) => (id.startsWith(FELDRUNDE) ? plaene.flatMap((p) => p.felder).find((f) => FELDRUNDE + f.id === id) : undefined);
export const zaehle = (inhalte: Inhalt[]) => ({ da: 0, teils: 0, fehlt: 0, ...Object.fromEntries((['da', 'teils', 'fehlt'] as const).map((s) => [s, inhalte.filter((i) => i.stand === s).length])) });
/** Kennungen aller geschriebenen Aufgaben zu den Themen, auf die ein Themenfeld verweist */
export function feldaufgaben(feld: Feld, saetze: Aufgabensatz[]): Set<string> {
  const ziele = new Set(feld.inhalte.flatMap((i) => (i.pfade ?? []).map(adresse)));
  return new Set(saetze.flatMap((s) => s.aufgaben.filter((a) => a.thema && ziele.has(`${s.modul}#${a.thema}`)).map((a) => `${s.id}.${a.id}`)));
}
/** Name eines Ziels: Thema, Modul, Quiz oder Simulation. Null, wenn die Anwendung ihn nicht kennt, dann braucht der Eintrag `text`. */
export function zielname(pfad: string, w: { module: { pfad: string; titel: string; themen: { id: string; titel: string }[] }[]; simulationen: { id: string; titel: string }[]; quiz: { id: string; titel: string }[] }): string | null {
  const [weg, anker] = pfad.split('#'), [seite, frage] = weg.split('?'), [, art, id] = seite.split('/'), m = w.module.find((x) => x.pfad === seite);
  if (art === 'simulation') { const s = w.simulationen.find((x) => x.id === id); return s ? `Simulation: ${s.titel}` : null; }
  if (art === 'quiz') { const s = w.quiz.find((x) => x.id === id); return s ? `Quiz: ${s.titel}` : null; }
  if (!m || frage) return null;
  return anker ? m.themen.find((t) => t.id === anker)?.titel ?? null : m.titel;
}
