# MoveHub – Architektur und Datenmodell (Phase 0)

Stand: Phase 0. Dieses Dokument legt die Entscheidungen fest, auf denen alle weiteren Phasen aufbauen. Es enthält noch keinen UI-Code.

## 1. Die wichtigsten Entscheidungen

| Nr. | Entscheidung | Begründung |
|---|---|---|
| E1 | Reines HTML, CSS und JavaScript (ES-Module), kein Build-Schritt | Dateien laufen direkt auf GitHub Pages. Weniger Technik, weniger Wartung. |
| E2 | Keine Frameworks, keine externen Bibliotheken zur Laufzeit | Offline und ohne Abhängigkeiten. Diagramme als eigenes schlankes SVG. |
| E3 | Drei Schichten: `ui` → `domain` → `data` | Die Trainingslogik (`domain`) kennt weder DOM noch IndexedDB und ist dadurch testbar. |
| E4 | IndexedDB mit eigener Repository-Schicht und Versions-Migrationen | Updates dürfen Daten nie verlieren. Spätere Schemaänderungen bleiben an einer Stelle. |
| E5 | Navigation per `#/`-Adressen (Hash-Routing) | GitHub Pages kennt keine Server-Umleitungen. Funktioniert auch unter einem Unterpfad (`/repo-name/`). |
| E6 | Alle Pfade relativ, nie mit führendem `/` | Die App läuft im Unterpfad von GitHub Pages. |
| E7 | Kalendertage sind Text `JJJJ-MM-TT` (lokal), Wochentage nach ISO (1 = Montag) | Vermeidet Zeitzonen- und Sommerzeitfehler. Nur Zeitstempel sind UTC (`date-time`). |
| E8 | Der Kalender wird **berechnet**, nicht gespeichert | Quelle der Wahrheit sind Plan, Einheitenprotokoll und bestätigte Anpassungen. Es gibt keinen Zustand, der auseinanderlaufen kann. |
| E9 | ChatGPT liefert immer einen **vollständigen** Plan (neue `revision`), keine Teiländerungen | Einfacher und robuster. MoveHub zeigt vor dem Import den Unterschied zum alten Stand. |
| E10 | Eigener kleiner Validator in JavaScript statt einer Schema-Bibliothek | Passt zu E2. Die Schema-Dateien dienen als Dokumentation und für externe Prüfung. |
| E11 | Vorschläge statt stiller Änderungen | Jede Planänderung ist ein Eintrag im Anpassungsprotokoll mit Begründung und Entscheidung. |

## 2. Ordnerstruktur

```
movehub/
├── index.html              Einstiegsseite, lädt js/app.js
├── manifest.webmanifest    PWA-Manifest
├── sw.js                   Service Worker
├── css/                    Stile (Design-Variablen, Komponenten)
├── icons/                  App-Icons (selbst gezeichnet), Platzhalter
├── js/
│   ├── app.js              Start, Router, Update-Hinweis
│   ├── ui/                 Bildschirme und Komponenten (heute, plans, apps, progress, settings)
│   ├── domain/             Reine Logik, keine Browser-APIs
│   │   ├── calendar.js     Plan + Protokoll → Kalender (Vorschau)
│   │   ├── progression.js  Regelwerk: Protokoll → Vorschläge
│   │   ├── report.js       Kontextbericht und ChatGPT-Prompt
│   │   ├── validate.js     Plan- und Backup-Validierung, Kreuzprüfung
│   │   └── dates.js        Datumshilfen (ISO-Wochentag, Planwoche)
│   ├── data/               IndexedDB
│   │   ├── db.js           Öffnen, Migrationen, Transaktionen
│   │   ├── repos.js        Lesen und Schreiben je Datenart
│   │   └── backup.js       Export, Import, Wiederherstellung
│   └── util/               Kleine Helfer (IDs, Formatierung, Zwischenablage)
├── schema/                 JSON-Schemas (Plan, Backup)
├── examples/               Beispielplan (erfunden)
├── tests/                  Tests der domain-Schicht (laufen im Browser und mit Node)
└── docs/                   Architektur, JSON-Format, Bedienung, Testprotokoll
```

Regel: `domain/` importiert nie aus `ui/` oder `data/`. `ui/` greift nie direkt auf IndexedDB zu, sondern nur über `data/repos.js`.

## 3. Datenmodell (IndexedDB)

Datenbank `movehub`, Version 1. Jeder Store hat einen eigenen Schlüssel. Fremdschlüssel sind Textfelder (kein Datenbank-Zwang), die Konsistenz sichert `repos.js`.

| Store | Schlüssel | Indizes | Inhalt |
|---|---|---|---|
| `meta` | `key` | – | Datenbank-Version, `lastBackupAt`, `createdAt`, Einführungshinweise |
| `profile` | feste ID `main` | – | Editierbares Profil: Alter, Größe, Gewicht, Ziele, Trainingsumfang, Ernährungs- und Geräte-Notizen |
| `settings` | feste ID `main` | – | Einheiten, Darstellung, Backup-Erinnerung (Tage), Wochenstart, ChatGPT-Berichtsabschnitte |
| `categories` | `id` | `order` | Kategorien des App-Hubs |
| `apps` | `id` | `categoryId`, `order` | Apps: Name, `launchUrl`, `fallbackUrl`, Icon, `builtIn` |
| `plans` | `planId` | `status`, `updatedAt` | `{ planId, status: active/inactive/archived, plan }` mit dem Plan-JSON unverändert |
| `sessionLogs` | `id` | `planId`, `date`, `[planId, date]` | Einheitenprotokoll |
| `adaptationLog` | `id` | `planId`, `createdAt` | Vorschläge und Entscheidungen mit Begründung |
| `weightEntries` | `date` | – | Ein Gewicht je Tag |
| `dailyChecks` | `date` | – | „Ernährung heute dokumentiert“ |

**Genau ein aktiver Plan:** `repos.activatePlan(planId)` setzt in einer einzigen Transaktion alle anderen auf `inactive`.

**Migrationen:** Jede Version hat eine Funktion `migrate_N_to_M` in `db.js`. Sie läuft im `onupgradeneeded`-Ereignis, löscht nie Stores und wird mit alten Testdaten geprüft.

**Voreingestellte Apps** werden beim ersten Start aus einer Liste im Code angelegt (`builtIn: true`). Spätere Updates fügen neue Standard-Apps nur hinzu und überschreiben nie Änderungen des Nutzers.

**Persönliche Daten liegen nie im Code.** Das Profil startet leer bzw. mit neutralen Beispielwerten und wird im ersten Start oder in den Einstellungen ausgefüllt.

## 4. Datenfluss der Trainingssteuerung

```
Plan (JSON) ─┐
Protokoll ───┼─► calendar.js ─► Vorschau (14 Tage und ganzer Plan)
Anpassungen ─┘
Protokoll ───► progression.js ─► Vorschläge (mit Begründung) ─► adaptationLog (proposed)
                                                       Nutzer bestätigt/lehnt ab
                                                                   ▼
                                                  adaptationLog (accepted/rejected)
```

### 4.1 Planwochen und Stufen

- Woche 1 ist die Kalenderwoche (Mo–So) des `startDate`. Die Phasen laufen nacheinander (`durationWeeks`).
- Ein Eintrag im Wochenmuster verweist auf ein festes Workout **oder** auf eine *Progressionsreihe* (`track`). Eine Reihe besteht aus Stufen, jede mit einer `plannedWeek`.
- **Geplante Stufe** zu einem Datum = letzte Stufe mit `plannedWeek` ≤ aktuelle Planwoche. Daran sieht man schon heute, was in drei Wochen vorgesehen ist.
- **Tatsächliche Stufe** = geplante Stufe minus **Verzögerung** (ganze Zahl ≥ 0 je Reihe). Die Verzögerung ergibt sich aus der Summe der bestätigten `delay_steps`-Einträge im Anpassungsprotokoll.
- Stufe ist nie kleiner als die erste und nie größer als die letzte der Reihe.

### 4.2 Regelwerk (`progression.js`)

Reine Funktion: `evaluate(plan, logs, adaptations, today) → Vorschläge[]`. Keine Zeit-, Zufalls- oder Speicherzugriffe. Gleiche Eingabe liefert immer die gleiche Ausgabe.

| Situation | Vorschlag | Wirkung |
|---|---|---|
| Einheit erledigt, Belastung unkritisch, genügend Einheiten in Folge (`advance`) und Verzögerung > 0 | Aufholen | `delta: −1` (höchstens `maxStepsPerTrackPerWeek`) |
| Belastung oder Status laut `repeat` | Stufe wiederholen | `delta: +1` |
| Mehrere problematische Einheiten in Folge (`regress`) | Reduzieren | `delta: +stepsBack` |
| Krankheit gemeldet | Keine Steigerung, vorsichtiger Wiedereinstieg | Halten, kein Aufholen |
| Beschwerden gemeldet | Warnhinweis, keine Steigerung | Halten, Hinweistext |
| Einheit verpasst | Verschieben (höchstens `maxShiftDays`), kein Doppeltraining | `move_session` oder `skip_session` |
| Tennis gespielt | Nächste Laufeinheit in der Nähe darf entfallen | `replace_session` |
| Lange Pause | Planüberprüfung vorschlagen | Hinweis, optional ChatGPT-Bericht |

Ohne Vorschläge bleibt der Plan unverändert. Der Plan steigert sich **nie** von selbst über die geplante Stufe hinaus; es gibt nur Verzögerung und Aufholen bis zur Planlinie. Die Lauf- und Krafttraining-Regeln sind getrennt (`trackIds` bzw. `workoutTypes` je Regel).

### 4.3 Medizinische Hinweise

- Phasen können ein `gate` tragen (`medical_clearance` oder `self_check`). Vor Beginn dieser Phase zeigt MoveHub den Text und verlangt ein bewusstes Bestätigen. Die App prüft nichts medizinisch.
- Bei gemeldeten Beschwerden wird nie gesteigert und immer ein vorsichtiger Hinweis angezeigt.
- `safety.stopSigns` werden im Plan und auf dem Bildschirm „Heute“ erreichbar gemacht.

## 5. App-Hub und Startlinks

Pro App zwei Felder: `launchUrl` (Startlink, falls sicher bekannt) und `fallbackUrl` (Play-Store- oder Web-Seite).

- Ablauf beim Tippen: `launchUrl` versuchen; schlägt das nicht erkennbar an (Seite bleibt sichtbar), `fallbackUrl` anbieten.
- Eine PWA kann nicht sicher feststellen, ob eine App installiert ist. Das wird in der Oberfläche nicht behauptet.
- Nike-Workouts werden nicht verlinkt. MoveHub zeigt `workoutName` groß an und bietet „Name kopieren“.
- **Offene Punkte:** Die tatsächlichen Start- und Store-Links der acht Standard-Apps werden in Phase 2 recherchiert und mit Quelle dokumentiert. Nicht verifizierbare Links bleiben leer, und die App zeigt dann nur den Fallback.

## 6. PWA, Offline und Updates

- **Service Worker:** App-Shell (HTML, CSS, JS, Icons) wird bei der Installation vorab geladen und danach zuerst aus dem Cache bedient. Cache-Name enthält die App-Version.
- **Update:** Der neue Service Worker wartet. Die App zeigt „Neue Version verfügbar – jetzt aktualisieren“ und lädt erst nach Bestätigung neu.
- **Daten sind nie im Cache.** Sie liegen in IndexedDB und werden von Cache-Updates nicht berührt.
- **Persistenter Speicher:** `navigator.storage.persist()` wird beim ersten sinnvollen Moment angefragt. Das Ergebnis wird in den Einstellungen angezeigt, samt Hinweis, dass ein regelmäßiges Backup trotzdem nötig bleibt.
- **Backup-Erinnerung:** Standard alle 14 Tage. Sie erscheint auf „Heute“, wenn das letzte Backup älter ist.
- **Offline:** Alle Funktionen außer dem Öffnen externer Apps und Websites laufen ohne Netz. Ein kleiner Offline-Hinweis erscheint nur dort, wo ein Link ohne Netz nicht funktioniert.

## 7. ChatGPT-Austausch

1. `report.js` baut einen Kontextbericht aus Profil, Zielen, Plan, Protokoll (letzte 8 Wochen), Gewicht und Regeln.
2. Der Nutzer sieht den Bericht als Vorschau und kann Abschnitte abwählen (z. B. Gewicht). Erst dann wird kopiert.
3. Der Prompt enthält den kompletten Formatvertrag: JSON-Schema in Kurzform, Pflichtfelder, ein kleiner Beispielplan.
4. Die Antwort wird eingefügt oder als Datei importiert: Validierung → Kreuzprüfung → Vorschau → „Ersetzen“ oder „Als neuen Plan hinzufügen“.

MoveHub behauptet nirgends, den ChatGPT-Verlauf zu kennen.

Das Importverhalten bei Problemen:

| Fall | Verhalten |
|---|---|
| Kein gültiges JSON | Verständliche Meldung, nichts wird gespeichert |
| Pflichtfeld fehlt oder falscher Typ | Fehlerliste mit Pfad (z. B. „Workout `w-rw-2`: Feld `blocks` fehlt“) |
| Unbekannte Zusatzfelder | Hinweis, Import möglich, Felder werden ignoriert |
| Gleiche Hauptversion (`1.x`), höhere Nebenversion | Import möglich, Hinweis |
| Höhere Hauptversion | Import abgelehnt mit Hinweis auf App-Update |
| Ältere Hauptversion | Migration, falls vorhanden, sonst abgelehnt |
| Verweis auf unbekannte IDs | Fehler (Kreuzprüfung) |
| Gleiche `planId` | Auswahl: ersetzen (neue `revision` muss höher sein) oder als Kopie hinzufügen |

## 8. Tests

- Die `domain`-Schicht wird mit kleinen Testfällen geprüft (`tests/`), lauffähig im Browser (`tests/index.html`) und mit Node (`node tests/run.mjs`).
- Testfälle: Planwoche an Monats- und Jahresgrenzen, Vorschau über 14 Tage, Aufholen, Wiederholen, Reduzieren, Krankheit, Beschwerden, Tennis, ungültige Importe.
- Manuelle Tests (Android, Installation, Offline, Update) werden im Testprotokoll mit Datum und Ergebnis geführt. Was nicht geprüft werden konnte, steht dort ausdrücklich.

## 9. Datenschutz und GitHub

- GitHub Pages in der kostenlosen Variante setzt ein öffentliches Repository voraus. Im Repository liegt daher **nur Programmcode** und erfundene Beispieldaten.
- Alle persönlichen Daten bleiben in IndexedDB. Die Anwendung sendet keine Daten an Dritte und enthält keine Analyse- oder Trackingdienste.
- Backup-Dateien enthalten persönliche Daten. Sie gehören nie in das Repository, und die Anleitung weist darauf hin.

## 10. Bewusst nicht in Version 1.0

- Health Connect: Eine reine PWA kann es voraussichtlich nicht lesen. Prüfung in Version 1.1.
- Kalenderintegration und Gerätesynchronisation (Version 2.0).
- Teiländerungen (Patch-Format) für Pläne: ChatGPT liefert immer einen vollständigen Plan.
