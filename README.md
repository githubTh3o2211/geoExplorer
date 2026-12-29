# Geography Explorer

Geografie auf Globus und Karte, von der Grundschule bis zur Universität. Die Anwendung läuft vollständig auf dem eigenen Rechner, ohne Konto und nach der Einrichtung ohne Internet.

Stand 0.1.0: Der Geografie-Kern und die Module Klima, Geologie, Erdgeschichte, Ozeane, Wasser an Land, Lebensräume, Bevölkerung, Wirtschaft und Verkehr Politische Geografie sowie Deutschland und Saarland sind fertig, dazu das Lernsystem mit Quiz, Aufgaben und Lernpfaden und zwölf Simulationen. Was bis Version 1.0 fehlt, steht in der [Roadmap](docs/ROADMAP.md).

## Was es gibt

- **Globus** mit Relief über und unter Wasser. Der Meeresspiegel lässt sich von −11 000 bis +80 m verschieben. Dazu kommen Klimazonen, Platten, Erdbeben, Vulkane und ein Höhenprofil entlang jedes Breitenkreises.
- **Weltkarte** mit 20 Ebenen, drei Kartenbildern, Kugelansicht und räumlichem Gelände. Sie misst Strecken und Flächen auf dem Ellipsoid, zeigt Höhe und Koordinaten, färbt Länder nach Kennzahlen, speichert Punkte und Ansichten und exportiert PNG und GeoJSON.
- **Karte und Erde** mit einer Kartenwerkstatt: fünf Blätter aus dem Saarland mit Höhenlinien, Farbstufen, Maßstab, Legende und selbst gezogenem Höhenprofil.
- **Klima** mit Monatskarten zu Temperatur, Niederschlag, Luftdruck und Wind, Klimadiagrammen für jeden Ort der Erde und 26 Themen vom Passat bis zum Klimawandel.
- **Geologie** mit Plattengrenzen, Plattenbewegung, Erdbeben und Vulkanen, Schnitten durch Subduktionszonen und dem Aufbau der Erde bis zum Mittelpunkt.
- **Erdgeschichte** mit Karten der letzten 540 Millionen Jahre. Zu jedem heutigen Ort zeigt sie, wo er damals lag.
- **Ozeane** mit Wassertemperatur, Salzgehalt, Meeresboden und Strömungen aus Bojendaten. Jede Stelle im Meer zeigt, wie warm und salzig es dort bis in die Tiefe ist.
- **Wasser an Land** mit Einzugsgebieten, Abfluss, Grundwasser, Seen und Gletschern. Von jedem Ort aus zeigt die Karte den Weg eines Regentropfens bis zum Meer.
- **Lebensräume** vom Regenwald bis zur Tundra: was an jedem Ort von Natur aus wächst, bei welchem Klima, wo 14 Arten vorkommen und wie sich Äcker und Weiden seit dem Jahr 850 verändert haben.
- **Bevölkerung** von 1950 bis zur Projektion für 2100: wo Menschen leben, wie alt sie sind, woher sie kamen, wohin sie gingen und wie 898 Städte wachsen.
- **Wirtschaft und Verkehr** seit 1990: wovon Menschen leben, woraus Strom entsteht, wie viel Energie und Handel auf jedes Land entfallen, dazu Straßen, Bahnen, Häfen und Flughäfen.
- **Politische Geografie**: Bündnisse und Staatsformen, Grenzen für jedes Jahr von 1886 bis 2019, Meereszonen, Antarktis und umstrittene Gebiete mit den Sichten der Beteiligten.
- **Deutschland** mit 16 Ländern, 400 Kreisen und fast 11.000 Gemeinden: 18 Kennwerte von Miete bis Niederschlag auf der Karte, zwei Gebiete im Vergleich, Ranglisten, dazu Flüsse, Straßen, Bahnen und Schutzgebiete.
- **Saarland** bis zum Ortsteil, mit feinem Relief, Gewässern, Wald, Gewerbe, Bergbau und Verkehr. Der Landkreis St. Wendel und der Bostalsee mit seinen Orten haben eigene Abschnitte.
- **Simulationen** zu Plattentektonik, Vulkanausbrüchen, Erdbebenwellen, Klimazonen, Treibhauseffekt, Gletschern, Flüssen, Wasserkreislauf, Meeresspiegel, Bevölkerung und Stadtentwicklung: Werte einstellen, abspielen, Ergebnis verfolgen. Jedes Modell nennt seine Gleichungen und Grenzen.
- **Lernen** in vier Stufen: Länder, Hauptstädte, Flaggen und Umrisse üben, Klimadiagramme deuten, Aufgaben zu jedem Modul lösen. Jede Antwort wird erklärt, Falsches kommt wieder.
- **Lehrplan** Erdkunde Saarland am Gymnasium: Klassen 5, 7, 8 und 10, Einführungsphase, Grund- und Leistungskurs Punkt für Punkt mit Themen, Karten und Übungsrunden verknüpft.
- **Länderseiten** für 193 UN-Mitglieder, 2 Beobachterstaaten, Kosovo, Taiwan und 42 Gebiete. Jeder Wert trägt Jahr und Quelle.
- **Kontinente** in zwei Schwierigkeitsstufen, **Ländervergleich** für bis zu fünf Länder und eine **Suche** nach Ländern, Städten, deutschen Kreisen und Gemeinden, Ortsteilen im Saarland, Gipfeln, Themen und Koordinaten.

## Installation

Benötigt wird Node.js ab Version 22, zum Holen der Daten einmal Internet.

```powershell
. .\scripts\env.ps1      # leitet Zwischenspeicher in den Projektordner um
npm ci
npm run daten:holen      # lädt rund 5,5 GB, behält davon rund 2,5 GB in .cache/roh, nur beim ersten Mal
npm run daten:bauen      # erzeugt geodaten/, rund 440 MB
npm run build
```

Auf diesem Rechner sind alle Schritte schon erledigt.

## Starten

Doppelklick auf `Geography Explorer starten.cmd`, unter Linux und macOS `./geography-explorer-starten.sh`. Oder `npm start` und dann <http://localhost:4573> öffnen. Mit Docker: `docker compose -f docker/compose.yaml up --build`.

Alles, was man speichert, liegt in `data/nutzer.json`. Diese Datei zu löschen setzt die Anwendung zurück.

## Dokumentation

| Datei | Inhalt |
|---|---|
| [BESTANDSAUFNAHME.md](docs/BESTANDSAUFNAHME.md) | Ausgangslage, Referenzprojekte, Werkzeuge, Risiken |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Aufbau und Entscheidungen |
| [ROADMAP.md](docs/ROADMAP.md) | Stand der zehn Phasen, offene Punkte |
| [LEHRPLAN.md](docs/LEHRPLAN.md) | Abgleich mit dem Lehrplan Erdkunde im Saarland |
| [DEVELOPMENT.md](docs/DEVELOPMENT.md) | Entwickeln, Testen, Daten erneuern |
| [DATA_SOURCES.md](docs/DATA_SOURCES.md) | Alle Datensätze mit Stand und Einschränkungen |
| [DATA_LICENSES.md](docs/DATA_LICENSES.md) | Lizenzen und Pflichten |
| [GIS_FORMATS.md](docs/GIS_FORMATS.md) | Unterstützte und interne Formate |
| [PRIVACY.md](docs/PRIVACY.md) | Datenschutz und Internetzugriffe |
| [CHANGELOG.md](CHANGELOG.md) | Änderungen |

## Lizenz

Quelltext unter MIT ([LICENSE](LICENSE)), Texte unter CC BY 4.0 ([LICENSE-CONTENT](LICENSE-CONTENT)). Für Geodaten gelten die Lizenzen der Anbieter.
