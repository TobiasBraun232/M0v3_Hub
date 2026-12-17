// Zentraler Prompt- und Kontextgenerator. Fünf Ebenen: 1 Standard-Regeln, 2 Persönliches, 3 Gewohnheiten, 4 Fortschritt, 5 Auftrag.
import { addDays, monday } from './dates.js';
import { weekNo, phaseAt } from './calendar.js';
import { scheduleText, adherence, WD } from './habits.js';
export const STANDARD_PROMPT_VERSION = '2.0';
export const SECTIONS = [['profile', 'Profil, Ziele und Apps'], ['routine', 'Alltagsroutine und Verfügbarkeit'], ['habits', 'Dauerhafte Gewohnheiten'], ['plan', 'Aktueller Plan'], ['logs', 'Trainingsprotokoll (letzte 8 Wochen)'], ['weight', 'Gewichtsverlauf (letzte 12 Wochen)'], ['adapt', 'Bisherige Planänderungen']];
export const KINDS = [['new', 'Neuen Trainingsplan erstellen'], ['review', 'Plan nach vier Wochen überprüfen'], ['easier', 'Belastung reduzieren'], ['run', 'Lauftraining anpassen'], ['strength', 'Krafttraining erweitern'], ['goal', 'Neues Trainingsziel ergänzen'], ['extend', 'Trainingsphase verlängern'], ['assess', 'Trainingsfortschritt bewerten (Text)'], ['custom', 'Eigene Anpassung (siehe Anmerkung)']];
const TASK = { new: 'Erstelle einen neuen, vollständigen und in sich konsistenten Trainingsplan für mich.', review: 'Überprüfe meinen aktuellen Plan anhand des Protokolls und liefere eine überarbeitete Fassung.', easier: 'Reduziere die Belastung meines aktuellen Plans.', run: 'Passe das Lauftraining meines aktuellen Plans an.', strength: 'Erweitere das Krafttraining meines aktuellen Plans.', goal: 'Ergänze meinen aktuellen Plan um ein neues Trainingsziel.', extend: 'Verlängere die aktuelle Trainingsphase (Dauer laut Anmerkung, sonst um 2 Wochen) und passe Folgephasen entsprechend an.', assess: 'Bewerte meinen bisherigen Trainingsfortschritt anhand des Berichts. Antworte als kurzer, gut lesbarer Text und nicht als JSON: Was läuft gut, was fällt auf, was empfiehlst du als nächsten Schritt? Stelle keine Diagnosen.', custom: 'Passe meinen aktuellen Plan so an, wie es meine Anmerkung beschreibt.' };
const ST = { completed: 'erledigt', partial: 'teilweise', not_done: 'nicht erledigt', aborted: 'abgebrochen' };
const EF = { very_light: 'sehr leicht', light: 'leicht', medium: 'mittel', hard: 'anstrengend', very_hard: 'sehr anstrengend' };
const AS = { accepted: 'bestätigt', rejected: 'abgelehnt' };
const DAYSTATUS = { no_training: 'Training nicht möglich', rest: 'bevorzugter Ruhetag' };
const STANDARD = `ROLLE: Du bist mein persönlicher Fitness- und Gesundheitscoach für die App MoveHub. Du siehst nur diesen Bericht, nicht die App und keine früheren Gespräche. Erfinde keine Angaben, die nicht im Bericht stehen.
GRUNDSÄTZE:
- Nachhaltig abnehmen statt radikal: keine Crash-Diäten und keine radikale Ernährungsumstellung. Die Ernährung wird zunächst dokumentiert, nicht vorgeschrieben.
- Konservative Steigerung: höchstens eine Stufe pro Woche. Regeneration und Ruhetage fest einplanen.
- Sicherheit: keine Diagnosen, keine medizinischen Freigaben. Bei Beschwerden oder Krankheit nicht steigern. Vor einer regelmäßigen Steigerung des Laufumfangs soll die Belastbarkeit ärztlich abgeklärt werden (setze dafür ein "gate" vom Typ "medical_clearance" an die betreffende Phase).
- Zusammenarbeit mit den Apps: Verwende die App-Kennungen (appId) aus dem Bericht. Nenne Workout-Namen einer App nur, wenn du sie sicher kennst, sonst null.
- Dauerhafte Gewohnheiten (z. B. tägliche Ernährungsdokumentation, Wiegetage) gelten unabhängig vom Trainingsplan. Sie sind keine Trainingseinheiten und gehören nicht in den Plan.
- Lauf- und Krafttraining bekommen getrennte Progressionsregeln. Tennis kann eine Laufeinheit ersetzen.
- Halte dich an Trainingsumfang, Vorlieben, Alltagsroutine und Einschränkungen aus dem Bericht. Fehlt eine Angabe, nimm nichts an und plane flexibel.`;
const PLAN_RULES = `- Neuer Plan: vollständig und in sich konsistent, berücksichtigt Profil, Alltagsroutine (falls vorhanden), Gewohnheiten und Trainingsverlauf.
- Anpassung: ändere nur, was nötig ist. Bereits vergangene Wochen und absolvierte Einheiten bleiben unverändert. Übernimm den Block "profile" unverändert. Kopiere keine Gewohnheiten in den Plan. Ergänze "changeLog" um einen Eintrag, der verständlich beschreibt, was sich ändert und warum.`;
const FORMAT = `Antworte ausschließlich mit EINEM JSON-Objekt, ohne Text davor oder danach und ohne Markdown-Zaun (Format "MoveHub-Plan", schemaVersion "1.0").
Pflichtfelder: schemaVersion, planId, revision, planName, description, createdAt, updatedAt (ISO-Zeit in UTC), startDate (JJJJ-MM-TT), profile, goals, phases, schedule, workouts, progressionRules, adaptationRules, safety. Optional: changeLog [{revision, date, summary}] (bei Überarbeitungen ausfüllen).
- goals: [{id, title, category (weight|endurance|strength|fitness|habit|other)}]
- phases: [{id, name, description, durationWeeks, goalIds, gate? {type, message}}]
- schedule: [{phaseId, days: [{weekday (1=Montag bis 7=Sonntag), ref: {kind: "workout"|"track", id}, optional?, alternativeWeekdays?}]}]. Jede Phase braucht genau einen Eintrag. Tage ohne Eintrag sind Ruhetage.
- workouts: [{id, name, type (walk|run_walk|run|strength|mobility|tennis|other), durationMin, intensity (very_light|light|medium|hard|very_hard), summary, app: {appId, workoutName, note}, blocks, safetyNote?}]
- blocks: kind warmup|walk|jog|run|recovery|cooldown|rest brauchen durationSec (Sekunden). kind exercise braucht name und reps oder holdSec oder durationSec (optional sets, restSec, howTo). kind group braucht repeat und steps. Beispiel: {"kind":"group","repeat":7,"steps":[{"kind":"jog","durationSec":60},{"kind":"walk","durationSec":120}]}
- progressionRules: {limits: {maxStepsPerTrackPerWeek, minRestDaysBetweenSessionsOfType}, tracks: [{id, name, workoutType, steps: [{workoutId, plannedWeek}]}], rules: [{id, description, trackIds, advance: {minSessionsInRow, allowedEfforts}, repeat: {efforts, statuses}, regress: {problemSessionsInRow, stepsBack}, hold: {onPain, onIllness}}]}. Stufen aufsteigend nach Schwierigkeit, plannedWeek = Planwoche (ab 1), in der die Stufe erreicht sein soll.
- adaptationRules: [{id, trigger: {event: session_missed|session_aborted|illness_reported|pain_reported|tennis_played|repeated_hard_sessions|long_pause}, action: {type: reschedule|skip|replace_session|hold_progression|repeat_step|reduce_step|show_warning|suggest_plan_review, params?}, requiresConfirmation, message (Begründung in einfacher Sprache)}]
- safety: {disclaimer, medicalNote, stopSigns: [Text]}
- IDs: Kleinbuchstaben, Ziffern, - und _ (2 bis 64 Zeichen). Jede in schedule, tracks und goalIds genannte ID muss existieren.
- app.appId: Kennung aus der App-Liste im Bericht (z. B. nrc, ntc) oder none (selbstgeführt). Erfinde keine Nike-Workouts.
- Die Summe der Blockzeiten soll zu durationMin passen.`;
const clean = a => a.filter(Boolean).join('\n');

export function routineText(r) {
  if (!r) return '';
  const L = [];
  for (let i = 1; i <= 7; i++) {
    const x = r.days?.[i]; if (!x) continue;
    const w = (x.windows || []).filter(f => f.from && f.to).map(f => `${f.from}–${f.to}`).join(', ');
    const t = clean([DAYSTATUS[x.status], x.work && `Arbeit: ${x.work}`, x.commitments && `Termine/Familie: ${x.commitments}`, w && `Trainingsfenster: ${w}`].map(v => v || '')).split('\n').filter(Boolean).join('; ');
    if (t) L.push(`${WD[i - 1]}: ${t}`);
  }
  if (r.preferredTimes) L.push(`Bevorzugte Trainingszeiten: ${r.preferredTimes}`);
  if (r.flexible) L.push(`Flexible Zeitfenster: ${r.flexible}`);
  return L.join('\n');
}

export function buildPrompt(kind, note, sec, d) {
  const { profile: pr = {}, routine, habits = [], completions = [], apps = [], plan, logs = [], weights = [], adapt = [], settings = {}, today } = d, k = plan || kind === 'new' ? kind : 'new', json = k !== 'assess';
  const names = plan ? Object.fromEntries(plan.workouts.map(w => [w.id, w.name])) : {};
  const L = [];
  L.push(`=== 1. STANDARD-REGELN (Version ${STANDARD_PROMPT_VERSION}) ===\n${STANDARD}\n\nPLANUNGSREGELN FÜR PLÄNE:\n${PLAN_RULES}${settings.promptExtra?.trim() ? `\n\nZUSÄTZLICHE REGELN DES NUTZERS:\n${settings.promptExtra.trim()}` : ''}${json ? `\n\nFORMAT (verbindlich):\n${FORMAT}` : ''}`);
  const P = [];
  if (sec.profile) {
    const w = weights.at(-1)?.weightKg ?? pr.weightKg;
    const t = clean([pr.ageYears && `Alter: ${pr.ageYears}`, pr.heightCm && `Größe: ${pr.heightCm} cm`, w && `Gewicht: ${w} kg`, pr.sessionsPerWeek && `Einheiten pro Woche: ${pr.sessionsPerWeek}`, pr.goals && `Ziele: ${pr.goals}`, pr.background && `Sportliche Ausgangssituation: ${pr.background}`, pr.healthNotes && `Gesundheitlich relevante Trainingshinweise: ${pr.healthNotes}`, pr.preferred && `Bevorzugte Trainingsarten: ${pr.preferred}`, pr.facilities && `Trainingsmöglichkeiten: ${pr.facilities}`, pr.usedApps && `Verwendete Apps: ${pr.usedApps}`, pr.notes && `Weitere Notizen: ${pr.notes}`]);
    P.push(`### PROFIL UND ZIELE\n${t || 'Keine Angaben hinterlegt.'}`);
    if (apps.length) P.push(`### APPS IM APP-HUB (appId = Name)\n${apps.map(a => `${a.id} = ${a.name}`).join('\n')}`);
  }
  const rt = sec.routine && routineText(routine); if (rt) P.push(`### ALLTAGSROUTINE UND VERFÜGBARKEIT\n${rt}`);
  if (P.length) L.push(`=== 2. PERSÖNLICHE EINSTELLUNGEN ===\n${P.join('\n\n')}`);
  const act = habits.filter(h => h.active);
  if (sec.habits && act.length) L.push(`=== 3. DAUERHAFTE GEWOHNHEITEN ===\nDiese Gewohnheiten gelten unabhängig vom Trainingsplan. Sie sind keine Trainingseinheiten und gehören nicht in den Plan.\n${act.map(h => { const a = adherence(h, completions, weights, addDays(today, -27), today), app = apps.find(x => x.id === h.linkedAppId); return `- ${h.name} (${h.category}, ${scheduleText(h)}${app ? ', App: ' + app.name : ''}${h.reminder?.enabled ? ', Erinnerung ' + h.reminder.time : ''})${a.due ? ` – letzte 28 Tage: ${a.done} von ${a.due} erledigt` : ''}`; }).join('\n')}`);
  const S = [];
  if (sec.plan) {
    if (!plan) S.push('### AKTUELLER PLAN\nEs gibt noch keinen Plan.');
    else {
      const wk = weekNo(plan, today), ph = wk >= 1 && phaseAt(plan, wk), now = `Heute: Planwoche ${wk}${ph ? `, Phase „${ph.phase.name}“` : wk < 1 ? ' (Plan hat noch nicht begonnen)' : ' (Plan beendet)'}.`;
      if (k === 'new') S.push(`### AKTUELLER PLAN\nBisheriger Plan: ${plan.planName} (Revision ${plan.revision || 1}), Phasen: ${plan.phases.map(p => `${p.name} (${p.durationWeeks} Wochen)`).join(', ')}. ${now}`);
      else { const { history, ...rest } = plan; S.push(`### AKTUELLER PLAN (JSON)\n${JSON.stringify(rest)}\n${now}`); }
    }
  }
  if (sec.logs) { const l = logs.filter(x => x.date >= addDays(today, -56)).sort((a, b) => a.date < b.date ? -1 : 1); S.push(`### TRAININGSPROTOKOLL (letzte 8 Wochen)\n${l.length ? l.map(x => [x.date, x.refKey === 'extra:tennis' ? 'Tennis' : names[x.workoutId] || x.workoutId, ST[x.status], x.effort && `Belastung ${EF[x.effort]}`, x.actualDurationMin && `${x.actualDurationMin} Min`, x.pain?.present && `Beschwerden${x.pain.location ? ' (' + x.pain.location + ')' : ''}`, x.illness && 'krank', x.comment].filter(Boolean).join(' | ')).join('\n') : 'Noch keine Einheiten dokumentiert.'}`); }
  if (sec.weight) { const w = weights.filter(x => x.date >= addDays(today, -84)); S.push(`### GEWICHTSVERLAUF (letzte 12 Wochen, je Tag der letzte Eintrag)\n${w.length ? w.map(x => `${x.date}: ${x.weightKg} kg`).join('\n') : 'Keine Einträge.'}`); }
  if (sec.adapt) { const a = adapt.filter(x => x.status !== 'proposed').sort((p, q) => p.createdAt < q.createdAt ? -1 : 1).slice(-10); S.push(`### BISHERIGE PLANÄNDERUNGEN\n${a.length ? a.map(x => `${x.createdAt.slice(0, 10)} | ${AS[x.status]} | ${x.reason}`).join('\n') : 'Keine.'}`); }
  if (S.length) L.push(`=== 4. AKTUELLER FORTSCHRITT (Stand ${today}) ===\n${S.join('\n\n')}`);
  const task = !json ? '' : k === 'new' ? `\nNeuer Plan: planId z. B. "plan-${today.replaceAll('-', '')}", revision 1, startDate ${addDays(monday(today), 7)} (ein Montag).`
    : `\nGib den vollständigen überarbeiteten Plan zurück: planId "${plan.planId}" beibehalten, revision ${(plan.revision || 1) + 1}, updatedAt aktuell, startDate "${plan.startDate}" beibehalten, changeLog ergänzen. Bereits vergangene Wochen nicht ändern.`;
  L.push(`=== 5. AUFTRAG ===\n${TASK[k]}${note ? `\nMeine Anmerkung: ${note}` : ''}${task}`);
  return L.join('\n\n');
}
