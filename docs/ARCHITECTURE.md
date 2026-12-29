# Architektur

## Überblick

```
Rohdaten im Internet ──(daten:holen)──> .cache/roh ──(daten:bauen)──> geodaten/
content/*.yaml ──(Prüfung mit zod beim Bauen)──> dist/
                                                              │
Browser <── backend/server.mjs ── dist/, /geo/ (geodaten), /api/nutzer (data/nutzer.json)
```

Zur Laufzeit gibt es einen kleinen Node-Server ohne Abhängigkeiten und eine React-Anwendung im Browser. Keine Datenbank, kein Dienst im Internet.

| Ordner | Inhalt |
|---|---|
| `src/geo` | Rechnen und Laden ohne Oberfläche: Geodäsie, Raster, Staaten, Suche, Höhen |
| `src/globus` | Reliefglobus auf Three.js, Meeresspiegel, Farben |
| `src/karte` | `Kartenwerk` kapselt MapLibre, `ausfuhr` erzeugt Exportdateien, `Weltbild` ist die gemeinsame Canvas-Karte der Fachmodule |
| `src/erde` | Plattendrehungen, frühere Lage von Orten, Schnitte, Erdmodell PREM und ihre Darstellungen |
| `src/klima` | Klimakarte auf Canvas, Klimadiagramm, Klassifikation nach Köppen |
| `src/meer` | Meereskarte, Tiefenprofile, Zugriff auf Temperatur, Salzgehalt und Strömung |
| `src/wasser` | Flussgebiete, Weg des Wassers bis zum Meer, Wasserkreislauf |
| `src/leben` | Lebensräume, Klimaraum, Landnutzung, Artenfunde |
| `src/mensch` | Bevölkerungskarte, Altersaufbau, Städte und Wanderung |
| `src/wirtschaft` | Wirtschaftskarte mit Verkehrsnetz, Anteile je Jahr als gestapelte Säulen |
| `src/werkstatt` | Kartenwerkstatt: Höhenlinien, Farbstufen, Maßstab, Höhenprofil |
| `src/politik` | Mitgliedschaften, Staatsformen, historische Grenzen, Meereszonen, Antarktis |
| `src/simulation` | Rechenmodelle ohne Oberfläche, in `modelle` ihre Bilder, Regler und Messwerte |
| `src/lernen` | Aufgabenarten, Quiz aus den Daten, Karteikasten, stumme Karte |
| `src/pages`, `src/components` | Seiten und Bausteine |
| `src/content` | Schemas, Kennzahlen und Zugriff auf Texte |
| `src/app` | Rahmen der Anwendung und Nutzerdaten |
| `content` | Texte, Aufgaben, Lernpfade, Klimazonen und Quellen als YAML |
| `config` | Redaktionelle Korrekturen an Quelldaten |
| `scripts/daten` | Datenkette |
| `backend` | Server und Speicher-Schnittstelle |
| `geodaten`, `data`, `.cache`, `dist` | Erzeugt, nicht für die Versionsverwaltung |

## Entscheidungen

**Zwei Darstellungen statt einer.** Die Weltkarte nutzt MapLibre GL, weil Zoomen, Beschriftung, Ebenen und Messen dort ausgereift sind. Es kann auch als Kugel zeichnen. Der Meeresspiegel braucht dagegen einen eigenen Shader, der jede Zelle mit ihrer Überflutungsschwelle vergleicht. Dafür gibt es einen eigenen Globus auf Three.js. Beide laden ihre großen Bibliotheken erst auf ihrer Seite. CesiumJS schied aus, weil es deutlich größer ist und auf Online-Gelände ausgelegt.

**Alle Daten lokal.** Karten- und Höhendaten werden einmal geholt, verkleinert und mit ausgeliefert. Das hält die Anwendung offline nutzbar und verhindert, dass Kartendienste Bewegungen auf der Karte sehen. Der Preis ist eine begrenzte Auflösung: Große Straßen und Bahnstrecken sind enthalten, für Ortsstraßen und Gebäude reicht sie nicht.

**Datenkette nur mit Node.** GDAL oder PostGIS wären nützlich, müssten aber zusätzlich installiert werden. Für die jetzigen Rechenschritte genügen `geotiff`, TopoJSON und eigene Worker.

**Überflutung mit Verbindung zum Ozean.** Eine Zelle gilt erst dann als überflutet, wenn ein Weg zum Weltmeer besteht. Die Schwelle wird vorab berechnet (Priority Flood). Meerengen, die im 10-km-Raster zu schmal sind, stehen mit ihrer Tiefe in `config/meerengen.yaml`. Senken ohne Verbindung bleiben auf dem Globus trocken. Hebung, Gezeiten und das Verhalten der Eisschilde sind nicht berücksichtigt, die Anwendung sagt das dazu.

**Messen auf dem Ellipsoid.** Strecken und Flächen rechnet GeographicLib auf WGS 84. Die Projektion der Karte beeinflusst das Ergebnis nicht.

**Auswahl aus den Geodaten.** Welches Land unter dem Zeiger liegt, berechnet die Anwendung aus den Umrissen, nicht aus dem gerade gezeichneten Bild. So stimmt die Auswahl auch, solange noch Kacheln laden.

**Deutschland als eigene Karte.** Kreise, Gemeinden und Ortsteile brauchen mehr Zoom und andere Daten als die Weltkarte. `src/heimat` zeichnet sie deshalb auf einer eigenen Karte mit MapLibre, die beide Seiten teilen. Umrisse, Kennwerte und Namen stammen aus amtlichen offenen Daten und tragen den amtlichen Gebietsschlüssel. Höhe, Klima und Wald rechnet der Datenschritt aus den Rastern je Gebiet aus. Was die Quellen nicht enthalten, fehlt auf der Seite und steht dort als Lücke.

**Fachkarten ohne MapLibre.** Klimawerte und Kontinente sollen flächentreu erscheinen, damit Tropen und Polargebiete im richtigen Verhältnis stehen. MapLibre kennt nur Mercator und Kugel, deshalb zeichnet eine kleine Canvas-Karte in der Projektion Equal Earth, wahlweise als drehbare Kugel.

**Frühere Lage aus Drehungen.** Jede Platte des Modells PALEOMAP hat je fünf Millionen Jahre eine Drehung gegenüber heute. Daraus berechnet die Anwendung die Lage beliebiger Orte im Browser, statt fertige Umrisse je Zeit zu laden. Tests vergleichen das Ergebnis mit dem GPlates-Webdienst, die Abweichung liegt unter 1 km.

**Plattenbewegung ohne Bezugsplatte.** PB2002 gibt Bewegungen gegenüber der Pazifischen Platte an. Für die Pfeile sind sie so umgerechnet, dass sich die Drehung der gesamten Erdoberfläche aufhebt (No-Net-Rotation). Bewegungen an den Grenzen hängen davon nicht ab.

**Klimazone aus den angezeigten Werten.** Unter jedem Klimadiagramm steht die Zone, die aus genau diesen zwölf Monaten folgt, samt Begründung. Ein Test vergleicht das Verfahren mit der veröffentlichten Karte von Beck et al. Abweichungen entstehen durch Zeitraum, Auflösung und Datengrundlage.

**Kartenwerkstatt ohne Kartenbibliothek.** Die Blätter der Seite Karte und Erde sollen wie eine gedruckte Karte aussehen und einen festen Maßstab haben. `src/werkstatt/blatt.ts` liest deshalb die Höhenkacheln des Saarlands selbst, glättet sie und berechnet Höhenlinien und Profil. Gezeichnet wird auf eine Zeichenfläche mit Schrift als SVG darüber.

**Strömungen gestaucht gezeichnet.** Der Golfstrom ist rund zwanzigmal so schnell wie das offene Meer. Die Teilchen auf der Karte bewegen sich deshalb mit der Wurzel des Tempos, die Richtung bleibt unverändert. Zahlen in Texten und Tabellen sind immer die wahren Werte, die Seite weist darauf hin. `Stroemung` in `src/karte` zeichnet Wind und Meer mit demselben Verfahren.

**Simulationen rechnen den ganzen Verlauf auf einmal.** Ein Modell ist eine reine Funktion von den Reglerwerten zu einer Liste von Zuständen. Die Oberfläche zeigt einen davon. Deshalb sind Abspielen, Einzelschritte und Zurücksetzen für alle Modelle gleich, der Verlauf hängt nicht vom Tempo des Rechners ab, und Unit-Tests prüfen jedes Modell ohne Browser. Reglerwerte stehen in der Adresse, der Zeitpunkt nicht.

**Quizfragen aus den Daten, Aufgaben von Hand.** Länder, Flaggen, Städte und Klimadiagramme fragt die Anwendung aus ihren eigenen Daten ab. Unit-Tests bauen jede mögliche Frage in jeder Stufe und prüfen, ob es genau eine richtige Antwort gibt. Aufgaben mit fachlichen Zusammenhängen sind geschrieben und stützen sich auf die belegten Thementexte. Zu jeder falschen Antwort steht, was daran falsch ist, das Schema verlangt es.

**Karteikasten mit festen Abständen.** Eine richtig gelöste Aufgabe kommt nach 1, 3, 7, 21 und 60 Tagen wieder, eine falsche noch am selben Tag. Mehrfaches Üben an einem Tag verlängert den Abstand nicht. Gespeichert wird nur die Kennung der Aufgabe, daraus baut die Anwendung sie neu.

**Weg des Wassers aus Teilgebieten.** HydroATLAS nennt zu jedem Teilgebiet das nächste flussabwärts. Die Anwendung folgt dieser Kette bis zum Meer oder zum Binnenbecken. Als Oberlauf eines Flusses gilt der längste Weg, nicht der wasserreichste: Beim Nil führt das zum Viktoriasee und nicht zum Blauen Nil. Flussnamen kommen aus Natural Earth und werden den Läufen nach Lage zugeordnet. An Mündungen entscheidet, welcher Name flussauf und flussab weitergeht. Das Raster `gebiete.dat` beantwortet, in welchem Teilgebiet ein Punkt liegt, ohne die Umrisse zu durchsuchen.

**Ausschnitt statt eigener Zoomkarte.** `Weltbild` nimmt einen Ausschnitt aus West, Süd, Ost und Nord entgegen und dreht die flächentreue Projektion auf dessen Mitte. So bleibt ein einzelnes Flussgebiet unverzerrt.

**Klimaraum aus der Fläche gezählt.** Welches Klima zu welchem Lebensraum gehört, steht nirgends als Regel im Quelltext. Beim Bauen zählt die Datenkette für jede Landzelle Jahrestemperatur, Niederschlag und Lebensraum. Das Diagramm zeigt diese Zählung, auch die Überschneidungen.

**Einzelne Blöcke aus einer großen Datei.** Die Landnutzung LUH3 ist als HDF5-Datei 6 GB groß. `scripts/daten/hdf5.mjs` liest das Verzeichnis der Datei über Teilanfragen und holt nur 240 Blöcke. Das Programm deckt genau den Aufbau dieser Datei ab und bricht bei Abweichungen ab.

**Artenfunde mit Rahmen getrennt.** GBIF sagt nicht verlässlich, ob ein Fund zum natürlichen Gebiet gehört. `content/arten.yaml` enthält dafür grobe Rechtecke je Art. Funde außerhalb davon erscheinen nicht, meist sind es Zoos oder falsche Angaben.

**Nutzerdaten als Datei.** Wie in den anderen Explorern liegt alles in `data/nutzer.json`. Der Browser speichert nichts, auch keinen Zwischenspeicher (`no-store`).

**Inhalte als geprüftes YAML.** Fehlt ein Pflichtfeld oder ist eine Adresse ungültig, bricht der Bau ab.

**Ansicht in der Adresse.** Ebenen, Kartenbild, gewähltes Land und Meeresspiegel stehen in der URL und lassen sich als Lesezeichen ablegen. Den Kartenausschnitt selbst speichern die eigenen Ansichten.

## Sicherheit

- Der Server hört nur auf 127.0.0.1. Die Speicher-Schnittstelle prüft Host und einen eigenen Header, nimmt höchstens 200 kB an und bereinigt den Inhalt beim Laden.
- Die Content Security Policy erlaubt nur Verbindungen zum eigenen Server. Fremde Adressen sind damit technisch gesperrt.
- Es gibt noch keinen Dateiimport. Die Anforderungen dafür stehen in [GIS_FORMATS.md](GIS_FORMATS.md).
- Der Container läuft ohne Administratorrechte, `geodaten` ist schreibgeschützt eingebunden.

## Erweitern

- **Neue Kennzahl:** Weltbank-Code in `scripts/daten/indikatoren.mjs`, Name und Erklärung in `src/content/kennzahlen.ts`, danach Daten neu holen und bauen.
- **Neue Kartenebene:** Datei in der Datenkette erzeugen, in `Kartenwerk.ts` unter `EBENEN`, `ORDNUNG` und `TEILE` eintragen, Quelle in `content/quellen.yaml` ergänzen.
- **Neues Modul:** eigene Seite in `src/pages`, erst bei Aufruf geladen. Rechenmodelle gehören ohne Oberfläche in einen eigenen Ordner und bekommen Unit-Tests.
