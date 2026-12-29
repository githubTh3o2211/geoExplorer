# Roadmap

Stand: 29. Dezember 2026. „Fertig“ heißt gebaut, getestet und im Browser angesehen.

| Phase | Stand |
|---|---|
| 1 Bestandsaufnahme | fertig |
| 2 Architektur und Konzept | fertig |
| 3 Grundanwendung | fertig |
| 4 Geografie-Kern | fertig bis auf die Lücken unten |
| 5 Wissenschaftliche Module | fertig bis auf die Lücken unten: Klima, Geologie mit Erdgeschichte, Ozeane, Wasser an Land, Lebensräume, Humangeografie und Politische Geografie |
| 6 Simulationen | 11 fertig, alle für Version 1.0. Flussentwicklung und Erosion teilen sich ein Modell. Sechs weitere sind zurückgestellt |
| 7 GIS-Labor | zurückgestellt, Messen und GeoJSON-Export gibt es auf der Karte |
| 8 Regionale Module | Deutschland und Saarland fertig bis auf die Lücken unten, andere Regionen zurückgestellt |
| 9 Lernsystem und Quiz | fertig bis auf die Lücken unten, Lehrplan Gymnasium abgeglichen |
| 10 Qualitätssicherung | Schlussprüfung für Version 1.0 erledigt, Gegenlesen durch eine Lehrkraft offen |

## Lücken in Phase 4

- **Kartenebenen ohne Daten:** Schutzgebiete als Flächen, Gesteine, Leitungen und Kraftwerke. Landnutzung gibt es auf der Seite Lebensräume, nicht als Ebene. Die Karte nennt fehlende Ebenen unter „Zu dieser Karte“. Bevölkerungsdichte gibt es als Raster auf der Seite Bevölkerung, auf der Weltkarte nur je Land.
- **Länderseiten:** Geschichte, Kultur, Tierwelt und längere Texte zur Naturgeografie fehlen.
- **Höhenauflösung:** auf der Weltkarte rund 2 km. Für Mittelgebirge ist das grob. Die Karte von Deutschland rechnet mit 200 m, die des Saarlands mit 30 m.
- **Klima und Länderfarben zugleich:** Die Klimaebene verdeckt die Einfärbung.
- **Kontinenttexte:** Eine fachliche Durchsicht Satz für Satz steht aus.

## Lücken im Klima-Explorer

Die berechneten Klimazonen stimmen auf 85 % der Landfläche mit der Karte von Beck et al. überein, bei den Hauptgruppen auf 94 %.

- Der Jetstream und die Luftfeuchtigkeit haben keine eigene Karte.
- Aktuelles Wetter fehlt bewusst: Es bräuchte zur Laufzeit einen fremden Dienst.
- Frühere und künftige Temperatur- und Niederschlagskarten fehlen. Die Veränderung zeigen bisher Messreihe, Klimazonen und Flächenanteile.

## Lücken in Geologie und Erdgeschichte

- Die Karten der Erdgeschichte beginnen vor 540 Millionen Jahren. Für die Zeit davor gibt es nur Zeitleiste und Texte, auch Rodinia ist nicht als Karte zu sehen.
- Eisschilde früherer Zeiten sind nicht eingezeichnet. Die Karten haben Schritte von fünf Millionen Jahren und zeigen den Wechsel von Kalt- und Warmzeiten nicht.
- Eine Karte der Gesteine an der Oberfläche fehlt. Weltweite Datensätze sind auf Lizenz und Größe zu prüfen.
- Der Aufbau der Erde ist ein maßstäblicher Schnitt, kein räumliches Modell.
- Verwitterung, Erosion, Gletscher, Karst und Küsten sind Texte mit Beispielorten auf der Weltkarte. Bewegte Darstellungen gehören zu Phase 6.

## Lücken im Modul Ozeane

- Gezeiten, Wellen und die Umwälzung in der Tiefe sind Texte ohne Karte. Ein Gezeitenmodell gehört zu Phase 6.
- Die Strömungen sind Mittelwerte. Einzelne Wirbel, El-Niño-Jahre und Strömungen in der Tiefe zeigt die Karte nicht. Rund ein Zehntel der Meeresfläche hat keine Strömungswerte, vor allem unter Meereis.
- Korallenriffe zeigt die Seite Lebensräume, aber nur eine Auswahl größerer Riffe. Vollständigere Datensätze sind auf ihre Lizenz zu prüfen.
- Veränderungen der Wassertemperatur über die Jahrzehnte sind noch nicht dargestellt.

## Lücken im Modul Wasser an Land

- Die Karte kennt 16.397 Teilgebiete. Kleinere Gewässer wie die Nahe oder der Bostalbach gehen darin auf, der Weg dorthin ist nur gestrichelt angedeutet. Auf den Karten von Deutschland und dem Saarland sind sie als Linien zu sehen, ohne Flussgebiet.
- Die Antarktis fehlt in den Quelldaten. Kanäle und Überleitungen zwischen Flussgebieten sind nicht enthalten.
- Der Abfluss ist berechnet und lässt Entnahmen durch Menschen weg. Flüsse wie Colorado oder Amudarja führen in Wirklichkeit viel weniger Wasser, die Seite weist darauf hin.
- Hochwasser ist ein Text ohne Karte. Ein Modell gehört zu Phase 6.
- Der Rückgang von Gletschern und Grundwasser über die Jahre ist nicht als Messreihe dargestellt.

## Lücken im Modul Lebensräume

- Schutzgebiete sind Text und eine Einstufung je Ökoregion. Die Umrisse der Weltdatenbank dürfen nicht frei weitergegeben werden.
- Die Karte zeigt die erwartete natürliche Pflanzenwelt. Eine Karte der heutigen Bodenbedeckung in feiner Auflösung fehlt, damit auch eine Waldkarte. Das Modell LUH3 führt weite Teile Mitteleuropas ohne Wald und ist dafür ungeeignet.
- Artenfunde stammen nur aus gemeinfreien Datensätzen. Große Bürgerprojekte fehlen dadurch, die Punkte sind lückenhaft.
- Höhenstufen der Gebirge und die Folgen des Klimawandels für Lebensräume sind Texte. Ein Modell dazu gehört zu Phase 6.
- Namen der Ökoregionen gibt es nur auf Englisch.
- Lebensräume im Meer sind bis auf Riffe und Mangroven nicht dargestellt.

## Lücken in der Humangeografie

- Landwirtschaft, Industrie und Rohstoffe sind Texte mit Kennzahlen je Land. Karten von Anbau, Lagerstätten oder Fabriken fehlen.
- Handel zeigt, wie viel ein Land handelt, nicht mit wem. Schifffahrtswege und Verkehrsmengen fehlen.
- Straßen und Bahnen sind eine Auswahl großer Strecken im heutigen Stand, nicht überall gleich vollständig. Häfen tragen die Namen der Quelle, meist auf Englisch oder in der Landessprache.
- Die Stromquellen reichen nur bis 2021, die Gästezahlen bis 2019. Danach melden in den Reihen der Weltbank zu wenige Länder.
- Die Dichtekarte hat Felder von 0,1 Grad. Dörfer und Stadtteile sind darin nicht zu erkennen.
- Städte haben Zahlen erst ab 1975, weil die einheitliche Abgrenzung auf Satellitenbildern beruht.
- Wanderung zeigt den Bestand 1990 und 2024, keine jährlichen Bewegungen. Flucht hat einen Text, aber keine eigene Karte.
- Stadtstruktur und ländliche Räume sind Texte. Karten einzelner Städte fehlen.

## Lücken in der Politischen Geografie

- Historische Grenzen reichen von 1886 bis 2019. Kleine Staaten und Veränderungen unter etwa 10.000 km² fehlen, auch das Saarland mit seinem Sonderstatus. Ihn behandelt die Seite Saarland als Text.
- Organisationen stehen auf heutigen Grenzen. Frühere Mitglieder wie die Sowjetunion oder die DDR sind nur im Text erwähnt.
- Verwaltungsgebiete zeigt die Weltkarte je Land in einer einzigen Ebene. Kreise und Gemeinden gibt es nur für Deutschland, auf der eigenen Seite.
- Umstrittene Gebiete sind eine Auswahl von 14 Fällen mit Stand Dezember 2026. Sie veralten und brauchen regelmäßige Durchsicht.
- Wahlen, Parteien und Kennzahlen zu Demokratie oder Pressefreiheit fehlen.
- Der Datensatz der historischen Grenzen erlaubt nur nichtkommerzielle Nutzung, siehe [DATA_LICENSES.md](DATA_LICENSES.md).

## Lücken bei Deutschland und Saarland

- **Wanderwege** fehlen. Die offenen amtlichen Daten im Maßstab 1 : 250.000 enthalten für das Saarland keine.
- **Einwohner der Ortsteile** fehlen. In den genutzten Quellen stehen Zahlen nur je Gemeinde.
- **Geologie** ist Text. Eine geologische Karte ist auf Lizenz und Größe zu prüfen.
- **Wirtschaft, Geburten und Wanderung** gibt es nur für Länder und Kreise, nicht für Gemeinden.
- **Höhen im Saarland** stammen vom Satelliten, Baumkronen und Dächer zählen mit. Genauere Höhen des Landes sind nicht eingebaut.
- **Wald** ist aus dem Landschaftsmodell berechnet. Kleine Waldstücke fehlen darin, amtliche Statistiken nennen höhere Anteile.
- **Schulen, Krankenhäuser und andere Einrichtungen** fehlen. Solar- und Windparks sind weggelassen, weil ihre Namenspunkte in der Quelle teils weit neben den Anlagen liegen.
- **Gebietsstand** ist der 31. Dezember 2025. Hanau ist seit dem 1. Januar 2026 kreisfrei, auf der Karte gehört es noch zum Main-Kinzig-Kreis.

## Lücken im Lernsystem

- Es gibt 292 geschriebene Aufgaben, je Modul 11 bis 49. Von 257 Themen haben 39 noch keine eigene Aufgabe. Für ein ganzes Schuljahr oder ein Semester reicht das nicht.
- Zugeordnet sind Themen und Aufgaben dem Gymnasium im Saarland: Klassen 5, 7, 8 und 10, Einführungsphase, Grund- und Leistungskurs, siehe [LEHRPLAN.md](LEHRPLAN.md). Die Pläne der Gemeinschaftsschule und der Grundschule sind nicht abgeglichen. Lehrkräfte haben die Aufgaben nicht geprüft.
- Offene Aufgaben mit freiem Text, eigene Karten zeichnen und Aufgaben mit eigenen Daten fehlen. Die letzten beiden passen zum GIS-Labor in Phase 7.
- Das Kartenquiz zu Flüssen und Gebirgen zeigt nur Flüsse, die in Natural Earth stehen. Lech, Havel, Lahn, Werra und Fulda fehlen dort oder sind nicht brauchbar.
- Es gibt einen Lernstand je Installation, keine Konten für mehrere Personen.

## Stand der Simulationen

Fertig sind Plattentektonik, Vulkanausbruch, Erdbebenwellen, Klimazonen, Treibhauseffekt, Gletscherschmelze, Bevölkerungswachstum, Wasserkreislauf, Meeresspiegelanstieg, Stadtentwicklung sowie Flussentwicklung und Erosion in einem gemeinsamen Modell. Tests prüfen sie gegen bekannte Werte und auf Erhaltung von Energie, Masse und Personenzahl.

| Offen | Für 1.0 | Was es schon gibt |
|---|---|---|
| Meeresströmungen | später | Strömungen aus Bojendaten, ohne Modell der Antriebe |
| Vegetationsveränderungen, Landnutzungsänderungen | später | Karten seit 850 und Klimaraum der Lebensräume |
| Migration | später | Bestände und Ströme, ohne Rechnung |
| Gebirgsbildung | später | Texte. Hebung gegen Abtragung zeigt schon das Flussmodell, die Verdickung der Kruste das Plattenmodell |
| Kontinentaldrift | später | Rekonstruierte Karten der letzten 540 Millionen Jahre |

Grenzen der fertigen Modelle stehen auf jeder Seite. Zusätzlich gilt:

- Plattentektonik: Ein ausgedachter Ozean mit festen Geschwindigkeiten und nur einem Graben. Welche Kräfte die Platten antreiben, wird nicht berechnet. Taucht der Rücken ab, während der Ozean noch wächst, endet das Modell mit einem Hinweis. Transformstörungen fehlen, weil alles in einer Ebene liegt.
- Vulkanausbruch: Gleichmäßige Strömung in einem runden Schlot mit vier echten Magmen. Der Durchmesser des Schlots ist an die beobachtete Förderung angepasst, beim Kilauea auch Wassergehalt und Überdruck. Tempo, Höhe und Dauer folgen daraus. Pyroklastische Ströme, Einsturz der Kammer, Wind und Kontakt mit Grundwasser fehlen.
- Klimazonen: Temperatur je Breitenstreifen aus der Energiebilanz, ohne Regen und damit ohne Trockenzonen. Global ergeben sich 14,5 °C, gemessen sind 14,2 °C. Im Winter friert zu viel Meer zu, die Antarktis ist im Inneren gut 10 °C zu warm, der Äquator etwa 3 °C.
- Stadtentwicklung: Eine ausgedachte Stadt mit einem Zentrum und gleichen Einkommen. Vier Größen sind an die westdeutsche Statistik angepasst. Danach trifft das Modell ohne weitere Anpassung die Wohnfläche von 1993 auf 10 % und den Zusammenhang von Dichte und Stadtgröße in Europa. Staus, Nebenzentren, soziale Trennung und Leerstand fehlen.
- Erdbebenwellen: Unter 15° Entfernung fehlen S-Wellen teilweise, weil die langsame Schicht im oberen Mantel eine Lücke lässt. Der Regler beginnt deshalb bei 15°.
- Treibhauseffekt: Nach 70 Jahren mit 1 % Zuwachs ergeben sich 1,97 °C, der beste Wert des Weltklimarats ist 1,8 °C bei einer Spanne von 1,4 bis 2,2 °C.
- Flussentwicklung: Gerechnet wird nur die Höhe des Flussbetts. Seitenerosion, Mäander, Talformen und Deltas fehlen. Wandernde Stufen flachen durch das Rechenverfahren ab.
- Meeresspiegelanstieg: Mit den Temperaturen der Szenarien weicht die Summe 2100 und 2150 um höchstens 6 cm von den mittleren Werten des Weltklimaberichts ab. Der Beitrag der Antarktis ist eine Einstellung, keine Rechnung.
- Wasserkreislauf: Das Modell rechnet mit Monatsmitteln. In den vier deutschen Städten der Auswahl verdunsten im Mittel 67 % des Niederschlags, in Deutschland sind es nach der Bundesanstalt für Gewässerkunde 62 %. In trockenen Gegenden bleibt zu wenig Abfluss.
- Bevölkerung: Bis 2100 weicht das Modell bei Südkorea um 9 % von der Projektion der Vereinten Nationen ab, bei den anderen Ländern der Auswahl um höchstens 7 %. Staaten mit vielen Gastarbeitern am Golf trifft es nicht, sie fehlen in der Auswahl.

## Version 1.0

Der ursprüngliche Auftrag umfasst mehr, als der Unterricht braucht. Am 28. Dezember 2026 ist er deshalb gekürzt worden. Der gekürzte Umfang ist gebaut und geprüft: alle Module, elf Simulationen, Deutschland und Saarland, das Lernsystem und der Abgleich mit den Lehrplänen des Gymnasiums.

Eine Prüfung kann das Projekt nicht selbst leisten: **Eine Lehrkraft hat Themen und Aufgaben noch nicht gegengelesen.** Bis dahin sind sie Lernmaterial mit Belegen, kein geprüftes Schulbuch.

## Zurückgestellt

Diese Teile haben keinen Termin. Ohne sie ist Version 1.0 vollständig.

- Simulationen Gebirgsbildung, Kontinentaldrift, Meeresströmungen, Vegetation, Landnutzung und Migration
- GIS-Labor: GeoJSON und CSV einlesen, Puffer, Verschneiden, Höhenprofil
- Regionale Module außerhalb Deutschlands
