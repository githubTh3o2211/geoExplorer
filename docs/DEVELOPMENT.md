# Entwicklung

## Vorbereitung

In PowerShell zuerst `. .\scripts\env.ps1` ausführen. Das leitet npm, TEMP und Playwright nach `.cache` um. Die npm-Befehle unten leiten TEMP über `scripts/lauf.mjs` auch selbst um, `npm ci` aber nicht.

## Befehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver auf Port 5573 |
| `npm run build` | Typprüfung und Bau nach `dist` |
| `npm start` | Server auf Port 4573, mit `PORT` änderbar |
| `npm test` | Unit-Tests: Geodäsie, Raster, Daten, Karte, Schnittstelle |
| `npm run test:e2e` | Browsertests, braucht `dist`, `geodaten` und installiertes Chrome |
| `npm run daten:holen` | Rohdaten laden und entpacken, vorhandene Dateien bleiben |
| `npm run daten:bauen` | `geodaten` erzeugen. Einzelne Schritte: `npm run daten:bauen -- karten klima` (auch `laender`, `relief`, `erde`, `meer`, `wasser`, `leben`, `mensch`, `wirtschaft`, `politik`, `deutschland`). `wasser` braucht das Ergebnis von `meer`, `leben` das von `klima`, `mensch`, `wirtschaft` und `politik` das von `laender` |
| `npm run doku` | `docs/DATA_SOURCES.md` und `public/drittlizenzen.txt` erzeugen |
| `npm run check:quellen` | Links in `content/` prüfen |
| `npm run check:speicherort` | Speicherorte prüfen |

## Tests

- `rauch.spec.ts` öffnet alle Seitenarten in drei Breiten. Konsolenfehler, fremde Zugriffe und seitliches Überlaufen lassen den Test scheitern. Bilder landen in `.cache/bilder`.
- `bedienung.spec.ts` prüft Abläufe wie Auswählen, Messen, Speichern, Exportieren und Suchen.
- `barrierefrei.spec.ts` prüft jede Seitenart mit axe, hell und dunkel.

Die Browsertests zeichnen ohne Grafikkarte und brauchen dafür viel Rechenzeit. In Teilen parallel geht es schneller, jeder Teil braucht einen eigenen Port. In Git Bash:

```bash
export E2E_WORKERS=2
E2E_PORT=4601 npm run test:e2e -- rauch -g "Desktop|Handy" &
E2E_PORT=4602 npm run test:e2e -- bedienung &
E2E_PORT=4603 npm run test:e2e -- barrierefrei &
wait
```

Mehr als sechs Browser zugleich bremsen sich auf acht Kernen aus.

## Daten erneuern

1. Betroffene Dateien in `.cache/roh` löschen, bei `factbook.tgz` und `koppen.zip` auch den gleichnamigen Ordner.
2. `npm run daten:holen`, dann `npm run daten:bauen`.
3. `npm test`. Die Datentests melden unplausible Werte. Ausnahmen gehören mit Begründung in `tests/unit/daten.test.ts`, Korrekturen in `config/staaten.yaml`.
4. Datenstand in `content/quellen.yaml` anpassen, dann `npm run doku`.

Die Klimakarten von CHELSA umfassen über 4 GB. `scripts/daten/klimaquellen.mjs` lädt sie einzeln, mittelt sie auf 0,25 Grad und löscht das Original sofort wieder. Die Bojendaten holt `scripts/daten/meerquellen.mjs` monatsweise und mittelt sie auf 0,5 Grad. Aus den großen Archiven von HydroATLAS lädt `scripts/daten/wasserquellen.mjs` nur die benötigten Teile. `node scripts/daten/wasser.mjs --liste` zeigt die größten Flussgebiete mit Namen und Ziel und hilft beim Pflegen von `config/flussgebiete.yaml`.

Für die Lebensräume holt `scripts/daten/lebenquellen.mjs` Funde von GBIF und einzelne Blöcke der Landnutzung LUH3 von Zenodo. Zenodo antwortet langsam, der erste Abruf dauert rund 40 Minuten. Bricht er ab, setzt ein neuer Aufruf dort fort. Neue Arten brauchen einen Eintrag in `config/arten.yaml` und in `content/arten.yaml`.

Für die Bevölkerung lädt `scripts/daten/menschquellen.mjs` sechs Raster mit je rund 400 MB, summiert sie auf 0,1 Grad und löscht das Original. Heißt eine Stadt im Deutschen anders oder tragen zwei Städte denselben Namen, hilft ein Eintrag in `config/staedte.yaml`.

Welche Reihen der Weltbank die Seite Wirtschaft und Verkehr nutzt, steht unter `WIRTSCHAFT` in `scripts/daten/indikatoren.mjs`. Reicht eine Reihe nach einem neuen Abruf weiter, ist das letzte Jahr in `FELDER` in `src/wirtschaft/Wirtschaftskarte.tsx` anzupassen. Ein Datentest prüft, ob dort genug Länder Werte haben.

Für die Politische Geografie lädt `scripts/daten/politikquellen.mjs` die Grenzen aus dem R-Paket `cshapes`, die Meereszonen und die Ansprüche in der Antarktis. Die Grenzen sind mit xz gepackt, was Node nicht lesen kann. Dafür ist seit Dezember 2026 das Entwicklungspaket `xz-decompress` installiert. Deutsche Namen der historischen Gebiete stehen in `config/grenzen.yaml`.

Für Deutschland und das Saarland lädt `scripts/daten/deutschlandquellen.mjs` Grenzen, Landschaftsmodell, Namen und Höhen des BKG, Tabellen des Zensus 2022, Kreisreihen von Eurostat, Raster des Deutschen Wetterdienstes und Höhenkacheln von Copernicus. `node scripts/daten/bauen.mjs deutschland` rechnet daraus in rund einer Minute `geodaten/deutschland`. Ändern sich Kreise oder Gemeinden, melden die Tests in `tests/unit/heimat.test.ts` abweichende Zahlen. Dieselben Tests prüfen Werte, die in den Thementexten stehen. Nach einem neuen Datenstand sind deshalb beide anzupassen.

**Von Hand zu pflegen** sind `content/organisationen.yaml` und `content/konflikte.yaml`. Bei einem Beitritt oder Austritt das Land unter dem Jahr eintragen und die erwartete Zahl in `tests/unit/politik.test.ts` anpassen. Mit einem neuen Kalenderjahr `HEUTE` in `src/politik/daten.ts` erhöhen. Der Stand der umstrittenen Gebiete steht als Datum auf der Seite und gehört bei jeder Durchsicht erneuert.

## Aufgaben und Lernpfade schreiben

Aufgaben stehen in `content/aufgaben/<satz>.yaml`, ein Satz je Modul. Arten sind `wahl`, `zuordnung`, `folge`, `zahl` und `karte`, die Felder beschreibt `Aufgabentext` in `src/content/schema.ts`.

- `stufe` reicht von 1 (Grundschule) bis 4 (Universität). Jeder Satz braucht je Stufe mindestens zwei Aufgaben.
- Nur Aussagen verwenden, die im Text des Themas stehen, und das Thema unter `thema` nennen. Für alles andere eine Quelle unter `quellen` angeben.
- Jede falsche Antwort braucht `warum`: Was wäre daran richtig, und warum passt es hier nicht?
- Die richtige Antwort soll nicht an ihrer Länge zu erkennen sein.
- Rechenaufgaben in `tests/unit/lernen.test.ts` ein zweites Mal unabhängig rechnen.
- Die `id` nie ändern. An ihr hängt der Lernstand.

Lernpfade stehen in `content/lernpfade.yaml`. Neue Schritte ans Ende setzen, denn die Häkchen merken sich die Stelle. Ein Test prüft, ob jeder Link zu einer Seite und einem Thema führt.

Der Bau braucht rund 8 GB freien Arbeitsspeicher.

## Eine Simulation ergänzen

1. Rechnung in `src/simulation/<name>.ts` schreiben, ohne React. Konstanten mit Einheit und Herkunft kommentieren.
2. In `src/simulation/modelle/<Name>.tsx` Regler, Messwerte, Kurven und Bild als `Modell` beschreiben und in `src/simulation/index.ts` eintragen.
3. Text in `content/simulationen.yaml` mit derselben Kennung anlegen. Die erste Grenze steht immer unter dem Bild, sie soll die wichtigste sein.
4. Tests in `tests/unit/simulation.test.ts`: mindestens ein bekannter Vergleichswert und eine Erhaltungsgröße. Die Ränder aller Regler prüft ein gemeinsamer Test.
5. Die Adresse in `tests/e2e/rauch.spec.ts` und `tests/e2e/barrierefrei.spec.ts` ergänzen.

## Docker

```powershell
$env:DOCKER_CONFIG = "$PWD\.cache\docker"; $env:BUILDX_CONFIG = "$PWD\.cache\buildx"
docker compose -f docker/compose.yaml up --build
```

Die beiden Variablen halten die Dateien des Befehlszeilenprogramms auf F:. `geodaten` muss vorher gebaut sein, der Container bindet den Ordner ein.

## Regeln

- Keine Zahl ohne Quelle und Jahr. Fehlt ein Wert, steht das da.
- Umstrittenes als umstritten zeigen.
- Kein Bedienelement ohne Funktion.
- Rechenmodelle nennen Annahmen und Grenzen.
- Keine Zugriffe auf fremde Server zur Laufzeit.
- Farben von Diagrammen kommen aus `--reihe-1` bis `--reihe-5`. Drei davon haben auf hellem Grund wenig Kontrast, deshalb gehören Legende und Tabelle immer dazu.
