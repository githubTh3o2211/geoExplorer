# Lizenzen

## Geodaten

| Quelle | Lizenz | Pflicht |
|---|---|---|
| Natural Earth | gemeinfrei | keine, Nennung erwünscht |
| Weltbank, World Development Indicators | CC BY 4.0 | Nennung, Hinweis auf Änderungen |
| The World Factbook | gemeinfrei | keine |
| Wikidata | CC0 1.0 | keine |
| NOAA NCEI, ETOPO 2022 | gemeinfrei | keine, Nennung erbeten |
| Beck et al., Köppen-Geiger-Karten | CC BY 4.0 | Nennung der Veröffentlichung, Hinweis auf Änderungen |
| Bird und Ahlenius, Plattengrenzen PB2002 | ODC-By 1.0 | Nennung |
| USGS, Erdbebenkatalog | gemeinfrei | keine, Nennung erbeten |
| NOAA NCEI, Vulkane | gemeinfrei | keine, Nennung erbeten |
| CHELSA V2.1, Klimatologien | CC0 1.0 | keine, Nennung erbeten |
| ERA5 über WeatherBench 2 | Copernicus-Lizenz | Nennung mit Hinweis auf Änderungen |
| NASA GISTEMP | gemeinfrei | keine, Nennung erbeten |
| NOAA GML, CO₂ am Mauna Loa | gemeinfrei | keine, Nennung erbeten |
| NOAA CPC, Oceanic Niño Index | gemeinfrei | keine, Nennung erbeten |
| Scotese und Wright, PALEOMAP | CC BY 4.0 | Nennung beider Veröffentlichungen, Hinweis auf Änderungen |
| Internationale Kommission für Stratigraphie, Zeittafel | CC BY 4.0 | Nennung, Hinweis auf Änderungen |
| NOAA NCEI, World Ocean Atlas 2023 | gemeinfrei | keine, Nennung erbeten |
| NOAA AOML und University of Miami, Global Drifter Program | CC BY 4.0 | Nennung der Veröffentlichung, Hinweis auf Änderungen |
| NOAA Laboratory for Satellite Altimetry, Meeresspiegel | gemeinfrei | Nennung im vorgegebenen Wortlaut erbeten |
| HydroATLAS, BasinATLAS und RiverATLAS 1.0 | CC BY 4.0 | Nennung der Veröffentlichung, Hinweis auf Änderungen |
| U.S. Geological Survey, Tabelle zum Wasserkreislauf | gemeinfrei | keine, Nennung erbeten |
| RESOLVE, Ecoregions 2017 | CC BY 4.0 | Nennung der Veröffentlichung, Hinweis auf Änderungen |
| EcoregionsTreeFinder, Baumarten je Ökoregion | CC BY 4.0 | Nennung der Veröffentlichung, Hinweis auf Änderungen |
| University of Maryland, Landnutzung LUH3 v1.2 | CC BY 4.0, siehe unten | Nennung, Hinweis auf Änderungen |
| Europäische Kommission (JRC), GHS-POP R2023A | CC BY 4.0 | Nennung, Hinweis auf Änderungen |
| Vereinte Nationen, Bevölkerung (WPP 2024), Städte (WUP 2025) und Wanderung (2024) | CC BY 3.0 IGO | Nennung, Hinweis auf Änderungen |
| ETH Zürich, CShapes 2.0 | CC BY-NC-SA 4.0, siehe unten | Nennung, **nicht kommerziell**, gleiche Lizenz |
| Flanders Marine Institute, Maritime Boundaries v12 | CC BY 4.0 | Nennung, Hinweis auf Änderungen |
| GBIF, nur Datensätze unter CC0 | CC0 1.0 | keine, Nennung erbeten |
| Bundesamt für Kartographie und Geodäsie: VG250-EW, DLM250, GN250, DGM200 | Datenlizenz Deutschland, Namensnennung 2.0 | Nennung mit Jahr und Verweis auf die Lizenz, Hinweis auf Änderungen |
| Statistische Ämter, Zensus 2022 | Nutzung mit Quellenangabe | Nennung |
| Eurostat, Kreisdaten | CC BY 4.0 | Nennung, Hinweis auf Änderungen |
| Deutscher Wetterdienst, Raster 1991 bis 2020 | CC BY 4.0 | Nennung, Hinweis auf Änderungen |
| Copernicus DEM GLO-30 | freie Lizenz für GLO-30 | Nennung im vorgegebenen Wortlaut |
| Dziewonski und Anderson, PREM | Zahlenwerte aus einer Fachveröffentlichung | Nennung der Veröffentlichung |
| flag-icons | MIT | Lizenztext beilegen |

Den genauen Wortlaut der Nennungen enthält [DATA_SOURCES.md](DATA_SOURCES.md). Die Anwendung zeigt sie auf der Seite „Quellen“.

**Änderungen an den Daten:** Umrisse sind vereinfacht, Höhen gemittelt, Klima- und Meeresraster umgepackt oder auf gröbere Zellen gemittelt, Kennzahlen gerundet dargestellt. Flussgebiete sind vereinfacht, ihre Namen und Zielmeere stehen nicht in HydroATLAS, sondern stammen aus Natural Earth und `config/flussgebiete.yaml`. Einzelne Angaben sind nach `config/staaten.yaml` berichtigt.

Wer `geodaten/` weitergibt, muss die Nennungen mitgeben. Karten im PNG-Export enthalten Daten derselben Quellen, bei Veröffentlichung gehören die Nennungen dazu.

**HydroATLAS** enthält einzelne Spalten unter der strengeren ODbL, etwa zu Böden und Straßen. Die Datenkette liest diese Spalten nicht aus. Wer weitere Spalten nutzt, muss vorher deren Lizenz im HydroATLAS-Katalog prüfen.

**LUH3** steht auf Zenodo unter CC BY 4.0. In der Datei selbst heißt es dagegen „Attribution ‚Share Alike‘ 4.0“, der Verweis führt aber auf CC BY 4.0. Bis das geklärt ist, gelten die abgeleiteten Dateien `geodaten/leben/nutzung-*.dat` und die Zahlen zur Landnutzung in `regionen.json` vorsorglich als CC BY-SA 4.0. Für Quelltext und Texte hat das keine Folgen.

**CShapes 2.0** ist die einzige Quelle mit einem Verbot kommerzieller Nutzung. Es betrifft `geodaten/politik/grenzen.json` und Bilder der historischen Karte, nicht den Quelltext. Die Datei liegt nicht im Repository, jeder erzeugt sie selbst. Wer die Anwendung kommerziell einsetzen will, muss sie weglassen oder die Erlaubnis der Urheber einholen. Dieselben Daten stehen im R-Paket `cshapes` unter der GPL. Dieses Projekt richtet sich nach der strengeren Angabe auf der Projektseite.

**Marine Regions** bittet darum, die Rohdaten nicht an anderer Stelle zum Herunterladen anzubieten. Die Anwendung nutzt nur eine stark vereinfachte Fassung.

**GBIF** vermittelt Daten vieler Anbieter unter verschiedenen Lizenzen. Die Abfrage lässt nur Datensätze unter CC0 zu.

## Programme und Schriften

Die ausgelieferten Bibliotheken stehen unter MIT, ISC, BSD oder Apache 2.0, die Schriften Archivo und STIX Two Text unter der SIL Open Font License 1.1. Alle Lizenztexte stehen in `public/drittlizenzen.txt`, erzeugt mit `npm run doku`, und sind in der Anwendung über „Quellen“ erreichbar. Zwei Pakete (`murmurhash-js`, `commander`) liefern keinen Lizenztext mit, beide geben MIT an.

Nur zum Entwickeln dienen TypeScript und Playwright (Apache 2.0), axe-core (MPL 2.0), Vite, Vitest, geotiff (MIT), pbf und vector-tile (BSD), topojson-server und topojson-simplify (ISC) sowie xz-decompress (MIT).

## Eigene Arbeit

Quelltext: MIT. Texte in `content/` und `docs/`: CC BY 4.0.

`src/components/SearchBox.tsx` und `src/app/App.tsx` sind nach dem Vorbild des History Explorers entstanden, der unter GPL-3.0 steht. Der Rechteinhaber hat am 28. Dezember 2026 bestätigt, alle Rechte daran zu halten. Hier stehen diese Teile unter MIT.

## Offene Punkte

- Der Widerspruch in den Lizenzangaben von LUH3 lässt sich nur durch Rückfrage bei den Urhebern klären.
- Der Artikel zu den Klimakarten (DOI 10.1038/s41597-023-02549-6) antwortete auf die automatische Linkprüfung mit 503. Der Link ist von Hand zu prüfen.
