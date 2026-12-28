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

## Karger et al., Eidgenössische Forschungsanstalt WSL: CHELSA V2.1, Klimatologien 1981 bis 2010, Temperatur und Niederschlag je Monat

| | |
|---|---|
| Anbieter | Karger et al., Eidgenössische Forschungsanstalt WSL |
| Datensatz | CHELSA V2.1, Klimatologien 1981 bis 2010, Temperatur und Niederschlag je Monat |
| Adresse | <https://www.chelsa-climate.org/> |
| Art der Daten | Modellwerte |
| Lizenz | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. Die Autoren bitten um Nennung. |
| Nennung | Karger, D. N. et al. (2021): Climatologies at high resolution for the earth’s land surface areas. EnviDat, doi:10.16904/envidat.228 |
| Datenstand | Version 2.1, Bezugszeitraum 1981 bis 2010 |
| Aktualisierung | unregelmäßig |
| Räumliche Auflösung | Original 30 Bogensekunden (rund 1 km), für die Anwendung auf 0,25 Grad gemittelt |
| Verwendet für | Karten und Klimadiagramme zu Temperatur und Niederschlag |
| Einschränkungen | Verfeinerung der Reanalyse ERA5 mit Gelände und Stationsdaten. Eine Zelle fasst bis zu 28 mal 28 km zusammen, einzelne Stationen weichen ab, vor allem im Gebirge. Nördlich von 84° fehlen Werte. |

## Copernicus Climate Change Service, ECMWF: ERA5, Klimatologie 1990 bis 2019, aufbereitet für WeatherBench 2

| | |
|---|---|
| Anbieter | Copernicus Climate Change Service, ECMWF |
| Datensatz | ERA5, Klimatologie 1990 bis 2019, aufbereitet für WeatherBench 2 |
| Adresse | <https://weatherbench2.readthedocs.io/en/latest/data-guide.html> |
| Art der Daten | Modellwerte |
| Lizenz | [Copernicus-Lizenz](https://apps.ecmwf.int/datasets/licences/copernicus/) |
| Nutzungsbedingungen | Nutzung, Bearbeitung und Weitergabe frei, die Quelle und Änderungen sind zu nennen. |
| Nennung | Enthält veränderte Informationen des Copernicus Climate Change Service [2023]. Hersbach et al. (2020), Rasp et al. (2024) |
| Datenstand | Mittel 1990 bis 2019 |
| Aktualisierung | keine |
| Räumliche Auflösung | 1,5 Grad, rund 170 km am Äquator, zu Monatsmitteln zusammengefasst |
| Verwendet für | Luftdruck auf Meereshöhe und Wind in 10 m Höhe |
| Einschränkungen | Reanalyse, also ein Wettermodell, das mit Messungen abgeglichen wird. Örtliche Winde und einzelne Stürme sind nicht enthalten. Über hohem Gelände ist der Druck auf Meereshöhe nur eine Rechengröße. |

## NASA Goddard Institute for Space Studies: GISTEMP v4, globale Land-Ozean-Temperatur

| | |
|---|---|
| Anbieter | NASA Goddard Institute for Space Studies |
| Datensatz | GISTEMP v4, globale Land-Ozean-Temperatur |
| Adresse | <https://data.giss.nasa.gov/gistemp/> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. Die NASA bittet um Nennung. |
| Nennung | GISTEMP Team: GISS Surface Temperature Analysis, version 4. NASA Goddard Institute for Space Studies |
| Datenstand | Abruf 28. Dezember 2026, volle Jahre bis 2025 |
| Aktualisierung | monatlich |
| Räumliche Auflösung | weltweites Jahresmittel |
| Verwendet für | Diagramm zur Erderwärmung |
| Einschränkungen | Abweichung vom Mittel 1951 bis 1980, nicht von der vorindustriellen Zeit. Vor 1900 gab es deutlich weniger Messstationen. |

## NOAA Global Monitoring Laboratory (USA): Kohlendioxid am Mauna Loa, Jahresmittel

| | |
|---|---|
| Anbieter | NOAA Global Monitoring Laboratory (USA) |
| Datensatz | Kohlendioxid am Mauna Loa, Jahresmittel |
| Adresse | <https://gml.noaa.gov/ccgg/trends/> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung. Die Anbieter bitten um Nennung und um Rücksprache vor wissenschaftlichen Veröffentlichungen. |
| Nennung | Lan, X. und Keeling, R., NOAA/GML und Scripps Institution of Oceanography |
| Datenstand | Abruf 28. Dezember 2026, volle Jahre bis 2025 |
| Aktualisierung | monatlich |
| Räumliche Auflösung | eine Messstation auf Hawaii |
| Verwendet für | Diagramm zum Treibhauseffekt |
| Einschränkungen | Eine einzelne Station. Sie liegt hoch und fern von Quellen und steht deshalb gut für den weltweiten Verlauf, das weltweite Mittel weicht leicht ab. |

## NOAA Climate Prediction Center (USA): Oceanic Niño Index

| | |
|---|---|
| Anbieter | NOAA Climate Prediction Center (USA) |
| Datensatz | Oceanic Niño Index |
| Adresse | <https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. NOAA bittet um Nennung. |
| Nennung | NOAA Climate Prediction Center |
| Datenstand | Abruf 28. Dezember 2026 |
| Aktualisierung | monatlich |
| Räumliche Auflösung | Mittel über das Seegebiet Niño 3.4 im zentralen Pazifik |
| Verwendet für | Diagramm zu El Niño und La Niña |
| Einschränkungen | Das Diagramm zeigt nur Dezember bis Februar. Der Bezugszeitraum wandert alle fünf Jahre mit, dadurch fließt die allgemeine Erwärmung nicht ein. |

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
| Verwendet für | Tektonische Platten, Art der Grenzen und Bewegung der Platten. Die Bewegungen sind auf das Mittel aller Platten umgerechnet. |
| Einschränkungen | Die Bewegungen gelten im Mittel der letzten Jahrmillionen. Neuere Modelle ziehen einzelne Grenzen anders. Viele Grenzen sind breite Zonen, keine scharfen Linien. |

## U.S. Geological Survey: ANSS Comprehensive Earthquake Catalog, Magnitude ab 6,5 von 1950 bis 2025 und ab 5,5 von 1980 bis 2025

| | |
|---|---|
| Anbieter | U.S. Geological Survey |
| Datensatz | ANSS Comprehensive Earthquake Catalog, Magnitude ab 6,5 von 1950 bis 2025 und ab 5,5 von 1980 bis 2025 |
| Adresse | <https://earthquake.usgs.gov/earthquakes/search/> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. Der USGS bittet um Nennung. |
| Nennung | U.S. Geological Survey |
| Datenstand | Abruf 27. Dezember 2026 |
| Aktualisierung | beim Neubau der Geodaten |
| Räumliche Auflösung | einzelne Beben |
| Verwendet für | Erdbeben auf Globus und Karte (ab 6,5), Plattenkarte und Schnitte der Geologie (ab 5,5) |
| Einschränkungen | Ältere Beben sind ungenauer bestimmt. Ließ sich die Tiefe nicht bestimmen, stehen angenommene 10 oder 33 km im Katalog. Die Karte zeigt vergangene Beben und eignet sich nicht für Vorhersagen. |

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

## Christopher R. Scotese und Nicky M. Wright (PALEOMAP Project): PALEOMAP Paleodigital Elevation Models (PaleoDEMs) und PALEOMAP PaleoAtlas for GPlates, Plattenmodell

| | |
|---|---|
| Anbieter | Christopher R. Scotese und Nicky M. Wright (PALEOMAP Project) |
| Datensatz | PALEOMAP Paleodigital Elevation Models (PaleoDEMs) und PALEOMAP PaleoAtlas for GPlates, Plattenmodell |
| Adresse | <https://doi.org/10.5281/zenodo.5460860> |
| Art der Daten | Modellwerte |
| Lizenz | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei mit Nennung und Hinweis auf Änderungen. Hier gepackt, Drehungen auf Schritte von 5 Millionen Jahren umgerechnet, Umrisse vereinfacht. |
| Nennung | Scotese, C. R. und Wright, N. M. (2018): PALEOMAP Paleodigital Elevation Models (PaleoDEMS) for the Phanerozoic, doi:10.5281/zenodo.5460860. Scotese, C. R. (2016): PALEOMAP PaleoAtlas for GPlates, doi:10.5281/zenodo.10596610 |
| Datenstand | Fassungen von 2016 und 2018 |
| Aktualisierung | keine |
| Räumliche Auflösung | 1 Grad, alle 5 Millionen Jahre bis vor 540 Millionen Jahren |
| Verwendet für | Karten der Erdgeschichte und Weg eines Ortes durch die Zeit |
| Einschränkungen | Rekonstruktion. Höhen und Tiefen sind geschätzt. Vor 250 Millionen Jahren liegen 98 % der Landflächen des Geländemodells auf den Kontinentblöcken des Plattenmodells, vor 400 Millionen Jahren noch rund 85 %. Die geografische Länge alter Kontinente ist kaum belegt. Andere Modelle weichen ab. |

## Internationale Kommission für Stratigraphie: International Chronostratigraphic Chart

| | |
|---|---|
| Anbieter | Internationale Kommission für Stratigraphie |
| Datensatz | International Chronostratigraphic Chart |
| Adresse | <https://stratigraphy.org/chart/> |
| Art der Daten | Zusammenstellung |
| Lizenz | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei mit Nennung. Fehlende deutsche Namen sind ergänzt. |
| Nennung | Cohen, K. M., Harper, D. A. T., Gibbard, P. L. und Car, N. (2025): The ICS International Chronostratigraphic Chart this decade. Episodes 48, 105 bis 115 |
| Datenstand | Juni 2026 |
| Aktualisierung | etwa jährlich |
| Räumliche Auflösung | 177 Zeitabschnitte |
| Verwendet für | Namen, Alter und Farben der Erdzeitalter |
| Einschränkungen | Die Alter werden mit neuen Messungen angepasst. Einige Grenzen sind nur ungefähr bekannt. |

## Adam M. Dziewonski und Don L. Anderson: Preliminary Reference Earth Model (PREM)

| | |
|---|---|
| Anbieter | Adam M. Dziewonski und Don L. Anderson |
| Datensatz | Preliminary Reference Earth Model (PREM) |
| Adresse | <https://doi.org/10.1016/0031-9201(81)90046-7> |
| Art der Daten | Modellwerte |
| Lizenz | Zahlenwerte aus einer Fachveröffentlichung |
| Nutzungsbedingungen | Verwendet sind nur die veröffentlichten Koeffizienten. Text und Abbildungen der Arbeit sind nicht übernommen. |
| Nennung | Dziewonski, A. M. und Anderson, D. L. (1981): Preliminary reference Earth model. Physics of the Earth and Planetary Interiors 25, 297 bis 356 |
| Datenstand | 1981 |
| Aktualisierung | keine |
| Räumliche Auflösung | nur nach Tiefe, ohne Unterschiede zwischen Orten |
| Verwendet für | Aufbau der Erde bis zum Mittelpunkt |
| Einschränkungen | Mittelwerte für die ganze Erde. Die Kruste ist überall gleich dick angenommen und trägt überall 3 km Ozean. |

## NOAA National Centers for Environmental Information (USA): World Ocean Atlas 2023, Temperatur und Salzgehalt, Mittel 1991 bis 2020

| | |
|---|---|
| Anbieter | NOAA National Centers for Environmental Information (USA) |
| Datensatz | World Ocean Atlas 2023, Temperatur und Salzgehalt, Mittel 1991 bis 2020 |
| Adresse | <https://www.ncei.noaa.gov/products/world-ocean-atlas> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung ohne Bedingungen. NOAA bittet um Nennung. |
| Nennung | Locarnini, R. A. und andere (2024): World Ocean Atlas 2023, Volume 1: Temperature. NOAA Atlas NESDIS 89. Reagan, J. R. und andere (2024): World Ocean Atlas 2023, Volume 2: Salinity. NOAA Atlas NESDIS 90 |
| Datenstand | Fassung 2023, Mittel 1991 bis 2020 |
| Aktualisierung | alle paar Jahre eine neue Fassung |
| Räumliche Auflösung | 1 Grad, hier 33 Tiefen bis 5.500 m |
| Verwendet für | Karten, Tiefenprofile und Jahreslauf auf der Seite Ozeane |
| Einschränkungen | Aus unregelmäßig verteilten Messungen auf ein Raster berechnet und geglättet. Schmale Strömungen und Küstengewässer sind unscharf. In wenig befahrenen Gebieten beruhen die Werte auf wenigen Messungen. |

## NOAA Atlantic Oceanographic and Meteorological Laboratory und University of Miami (USA): Global Drifter Program, Klimatologie der oberflächennahen Strömungen, Monatsmittel

| | |
|---|---|
| Anbieter | NOAA Atlantic Oceanographic and Meteorological Laboratory und University of Miami (USA) |
| Datensatz | Global Drifter Program, Klimatologie der oberflächennahen Strömungen, Monatsmittel |
| Adresse | <https://erddap.aoml.noaa.gov/gdp/erddap/info/drifter_monthlymeans/index.html> |
| Art der Daten | Messwerte |
| Lizenz | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei mit Nennung. Hier von 0,25 auf 0,5 Grad gemittelt. |
| Nennung | Laurindo, L. C., Mariano, A. J. und Lumpkin, R. (2017): An improved near-surface velocity climatology for the global ocean from drifter observations. Deep-Sea Research I 124, 73 bis 92, doi:10.1016/j.dsr.2017.04.009 |
| Datenstand | Abruf 28. Dezember 2026 |
| Aktualisierung | unregelmäßig |
| Räumliche Auflösung | 0,25 Grad im Original, 0,5 Grad in der Anwendung |
| Verwendet für | Meeresströmungen auf Karte und in der Übersicht |
| Einschränkungen | Mittelwerte. Wirbel, Gezeiten und einzelne Jahre sind nicht zu sehen, die Strömung an einem bestimmten Tag kann ganz anders sein. Rund ein Zehntel der Meeresfläche hat keine Werte, vor allem unter Meereis. Nicht für die Navigation geeignet. |

## NOAA Laboratory for Satellite Altimetry (USA): Mittlerer Meeresspiegel aus Satellitenmessungen, Jahresgang entfernt

| | |
|---|---|
| Anbieter | NOAA Laboratory for Satellite Altimetry (USA) |
| Datensatz | Mittlerer Meeresspiegel aus Satellitenmessungen, Jahresgang entfernt |
| Adresse | <https://www.star.nesdis.noaa.gov/socd/lsa/SeaLevelRise/> |
| Art der Daten | Messwerte |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung. Die NOAA bittet um die genannte Nennung. |
| Nennung | Altimetry data are provided by NOAA Laboratory for Satellite Altimetry. |
| Datenstand | 1993 bis 2024, Abruf 28. Dezember 2026 |
| Aktualisierung | laufend, hier beim Neubau der Geodaten |
| Räumliche Auflösung | ein Wert für alle Meere zwischen 66° Süd und 66° Nord, hier als Jahresmittel |
| Verwendet für | Diagramm zum Meeresspiegel |
| Einschränkungen | Ohne Korrektur für die Landhebung nach der Eiszeit, sie würde den Anstieg um 0,2 bis 0,5 mm im Jahr erhöhen. Örtliche Pegel können stark abweichen. |

## HydroSHEDS, McGill University (Kanada): HydroATLAS 1.0, Teileinzugsgebiete der Stufe 6 und Flussabschnitte

| | |
|---|---|
| Anbieter | HydroSHEDS, McGill University (Kanada) |
| Datensatz | HydroATLAS 1.0, Teileinzugsgebiete der Stufe 6 und Flussabschnitte |
| Adresse | <https://www.hydrosheds.org/hydroatlas> |
| Art der Daten | Modellwerte |
| Lizenz | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Nutzungsbedingungen | Nutzung und Bearbeitung frei mit Nennung. Hier sind Umrisse und Flussläufe vereinfacht und Werte gerundet. Verwendet sind nur Spalten, die unter CC BY 4.0 stehen. |
| Nennung | Linke, S. und andere (2019): Global hydro-environmental sub-basin and river reach characteristics at high spatial resolution. Scientific Data 6, 283, doi:10.1038/s41597-019-0300-6. Darin: Abfluss nach WaterGAP 2.2 (Döll und andere 2003), Grundwasser nach Fan und andere (2013), Seen nach Messager und andere (2016), Gletscher nach GLIMS und NSIDC (2012), Flussnetz nach Lehner und Grill (2013) |
| Datenstand | Fassung 1.0 von 2019, Abfluss im Mittel der Jahre 1971 bis 2000 |
| Aktualisierung | unregelmäßig |
| Räumliche Auflösung | 16.397 Teilgebiete, im Mittel rund 8.000 km² groß |
| Verwendet für | Karte, Fließwege, Diagramme und Tabelle auf der Seite Wasser an Land |
| Einschränkungen | Der Abfluss gilt ohne Entnahmen und Stauseen und ist in trockenen, vergletscherten und sumpfigen Gebieten besonders unsicher. Grundwassertiefen sind Mittelwerte eines Modells. Kanäle und Überleitungen fehlen. Kleine Küstenflüsse sind zu Teilgebieten zusammengefasst. Die Antarktis fehlt. |

## U.S. Geological Survey (USA): Water Pools and Fluxes Data Tables, Speicher und Flüsse des Wasserkreislaufs

| | |
|---|---|
| Anbieter | U.S. Geological Survey (USA) |
| Datensatz | Water Pools and Fluxes Data Tables, Speicher und Flüsse des Wasserkreislaufs |
| Adresse | <https://www.usgs.gov/water-science-school/science/water-pools-and-fluxes-data-tables> |
| Art der Daten | Schätzungen |
| Lizenz | Gemeinfrei |
| Nutzungsbedingungen | Freie Nutzung. Die USGS bittet um Nennung. |
| Nennung | Abbott, B. W. und andere (2019): Human domination of the global water cycle absent from depictions and perceptions. Nature Geoscience 12, 533 bis 540, doi:10.1038/s41561-019-0374-y. Tabelle: U.S. Geological Survey |
| Datenstand | Veröffentlichung von 2019, Abruf 28. Dezember 2026 |
| Aktualisierung | keine feste |
| Räumliche Auflösung | weltweite Summen |
| Verwendet für | Wasserkreislauf und Wasservorräte auf der Seite Wasser an Land |
| Einschränkungen | Die Werte stammen aus vielen Einzelstudien und haben große Spannen, beim Grundwasser fast das Dreifache. Zu- und Abflüsse gleichen sich deshalb nicht genau aus. |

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
