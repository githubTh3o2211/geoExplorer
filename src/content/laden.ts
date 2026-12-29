import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { Heimatthema, Kartenthema, Bevoelkerungsthema, Wirtschaftsthema, Politikthema, Organisation, Konflikt, Aufgabensatz, Klimaort, Gelaendetext, Lehrplan, Lernpfad, Simulation, Ereignis, Geologiethema, Klimathema, Klimazone, Kontinent, Kreislauf, Lebensraum, Lebensthema, Meeresstroemung, Meeresthema, Quelle, Tierart, Wasserthema, Zeitabschnitt, Zeitthema } from './schema.ts';

function lies<T extends z.ZodType>(ordner: string, datei: string, schema: T): z.infer<T> {
  const r = schema.safeParse(parse(readFileSync(join(ordner, datei), 'utf8')));
  if (!r.success) throw new Error(`content/${datei} ist ungültig:\n${z.prettifyError(r.error)}`);
  return r.data;
}
/** Liest und prüft alle Inhalte. Nur beim Bauen und in Tests, nie im Browser. */
export function ladeInhalte(ordner: string) {
  const inhalte = {
    quellen: lies(ordner, 'quellen.yaml', z.array(Quelle)), kontinente: lies(ordner, 'kontinente.yaml', z.array(Kontinent)), klimazonen: lies(ordner, 'klimazonen.yaml', z.array(Klimazone)),
    klimathemen: lies(ordner, 'themen/klima.yaml', z.array(Klimathema)), geologiethemen: lies(ordner, 'themen/geologie.yaml', z.array(Geologiethema)), zeitthemen: lies(ordner, 'themen/erdgeschichte.yaml', z.array(Zeitthema)),
    meeresthemen: lies(ordner, 'themen/ozeane.yaml', z.array(Meeresthema)), stroemungen: lies(ordner, 'stroemungen.yaml', z.array(Meeresstroemung)),
    wasserthemen: lies(ordner, 'themen/wasser.yaml', z.array(Wasserthema)),
    politikthemen: lies(ordner, 'themen/politik.yaml', z.array(Politikthema)), organisationen: lies(ordner, 'organisationen.yaml', z.array(Organisation)), konflikte: lies(ordner, 'konflikte.yaml', z.array(Konflikt)),
    klimaorte: lies(ordner, 'klimaorte.yaml', z.array(Klimaort).min(8)), gelaende: lies(ordner, 'gelaende.yaml', z.array(Gelaendetext)), lernpfade: lies(ordner, 'lernpfade.yaml', z.array(Lernpfad)), simulationen: lies(ordner, 'simulationen.yaml', z.array(Simulation)), lehrplaene: lies(ordner, 'lehrplan.yaml', z.array(Lehrplan)), aufgabensaetze: readdirSync(join(ordner, 'aufgaben')).filter((f) => f.endsWith('.yaml')).sort().map((f) => lies(ordner, `aufgaben/${f}`, Aufgabensatz)),
    kartenthemen: lies(ordner, 'themen/karten.yaml', z.array(Kartenthema)), deutschlandthemen: lies(ordner, 'themen/deutschland.yaml', z.array(Heimatthema)), saarlandthemen: lies(ordner, 'themen/saarland.yaml', z.array(Heimatthema)),
    wirtschaftsthemen: lies(ordner, 'themen/wirtschaft.yaml', z.array(Wirtschaftsthema)), bevoelkerungsthemen: lies(ordner, 'themen/bevoelkerung.yaml', z.array(Bevoelkerungsthema)), lebensthemen: lies(ordner, 'themen/leben.yaml', z.array(Lebensthema)), lebensraeume: lies(ordner, 'lebensraeume.yaml', z.array(Lebensraum).length(15)), arten: lies(ordner, 'arten.yaml', z.array(Tierart)),
    zeitabschnitte: lies(ordner, 'zeiten.yaml', z.array(Zeitabschnitt)), ereignisse: lies(ordner, 'ereignisse.yaml', z.array(Ereignis)),
  };
  const kennung = (x: object) => ('id' in x ? String(x.id) : 'nr' in x ? String(x.nr) : (x as { titel: string }).titel);
  for (const [name, liste] of Object.entries(inhalte)) { const ids = (liste as object[]).map(kennung), doppelt = ids.find((x, i) => ids.indexOf(x) !== i); if (doppelt) throw new Error(`Inhalte „${name}“: Kennung „${doppelt}“ kommt doppelt vor`); }
  const kreislauf = lies(ordner, 'wasserkreislauf.yaml', Kreislauf);
  const unbekannt = inhalte.lebensthemen.find((t) => t.zeige?.art && !inhalte.arten.some((a) => a.id === t.zeige!.art)); if (unbekannt) throw new Error(`Thema „${unbekannt.id}“ nennt eine unbekannte Art`);
  const fremd = inhalte.politikthemen.find((t) => t.zeige?.feld === 'bund' && !inhalte.organisationen.some((o) => o.id === t.zeige!.bund)); if (fremd) throw new Error(`Thema „${fremd.id}“ nennt eine unbekannte Organisation`);
  for (const s of inhalte.aufgabensaetze) { const ids = s.aufgaben.map((a) => a.id), doppelt = ids.find((x, i) => ids.indexOf(x) !== i); if (doppelt) throw new Error(`Aufgaben „${s.id}“: Kennung „${doppelt}“ kommt doppelt vor`); }
  return { ...inhalte, kreislauf };
}
