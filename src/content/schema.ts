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
const Beleg = z.strictObject({ titel: text, url: z.url({ protocol: /^https$/ }) });
/** Was jedes Thema eines Fachmoduls hat: zwei Stufen und Quellen. `zeige` stellt die Karte des Moduls passend ein. */
const Grundthema = z.strictObject({ id: slug, titel: text, /** Fachbegriffe im Text, unter denen die Suche das Thema findet */ begriffe: z.array(text).min(1).optional(), /** Beginnt im Seitenverzeichnis einen neuen Abschnitt */ abschnitt: text.optional(), einfach: text, text, quellen: z.array(Beleg).min(1) });
/** `reihe` blendet eine Messreihe ein. */
export const Klimathema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['t', 'p', 'druck']), monat: z.number().int().min(0).max(12), wind: z.boolean().optional(), orte: z.array(Ort).max(2).optional() }).optional(),
  reihe: z.enum(['temp', 'co2', 'oni']).optional(), verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
export const GeoEbene = z.enum(['grenzen', 'bewegung', 'beben', 'vulkane']);
export const Geologiethema = Grundthema.extend({
  gruppe: z.enum(['innen', 'aussen', 'boden']),
  zeige: z.strictObject({ text, ebenen: z.array(GeoEbene).min(1), schnitt: slug.optional(), punkt: Ort.optional() }).optional(),
  ort: z.strictObject({ name: text, lon: z.number().min(-180).max(180), lat: z.number().min(-90).max(90), zoom: z.number().min(1).max(10) }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
export const Zeitthema = Grundthema.extend({ zeige: z.strictObject({ text, ma: z.number().int().multipleOf(5).min(0).max(540), ort: Ort.optional() }).optional() });
/** Kurztext zu einem Abschnitt der Zeittafel */
export const Zeitabschnitt = z.strictObject({ id: z.string().regex(/^[A-Za-z0-9]+$/), einfach: text, text, quelle: z.url({ protocol: /^https$/ }) });
export const Ereignis = z.strictObject({ ma: z.number().min(0).max(4567), bis: z.number().min(0).optional(), art: z.enum(['erde', 'leben', 'klima', 'sterben']), titel: text, text, quelle: Beleg });
export const Meeresthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['temperatur', 'salz', 'tiefe']), monat: z.number().int().min(0).max(12), strom: z.boolean(), orte: z.array(Ort).length(2).optional() }).optional(),
  zusatz: z.enum(['spiegel', 'boden']).optional(), verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
export const RICHTUNGEN = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'] as const;
export const Meeresstroemung = z.strictObject({ id: slug, name: text, art: z.enum(['warm', 'kalt', 'aequator']), ort: z.tuple([z.number(), z.number()]), nach: z.enum(RICHTUNGEN), satz: text });
export const Wasserthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['ozean', 'abfluss', 'grund', 'see', 'eis']), ort: Ort.optional(), fluss: text.optional(), nah: z.boolean().optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
const Menge = z.strictObject({ id: slug, name: text, km3: z.number().positive(), von: z.number().positive().nullable(), bis: z.number().positive().nullable(), satz: text });
export const Kreislauf = z.strictObject({ speicher: z.array(Menge.extend({ gruppe: z.enum(['alles', 'land', 'rest']) })), fluesse: z.array(Menge) });
export const LEBENSFELDER = ['biom', 'reich', 'baum', 'schutz', 'acker', 'weide'] as const;
/** Lebensraum nach „Ecoregions 2017“, `nr` wie im Datensatz, 0 = Fels und Eis */
export const Lebensraum = z.strictObject({ nr: z.number().int().min(0).max(14), name: text, farbe: z.string().regex(/^#[0-9a-f]{6}$/), einfach: text, text, pflanzen: text, tiere: text, gefahr: text, ort: Ort, quellen: z.array(Beleg).min(1) });
const Kasten = z.tuple([z.number().min(-180), z.number().min(-90), z.number().max(180), z.number().max(90)]);
export const Tierart = z.strictObject({ id: slug, name: text, latein: text, heimat: z.array(Kasten).min(1), fremd: z.array(Kasten).optional(), text, quellen: z.array(Beleg).min(1) });
export const Lebensthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(LEBENSFELDER), jahr: z.number().int().optional(), ort: Ort.optional(), art: slug.optional(), riffe: z.boolean().optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(), zusatz: z.enum(['landnutzung']).optional(),
});
export const Wirtschaftsthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['bipp', 'bauern', 'energie', 'fossil', 'handel', 'gaeste']), jahr: z.number().int().optional(), land: z.string().length(3).optional(), mit: z.string().length(3).optional(), wege: z.string().regex(/^(strassen|bahnen|haefen|flughaefen)(,(strassen|bahnen|haefen|flughaefen))*$/).optional(), nah: z.boolean().optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(), zusatz: z.enum(['dreieck']).optional(),
});
export type Wirtschaftsthema = z.infer<typeof Wirtschaftsthema>;
/** Themen der Seiten Deutschland und Saarland. `gebiet` ist der amtliche Schlüssel: zwei Stellen Land, fünf Kreis, acht Gemeinde. */
export const Heimatthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['dichte', 'alt', 'jung', 'natur', 'wanderung', 'ausland', 'abitur', 'bip', 'industrie', 'miete', 'eigentum', 'leer', 'oel', 'fernwaerme', 'temperatur', 'regen', 'hoehe', 'wald']).optional(), ebene: z.enum(['laender', 'kreise', 'gemeinden']).optional(), gebiet: z.string().regex(/^(\d{2}|\d{5}|\d{8})$/).optional(), mit: z.string().regex(/^(\d{2}|\d{5}|\d{8})$/).optional(), lagen: z.string().regex(/^(gewaesser|landschaften|orte|schutz|strassen|bahnen|nutzung|punkte)(,(gewaesser|landschaften|orte|schutz|strassen|bahnen|nutzung|punkte))*$/).optional(), ort: z.tuple([z.number(), z.number(), z.number()]).optional(), name: text.optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
export type Heimatthema = z.infer<typeof Heimatthema>;
/** Thema der Kartenwerkstatt. `zeige` stellt Blatt, Farben und Teile der Karte ein. */
export const Kartenthema = Grundthema.extend({
  zeige: z.strictObject({ text, blatt: z.enum(['saarland', 'saarschleife', 'schaumberg', 'bostalsee', 'saarbruecken']), art: z.enum(['hoehen', 'nutzung', 'ohne']), lagen: z.string().regex(/^(linien|schummer|gewaesser|orte|netz|legende|massstab|nord)(,(linien|schummer|gewaesser|orte|netz|legende|massstab|nord))*$/), abstand: z.union([z.literal(10), z.literal(20), z.literal(50), z.literal(100)]).optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
export type Kartenthema = z.infer<typeof Kartenthema>;
const Staat = z.string().regex(/^[A-Z]{3}$/), JeJahr = z.record(z.string().regex(/^(19|20)\d\d$/), z.array(Staat).min(1));
/** Mitglieder nach Beitrittsjahr. Es gilt der Stand am Jahresende: erst Beitritte, dann Austritte. */
export const Organisation = z.strictObject({ id: slug, kurz: text, name: text, seit: z.number().int(), sitz: text.optional(), einfach: text, text, hinweis: text.optional(), ausLaendern: z.literal(true).optional(), mitglieder: JeJahr.optional(), ausgetreten: JeJahr.optional(), url: z.url({ protocol: /^https$/ }) }).refine((o) => !!o.ausLaendern !== !!o.mitglieder, 'Entweder `mitglieder` oder `ausLaendern`');
/** Umstrittenes Gebiet. Jede beteiligte Seite steht mit ihrer eigenen Sicht. */
export const Konflikt = z.strictObject({ id: slug, name: text, ort: z.tuple([z.number(), z.number(), z.number()]).describe('Länge, Breite, Zoomstufe der Weltkarte'), laender: z.array(Staat).min(1), einfach: text, text, sichten: z.array(z.strictObject({ wer: text, sicht: text })).min(2), quellen: z.array(Beleg).min(1) });
export const Politikthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['bund', 'form', 'aufbau', 'grenzen', 'meer', 'antarktis']), bund: slug.optional(), jahr: z.number().int().optional(), land: Staat.optional(), nah: z.boolean().optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(),
});
const Aufgabenkern = z.strictObject({ id: slug, stufe: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]), frage: text, erklaerung: text, /** Kennung eines Themas im selben Modul */ thema: slug.optional() });
/** Geschriebene Aufgabe eines Moduls. Jede falsche Antwort sagt, warum sie falsch ist. */
export const Aufgabentext = z.discriminatedUnion('art', [
  Aufgabenkern.extend({ art: z.literal('wahl'), antworten: z.array(z.strictObject({ text, richtig: z.literal(true).optional(), warum: text.optional() })).min(3).max(5).refine((l) => l.filter((a) => a.richtig).length === 1, 'genau eine richtige Antwort').refine((l) => l.every((a) => a.richtig || a.warum), 'jede falsche Antwort braucht `warum`') }),
  Aufgabenkern.extend({ art: z.literal('zuordnung'), paare: z.array(z.tuple([text, text])).min(3).max(6) }),
  Aufgabenkern.extend({ art: z.literal('folge'), von: text, bis: text, reihe: z.array(text).min(3).max(6) }),
  Aufgabenkern.extend({ art: z.literal('zahl'), loesung: z.number(), toleranz: z.number().min(0), einheit: text }),
  Aufgabenkern.extend({ art: z.literal('karte'), bereich: z.enum(['welt', 'europa', 'asien', 'afrika', 'nordamerika', 'suedamerika', 'ozeanien']).optional(), ziel: z.union([z.strictObject({ land: z.string().regex(/^[A-Z]{3}$/) }), z.strictObject({ ort: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]), km: z.number().positive() })]) }),
]);
/** Aufgabensatz. `themen` nennt das Modul, zu dessen Themen die Aufgaben gehören. */
export const Aufgabensatz = z.strictObject({ id: slug, titel: text, satz: text, modul: z.string().startsWith('/').optional(), quellen: z.array(Beleg).optional(), aufgaben: z.array(Aufgabentext).min(6) });
export const Lernpfad = z.strictObject({ id: slug, titel: text, stufe: z.number().int().min(1).max(4), satz: text, schritte: z.array(z.strictObject({ text, pfad: z.string().startsWith('/') })).min(3) });
/** Text zu einem Modell aus src/simulation, mit derselben Kennung. `werte` eines Versuchs sind Reglerwerte des Modells. */
export const Simulation = z.strictObject({ id: slug, titel: text, satz: text, einfach: text, text, rechnung: text,
  gleichungen: z.array(z.strictObject({ formel: text, text })).min(1), grenzen: z.array(text).min(3),
  versuche: z.array(z.strictObject({ titel: text, text, werte: z.record(slug, z.number()), wahl: text.optional() })).min(2),
  mehr: z.array(z.strictObject({ text, pfad: z.string().startsWith('/') })).min(1), quellen: z.array(Beleg).min(2) });
const Lehrplaninhalt = z.strictObject({ text, stand: z.enum(['da', 'teils', 'fehlt']), /** Ziel mit eigenem Text oder ein Pfad, dessen Titel die Anwendung kennt */ pfade: z.array(z.union([z.string().startsWith('/'), z.strictObject({ text, pfad: z.string().startsWith('/') })])).min(1).optional(), /** Was noch fehlt */ luecke: text.optional() })
  .refine((i) => !!i.pfade === (i.stand !== 'fehlt'), '`pfade` gehören zu „da“ und „teils“').refine((i) => !!i.luecke === (i.stand !== 'da'), '`luecke` gehört zu „teils“ und „fehlt“');
/** Abgleich mit einem amtlichen Lehrplan. An der Kennung eines Feldes hängt seine Übungsrunde. */
export const Lehrplan = z.strictObject({ id: slug, titel: text, klasse: text, stand: text, beleg: Beleg, felder: z.array(z.strictObject({ id: slug, titel: text, umfang: text, inhalte: z.array(Lehrplaninhalt).min(2) })).min(1) });
export type Lehrplan = z.infer<typeof Lehrplan>;
export type Simulation = z.infer<typeof Simulation>;
export type Aufgabentext = z.infer<typeof Aufgabentext>;
export type Aufgabensatz = z.infer<typeof Aufgabensatz>;
export type Lernpfad = z.infer<typeof Lernpfad>;
export const Klimaort = z.strictObject({ id: slug, name: text, land: text, ort: z.tuple([z.number(), z.number()]) });
export type Klimaort = z.infer<typeof Klimaort>;
const Lage = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
/** Fluss oder Gebirge für das Kartenquiz */
export const Gelaendetext = z.strictObject({ id: slug, name: text, art: z.enum(['fluss', 'gebirge']), stufe: z.number().int().min(1).max(4), gebiete: z.array(z.enum(['deutschland', 'europa', 'welt'])).min(1), satz: text, /** Name in den Kartendaten */ karte: text.optional(), kasten: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(), achse: z.array(Lage).min(2).optional(), km: z.number().positive().optional() }).refine((x) => !x.achse === !x.km, 'Zu einer Achse gehört eine Breite');
export type Gelaendetext = z.infer<typeof Gelaendetext>;
export type Organisation = z.infer<typeof Organisation>;
export type Konflikt = z.infer<typeof Konflikt>;
export type Politikthema = z.infer<typeof Politikthema>;
export const Bevoelkerungsthema = Grundthema.extend({
  zeige: z.strictObject({ text, feld: z.enum(['dichte', 'median', 'kinder', 'netto']), jahr: z.number().int().optional(), land: z.string().length(3).optional(), mit: z.string().length(3).optional(), staedte: z.boolean().optional(), wege: z.enum(['her', 'hin']).optional(), nah: z.boolean().optional() }).optional(),
  verweis: z.strictObject({ text, pfad: z.string().startsWith('/') }).optional(), zusatz: z.enum(['welt', 'uebergang', 'verteilung']).optional(),
});
export type Bevoelkerungsthema = z.infer<typeof Bevoelkerungsthema>;
export type Lebensfeld = (typeof LEBENSFELDER)[number];
export type Lebensraum = z.infer<typeof Lebensraum>;
export type Tierart = z.infer<typeof Tierart>;
export type Lebensthema = z.infer<typeof Lebensthema>;
export type Wasserthema = z.infer<typeof Wasserthema>;
export type Kreislauf = z.infer<typeof Kreislauf>;
export type Meeresthema = z.infer<typeof Meeresthema>;
export type Meeresstroemung = z.infer<typeof Meeresstroemung>;
export type Thema = z.infer<typeof Grundthema>;
export type Klimathema = z.infer<typeof Klimathema>;
export type GeoEbene = z.infer<typeof GeoEbene>;
export type Geologiethema = z.infer<typeof Geologiethema>;
export type Zeitthema = z.infer<typeof Zeitthema>;
export type Zeitabschnitt = z.infer<typeof Zeitabschnitt>;
export type Ereignis = z.infer<typeof Ereignis>;

export type Quelle = z.infer<typeof Quelle>;
export type Datenart = z.infer<typeof Datenart>;
export type Kontinent = z.infer<typeof Kontinent>;
export type KontinentId = z.infer<typeof KontinentId>;
export type Klimazone = z.infer<typeof Klimazone>;
