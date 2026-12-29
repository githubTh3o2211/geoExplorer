import { arten, kartenthemen, deutschlandthemen, saarlandthemen, bevoelkerungsthemen, wirtschaftsthemen, politikthemen, organisationen, konflikte, klimaorte, gelaende, lernpfade, lehrplaene, simulationen, aufgabensaetze, ereignisse, geologiethemen, klimathemen, klimazonen, kontinente, kreislauf, lebensraeume, lebensthemen, meeresthemen, quellen, stroemungen, wasserthemen, zeitabschnitte, zeitthemen } from 'virtual:inhalte';
import type { Datenart } from './schema';

export { arten, kartenthemen, deutschlandthemen, saarlandthemen, bevoelkerungsthemen, wirtschaftsthemen, politikthemen, organisationen, konflikte, klimaorte, gelaende, lernpfade, lehrplaene, simulationen, aufgabensaetze, ereignisse, geologiethemen, klimathemen, klimazonen, kontinente, kreislauf, lebensraeume, lebensthemen, meeresthemen, quellen, stroemungen, wasserthemen, zeitabschnitte, zeitthemen };
/** Fachmodule in der Reihenfolge des Menüs */
export const MODULE = [
  { pfad: '/karten', titel: 'Karte und Erde', satz: 'Baue aus echten Höhendaten eine Karte des Saarlands, miss Entfernungen und zeichne Höhenprofile. Dazu Gradnetz, Tag und Nacht, Maßstab und Kartenlesen.', themen: kartenthemen },
  { pfad: '/geologie', titel: 'Geologie', satz: 'Platten, Erdbeben und Vulkane auf einer Karte, dazu Schnitte durch Subduktionszonen und der Aufbau der Erde bis zum Kern.', themen: geologiethemen },
  { pfad: '/erdgeschichte', titel: 'Erdgeschichte', satz: 'Die Lage der Kontinente in den letzten 540 Millionen Jahren und der Weg jedes heutigen Ortes dorthin.', themen: zeitthemen },
  { pfad: '/klima', titel: 'Klima', satz: 'Temperatur, Regen, Luftdruck und Wind im Jahreslauf, mit Klimadiagrammen für jeden Ort.', themen: klimathemen },
  { pfad: '/ozeane', titel: 'Ozeane', satz: 'Strömungen, Wassertemperatur, Salzgehalt und Meeresboden, mit Tiefenprofilen für jede Stelle im Meer.', themen: meeresthemen },
  { pfad: '/wasser', titel: 'Wasser an Land', satz: 'Der Weg eines Regentropfens von jedem Ort bis zum Meer, Flussgebiete, Grundwasser, Gletscher und der Wasserkreislauf in Zahlen.', themen: wasserthemen },
  { pfad: '/leben', titel: 'Lebensräume', satz: 'Vom Regenwald bis zur Tundra: Welches Klima, welche Pflanzen und Tiere zu jedem Ort gehören und wie Menschen das Land seit 850 verändert haben.', themen: lebensthemen },
  { pfad: '/bevoelkerung', titel: 'Bevölkerung', satz: 'Wo Menschen leben, wie alt sie sind, wohin sie ziehen und wie Städte wachsen, von 1950 bis zur Projektion für 2100.', themen: bevoelkerungsthemen },
  { pfad: '/wirtschaft', titel: 'Wirtschaft und Verkehr', satz: 'Wovon Menschen leben, woraus Strom entsteht, wie Länder handeln und wo Straßen, Bahnen, Häfen und Flughäfen liegen.', themen: wirtschaftsthemen },
  { pfad: '/politik', titel: 'Politische Geografie', satz: 'Bündnisse und Staatsformen, Grenzen seit 1886, Meereszonen, Antarktis und umstrittene Gebiete mit den Sichten der Beteiligten.', themen: politikthemen },
  { pfad: '/deutschland', titel: 'Deutschland', satz: 'Alle Länder, Kreise und Gemeinden auf einer Karte: Bevölkerung, Mieten, Wirtschaft, Klima, Landschaften und Schutzgebiete, mit Vergleich und Ranglisten.', themen: deutschlandthemen },
  { pfad: '/saarland', titel: 'Saarland', satz: '52 Gemeinden mit ihren Ortsteilen, Höhen, Flüssen und Wäldern, dazu der Landkreis St. Wendel und der Bostalsee aus der Nähe.', themen: saarlandthemen },
];
export const klima = new Map(klimazonen.map((k) => [k.nr, k]));
export const quelle = new Map(quellen.map((q) => [q.id, q]));
export const DATENART: Record<Datenart, string> = { messung: 'Messwerte', schaetzung: 'Schätzungen', modell: 'Modellergebnis', prognose: 'Projektion', historisch: 'Historische Daten', karte: 'Kartendaten', zusammenstellung: 'Zusammenstellung' };
export const KLIMAGRUPPE = { A: 'Tropisch', B: 'Trocken', C: 'Gemäßigt', D: 'Kontinental', E: 'Polar' } as const;
/** Zeiträume der Klimakarten. Ab 2041 sind es Projektionen für angenommene Szenarien. */
export const KLIMASTAENDE = [
  { id: '1901', name: '1901 bis 1930', projektion: false }, { id: '1931', name: '1931 bis 1960', projektion: false }, { id: '1961', name: '1961 bis 1990', projektion: false }, { id: '1991', name: '1991 bis 2020', projektion: false },
  ...(['2041', '2071'] as const).flatMap((z) => ([['126', 'niedriger Ausstoß, SSP1-2.6'], ['245', 'mittlerer Ausstoß, SSP2-4.5'], ['370', 'hoher Ausstoß, SSP3-7.0'], ['585', 'sehr hoher Ausstoß, SSP5-8.5']] as const).map(([s, n]) => ({ id: `${z}-${s}`, name: `${z === '2041' ? '2041 bis 2070' : '2071 bis 2099'}, ${n}`, projektion: true }))),
];
