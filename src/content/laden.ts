import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { Klimazone, Kontinent, Quelle, Thema } from './schema.ts';

function lies<T extends z.ZodType>(ordner: string, datei: string, schema: T): z.infer<T> {
  const r = schema.safeParse(parse(readFileSync(join(ordner, datei), 'utf8')));
  if (!r.success) throw new Error(`content/${datei} ist ungültig:\n${z.prettifyError(r.error)}`);
  return r.data;
}
/** Liest und prüft alle Inhalte. Nur beim Bauen und in Tests, nie im Browser. */
export function ladeInhalte(ordner: string) {
  const quellen = lies(ordner, 'quellen.yaml', z.array(Quelle)), kontinente = lies(ordner, 'kontinente.yaml', z.array(Kontinent)), klimazonen = lies(ordner, 'klimazonen.yaml', z.array(Klimazone)), klimathemen = lies(ordner, 'themen/klima.yaml', z.array(Thema));
  for (const [name, ids] of [['quellen', quellen.map((q) => q.id)], ['themen/klima', klimathemen.map((t) => t.id)], ['kontinente', kontinente.map((k) => k.id)], ['klimazonen', klimazonen.map((k) => String(k.nr))]] as const) if (new Set(ids).size !== ids.length) throw new Error(`content/${name}.yaml: doppelte Kennung`);
  return { quellen, kontinente, klimazonen, klimathemen };
}
