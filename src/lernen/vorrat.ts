import { klimaorte, klimazonen } from '../content';
import { ladeLaender } from '../content/laender';
import { ladeJson } from '../geo/raster';
import type { Ort } from '../geo/suche';
import { klimaBei, type Klima } from '../klima/daten';
import type { Vorrat } from './quiz';

/** Daten für die Fragen. Die Klimaraster sind groß und kommen nur, wenn eine Runde sie braucht. */
export async function ladeVorrat(mitKlima: boolean): Promise<Vorrat> {
  const klima = new Map<string, Klima>(), ladeKlima = mitKlima ? Promise.all(klimaorte.map(async (o) => { const k = await klimaBei(o.ort); if (k) klima.set(o.id, k); })) : null;
  const [d, orte] = await Promise.all([ladeLaender(), ladeJson<Ort[]>('karten/orte.json'), ladeKlima]);
  return { laender: d.laender, orte, klima, klimaorte, klimazonen };
}
