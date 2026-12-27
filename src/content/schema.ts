import { z } from 'zod';

const slug = z.string().regex(/^[a-z0-9-]+$/, 'nur Kleinbuchstaben, Ziffern und Bindestriche');
const text = z.string().trim().min(1);

/** Woher eine Angabe kommt. Steht in der Anwendung neben jedem Datensatz. */
export const Datenart = z.enum(['messung', 'schaetzung', 'modell', 'prognose', 'historisch', 'karte', 'zusammenstellung']);
export const Quelle = z.strictObject({
  id: slug, anbieter: text, datensatz: text, url: z.url({ protocol: /^https$/ }), lizenz: text, lizenzUrl: z.url({ protocol: /^https$/ }).optional(), nennung: text,
  nutzung: text, stand: text, aktualisierung: text, aufloesung: text, art: Datenart, verwendet: text, grenzen: text,
});
export const KontinentId = z.enum(['europa', 'asien', 'afrika', 'nordamerika', 'suedamerika', 'ozeanien', 'antarktis']);
export const Kontinent = z.strictObject({
  id: KontinentId, name: text, satz: text, blick: z.tuple([z.number(), z.number(), z.number()]).describe('Länge, Breite, Zoomstufe der Kartenansicht'),
  /** Kurze Fassung für den Einstieg, lange für Fortgeschrittene */
  einfach: text, lage: text, landschaft: text, gewaesser: text, klima: text, leben: text, wirtschaft: text, kultur: text, gliederung: text,
  extreme: z.array(z.strictObject({ was: text, wert: text })).min(2),
  quellen: z.array(z.strictObject({ titel: text, url: z.url({ protocol: /^https$/ }) })).min(2),
});
export const Klimazone = z.strictObject({ nr: z.number().int().min(1).max(30), code: text, name: text, gruppe: z.enum(['A', 'B', 'C', 'D', 'E']), kurz: text, farbe: z.string().regex(/^#[0-9a-f]{6}$/) });

const Ort = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90), text]);
/** Thema eines Fachmoduls in zwei Stufen. `zeige` stellt die Karte passend ein, `reihe` blendet eine Messreihe ein. */
export const Thema = z.strictObject({
  id: slug, titel: text, einfach: text, text,
  zeige: z.strictObject({ text, feld: z.enum(['t', 'p', 'druck']), monat: z.number().int().min(0).max(12), wind: z.boolean().optional(), orte: z.array(Ort).max(2).optional() }).optional(),
  reihe: z.enum(['temp', 'co2', 'oni']).optional(),
  quellen: z.array(z.strictObject({ titel: text, url: z.url({ protocol: /^https$/ }) })).min(1),
});
export type Thema = z.infer<typeof Thema>;

export type Quelle = z.infer<typeof Quelle>;
export type Datenart = z.infer<typeof Datenart>;
export type Kontinent = z.infer<typeof Kontinent>;
export type KontinentId = z.infer<typeof KontinentId>;
export type Klimazone = z.infer<typeof Klimazone>;
