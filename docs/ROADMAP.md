# Roadmap

Stand: 28. Dezember 2026. „Fertig“ heißt gebaut, getestet und im Browser angesehen.

| Phase | Stand |
|---|---|
| 1 Bestandsaufnahme | fertig |
| 2 Architektur und Konzept | fertig |
| 3 Grundanwendung | fertig |
| 4 Geografie-Kern | fertig bis auf die Lücken unten |
| 5 Wissenschaftliche Module | 1 von 7: Klima. Geologie, Hydrologie, Ozeanografie, Biogeografie, Humangeografie und politische Geografie sind offen |
| 6 Simulationen | offen, der Meeresspiegel auf dem Globus ist eine Vorstufe |
| 7 GIS-Labor | offen, Messen und GeoJSON-Export gibt es auf der Karte |
| 8 Regionale Module | offen |
| 9 Lernsystem und Quiz | offen, Kontinente haben schon zwei Schwierigkeitsstufen |
| 10 Qualitätssicherung | für Phase 1 bis 4 erledigt, läuft mit jeder Phase weiter |

## Lücken in Phase 4

- **Kartenebenen ohne Daten:** Straßen und Infrastruktur, Schutzgebiete als Flächen, Landnutzung, Vegetation, Geologie. Die Karte nennt fehlende Ebenen unter „Zu dieser Karte“. Bevölkerungsdichte gibt es nur je Land, nicht als Raster.
- **Länderseiten:** Geschichte, Kultur, Tierwelt und längere Texte zur Naturgeografie fehlen.
- **Höhenauflösung:** rund 2 km. Für Mittelgebirge ist das grob, Phase 8 braucht feinere Daten.
- **Klima und Länderfarben zugleich:** Die Klimaebene verdeckt die Einfärbung.
- **Kontinenttexte:** Eine fachliche Durchsicht Satz für Satz steht aus.

## Lücken im Klima-Explorer

Die berechneten Klimazonen stimmen auf 85 % der Landfläche mit der Karte von Beck et al. überein, bei den Hauptgruppen auf 94 %.

- Der Jetstream, Meeresströmungen und Luftfeuchtigkeit haben keine eigene Karte. Meeresströmungen gehören zum Modul Ozeane.
- Aktuelles Wetter fehlt bewusst: Es bräuchte zur Laufzeit einen fremden Dienst.
- Frühere und künftige Temperatur- und Niederschlagskarten fehlen. Die Veränderung zeigen bisher Messreihe, Klimazonen und Flächenanteile.

## Vorgeschlagene Reihenfolge

1. **Phase 5, Geologie und Plattentektonik**, danach Ozeane und Gewässer. Platten, Erdbeben, Vulkane und Relief liegen schon vor. Mittlere Wassertemperaturen aus ERA5 sind geholt, aber noch nicht verwendet.
2. **Phase 9, Grundstock.** Aufgabenformat, Fortschritt und ein Länder- und Hauptstadtquiz. Danach bekommt jedes Fachmodul gleich Aufgaben.
3. **Phase 6 in drei Gruppen.** Zuerst Modelle mit klarer Mathematik (Jahreszeiten, Bevölkerung, Erdbebenwellen), dann Klima und Wasser, zuletzt Fluss-, Gletscher- und Küstenformen. Jede Simulation nennt Annahmen und Grenzen und wird gegen bekannte Werte getestet.
4. **Phase 7.** Import von GeoJSON und CSV, danach KML, GPX und GeoTIFF, dazu Puffer, Verschneiden und Höhenprofil.
5. **Phase 8.** Deutschland, Saarland, Landkreis St. Wendel und Bostalsee mit amtlichen offenen Daten. Vorher sind Lizenz und Verfügbarkeit je Datensatz zu klären.

Danach folgen aus Phase 5 Biogeografie, Humangeografie und politische Geografie.
