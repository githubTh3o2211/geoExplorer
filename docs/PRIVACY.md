# Datenschutz

**Der Geography Explorer sendet keine Daten ins Internet.** Es gibt keine Konten, keine Statistik, keine Fehlerberichte und keine eingebundenen Dienste.

## Was gespeichert wird

Nur `data/nutzer.json` im Projektordner, mit diesen Angaben:

- Darstellung (hell oder dunkel), weniger Bewegung, Schwierigkeitsstufe
- eigene Punkte mit Namen und Koordinaten
- gespeicherte Kartenansichten
- Länder im Vergleich
- Lernstand: Bildungsstufe, zu jeder geübten Aufgabe Zahl der richtigen und falschen Antworten und Tag der nächsten Wiederholung, beste Ergebnisse, abgehakte Lernschritte. Auf der Seite Lernen lässt er sich löschen, die Bildungsstufe bleibt dabei

Die Datei ist nicht verschlüsselt. Wer sie löscht, setzt alles zurück. Im Browser legt die Anwendung nichts ab, weder Cookies noch lokalen Speicher. Der Browserverlauf enthält wie bei jeder Seite die aufgerufenen Adressen, darin auch gewählte Länder und in der Suche gefundene Orte.

## Internetzugriffe

| Vorgang | Internet | Ziel |
|---|---|---|
| Anwendung benutzen | nein | |
| Auf einen Quellenlink klicken | ja | die Seite des Anbieters |
| `npm ci`, Docker-Abbild bauen | ja | npm-Registry, Docker Hub |
| `npm run daten:holen` | ja | Adressen in `scripts/daten/holen.mjs` |
| `npm run check:quellen` | ja | Adressen in `content/` |

Die Datenabrufe enthalten keine persönlichen Angaben. Der Anbieter sieht wie bei jedem Abruf die IP-Adresse.

## Wie das abgesichert ist

- Die Content Security Policy erlaubt dem Browser nur Verbindungen zum eigenen Server.
- Der Server ist nur auf diesem Rechner erreichbar, auch im Container.
- Die Browsertests schlagen fehl, sobald eine Seite eine fremde Adresse anfragt.
