# MoveHub

Persönlicher Fitness- und Gesundheits-Hub als Progressive Web App (PWA): Trainingsplan, Tagesaufgabe, Rückmeldungen, Fortschritt und eine Schnittstelle zu ChatGPT. Alle persönlichen Daten bleiben lokal auf dem Gerät (IndexedDB). Es gibt keinen Server, keine Konten und kein Tracking.

**Wichtig:** MoveHub unterstützt Training, ersetzt aber keine ärztliche Beratung.

## Version 1.1

Neu: Gewohnheiten (Ernährung, Wiegetage), Alltagsroutine, zentraler ChatGPT-Kontext in fünf Ebenen, sichere Datenmigration. Siehe `docs/AENDERUNGEN-1.1.md`.

## Version 1.2

Neue Startseite „Übersicht“ mit Design-Tokens (Hell/Dunkel), lokalen Schriften und linker Navigation am Desktop. Siehe `docs/DESIGN-STARTSEITE.md`.

## Inhalt

| Ordner / Datei | Zweck |
|---|---|
| `index.html`, `manifest.webmanifest`, `sw.js` | App, Installierbarkeit, Offlinebetrieb |
| `js/` | Programmcode (`domain/` Logik ohne Browserbezug, `data/` Speicher, Rest Oberfläche) |
| `css/`, `icons/` | Aussehen |
| `schema/`, `examples/` | JSON-Formate und ein erfundener Beispielplan |
| `tests/` | Automatische Tests (`node tests/run.mjs`, optional `python3 tests/e2e.py`) |
| `docs/` | Bedienung, Bereitstellung, Architektur, JSON-Format, Testprotokoll |

## Schnellstart

1. Bereitstellen: `docs/BEREITSTELLUNG.md` (GitHub Pages, ca. 10 Minuten).
2. Auf dem Handy in Chrome öffnen und „App installieren“ wählen.
3. Bedienen: `docs/BEDIENUNG.md`.

## Datenschutz

Dieses Repository ist öffentlich. Es enthält nur Programmcode und erfundene Beispieldaten. **Sicherungsdateien und echte Pläne mit persönlichen Angaben gehören nicht hierher.** Die `.gitignore` schützt vor versehentlichem Hochladen von Sicherungsdateien beim Arbeiten mit Git.
