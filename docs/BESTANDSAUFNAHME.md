# Bestandsaufnahme

Stand: 26. bis 28. Dezember 2026, Phase 1 des Projekts.

## Ausgangslage

`F:\Dokumente\geographicExplorer` war leer. Ein Git-Repository gab es zu Beginn nicht, es kam am 28. Dezember 2026 dazu.

## Referenzprojekte

Alle vier Projekte wurden nur gelesen. Es wurde dort nichts installiert, gebaut oder geändert.

| Projekt | Port | Grundgerüst | Lizenz | Übernommen |
|---|---|---|---|---|
| Physics Explorer | 4173 | React 19, Vite 8, React Router 8, Three.js, zod | MIT, CC BY 4.0 | Farbwelt in Petrol, Umgang mit 3D-Bühnen |
| Chemistry Explorer | 4273 | ebenso | MIT, CC BY 4.0 | Inhalte als YAML mit Prüfung beim Bauen |
| Mathematics Explorer | 4373 | ebenso | MIT, CC BY 4.0 | Grundstile, Startskripte, Speicherortprüfung |
| History Explorer | 4473 | ebenso, ohne Three.js | GPL-3.0, CC BY 4.0 | Suchfeld, Rahmen der Anwendung |

Server, Speicher-Schnittstelle, `lauf.mjs`, `env.ps1` und das Dockerfile sind in allen vier Projekten weitgehend gleich und wurden angepasst. Der Geography Explorer nutzt Port 4573, in der Entwicklung 5573.

Zur Lizenzfrage beim History Explorer siehe [DATA_LICENSES.md](DATA_LICENSES.md#offene-punkte).

## Werkzeuge

| Vorhanden | Version |
|---|---|
| Node.js, npm | 26.13.0, 11.20.0 |
| Git | 2.29.1 |
| Python | 3.13.17 |
| Docker | 29.10.2 |
| Chrome (für Browsertests) | 159 |

pnpm, GDAL, Blender, tippecanoe und pmtiles fehlen und werden nicht gebraucht. **In `F:\DevTools` wurde nichts installiert.** Hinzugekommen sind nur die npm-Pakete aus `package.json`, sie liegen in `node_modules` im Projekt.

Rechner: 8 Kerne, 34 GB Arbeitsspeicher. Frei waren rund 305 GB auf F: und 20 GB auf C:.

## Speicherorte

- Docker Desktop speichert Abbilder und Volumes in `F:\docker\DockerDesktopWSL`. Der Container bindet nur `data` und `geodaten` aus dem Projekt ein und legt keine benannten Volumes an.
- npm-Zwischenspeicher, npm-Prefix und TEMP zeigen auf diesem Rechner auf C:. `scripts/env.ps1` und `scripts/lauf.mjs` leiten sie nach `.cache` im Projekt um.
- `npm run check:speicherort` prüft Projektlage, Verknüpfungen nach außen und Verweise auf C:. Letztes Ergebnis: keine Funde.

**Einschränkung:** Während der Einrichtung liefen einzelne kurze Aufrufe von `node`, `npx`, `python` und `docker` ohne Umleitung. Sie können kleine Zwischenspeicher auf C: hinterlassen haben. Auch das Entwicklungswerkzeug Claude Code führt seine Protokolle auf C:. Projektdateien, Rohdaten und Bauergebnisse liegen nur auf F:.

## Risiken

| Risiko | Umgang |
|---|---|
| Umstrittene Grenzen | Natural Earth in der Fassung „DEU“, 85 umstrittene Gebiete als eigene Ebene. 14 weitere Einträge sind ausgelassen. |
| Datenquellen ändern sich oder fallen weg | Rohdaten bleiben in `.cache/roh`, fertige Daten in `geodaten`. Das World Factbook erscheint nicht mehr regelmäßig, der letzte Stand im genutzten Projekt ist vom 11. September 2026. |
| Fehler in Quellen | Datentests prüfen Nachbarschaften, Dichte, Lage der Hauptstädte und Zeiträume. Korrekturen stehen sichtbar in `config/staaten.yaml`. |
| Große Datenmengen | Höhenkacheln nur bis Zoomstufe 5, alles Weitere wird erst bei Bedarf geladen. |
| Zu großer Funktionsumfang | Wenige Funktionen vollständig, der Rest steht als offen in der [Roadmap](ROADMAP.md). |

## Bekannte Eigenheiten der Daten

- Das Factbook nennt für Deutschland und Polen, Israel und die palästinensischen Gebiete sowie Israel und Jordanien je nach Eintrag verschiedene Grenzlängen.
- Die Weltbank rechnet bei Georgien Abchasien und Südossetien nicht mit, deshalb passen Fläche, Bevölkerung und Dichte dort nicht genau zusammen.
- Werte vor 2005 gelten nicht als aktuell und erscheinen nicht auf den Länderseiten.
- Die Einwohnerzahlen der Städte aus Natural Earth gelten für Ballungsräume und haben kein einheitliches Jahr. Sie sind deshalb auf zwei Stellen gerundet.
