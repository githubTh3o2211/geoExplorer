import type { Datenart } from './schema';
import type { Kennzahl } from './laender';
import { NBSP, ganz, gross, zahl } from '../geo/format';

export interface KennzahlInfo {
  name: string; einheit: string; art: Datenart; erklaerung: string;
  /** Klassengrenzen der Karte. Fehlen sie, eignet sich die Kennzahl nicht für Flächenfarben (absolute Mengen). */
  klassen?: number[]; skala?: 'folge' | 'zweiseitig';
  zeige?: (v: number) => string;
}
const p = (v: number) => `${zahl(v)}${NBSP}%`;
const dreistellig = (v: number) => v.toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
export const KENNZAHLEN: Record<Kennzahl, KennzahlInfo> = {
  bev: { name: 'Bevölkerung', einheit: 'Einwohner', art: 'schaetzung', erklaerung: 'Alle Menschen, die in einem Land leben, unabhängig von der Staatsangehörigkeit. Schätzung zur Jahresmitte.', zeige: (v) => gross(v) },
  wachstum: { name: 'Bevölkerungswachstum', einheit: '% im Jahr', art: 'schaetzung', erklaerung: 'Veränderung gegenüber dem Vorjahr durch Geburten, Sterbefälle und Wanderung.', klassen: [-0.5, 0, 0.5, 1, 2, 3], skala: 'zweiseitig', zeige: p },
  dichte: { name: 'Bevölkerungsdichte', einheit: 'Einwohner je km² Landfläche', art: 'schaetzung', erklaerung: 'Mittelwert über das ganze Land. Innerhalb eines Landes kann die Dichte stark schwanken.', klassen: [10, 25, 50, 100, 200, 500], skala: 'folge' },
  stadt: { name: 'Städtische Bevölkerung', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Anteil in Städten. Was als Stadt gilt, legt jedes Land selbst fest, der Vergleich ist deshalb ungenau.', klassen: [30, 45, 60, 70, 80, 90], skala: 'folge', zeige: p },
  leben: { name: 'Lebenserwartung', einheit: 'Jahre bei Geburt', art: 'schaetzung', erklaerung: 'So alt würde ein Neugeborenes im Mittel, wenn die Sterblichkeit des Jahres gleich bliebe.', klassen: [60, 65, 70, 75, 80], skala: 'folge', zeige: (v) => `${zahl(v)}${NBSP}Jahre` },
  kinder: { name: 'Kinder je Frau', einheit: 'zusammengefasste Geburtenziffer', art: 'schaetzung', erklaerung: 'Bei rund 2,1 bleibt eine Bevölkerung ohne Wanderung langfristig gleich groß.', klassen: [1.5, 2.1, 3, 4, 5], skala: 'folge' },
  geburten: { name: 'Geburtenrate', einheit: 'je 1000 Einwohner', art: 'schaetzung', erklaerung: 'Lebendgeborene im Jahr je 1000 Einwohner.' },
  sterbe: { name: 'Sterberate', einheit: 'je 1000 Einwohner', art: 'schaetzung', erklaerung: 'Gestorbene im Jahr je 1000 Einwohner. Sie hängt stark vom Altersaufbau ab.' },
  a0: { name: 'Unter 15 Jahre', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Anteil der Kinder und Jugendlichen.', klassen: [15, 20, 25, 30, 40], skala: 'folge', zeige: p },
  a15: { name: '15 bis 64 Jahre', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Anteil im Alter von 15 bis 64 Jahren.', zeige: p },
  a65: { name: '65 Jahre und älter', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Anteil der älteren Menschen.', klassen: [3, 5, 10, 15, 20], skala: 'folge', zeige: p },
  wander: { name: 'Wanderungssaldo', einheit: 'Personen im Jahr', art: 'schaetzung', erklaerung: 'Zuzüge minus Fortzüge. Negativ heißt, dass mehr Menschen das Land verlassen haben.', zeige: (v) => (v > 0 ? '+' : '') + gross(v) },
  flaeche: { name: 'Fläche', einheit: 'km²', art: 'zusammenstellung', erklaerung: 'Gesamtfläche mit Binnengewässern.', zeige: (v) => `${ganz(v)}${NBSP}km²` },
  land: { name: 'Landfläche', einheit: 'km²', art: 'zusammenstellung', erklaerung: 'Fläche ohne Binnengewässer.', zeige: (v) => `${ganz(v)}${NBSP}km²` },
  wald: { name: 'Waldfläche', einheit: '% der Landfläche', art: 'schaetzung', erklaerung: 'Flächen ab 0,5 ha mit Bäumen über 5 m Höhe. Obstplantagen zählen nicht.', klassen: [5, 15, 30, 45, 60], skala: 'folge', zeige: p },
  agrar: { name: 'Landwirtschaftsfläche', einheit: '% der Landfläche', art: 'schaetzung', erklaerung: 'Äcker, Dauerkulturen und Weideland.', klassen: [10, 25, 40, 55, 70], skala: 'folge', zeige: p },
  bip: { name: 'Bruttoinlandsprodukt', einheit: 'US-Dollar, laufende Preise', art: 'schaetzung', erklaerung: 'Wert aller Waren und Dienstleistungen, die in einem Jahr im Land hergestellt wurden.', zeige: (v) => gross(v, 'US-Dollar') },
  bipk: { name: 'Bruttoinlandsprodukt je Kopf', einheit: 'US-Dollar, laufende Preise', art: 'schaetzung', erklaerung: 'Durchschnitt je Einwohner. Er sagt nichts darüber, wie das Einkommen verteilt ist.', klassen: [1000, 2500, 5000, 10000, 25000, 50000], skala: 'folge', zeige: (v) => `${ganz(v)}${NBSP}US-Dollar` },
  bipp: { name: 'BIP je Kopf nach Kaufkraft', einheit: 'internationale Dollar', art: 'schaetzung', erklaerung: 'Rechnet heraus, dass Waren in verschiedenen Ländern unterschiedlich viel kosten. Für den Vergleich des Lebensstandards besser geeignet.', klassen: [2500, 5000, 10000, 20000, 40000, 60000], skala: 'folge', zeige: (v) => `${ganz(v)}${NBSP}int. Dollar` },
  s1: { name: 'Landwirtschaft, Forst, Fischerei', einheit: '% des BIP', art: 'schaetzung', erklaerung: 'Beitrag des primären Sektors zur Wirtschaftsleistung.', klassen: [2, 5, 10, 20, 30], skala: 'folge', zeige: p },
  s2: { name: 'Industrie und Bau', einheit: '% des BIP', art: 'schaetzung', erklaerung: 'Beitrag des sekundären Sektors zur Wirtschaftsleistung, einschließlich Bergbau.', zeige: p },
  s3: { name: 'Dienstleistungen', einheit: '% des BIP', art: 'schaetzung', erklaerung: 'Beitrag des tertiären Sektors zur Wirtschaftsleistung.', zeige: p },
  renten: { name: 'Erträge aus Rohstoffen', einheit: '% des BIP', art: 'schaetzung', erklaerung: 'Einnahmen aus Öl, Gas, Kohle, Erzen und Holz abzüglich der Förderkosten. Hohe Werte zeigen eine starke Abhängigkeit.', klassen: [1, 3, 10, 20, 35], skala: 'folge', zeige: p },
  hdi: { name: 'Index der menschlichen Entwicklung', einheit: 'HDI von 0 bis 1', art: 'schaetzung', erklaerung: 'Fasst Lebenserwartung, Schulbildung und Einkommen je Kopf zusammen. Unter 0,55 gilt die Entwicklung als niedrig, ab 0,8 als sehr hoch. Wie ungleich ein Land ist, zeigt der Wert nicht.', klassen: [0.55, 0.7, 0.8, 0.9], skala: 'folge', zeige: dreistellig },
  gini: { name: 'Ungleichheit der Einkommen', einheit: 'Gini-Index von 0 bis 100', art: 'schaetzung', erklaerung: '0 heißt, alle haben gleich viel. 100 heißt, eine Person hat alles. Einige Länder erheben das Einkommen, andere die Ausgaben. Ausgaben sind gleichmäßiger verteilt, deshalb sind solche Werte nur mit Vorsicht vergleichbar.', klassen: [28, 32, 36, 40, 48], skala: 'folge' },
  strom: { name: 'Zugang zu Strom', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Anteil der Menschen mit Stromanschluss.', klassen: [25, 50, 75, 90, 99], skala: 'folge', zeige: p },
  erneuerbar: { name: 'Erneuerbare Energie', einheit: '% des Endverbrauchs', art: 'schaetzung', erklaerung: 'Enthält auch Brennholz. Deshalb haben einige arme Länder sehr hohe Werte.', klassen: [5, 15, 30, 50, 75], skala: 'folge', zeige: p },
  internet: { name: 'Internetnutzung', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Anteil der Menschen, die das Internet in den letzten drei Monaten genutzt haben.', klassen: [25, 45, 65, 80, 90], skala: 'folge', zeige: p },
  pm25: { name: 'Feinstaub PM2,5', einheit: 'µg/m³ im Jahresmittel', art: 'modell', erklaerung: 'Mittlere Belastung der Bevölkerung, aus Messungen, Satellitendaten und Modellen. Die WHO empfiehlt höchstens 5 µg/m³. Hohe Werte entstehen auch durch Wüstenstaub.', klassen: [5, 10, 15, 25, 35, 50], skala: 'folge', zeige: (v) => `${zahl(v)}${NBSP}µg/m³` },
  co2: { name: 'CO₂-Ausstoß je Kopf', einheit: 't im Jahr', art: 'schaetzung', erklaerung: 'Ausstoß im eigenen Land ohne Landnutzung. Importierte Waren zählen beim Herstellerland.', klassen: [0.5, 1, 2.5, 5, 10, 15], skala: 'folge', zeige: (v) => `${zahl(v)}${NBSP}t` },
  wasser: { name: 'Zugang zu Trinkwasser', einheit: '% der Bevölkerung', art: 'schaetzung', erklaerung: 'Mindestens eine Grundversorgung: geschützte Quelle, höchstens 30 Minuten Weg hin und zurück.', klassen: [50, 65, 80, 90, 98], skala: 'folge', zeige: p },
  stress: { name: 'Wasserstress', einheit: '% der verfügbaren Süßwasservorräte', art: 'schaetzung', erklaerung: 'Entnahme von Süßwasser im Verhältnis zu dem, was jedes Jahr nachkommt, abzüglich des Bedarfs der Natur. Über 100 % heißt, dass zum Beispiel altes Grundwasser gepumpt oder Meerwasser entsalzt wird.', klassen: [10, 25, 50, 75, 100], skala: 'folge', zeige: p },
  vorrat: { name: 'Erneuerbares Süßwasser je Kopf', einheit: 'm³ im Jahr', art: 'schaetzung', erklaerung: 'Regen und Schnee, die im Land selbst Flüsse und Grundwasser speisen, je Einwohner. Zuflüsse aus Nachbarländern zählen nicht mit.', klassen: [500, 1000, 1700, 5000, 20000], skala: 'folge', zeige: (v) => `${ganz(v)}${NBSP}m³` },
  schutz: { name: 'Schutzgebiete an Land', einheit: '% der Landfläche', art: 'zusammenstellung', erklaerung: 'Von den Staaten gemeldete Schutzgebiete. Wie streng der Schutz ist, unterscheidet sich stark.', klassen: [5, 10, 17, 25, 35], skala: 'folge', zeige: p },
};
export const KARTENWERTE = (Object.keys(KENNZAHLEN) as Kennzahl[]).filter((k) => KENNZAHLEN[k].klassen);
export const wertText = (k: Kennzahl, v: number) => (KENNZAHLEN[k].zeige ?? zahl)(v);

/** Farbklassen von niedrig (dunkel) nach hoch (hell), auf dunklem Kartengrund. Die Helligkeit steigt gleichmäßig, das trägt auch bei Farbfehlsichtigkeit. */
const FOLGE = ['#1d4a5c', '#1f6675', '#2c8583', '#55a487', '#8fc08a', '#cbd894', '#fbeeb0'];
const ZWEI = ['#b3654f', '#d99c80', '#b9c7c4', '#8cc3c0', '#55a3a8', '#2f7f8c', '#1f5d6d'];
/** `n` Farben aus der Folge, gleichmäßig verteilt */
export const folge = (n: number) => Array.from({ length: n }, (_, j) => FOLGE[Math.round((j * (FOLGE.length - 1)) / (n - 1))]);
export function klassenfarben(k: Kennzahl): string[] {
  const i = KENNZAHLEN[k], n = (i.klassen?.length ?? 0) + 1;
  if (i.skala === 'zweiseitig') return ZWEI.slice(0, n);
  return folge(n);
}
export const klasseVon = (grenzen: number[], v: number) => { let i = 0; while (i < grenzen.length && v >= grenzen[i]) i++; return i; };
export const OHNE_WERT = '#3a4a50';
