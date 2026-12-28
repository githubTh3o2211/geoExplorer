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
| `erde/hoehe/NNN.dat` | Geländemodell vor NNN Millionen Jahren, 360 × 181 Punkte (1 Grad), erste Zeile 90° Nord, erste Spalte 180° West, Meter |
| `erde/drehung.dat` | Drehung je Platte und Zeitschritt als Quaternion, vier Werte von −32 767 bis 32 767 |
| `erde/platten-frueher.json` | Kontinentblöcke und heutige Küsten: Platte, Alter der Kruste in Millionen Jahren, Punkte |
| `erde/zeittafel.json` | Zeitabschnitte mit Rang, Alter und Farbe |
| `erde/bewegung.json` | Heutige Plattengrenzen mit Art und Bewegung, Winkelgeschwindigkeit je Platte |
| `erde/beben-tief.dat` | Beben ab Magnitude 5,5 als fünf Spalten: Länge und Breite in Hundertstelgrad, Tiefe in Zehntelkilometern, Magnitude mal 100, Tage seit 1970 |
| `meer/t-MM.dat`, `meer/salz.dat` | Temperatur und Salzgehalt der Oberfläche in Hundertstel °C und g/kg, 360 × 180 Zellen (1 Grad). MM = 00 ist das Jahr. −32 768 heißt ohne Wert. |
| `meer/profil.dat` | Jahresmittel in 33 Tiefen, erst Temperatur, dann Salzgehalt, je 360 × 180 Zellen. Die Tiefen stehen in `infos.json`. |
| `meer/strom-MM.dat` | Strömung nach Osten, danach nach Norden in cm/s, 720 × 316 Zellen (0,5 Grad) von 85° Nord bis 73° Süd |
| `meer/namen.dat`, `meer/infos.json` | Nummer des Meeres je Zelle (0,25 Grad). Namen, Tiefen, Meeresspiegel je Jahr, Anteile des Meeresbodens nach Tiefe |
| `wasser/gebiete.dat` | Nummer des Teilgebiets plus 1 je Zelle, 0 für Meer und Antarktis, 3600 × 1800 (0,1 Grad) |
| `wasser/umrisse.json` | TopoJSON mit vereinfachten Umrissen, Ebene `gebiete`, Eigenschaft `nr` |
| `wasser/laeufe.dat` | Punkte der Hauptflüsse in Hundertstelgrad, erst alle Längen, dann alle Breiten. `punkte` in `gebiete.json` sagt, wie viele zu welchem Teilgebiet gehören. |
| `wasser/gebiete.json` | Je Teilgebiet eine Spalte: nächstes Gebiet flussabwärts, Fläche, Abfluss, Grundwassertiefe, Seen- und Gletscheranteil, Flussname, Ziel |
| `leben/regionen.dat` | Nummer der Ökoregion plus 1 je Zelle, 0 für Meer und Seen, 3600 × 1800 (0,1 Grad) |
| `leben/regionen.json` | Je Ökoregion Name, Lebensraum, Reich, Zustand, Fläche und Baumarten, je Lebensraum Klimaspannen, Klimaraum und Nutzung, Landnutzung der Erde je Jahr |
| `leben/nutzung-JJJJ.dat` | Anteil von Acker und Weide in halben Prozent, zwei Felder nacheinander, je 1440 × 720 Zellen (0,25 Grad). 255 heißt ohne Wert. |
| `leben/arten.json`, `leben/riffe.json` | Funde je Art als Länge, Breite, Anzahl. Riffe als GeoJSON-Linien |
| `mensch/dichte-JJJJ.dat` | Einwohner je km² als Stufe, 3600 × 1800 (0,1 Grad): 255 Meer, 0 unbewohnt, sonst `0,05 · 2^((Stufe − 1) / 11)` |
| `mensch/land/*.json` | Je Land und für die Welt (`WLD`) Kennzahlen und Altersaufbau für jedes Jahr von 1950 bis 2100, Wanderung 1990 und 2024. Typ `Landwerte` in `src/mensch/daten.ts` |
| `mensch/karte.json` | Mittleres Alter, Kinder je Frau und Wanderungssaldo aller Länder in Schritten von fünf Jahren |
| `mensch/staedte.json` | Städte mit Name, Land, Länge, Breite, Hauptstadt ja oder nein und Einwohnern in Tausend von 1975 bis 2050 |
| `karten/strassen.json`, `karten/bahnen.json` | TopoJSON mit einem Objekt je Rang: 0 Hauptnetz, 1 Nebennetz |
| `karten/haefen.json`, `karten/flughaefen.json` | Name, Länge, Breite, Rang (klein heißt bedeutend), bei Flughäfen dazu das Kürzel der IATA |
| `wirtschaft/karte.json` | Sechs Kennzahlen je Land, ein Wert für jedes Jahr ab 1990, `null` ohne Angabe |
| `wirtschaft/profile.json` | Stromquellen und Beschäftigte je Land und für die Welt (`WLD`) als Zeilen aus Jahr und Anteilen in %. Jahre mit unvollständigen Anteilen fehlen |
| `politik/grenzen.json` | `namen`: je Gebietscode Namen mit dem Tag, ab dem sie gelten. `karte`: TopoJSON `gebiete`, je Zeitraum mit `von` und `bis` als JJJJMMTT, Status, Code des herrschenden Staats und Fläche |
| `politik/meer.json` | TopoJSON `zonen` mit Art, Staaten, Gebieten und Fläche, große Zonen zuerst |
| `politik/antarktis.json` | GeoJSON mit den Sektoren der sieben Staaten |
| `deutschland/flaechen.json`, `deutschland/gemeinden.json` | TopoJSON mit Ländern und Kreisen, dazu alle Gemeinden. `id` ist der amtliche Schlüssel mit 2, 5 oder 8 Stellen |
| `deutschland/werte.json`, `deutschland/reihen.json` | Kennwerte je Gebiet in der Reihenfolge von `felder`, `null` ohne Angabe. Zeitreihen je Land und Kreis zu Einwohnern, Wirtschaftsleistung und Beschäftigten. Typen in `src/heimat/daten.ts` |
| `deutschland/gewaesser.json`, `verkehr.json`, `schutz.json` | TopoJSON mit Flüssen und Seen, Straßen und Bahnen nach Rang, Schutzgebieten nach Art |
| `deutschland/orte.json`, `landschaften.json`, `suche.json` | Listen mit Namen und Punkten, Spalten in `src/heimat/daten.ts` und `src/geo/suche.ts` |
| `deutschland/saarland.json`, `saarland-namen.json` | Genauere Umrisse, Gewässer, Straßen und Flächennutzung für das Saarland, dazu Ortsteile und Bauwerke |
| `deutschland/hoehe/de`, `deutschland/hoehe/sl` | Höhenkacheln wie oben, dazu im Blaukanal Viertelmeter: Deutschland in den Zoomstufen 4 bis 8 aus dem DGM200, das Saarland in den Stufen 8 bis 11 aus Copernicus GLO-30 |
| `laender.json`, `reihen/*.json` | Kennzahlen je Staat und Zeitreihen, Typen in `src/content/laender.ts` |

`.dat`-Dateien sind mit Deflate ohne Kopf gepackt. Bei 16 Bit stehen je Zeile Differenzen zum Nachbarwert, zuerst alle hohen, dann alle niedrigen Bytes. Lesen: `src/geo/raster.ts`, Schreiben: `scripts/daten/werkzeug.mjs`.

## Koordinatensysteme

Alle Koordinaten sind WGS 84 (EPSG:4326). Die flache Karte zeichnet in Web-Mercator (EPSG:3857), gemessen wird auf dem Ellipsoid.
