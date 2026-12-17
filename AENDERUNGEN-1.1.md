# MoveHub 1.1 – Änderungsübersicht

## 1. Geänderte und neue Funktionen

**Einstellungen**
- *Persönliches Profil* erweitert um: sportliche Ausgangssituation, gesundheitlich relevante Trainingshinweise, bevorzugte Trainingsarten, Trainingsmöglichkeiten, verwendete Apps. Bisherige Angaben (Alter, Größe, Gewicht, Einheiten pro Woche, Ziele, Notizen) sind unverändert übernommen.
- *Alltagsroutine und Verfügbarkeit* (eingeklappt, nichts wird abgefragt): je Wochentag Status (normal, Training nicht möglich, bevorzugter Ruhetag), Arbeitszeiten, Termine und Familie, bis zu zwei Trainingsfenster (von/bis); dazu bevorzugte Trainingszeiten und flexible Zeitfenster. Alles optional. Die Trainingsplanung funktioniert ohne diese Angaben.
- *Gewohnheiten und tägliche Aufgaben*: unabhängig vom Plan. Aktivieren/Deaktivieren, Bearbeiten (Name, Beschreibung, Kategorie, Rhythmus, Erinnerungszeit, verknüpfte App). Rhythmen: täglich, an bestimmten Wochentagen, alle n Tage, freiwillig/jederzeit. Fünf Vorlagen (Trinkmenge, Schlaf, Regeneration, Spaziergang, Bewegungsziel) lassen sich zunächst deaktiviert hinzufügen. Eigene Gewohnheiten sind möglich.
- *Ernährung dokumentieren*: Standardgewohnheit, aktiv, täglich, App FDDB.
- *Gewicht erfassen*: Standardgewohnheit mit frei wählbaren Wiegetagen. Die Tage sind sieben Tipp-Schalter direkt auf der Karte, „Alle Tage abwählen“ inklusive. Anfangs ist kein Tag gewählt.
- *Eigene Zusatzregeln für ChatGPT* (unter Pläne → ChatGPT), dauerhaft gespeichert.

**Heute** (zwei getrennte Bereiche)
- *Gewohnheiten:* fällige Aufgaben mit Status „Ernährung noch nicht dokumentiert“ / „Ernährung dokumentiert“, manuell bestätigbar, mit Link zu FDDB. Am Wiegetag: „Heute ist dein Wiegetag – Gewicht eintragen.“ mit Eingabefeld. An anderen Tagen keine offene Gewichtsaufgabe. „Gewicht manuell eintragen“ ist immer erreichbar (auch unter Fortschritt). Freiwillige Gewohnheiten stehen aufklappbar darunter.
- *Training:* ausschließlich aus dem aktiven Plan. Ohne aktiven Plan erscheinen die Gewohnheiten trotzdem.

**Gewicht:** Jeder Eintrag hat Datum, Uhrzeit, kg und optional Kommentar. Mehrere Einträge am Tag bleiben erhalten. Diagramm und Auswertung nehmen je Tag den letzten Eintrag. Ein Eintrag am Wiegetag, auch früher am Tag, erledigt die Aufgabe. Freiwillige Einträge ändern die Wiegetage nicht.

**ChatGPT** (zentraler Generator, `js/domain/report.js`): fünf Ebenen: 1 Standard-Regeln (versioniert, aktuell 2.0, mit Formatvorgabe), 2 persönliche Einstellungen (Profil, App-Liste, Alltagsroutine), 3 Gewohnheiten (mit Einhaltung der letzten 28 Tage, ausdrücklich unabhängig vom Plan), 4 Fortschritt (Plan, aktuelle Woche und Phase, Protokoll 8 Wochen, Gewicht 12 Wochen, Planänderungen), 5 Auftrag. Es werden nur vorhandene Angaben übermittelt, Abschnitte lassen sich abwählen, die Vorschau zeigt den Bericht vor dem Kopieren. Aufträge: neuer Plan, Plan überprüfen, Belastung reduzieren, Lauf anpassen, Kraft erweitern, Ziel ergänzen, Phase verlängern, Fortschritt bewerten (Text statt JSON), eigene Anpassung.

**Plan-Import:** Planänderungen zeigen vor dem Speichern die Unterschiede (Wochen, Phasen, neue und entfallende Einheiten) und die `changeLog`-Beschreibung. Das Ersetzen eines Plans verlangt eine ausdrückliche Bestätigung. Ein Import schreibt ausschließlich in den Plan-Speicher.

## 2. Geänderte Datenstrukturen

| Bereich | Vorher (1.0) | Jetzt (1.1) |
|---|---|---|
| Datenbank | Version 1 | Version 2 |
| Gewicht | Store `weightEntries`, Schlüssel Datum (ein Wert je Tag) | Store `weights`, Schlüssel `id`, Felder `date`, `time`, `weightKg`, `comment` (mehrere je Tag) |
| Ernährung | Store `dailyChecks` (`nutritionDocumented`) | Store `habitCompletions` (`habitId|Datum`) |
| Gewohnheiten | – | Store `habits` |
| Routine | – | Store `routine` (Schlüssel `main`) |
| Profil | 6 Felder | zusätzlich `background`, `healthNotes`, `preferred`, `facilities`, `usedApps` |
| Einstellungen | `backupIntervalDays` | zusätzlich `promptExtra` (Zusatzregeln) |
| Plan-JSON | Schema 1.0 | Schema 1.0 mit optionalem Feld `changeLog` (alte Dateien bleiben gültig) |
| Backup | Schema 1.0 | Schema 1.1 (liest 1.0 und 1.1) |

Zuordnung zu den gewünschten Bereichen: userProfile = `profile`, dailyRoutine/availability = `routine`, habits = `habits`, habitCompletions = `habitCompletions`, weightEntries = `weights`, trainingPlans und activeTrainingPlanId = `plans` (Status `active`), workoutHistory = `sessionLogs`, progressData = berechnet aus Protokoll, Gewicht und `adaptationLog`, appCatalog/appCategories = `apps`/`categories`, promptConfiguration = `settings.promptExtra` plus versionierter Standard-Prompt im Code, settings = `settings`.

## 3. Migration (Datenbank 1 → 2)

- Läuft automatisch beim ersten Start der neuen Version. Davor fragt MoveHub, ob eine Sicherungsdatei mit den Rohdaten des alten Standes gespeichert werden soll (`movehub-rohdaten-vor-update-DATUM.json`).
- Neue Stores werden angelegt. **Kein bestehender Store wird gelöscht oder geleert.**
- Gewicht: Jeder alte Eintrag wird als neuer Eintrag mit Uhrzeit „leer“ und dem alten Kommentar übernommen (ID `w-DATUM-alt`).
- Ernährung: Jeder Tag mit „dokumentiert“ wird eine Abhakung der Gewohnheit „Ernährung dokumentieren“.
- Standardgewohnheiten werden beim Start angelegt, wenn noch keine existieren.
- Profil, Einstellungen, Pläne, Protokoll, Apps, Kategorien, Planänderungen und Phasenbestätigungen bleiben unverändert.
- Wiederholbar: Gleiche IDs, dadurch keine Doppelungen. Die Alt-Stores bleiben als Rohdaten liegen, werden aber nicht mehr beschrieben.
- Sicherungen im Format 1.0 lassen sich weiter wiederherstellen und werden dabei umgewandelt (Gewicht, Ernährung, Standardgewohnheiten).

## 4. Tests

Siehe `docs/TESTPROTOKOLL.md`. Stand: 56 Logik-Tests und 42 Browser-Prüfungen bestanden.

## 5. Nicht umgesetzt oder eingeschränkt

- **Erinnerungen:** Eine PWA kann auf dem Handy keine zuverlässigen Benachrichtigungen zu festen Uhrzeiten auslösen. Die Erinnerungszeit wird gespeichert, auf „Heute“ angezeigt und an ChatGPT übergeben, es gibt aber keinen Push.
- **Alltagsroutine in der App-Logik:** Sie wird aktuell an ChatGPT übergeben und gespeichert. MoveHub verteilt Einheiten nicht selbst auf Zeitfenster und schlägt keine Ausweichtage anhand der Routine vor.
- **Einheiten verschieben** (aus Version 1.0) ist weiterhin nicht gebaut.
- **Android-Gerät:** Die Prüfpunkte aus Abschnitt 4 des Testprotokolls (Installation, Zwischenablage, Dateiauswahl usw.) stehen weiter aus.
- Eine eigene Seite für „Gewohnheiten“ gibt es nicht; sie sind Teil der Einstellungen, um Untermenüs zu vermeiden.
