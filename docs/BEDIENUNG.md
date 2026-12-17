# MoveHub bedienen

## Die fünf Bereiche (untere Leiste)

**Übersicht (Startseite):** Oben vier Kacheln (Trainingspläne, Apps, Fortschritt, Einstellungen), darunter die Statuskarte mit dem Wichtigsten für jetzt, dann „Dein Tag“ mit kompakten Aufgaben (Haken zum Erledigen, Gewicht und Tennis über kleine Dialoge) und „Deine Entwicklung“. Für Ablauf einer Einheit, Rückmeldung und Vorschläge tippst du auf „Ansehen“ oder „Heute im Detail“.

**Heute im Detail:** Zwei getrennte Bereiche.
- *Gewohnheiten:* Aufgaben, die unabhängig vom Plan gelten, z. B. „Ernährung dokumentieren“ (mit Link zu FDDB, du bestätigst selbst). Am Wiegetag erscheint „Heute ist dein Wiegetag – Gewicht eintragen.“ Gewicht kannst du jederzeit über „Gewicht manuell eintragen“ erfassen, auch an anderen Tagen. Mehrere Einträge pro Tag sind möglich.
- *Training:* Deine Aufgabe für heute aus dem aktiven Plan (ohne Plan entfällt dieser Bereich).
- Einheit mit Ablauf, benötigter App und Button zum Öffnen. Steht ein Workout-Name da (z. B. für Nike), suchst du ihn dort selbst und kannst ihn mit einem Tipp kopieren.
- Rückmeldung: Ein Tipp auf „Erledigt, leicht/mittel/anstrengend“ genügt. Unter „Ausführliche Rückmeldung“ gibst du Status, Belastung, Minuten, Beschwerden, Krankheit und Anmerkung an. Mit „Rückmeldung ändern“ korrigierst du.
- Vorschläge zur Planänderung erscheinen mit Begründung. Du entscheidest: Annehmen oder Ablehnen. Ohne dein Ja ändert sich nichts.
- Hat eine Phase einen Hinweis (z. B. ärztliche Abklärung vor Laufintervallen), erscheint er vor dem Start der Phase. MoveHub prüft das nicht, du bestätigst bewusst.
- Tennis gespielt? Unten auf „Heute“ eintragen. Eine Laufeinheit am selben oder nächsten Tag kann dann entfallen (als Vorschlag).
- Gewicht eintragen und „Ernährung heute dokumentiert“ abhaken.

**Pläne:**
- „Plan importieren“: JSON-Datei wählen oder Text einfügen, „Prüfen“, Vorschau ansehen, „Plan speichern“. Fehler werden verständlich gemeldet.
- Einen Plan „als aktiven Plan festlegen“ (immer nur einer). Archivieren, exportieren, löschen.
- Die nächsten 14 Tage und der ganze Plan stehen darunter.
- „Mit ChatGPT erstellen oder anpassen“: siehe unten.

**Apps:** Kacheln nach Kategorien. Antippen öffnet die App oder deren Store-Seite. „Bearbeiten“ erlaubt Apps und Kategorien anzulegen, zu ändern, zu verschieben und zu löschen. Links müssen mit `https://` beginnen. Eigene Icons sind möglich.

**Fortschritt:** Minuten pro Woche, Gewichtsverlauf, Meilensteine, Trainingsverlauf und alle Planänderungen. Es werden nur eingetragene Werte gezeigt.

**Einstellungen:** Profil, Alltagsroutine (optional, eingeklappt), Gewohnheiten, Datensicherung, Sicherungserinnerung, Speicherschutz, Zurücksetzen.
- *Wiegetage:* Bei „Gewicht erfassen“ tippst du die Wochentage an (Mo bis So). Beliebig viele, jederzeit änderbar, „Alle Tage abwählen“ möglich.
- *Gewohnheiten:* mit dem Schalter „Aktiv/Aus“ ein- oder ausschalten, unter „Bearbeiten“ Rhythmus, Erinnerungszeit und App anpassen. Eigene Gewohnheiten und Vorlagen lassen sich hinzufügen. Die Erinnerungszeit wird nur angezeigt, es gibt keine Handy-Benachrichtigung.
- *Alltagsroutine:* Pro Wochentag optional Arbeitszeiten, Termine und Trainingsfenster. Ohne Angaben funktioniert alles weiter. Die Angaben gehen in den ChatGPT-Bericht.

## Mit ChatGPT einen Plan erstellen oder anpassen

1. Pläne → „Mit ChatGPT erstellen oder anpassen“.
2. Aufgabe wählen, optional eine Anmerkung schreiben, Angaben ab- oder anwählen. Der Bericht enthält automatisch die Standard-Regeln, dein Profil, deine Alltagsroutine, deine Gewohnheiten und deinen Fortschritt. Du musst nichts erneut eingeben. Die Vorschau zeigt genau, was kopiert wird.
3. „Kopieren und ChatGPT öffnen“, im Chat einfügen und senden.
4. ChatGPTs Antwort (nur das JSON) kopieren. In MoveHub: Pläne → „Plan importieren“ → einfügen → „Prüfen“.
5. Meldet MoveHub Fehler, gib sie ChatGPT zurück mit der Bitte um eine korrigierte Fassung.

ChatGPT sieht nur den Bericht, den du einfügst. MoveHub kann deinen ChatGPT-Verlauf nicht lesen.

## Datensicherung

- Einstellungen → „Alle Daten sichern (Datei)“. Alle 14 Tage erinnert dich „Heute“ (einstellbar).
- Wiederherstellen: „Sicherung wiederherstellen“, Datei wählen, Bestätigen. Auf Wunsch wird der aktuelle Stand vorher gesichert. Bei einer defekten Datei bleibt alles unverändert.
- Der Browser kann Daten bei Speichermangel löschen. „Speicher schützen“ in den Einstellungen verringert das Risiko, ersetzt aber keine Sicherung.

## Sicherheit

Bei Brustschmerz, Schwindel, ungewöhnlicher Atemnot oder plötzlichem stechendem Schmerz: Training abbrechen und ärztlich abklären lassen. Bei gemeldeten Beschwerden steigert MoveHub nicht, stellt aber keine Diagnose.
