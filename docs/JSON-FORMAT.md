# MoveHub – JSON-Format für Trainingspläne (Schema 1.0)

Dieses Format wird für den Import von ChatGPT und für den Export von Plänen verwendet. Maßgeblich ist `schema/movehub-plan.schema.json`. Ein vollständiges, gültiges Beispiel steht in `examples/beispielplan-einstieg.json`.

## Grundregeln

- Zeichensatz UTF-8, gültiges JSON, keine Kommentare.
- IDs: Kleinbuchstaben, Ziffern, `-` und `_`, 2 bis 64 Zeichen (z. B. `w-rw-2`).
- Kalendertage: `JJJJ-MM-TT`. Zeitstempel: ISO 8601 UTC, z. B. `2026-01-05T08:00:00Z`.
- Wochentage: 1 = Montag bis 7 = Sonntag.
- Skalen als feste Schlüsselwörter: Belastung `very_light`, `light`, `medium`, `hard`, `very_hard` (sehr leicht bis sehr anstrengend). Status `completed`, `partial`, `not_done`, `aborted`.
- Unbekannte Zusatzfelder werden gemeldet und ignoriert. Zukünftige Erweiterungen gehören in `extensions`.
- Versionierung: `schemaVersion` = `MAJOR.MINOR`. Gleiche Hauptversion bleibt kompatibel.

## Oberste Ebene

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `schemaVersion` | ja | z. B. `"1.0"` |
| `planId` | ja | Dauerhafte Kennung des Plans |
| `revision` | nein | Ganze Zahl ab 1. Überarbeitung desselben Plans: gleiche `planId`, höhere `revision` |
| `planName`, `description` | ja / nein | Anzeigename und Beschreibung |
| `createdAt`, `updatedAt` | ja | Zeitstempel |
| `startDate` | ja | Woche 1 ist die Kalenderwoche (Montag bis Sonntag) dieses Datums |
| `source` | nein | `author` (`chatgpt`, `manual`, `other`) und Notiz |
| `profile` | ja | Ausgangslage zum Zeitpunkt der Planerstellung; alle Unterfelder optional |
| `goals` | ja | Liste mit `id`, `title`, optional `category`, `description`, `target` |
| `phases` | ja | Phasen in Reihenfolge, je `id`, `name`, `durationWeeks`, optional `goalIds`, `gate` |
| `schedule` | ja | Wochenmuster je Phase |
| `workouts` | ja | Alle Einheiten |
| `progressionRules` | ja | Reihen (`tracks`), Regeln (`rules`), Grenzen (`limits`) |
| `adaptationRules` | ja | Ereignisbezogene Anpassungen |
| `safety` | nein | Haftungshinweis, medizinischer Hinweis, Stoppzeichen |
| `history` | nein | Protokoll, Gewicht, Anpassungen (für den Export an ChatGPT) |
| `changeLog` | nein | Bei Überarbeitungen: Liste `{revision, date, summary}`, was sich geändert hat und warum. MoveHub zeigt sie in der Importvorschau |
| `extensions` | nein | Freier Platz |

## Phasen und Wochenmuster

Jede Phase braucht genau einen Eintrag in `schedule`. Dessen `days` enthalten pro Trainingstag:

- `weekday`: Tag der Einheit.
- `ref`: `{ "kind": "workout", "id": ... }` für eine feste Einheit oder `{ "kind": "track", "id": ... }` für eine Progressionsreihe. Tage ohne Eintrag sind Ruhetage.
- `optional`: `true` für freiwillige Einheiten (zählen nicht als verpasst).
- `alternativeWeekdays`: Ausweichtage, die MoveHub bei Terminproblemen anbietet.

`gate` an einer Phase (`medical_clearance` oder `self_check`, mit `message`) wird vor Beginn dieser Phase angezeigt und bewusst bestätigt.

## Workouts

| Feld | Bedeutung |
|---|---|
| `type` | `walk`, `run_walk`, `run`, `strength`, `mobility`, `tennis`, `other` |
| `durationMin` | Gesamtdauer in Minuten |
| `intensity` | Zielbelastung (Skala oben) |
| `app` | `appId` (z. B. `nrc`, `ntc`, `none`), optional `workoutName` und `note` |
| `blocks` | Ablauf der Einheit |
| `safetyNote` | Kurzer Hinweis, der bei der Einheit erscheint |

`app.workoutName` ist nur ein Name zum Suchen und Kopieren, nie ein Link. Steht dort `null`, gibt es keinen vorgegebenen Namen in der App.

Blöcke (`kind`):

| `kind` | Pflichtfelder | Beispiel |
|---|---|---|
| `warmup`, `walk`, `jog`, `run`, `recovery`, `cooldown`, `rest` | `durationSec` | 5 Minuten Gehen: `{ "kind": "walk", "durationSec": 300 }` |
| `exercise` | `name` sowie `reps`, `holdSec` oder `durationSec`; optional `sets`, `restSec`, `howTo` | Kniebeugen 2 × 8 |
| `group` | `repeat`, `steps` | 7 × (1 Min Joggen + 2 Min Gehen) |

Die Summe der Blockzeiten soll zu `durationMin` passen. MoveHub zeigt eine Abweichung als Hinweis, nicht als Fehler.

## Progression

`progressionRules.tracks`: Geordnete Stufen einer Einheitenart. Jede Stufe nennt `workoutId` und `plannedWeek` (Planwoche, in der die Stufe erreicht sein soll). Die Reihenfolge der Stufen entspricht der Reihenfolge der Schwierigkeit.

`progressionRules.rules`: Je Regel `trackIds` oder `workoutTypes` und:

- `advance`: Aufholen nach `minSessionsInRow` guten Einheiten (Status `completed`, Belastung aus `allowedEfforts`).
- `repeat`: Stufe wiederholen bei den genannten Belastungen oder Status.
- `regress`: Reduzieren um `stepsBack` nach `problemSessionsInRow` problematischen Einheiten in Folge.
- `hold`: Keine Steigerung bei Beschwerden (`onPain`) oder Krankheit (`onIllness`).

`limits`: `maxStepsPerTrackPerWeek` (Standard 1) und `minRestDaysBetweenSessionsOfType` (z. B. `{ "run_walk": 1 }`).

Der Plan steigert sich nie von selbst über die geplante Stufe hinaus. Die Engine kann nur Stufen verzögern und bis zur Planlinie wieder aufholen.

## Anpassungsregeln

`adaptationRules` enthält Einträge mit `trigger.event` (`session_missed`, `session_aborted`, `illness_reported`, `pain_reported`, `tennis_played`, `repeated_hard_sessions`, `long_pause`), `action.type` (`reschedule`, `skip`, `replace_session`, `hold_progression`, `repeat_step`, `reduce_step`, `show_warning`, `suggest_plan_review`) und `message` (Begründung in einfacher Sprache). Mit `requiresConfirmation: true` (Standard) erscheint die Änderung als Vorschlag, den der Nutzer bestätigt.

## Protokoll (`history`, optional)

- `sessionLogs`: `id`, `date`, `workoutId`, `status`, optional `trackId`, `effort`, `plannedDurationMin`, `actualDurationMin`, `pain` (`present`, `location`, `note`), `illness`, `reason`, `comment`.
- `weightEntries`: `date`, `weightKg`, optional `note`.
- `adaptationLog`: `id`, `createdAt`, `status` (`proposed`, `accepted`, `rejected`), `reason`, `effects` (z. B. `delay_steps` mit `trackId` und `delta`).

## Hinweise für ChatGPT (Kernaussagen für den späteren Prompt)

1. Antworte ausschließlich mit einem JSON-Objekt, ohne Text davor oder danach und ohne Markdown-Zaun.
2. Verwende nur die oben definierten Felder und Schlüsselwörter.
3. Jede in `schedule`, `tracks` und `goalIds` genannte ID muss existieren.
4. Beginne konservativ, steigere höchstens eine Stufe pro Woche und plane Ruhetage ein.
5. Erfinde keine Namen von Nike-Workouts. Wenn du keinen sicheren Namen kennst, setze `workoutName` auf `null`.
6. Bei Überarbeitungen: gleiche `planId`, höhere `revision`, vollständiger Plan.

7. Bei Überarbeitungen `changeLog` um einen verständlichen Eintrag ergänzen. Das `profile` im Plan unverändert übernehmen. Gewohnheiten (Ernährungsdokumentation, Wiegetage) gehören nicht in den Plan.
