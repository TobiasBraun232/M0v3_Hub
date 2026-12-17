# MoveHub 1.2.0 – Testprotokoll

Getestet in Chromium (headless, Viewport 390 × 844, ähnlich einem Smartphone) und mit Node. Datum der Tests: 17.12.2026.

## 1. Automatische Tests der Logik (`node tests/run.mjs`)

68 Prüfungen, alle bestanden (davon 12 neu für die Startseite: Statuskarte nach Priorität, Ruhetag, Entwicklung nur mit echten Daten).
- Planwochen, Wochentage, Jahreswechsel, Planstart und Planende
- Stufenauswahl und Verzögerung, nur bestätigte Anpassungen zählen
- Planprüfung: gültiger Beispielplan, fehlerhafter Plan, unbekannte Version, Kreuzprüfung der IDs
- Vorschlagsregeln: Wiederholen, Reduzieren, Krankheit, Aufholen (nur ohne Beschwerden), keine Doppelvorschläge, Tennis-Ersatz, abgelehnte Vorschläge ändern nichts
- ChatGPT-Bericht: Revision und Plan-ID, abgewählte Abschnitte fehlen, Format und Regeln immer enthalten, nächster Montag

## 2. Ende-zu-Ende-Test im Browser (`python3 tests/e2e.py`)

56 Prüfungen, alle bestanden (22 aus 1.0, 20 aus 1.1, 14 neu für 1.2). Dreimal hintereinander ohne Ausreißer.

| Prüfung | Ergebnis |
|---|---|
| Start mit fünf Hauptbereichen | bestanden |
| Offline: App startet ohne Netz (Service Worker) | bestanden |
| App-Hub: 8 Standard-Apps | bestanden |
| Unsichere Links (`javascript:`) werden abgelehnt | bestanden |
| Neue App und Kategorie bleiben nach Neustart erhalten | bestanden |
| App löschen | bestanden |
| Profil bleibt nach Neustart erhalten | bestanden |
| Fehlerhafter Plan wird mit Ursache abgelehnt | bestanden |
| Plan importieren (auch mit Markdown-Zaun), aktivieren, 14-Tage-Vorschau | bestanden |
| Phasenhinweis (Gate) erscheint vor der Phase | bestanden |
| Heute zeigt Einheit, App und Ablauf | bestanden |
| Rückmeldung wird gespeichert | bestanden |
| Vorschlag zur Wiederholung erscheint mit Begründung | bestanden |
| Bestätigter Vorschlag senkt die Stufe | bestanden |
| Fortschritt: Verlauf, Gewicht, Planänderung, Diagramm | bestanden |
| ChatGPT-Bericht enthält Auftrag, Plan, Protokoll, Format | bestanden |
| Abgewählter Abschnitt fehlt im Bericht | bestanden |
| Backup-Datei vollständig | bestanden |
| Zurücksetzen löscht Daten | bestanden |
| Wiederherstellung bringt Plan, Protokoll, Apps und Phasenbestätigung zurück | bestanden |
| Fremde Datei wird abgefangen | bestanden |
| Keine Fehler in der Browser-Konsole | bestanden |

**Beim Testen gefunden und behoben:**
- Phasenbestätigungen gingen bei der Wiederherstellung verloren (jetzt Teil der Sicherung).
- Buttons in Reihen waren auf dem schmalen Bildschirm abgeschnitten, ein Link war unterstrichen (behoben).

### Neu in Version 1.1

| Prüfung | Ergebnis |
|---|---|
| Ernährung erscheint ohne Trainingsplan, Gewicht nicht als Aufgabe | bestanden |
| Ernährung als dokumentiert markieren, bleibt nach Neustart, zurücknehmen | bestanden |
| Wiegetag per Tipp wählbar, Aufgabe erscheint nur an diesem Tag | bestanden |
| Nach Gewichtseingabe gilt die Aufgabe als erledigt | bestanden |
| Mehrere Einträge am selben Tag bleiben erhalten (mit Kommentar) | bestanden |
| Ohne Wiegetage keine Aufgabe, manuelle Eingabe bleibt möglich | bestanden |
| Deaktivierte Gewohnheit erscheint nicht mehr | bestanden |
| Alltagsroutine speichern und nach Neustart wiederfinden | bestanden |
| Planänderung zeigt Unterschiede und Beschreibung, Ersetzen mit Bestätigung | bestanden |
| Plan-Import verändert Profil, Routine und Gewohnheiten nicht | bestanden |
| ChatGPT-Bericht enthält Standard-Regeln, Profil, Routine, Gewohnheiten | bestanden |
| Migration: Rohdaten-Sicherung vor dem Update | bestanden |
| Migration: altes Gewicht, Protokoll, Plan, Profil erhalten, Gewohnheiten angelegt | bestanden |
| Migration: alte Ernährungsabhakung wird übernommen, Wiederholung ohne Fehler | bestanden |
| Sicherung im Format 1.0 lässt sich wiederherstellen | bestanden |

Logik-Tests neu: Fälligkeit von täglichen, wochentäglichen, Intervall- und freiwilligen Gewohnheiten, Gewicht am Wiegetag, letzter Eintrag je Tag, fünf Ebenen des Prompts in fester Reihenfolge, nur vorhandene Angaben, Abwahl von Abschnitten, Fortschrittsbewertung als Text, `changeLog`.

### Neu in Version 1.2 (Startseite)

| Prüfung | Ergebnis |
|---|---|
| Marke, Claim, Motto vorhanden, keine Begrüßung | bestanden |
| Vier gleich große Kacheln (Höhe 112 bis 124 px) mit richtigen Zielen | bestanden |
| Statuskarte in Brand Navy `#1A2B3C` mit weißer Schrift | bestanden |
| Keine dauerhaft sichtbaren Eingabefelder auf der Startseite | bestanden |
| Dein Tag: Ernährung, heutige Einheit, Tennis; kein Wiegetag ohne Auswahl | bestanden |
| Gewicht freiwillig über Dialog, Entwicklung zeigt echte Daten | bestanden |
| Schriften Montserrat und DM Sans geladen | bestanden |
| Keine externen Netzwerkzugriffe, auch keine Schriften | bestanden |
| Dunkelmodus: Hintergrund `#0E151D`, Karten `#17212C`, Text `#F0F4F8` | bestanden |
| Desktop: linke Navigation, große Ränder, Kacheln in einer Reihe | bestanden |
| Ruhetag positiv dargestellt (Status und Dein Tag) | bestanden |
| Wiegetag als Aufgabe auf der Startseite, danach erledigt | bestanden |

Zusätzlich behoben: Beim allerersten Besuch lud die App sich einmal unnötig neu (Service Worker). Das geschieht jetzt nur noch bei Updates.

## 3. Statische Prüfungen

Syntax aller Skripte, alle Importe auflösbar, Service-Worker-Dateiliste vollständig, Versionsnummer in App und Service Worker gleich, Manifest und Icons vorhanden, Schema- und Beispieldateien gültiges JSON: alle bestanden.

## 4. Nicht getestet – bitte selbst prüfen

Diese Punkte ließen sich ohne echtes Android-Gerät und ohne HTTPS-Adresse nicht prüfen. Bitte nach der Bereitstellung durchgehen und Auffälligkeiten melden.

| Nr. | Prüfpunkt | Ergebnis (selbst eintragen) |
|---|---|---|
| 1 | Installation über Chrome-Menü („App installieren“) auf dem Android-Handy | |
| 2 | Icon und Name auf dem Startbildschirm, App startet im Vollbild | |
| 3 | Flugmodus: App startet und zeigt Daten | |
| 4 | Nach Neustart des Handys sind Daten noch da | |
| 5 | Update: neue Version hochladen, Hinweis „Neue Version verfügbar“ erscheint, Daten bleiben | |
| 6 | Apps: Tippen auf jede der 8 Kacheln führt zur richtigen App bzw. Store-Seite (Nike, Spotify, ChatGPT, Health Connect nicht per Suche geprüft) | |
| 7 | „Workout-Namen kopieren“ und „Kopieren und ChatGPT öffnen“ (Zwischenablage kann blockiert sein) | |
| 8 | Dateiauswahl für Plan-Import und Sicherung auf Android | |
| 9 | Download der Sicherungsdatei auf Android (Ordner „Downloads“) | |
| 10 | Eingabe von Dezimalzahlen (Komma) beim Gewicht mit der Handytastatur | |
| 11 | Dunkelmodus des Handys: Lesbarkeit, Farben der vier Säulen im Dunkeln (abgeleitete Werte, siehe docs/DESIGN-STARTSEITE.md) | |
| 13 | Schriften Montserrat und DM Sans sehen auf dem Handy richtig aus | |
| 14 | Startseite: Kacheln, Statuskarte und Dein Tag wirken auf dem echten Display ruhig und gut lesbar | |
| 12 | Eigenes Icon hochladen (Foto aus Galerie) | |

## 5. Bekannte Einschränkungen

- Ausgefallene Einheiten werden nicht automatisch auf einen anderen Tag verschoben. Sie führen zu einer Wiederholung der Stufe (Vorschlag).
- Health Connect, Kalenderintegration, Hörbücher und Gerätesynchronisation sind nicht enthalten (Version 1.1 bzw. 2.0). Health Connect lässt sich aus einer reinen PWA voraussichtlich nicht lesen.
- Ob Android eine App direkt startet, hängt von App und Gerät ab. Ohne sichere Startlinks öffnet MoveHub deren Store-Seite.
- Der Browser kann lokale Daten bei Speichermangel löschen. Regelmäßige Sicherung bleibt nötig.
- Der Beispielplan ist erfunden und keine persönliche Empfehlung.
