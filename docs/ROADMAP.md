# Roadmap

Stand: 28. Dezember 2026. „Fertig“ heißt gebaut, getestet und im Browser angesehen.

| Phase | Stand |
|---|---|
| 1 Bestandsaufnahme | fertig |
| 2 Architektur und Konzept | fertig |
| 3 Grundanwendung | fertig |
| 4 Geografie-Kern | fertig bis auf die Lücken unten |
| 5 Wissenschaftliche Module | 4 von 7: Klima, Geologie mit Erdgeschichte, Ozeane und Wasser an Land. Biogeografie, Humangeografie und politische Geografie sind offen |
| 6 Simulationen | offen, der Meeresspiegel auf dem Globus ist eine Vorstufe |
| 7 GIS-Labor | offen, Messen und GeoJSON-Export gibt es auf der Karte |
| 8 Regionale Module | offen |
| 9 Lernsystem und Quiz | offen, Kontinente haben schon zwei Schwierigkeitsstufen |
| 10 Qualitätssicherung | für Phase 1 bis 4 erledigt, läuft mit jeder Phase weiter |

## Lücken in Phase 4

- **Kartenebenen ohne Daten:** Straßen und Infrastruktur, Schutzgebiete als Flächen, Landnutzung, Vegetation, Gesteine. Die Karte nennt fehlende Ebenen unter „Zu dieser Karte“. Bevölkerungsdichte gibt es nur je Land, nicht als Raster.
- **Länderseiten:** Geschichte, Kultur, Tierwelt und längere Texte zur Naturgeografie fehlen.
- **Höhenauflösung:** rund 2 km. Für Mittelgebirge ist das grob, Phase 8 braucht feinere Daten.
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
- Eine Karte der Korallenriffe fehlt. Weltweite Datensätze sind auf ihre Lizenz zu prüfen.
- Veränderungen der Wassertemperatur über die Jahrzehnte sind noch nicht dargestellt.

## Lücken im Modul Wasser an Land

- Die Karte kennt 16.397 Teilgebiete. Kleinere Gewässer wie die Nahe oder der Bostalbach gehen darin auf, der Weg dorthin ist nur gestrichelt angedeutet. Feinere Flussgebiete kommen mit Phase 8.
- Die Antarktis fehlt in den Quelldaten. Kanäle und Überleitungen zwischen Flussgebieten sind nicht enthalten.
- Der Abfluss ist berechnet und lässt Entnahmen durch Menschen weg. Flüsse wie Colorado oder Amudarja führen in Wirklichkeit viel weniger Wasser, die Seite weist darauf hin.
- Hochwasser ist ein Text ohne Karte. Ein Modell gehört zu Phase 6.
- Der Rückgang von Gletschern und Grundwasser über die Jahre ist nicht als Messreihe dargestellt.

## Vorgeschlagene Reihenfolge

1. **Phase 5, Biogeografie.** Lebensräume der Erde, Zusammenhang von Klima, Pflanzen und Tieren, Landnutzung und Schutz.
2. **Phase 9, Grundstock.** Aufgabenformat, Fortschritt und ein Länder- und Hauptstadtquiz. Danach bekommt jedes Fachmodul gleich Aufgaben.
3. **Phase 6 in drei Gruppen.** Zuerst Modelle mit klarer Mathematik (Jahreszeiten, Bevölkerung, Erdbebenwellen), dann Klima und Wasser, zuletzt Fluss-, Gletscher- und Küstenformen. Jede Simulation nennt Annahmen und Grenzen und wird gegen bekannte Werte getestet.
4. **Phase 7.** Import von GeoJSON und CSV, danach KML, GPX und GeoTIFF, dazu Puffer, Verschneiden und Höhenprofil.
5. **Phase 8.** Deutschland, Saarland, Landkreis St. Wendel und Bostalsee mit amtlichen offenen Daten. Vorher sind Lizenz und Verfügbarkeit je Datensatz zu klären.

Danach folgen aus Phase 5 Humangeografie und politische Geografie.
