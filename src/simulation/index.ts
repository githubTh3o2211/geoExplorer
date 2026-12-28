import type { Modell } from './modell';
import { beben } from './modelle/Beben';
import { bevoelkerung } from './modelle/Bevoelkerung';
import { fluss } from './modelle/Fluss';
import { klimazonen } from './modelle/Klimazonen';
import { stadt } from './modelle/Stadt';
import { gletscher } from './modelle/Gletscher';
import { wasserhaushalt } from './modelle/Wasserhaushalt';
import { meeresspiegel } from './modelle/Meeresspiegel';
import { platten } from './modelle/Platten';
import { vulkan } from './modelle/Vulkan';
import { treibhaus } from './modelle/Treibhaus';

/** Alle Modelle. Jedes braucht einen Eintrag mit derselben Kennung in content/simulationen.yaml. */
export const MODELLE = new Map([platten, vulkan, beben, klimazonen, treibhaus, meeresspiegel, gletscher, fluss, wasserhaushalt, bevoelkerung, stadt].map((m) => [m.id, m as unknown as Modell]));
