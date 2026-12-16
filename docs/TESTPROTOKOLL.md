# MoveHub 1.0.0 – Testprotokoll

Getestet in Chromium (headless, Viewport 390 × 844, ähnlich einem Smartphone) und mit Node. Datum der Tests: 16.12.2026.

## 1. Automatische Tests der Logik (`node tests/run.mjs`)

37 Prüfungen, alle bestanden.
- Planwochen, Wochentage, Jahreswechsel, Planstart und Planende
- Stufenauswahl und Verzögerung, nur bestätigte Anpassungen zählen
- Planprüfung: gültiger Beispielplan, fehlerhafter Plan, unbekannte Version, Kreuzprüfung der IDs
- Vorschlagsregeln: Wiederholen, Reduzieren, Krankheit, Aufholen (nur ohne Beschwerden), keine Doppelvorschläge, Tennis-Ersatz, abgelehnte Vorschläge ändern nichts
- ChatGPT-Bericht: Revision und Plan-ID, abgewählte Abschnitte fehlen, Format und Regeln immer enthalten, nächster Montag

## 2. Ende-zu-Ende-Test im Browser (`python3 tests/e2e.py`)

22 Prüfungen, alle bestanden.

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
| 11 | Dunkelmodus des Handys: Lesbarkeit | |
| 12 | Eigenes Icon hochladen (Foto aus Galerie) | |

## 5. Bekannte Einschränkungen

- Ausgefallene Einheiten werden nicht automatisch auf einen anderen Tag verschoben. Sie führen zu einer Wiederholung der Stufe (Vorschlag).
- Health Connect, Kalenderintegration, Hörbücher und Gerätesynchronisation sind nicht enthalten (Version 1.1 bzw. 2.0). Health Connect lässt sich aus einer reinen PWA voraussichtlich nicht lesen.
- Ob Android eine App direkt startet, hängt von App und Gerät ab. Ohne sichere Startlinks öffnet MoveHub deren Store-Seite.
- Der Browser kann lokale Daten bei Speichermangel löschen. Regelmäßige Sicherung bleibt nötig.
- Der Beispielplan ist erfunden und keine persönliche Empfehlung.
