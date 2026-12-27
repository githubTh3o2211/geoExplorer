# GIS-Formate

## Export

| Format | Inhalt |
|---|---|
| GeoJSON (RFC 7946) | Eigene Punkte, aktuelle Messung und Umriss des gewählten Gebiets. WGS 84, Reihenfolge Länge, Breite. |
| PNG | Der sichtbare Kartenausschnitt |

## Import

Es gibt noch keinen Import. Er gehört zu Phase 7. Geplant sind GeoJSON und CSV, danach KML, GPX und GeoTIFF, später Shapefile und GeoPackage.

Anforderungen an jeden Import:

- Die Datei bleibt im Browser und wird nicht hochgeladen.
- Größe, Anzahl der Objekte und Verschachtelung sind begrenzt.
- XML wird ohne externe Verweise gelesen, Archive werden gegen übergroßen Inhalt und Pfade nach außen geschützt.
- Texte aus Dateien erscheinen nie als HTML.
- Ein unbekanntes Koordinatensystem führt zu einer Rückfrage, nicht zu einer stillen Annahme.

## Interne Formate in `geodaten/`

| Dateien | Format |
|---|---|
| `karten/*.json`, `adm1/*.json` | TopoJSON für Flächen und Linien. Punktdaten wie Erdbeben und Vulkane sind einfache JSON-Listen, ihre Spalten stehen in `src/geo/ebenen.ts`. |
| `hoehe/{z}/{x}/{y}.png` | Höhenkacheln in Web-Mercator, 512 Bildpunkte, Zoomstufe 0 bis 5. Höhe in Metern = Rot × 256 + Grün − 32 768. Land unter dem Meeresspiegel ist auf 1 m gesetzt, damit es nicht als Meer erscheint. |
| `relief/hoehe.dat` | Mittlere Höhe je Zelle, 4096 × 2048, Zeilen von Nord nach Süd ab 180° West |
| `relief/schwelle.dat` | Meeresspiegel in Metern, ab dem die Zelle überflutet ist, gleiches Raster |
| `relief/maske.dat` | 0 Land oder Meer, 1 See, 2 Eis, gleiches Raster |
| `klima/*.dat` | Köppen-Geiger-Klasse 1 bis 30, 0 für Wasser, 3600 × 1800. Dateiname: Anfangsjahr, bei Projektionen mit Szenario. |
| `klima/monat/{t,p}-MM.dat` | 1440 × 720 Zellen (0,25 Grad). Temperatur in Zehntelgrad, Niederschlag in Zehntelmillimetern. MM = 00 ist das Jahr, dort steht der Niederschlag in ganzen Millimetern. −32 768 heißt ohne Wert. |
| `klima/wind.dat` | Luftdruck in Zehntelhektopascal, Wind nach Osten und nach Norden in cm/s, je zwölf Monate mit 121 Breiten und 240 Längen (1,5 Grad), erste Spalte 180° West |
| `klima/anteile.json`, `klima/reihen.json` | Flächenanteile der Klimagruppen je Zeitraum, Messreihen als Paare aus Jahr und Wert |
| `laender.json`, `reihen/*.json` | Kennzahlen je Staat und Zeitreihen, Typen in `src/content/laender.ts` |

`.dat`-Dateien sind mit Deflate ohne Kopf gepackt. Bei 16 Bit stehen je Zeile Differenzen zum Nachbarwert, zuerst alle hohen, dann alle niedrigen Bytes. Lesen: `src/geo/raster.ts`, Schreiben: `scripts/daten/werkzeug.mjs`.

## Koordinatensysteme

Alle Koordinaten sind WGS 84 (EPSG:4326). Die flache Karte zeichnet in Web-Mercator (EPSG:3857), gemessen wird auf dem Ellipsoid.
