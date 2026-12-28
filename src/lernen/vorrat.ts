import { gelaende, klimaorte, klimazonen } from '../content';
import { ladeLaender } from '../content/laender';
import { ladeJson } from '../geo/raster';
import type { Ort } from '../geo/suche';
import { klimaBei, type Klima } from '../klima/daten';
import { baueFormen, type Form, type Gewaesser, type Landschaften } from './gelaende';
import type { Vorrat } from './quiz';

/** Daten für die Fragen. Klimaraster, Flüsse und Gebirge sind groß und kommen nur, wenn eine Runde sie braucht. */
export async function ladeVorrat(mitKlima: boolean, mitGelaende: boolean): Promise<Vorrat> {
  const klima = new Map<string, Klima>(), ladeKlima = mitKlima ? Promise.all(klimaorte.map(async (o) => { const k = await klimaBei(o.ort); if (k) klima.set(o.id, k); })) : null;
  const ladeFormen = async (): Promise<Form[]> => (mitGelaende ? baueFormen(gelaende, ...(await Promise.all([ladeJson<Gewaesser>('karten/gewaesser.json'), ladeJson<Landschaften>('karten/landschaften.json')]))) : []);
  const [d, orte, formen] = await Promise.all([ladeLaender(), ladeJson<Ort[]>('karten/orte.json'), ladeFormen(), ladeKlima]);
  return { laender: d.laender, orte, klima, klimaorte, klimazonen, gelaende: formen };
}
