import type { Modell } from './modell';
import { beben } from './modelle/Beben';
import { bevoelkerung } from './modelle/Bevoelkerung';
import { fluss } from './modelle/Fluss';
import { gletscher } from './modelle/Gletscher';
import { treibhaus } from './modelle/Treibhaus';

/** Alle Modelle. Jedes braucht einen Eintrag mit derselben Kennung in content/simulationen.yaml. */
export const MODELLE = new Map([beben, treibhaus, gletscher, fluss, bevoelkerung].map((m) => [m.id, m as unknown as Modell]));
