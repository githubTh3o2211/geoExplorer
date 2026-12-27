# Datenquellen

Diese Datei wird mit `npm run doku` aus `content/quellen.yaml` erzeugt. Änderungen bitte dort vornehmen, die Anwendung zeigt dieselben Angaben unter „Quellen“.

Die Kontinentseiten enthalten redaktionelle Texte. Ihre Belege stehen je Kontinent in `content/kontinente.yaml`. Ein Teil der Angaben stammt aus allgemeinem Fachwissen und wurde nicht Satz für Satz mit den Belegen abgeglichen.

## Natural Earth: 1:10m Cultural und Physical Vectors, Version 5.1.2, Staatsgrenzen in der Sicht „DEU“

| | |
|---|---|
| Anbieter | Natural Earth |
| Datensatz | 1:10m Cultural und Physical Vectors, Version 5.1.2, Staatsgrenzen in der Sicht „DEU“ |
| Adresse | <https://www.naturalearthdata.com/> |
| Art der Daten | Kartendaten |
| Lizenz | [Gemeinfrei](https://www.naturalearthdata.com/about/terms-of-use/) |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. Eine Nennung ist erwünscht. |
| Nennung | Made with Natural Earth |
| Datenstand | Version 5.1.2 |
| Aktualisierung | unregelmäßig |
| Räumliche Auflösung | Maßstab 1:10 000 000, für die Anwendung zusätzlich vereinfacht |
| Verwendet für | Staaten, Verwaltungsgebiete, umstrittene Gebiete, Städte, Flüsse, Seen, Landschaften, Gipfel |
| Einschränkungen | Für den Überblick gedacht, nicht für Grundstücke oder Rechtsfragen. Die Einwohnerzahlen der Städte haben unterschiedliche Bezugsjahre. Verwaltungsgebiete können veraltet sein. |

## Weltbank: World Development Indicators

| | |
|---|---|
| Anbieter | Weltbank |
| Datensatz | World Development Indicators |
| Adresse | <https://databank.worldbank.org/source/world-development-indicators> |
| Art der Daten | Schätzungen |
| Lizenz | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei, die Weltbank ist zu nennen. |
| Nennung | World Bank, World Development Indicators |
| Datenstand | Abruf Dezember 2026, das Bezugsjahr steht bei jedem Wert |
| Aktualisierung | mehrmals im Jahr |
| Räumliche Auflösung | je Staat und Jahr |
| Verwendet für | Bevölkerung, Wirtschaft, Umwelt und Infrastruktur auf Länderseiten, im Vergleich und auf der Karte |
| Einschränkungen | Viele Werte sind Schätzungen oder stammen aus Modellen. Länder melden unterschiedlich oft, daher weichen die Bezugsjahre voneinander ab. Für Taiwan führt die Weltbank keine eigenen Werte. |

## Central Intelligence Agency (USA): The World Factbook, maschinenlesbare Fassung des Projekts factbook.json

| | |
|---|---|
| Anbieter | Central Intelligence Agency (USA) |
| Datensatz | The World Factbook, maschinenlesbare Fassung des Projekts factbook.json |
| Adresse | <https://github.com/factbook/factbook.json> |
| Art der Daten | Zusammenstellung |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. |
| Nennung | The World Factbook |
| Datenstand | Stand des Projekts: September 2026 |
| Aktualisierung | eingestellt oder unregelmäßig |
| Räumliche Auflösung | je Staat |
| Verwendet für | Staatsform, Nachbarstaaten mit Grenzlängen, Küstenlänge, höchster Punkt, Rohstoffe. Ersatzwerte für Fläche und Bevölkerung, wo die Weltbank nichts führt |
| Einschränkungen | Aus Sicht einer US-Behörde. Staatsformen und Rohstoffe sind für die Anwendung in einheitliche deutsche Begriffe übertragen und dabei vergröbert. |

## Wikimedia Foundation und Freiwillige: Wikidata

| | |
|---|---|
| Anbieter | Wikimedia Foundation und Freiwillige |
| Datensatz | Wikidata |
| Adresse | <https://www.wikidata.org/> |
| Art der Daten | Zusammenstellung |
| Lizenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. |
| Nennung | Wikidata |
| Datenstand | Abruf 27. Dezember 2026 |
| Aktualisierung | laufend |
| Räumliche Auflösung | je Staat |
| Verwendet für | Deutsche Namen, Hauptstädte, Amtssprachen, Währungen, Jahr des UN-Beitritts |
| Einschränkungen | Gemeinschaftlich gepflegt und nicht amtlich. Erkennbare Fehler sind in config/staaten.yaml von Hand berichtigt. |

## NOAA National Centers for Environmental Information (USA): ETOPO 2022, 60 Bogensekunden, Oberfläche einschließlich Eis

| | |
|---|---|
| Anbieter | NOAA National Centers for Environmental Information (USA) |
| Datensatz | ETOPO 2022, 60 Bogensekunden, Oberfläche einschließlich Eis |
| Adresse | <https://doi.org/10.25921/fd45-gt74> |
| Art der Daten | Modellwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. NOAA bittet um Nennung. |
| Nennung | NOAA NCEI, ETOPO 2022 15 Arc-Second Global Relief Model |
| Datenstand | 2022 |
| Aktualisierung | im Abstand von Jahren |
| Räumliche Auflösung | rund 1,9 km am Äquator, in Kacheln bis 2,4 km, auf dem Globus rund 10 km |
| Verwendet für | Relief auf Globus und Karte, Höhenangaben, Überflutungsschwelle, mittlere Höhe der Staaten |
| Einschränkungen | Der Meeresboden ist zum größten Teil aus Schwerefeldmessungen von Satelliten abgeleitet, nicht ausgelotet. Gipfel erscheinen niedriger, weil jede Zelle einen Mittelwert enthält. |

## Beck et al., GloH2O: High-resolution (1 km) Köppen-Geiger maps for 1901–2099, 0,1 Grad

| | |
|---|---|
| Anbieter | Beck et al., GloH2O |
| Datensatz | High-resolution (1 km) Köppen-Geiger maps for 1901–2099, 0,1 Grad |
| Adresse | <https://doi.org/10.1038/s41597-023-02549-6> |
| Art der Daten | Modellwerte |
| Lizenz | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei, die Veröffentlichung ist zu nennen. |
| Nennung | Beck, H. E. et al. (2023): High-resolution (1 km) Köppen-Geiger maps for 1901–2099 based on constrained CMIP6 projections. Scientific Data 10, 724 |
| Datenstand | Fassung 2, Januar 2026 |
| Aktualisierung | unregelmäßig |
| Räumliche Auflösung | rund 11 km am Äquator |
| Verwendet für | Klimazonen auf Globus und Karte, Klimaanteile der Staaten und Kontinente |
| Einschränkungen | Karten ab 2041 sind Projektionen mit Klimamodellen für angenommene Szenarien, keine Vorhersagen. Kleine Inseln fehlen. |

## Peter Bird, aufbereitet von Hugo Ahlenius (Nordpil): PB2002, Modell der Plattengrenzen

| | |
|---|---|
| Anbieter | Peter Bird, aufbereitet von Hugo Ahlenius (Nordpil) |
| Datensatz | PB2002, Modell der Plattengrenzen |
| Adresse | <https://github.com/fraxen/tectonicplates> |
| Art der Daten | Modellwerte |
| Lizenz | [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei, die Urheber sind zu nennen. |
| Nennung | Bird, P. (2003): An updated digital model of plate boundaries. Geochemistry, Geophysics, Geosystems 4 (3). Aufbereitung: Hugo Ahlenius, Nordpil |
| Datenstand | 2003 |
| Aktualisierung | keine |
| Räumliche Auflösung | 52 Platten und Mikroplatten |
| Verwendet für | Tektonische Platten und ihre Grenzen |
| Einschränkungen | Neuere Modelle ziehen einzelne Grenzen anders. Viele Grenzen sind breite Zonen, keine scharfen Linien. |

## U.S. Geological Survey: ANSS Comprehensive Earthquake Catalog, Magnitude ab 6,5, 1950 bis 2025

| | |
|---|---|
| Anbieter | U.S. Geological Survey |
| Datensatz | ANSS Comprehensive Earthquake Catalog, Magnitude ab 6,5, 1950 bis 2025 |
| Adresse | <https://earthquake.usgs.gov/earthquakes/search/> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. Der USGS bittet um Nennung. |
| Nennung | U.S. Geological Survey |
| Datenstand | Abruf 27. Dezember 2026 |
| Aktualisierung | beim Neubau der Geodaten |
| Räumliche Auflösung | einzelne Beben |
| Verwendet für | Erdbeben auf Globus und Karte |
| Einschränkungen | Ältere Beben sind ungenauer bestimmt. Die Karte zeigt vergangene Beben und eignet sich nicht für Vorhersagen. |

## NOAA National Centers for Environmental Information (USA): Volcano Location Database

| | |
|---|---|
| Anbieter | NOAA National Centers for Environmental Information (USA) |
| Datensatz | Volcano Location Database |
| Adresse | <https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/loc-search> |
| Art der Daten | Zusammenstellung |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. NOAA bittet um Nennung. |
| Nennung | NOAA NCEI/WDS Global Volcano Locations Database |
| Datenstand | Abruf 27. Dezember 2026 |
| Aktualisierung | unregelmäßig |
| Räumliche Auflösung | einzelne Vulkane |
| Verwendet für | Vulkane mit datiertem Ausbruch in den letzten rund 10 000 Jahren |
| Einschränkungen | Untermeerische Vulkane sind lückenhaft erfasst. Der Zeitraum des letzten Ausbruchs ist grob in Klassen angegeben. |

## flag-icons, Panayiotis Lipiridis und Beitragende: Flaggen als SVG

| | |
|---|---|
| Anbieter | flag-icons, Panayiotis Lipiridis und Beitragende |
| Datensatz | Flaggen als SVG |
| Adresse | <https://github.com/lipis/flag-icons> |
| Art der Daten | Zusammenstellung |
| Lizenz | [MIT](https://opensource.org/license/mit) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei, der Lizenztext ist beizulegen. |
| Nennung | flag-icons |
| Datenstand | Version 7.10 |
| Aktualisierung | mit neuen Versionen des Pakets |
| Räumliche Auflösung | Vektorgrafik im Format 4 zu 3 |
| Verwendet für | Flaggen der Staaten und Gebiete |
| Einschränkungen | Das Seitenverhältnis ist einheitlich und weicht bei vielen Flaggen vom amtlichen ab. |
