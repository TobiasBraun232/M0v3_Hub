// Kontextbericht und Prompt für ChatGPT. Reine Funktion; es wird nur verwendet, was der Nutzer freigibt.
import { addDays, monday } from './dates.js';
export const SECTIONS = [['profile', 'Profil und Ziele'], ['plan', 'Aktueller Plan'], ['logs', 'Trainingsprotokoll (letzte 8 Wochen)'], ['weight', 'Gewichtsverlauf (letzte 12 Wochen)'], ['adapt', 'Bisherige Planänderungen']];
export const KINDS = [['new', 'Neuen Trainingsplan erstellen'], ['review', 'Plan nach vier Wochen überprüfen'], ['easier', 'Belastung reduzieren'], ['run', 'Lauftraining anpassen'], ['strength', 'Krafttraining erweitern'], ['goal', 'Neues Trainingsziel ergänzen'], ['custom', 'Eigene Anpassung (siehe Anmerkung)']];
const TASK = { new: 'Erstelle einen neuen Trainingsplan für mich.', review: 'Überprüfe meinen aktuellen Plan anhand des Protokolls und liefere eine überarbeitete Fassung.', easier: 'Reduziere die Belastung meines aktuellen Plans.', run: 'Passe das Lauftraining meines aktuellen Plans an.', strength: 'Erweitere das Krafttraining meines aktuellen Plans.', goal: 'Ergänze meinen aktuellen Plan um ein neues Trainingsziel.', custom: 'Passe meinen aktuellen Plan so an, wie es meine Anmerkung beschreibt.' };
const ST = { completed: 'erledigt', partial: 'teilweise', not_done: 'nicht erledigt', aborted: 'abgebrochen' };
const EF = { very_light: 'sehr leicht', light: 'leicht', medium: 'mittel', hard: 'anstrengend', very_hard: 'sehr anstrengend' };
const AS = { accepted: 'bestätigt', rejected: 'abgelehnt' };
const RULES = `- Beginne konservativ, steigere höchstens eine Stufe pro Woche und plane Ruhetage und Regeneration fest ein.
- Halte dich an Trainingsumfang, Vorlieben und Einschränkungen aus dem Profil (falls angegeben).
- Lauf- und Krafttraining bekommen getrennte Progressionsregeln. Bei Beschwerden oder Krankheit wird nicht gesteigert.
- Keine medizinischen Diagnosen oder Freigaben. Vor einer regelmäßigen Steigerung des Laufumfangs soll die Belastbarkeit ärztlich abgeklärt werden: Setze dafür ein "gate" (type "medical_clearance") an die betreffende Phase.
- Tennis kann eine Laufeinheit ersetzen (adaptationRules, Ereignis tennis_played).`;
const FORMAT = `Antworte ausschließlich mit EINEM JSON-Objekt, ohne Text davor oder danach und ohne Markdown-Zaun (Format "MoveHub-Plan", schemaVersion "1.0").
Pflichtfelder: schemaVersion, planId, revision, planName, description, createdAt, updatedAt (ISO-Zeit in UTC), startDate (JJJJ-MM-TT), profile, goals, phases, schedule, workouts, progressionRules, adaptationRules, safety.
- goals: [{id, title, category (weight|endurance|strength|fitness|habit|other)}]
- phases: [{id, name, description, durationWeeks, goalIds, gate? {type, message}}]
- schedule: [{phaseId, days: [{weekday (1=Montag bis 7=Sonntag), ref: {kind: "workout"|"track", id}, optional?, alternativeWeekdays?}]}]. Jede Phase braucht genau einen Eintrag. Tage ohne Eintrag sind Ruhetage.
- workouts: [{id, name, type (walk|run_walk|run|strength|mobility|tennis|other), durationMin, intensity (very_light|light|medium|hard|very_hard), summary, app: {appId, workoutName, note}, blocks, safetyNote?}]
- blocks: kind warmup|walk|jog|run|recovery|cooldown|rest brauchen durationSec (Sekunden). kind exercise braucht name und reps oder holdSec oder durationSec (optional sets, restSec, howTo). kind group braucht repeat und steps. Beispiel: {"kind":"group","repeat":7,"steps":[{"kind":"jog","durationSec":60},{"kind":"walk","durationSec":120}]}
- progressionRules: {limits: {maxStepsPerTrackPerWeek, minRestDaysBetweenSessionsOfType}, tracks: [{id, name, workoutType, steps: [{workoutId, plannedWeek}]}], rules: [{id, description, trackIds, advance: {minSessionsInRow, allowedEfforts}, repeat: {efforts, statuses}, regress: {problemSessionsInRow, stepsBack}, hold: {onPain, onIllness}}]}. Stufen aufsteigend nach Schwierigkeit, plannedWeek = Planwoche (ab 1), in der die Stufe erreicht sein soll.
- adaptationRules: [{id, trigger: {event: session_missed|session_aborted|illness_reported|pain_reported|tennis_played|repeated_hard_sessions|long_pause}, action: {type: reschedule|skip|replace_session|hold_progression|repeat_step|reduce_step|show_warning|suggest_plan_review, params?}, requiresConfirmation, message (Begründung in einfacher Sprache)}]
- safety: {disclaimer, medicalNote, stopSigns: [Text]}
- IDs: Kleinbuchstaben, Ziffern, - und _ (2 bis 64 Zeichen). Jede in schedule, tracks und goalIds genannte ID muss existieren.
- app.appId: nrc (Nike Run Club), ntc (Nike Training Club) oder none (selbstgeführt). Setze workoutName nur, wenn du den exakten Namen sicher kennst, sonst null. Erfinde keine Nike-Workouts.
- Die Summe der Blockzeiten soll zu durationMin passen.`;

export function buildPrompt(kind, note, sec, d) {
  const { profile: pr = {}, plan, logs = [], weights = [], adapt = [], today } = d, names = plan ? Object.fromEntries(plan.workouts.map(w => [w.id, w.name])) : {};
  const S = [], add = (t, body) => S.push(`=== ${t} ===\n${body}`);
  if (sec.profile) {
    const w = weights.at(-1)?.weightKg ?? pr.weightKg;
    add('PROFIL UND ZIELE', [pr.ageYears && `Alter: ${pr.ageYears}`, pr.heightCm && `Größe: ${pr.heightCm} cm`, w && `Gewicht: ${w} kg`, pr.sessionsPerWeek && `Einheiten pro Woche: ${pr.sessionsPerWeek}`, pr.goals && `Ziele: ${pr.goals}`, pr.notes && `Notizen: ${pr.notes}`].filter(Boolean).join('\n') || 'Keine Angaben hinterlegt.');
  }
  if (sec.plan) {
    if (!plan) add('AKTUELLER PLAN', 'Es gibt noch keinen Plan.');
    else if (kind === 'new') add('AKTUELLER PLAN', `Bisheriger Plan: ${plan.planName} (Revision ${plan.revision || 1}), Phasen: ${plan.phases.map(p => `${p.name} (${p.durationWeeks} Wochen)`).join(', ')}`);
    else { const { history, ...rest } = plan; add('AKTUELLER PLAN (JSON)', JSON.stringify(rest)); }
  }
  if (sec.logs) {
    const l = logs.filter(x => x.date >= addDays(today, -56)).sort((a, b) => a.date < b.date ? -1 : 1);
    add('TRAININGSPROTOKOLL (letzte 8 Wochen)', l.length ? l.map(x => [x.date, x.refKey === 'extra:tennis' ? 'Tennis' : names[x.workoutId] || x.workoutId, ST[x.status], x.effort && `Belastung ${EF[x.effort]}`, x.actualDurationMin && `${x.actualDurationMin} Min`, x.pain?.present && `Beschwerden${x.pain.location ? ' (' + x.pain.location + ')' : ''}`, x.illness && 'krank', x.comment].filter(Boolean).join(' | ')).join('\n') : 'Noch keine Einheiten dokumentiert.');
  }
  if (sec.weight) { const w = weights.filter(x => x.date >= addDays(today, -84)); add('GEWICHTSVERLAUF (letzte 12 Wochen)', w.length ? w.map(x => `${x.date}: ${x.weightKg} kg`).join('\n') : 'Keine Einträge.'); }
  if (sec.adapt) { const a = adapt.filter(x => x.status !== 'proposed').sort((p, q) => p.createdAt < q.createdAt ? -1 : 1).slice(-10); add('BISHERIGE PLANÄNDERUNGEN', a.length ? a.map(x => `${x.createdAt.slice(0, 10)} | ${AS[x.status]} | ${x.reason}`).join('\n') : 'Keine.'); }
  const task = kind === 'new' || !plan
    ? `Neuer Plan: planId z. B. "plan-${today.replaceAll('-', '')}", revision 1, startDate ${addDays(monday(today), 7)} (ein Montag).`
    : `Gib den vollständigen überarbeiteten Plan zurück: planId "${plan.planId}" beibehalten, revision ${(plan.revision || 1) + 1}, updatedAt aktuell, startDate "${plan.startDate}" beibehalten. Bereits vergangene Wochen nicht ändern, nur anpassen, was nötig ist.`;
  return `Du bist mein persönlicher Trainer und Planersteller für die App MoveHub. Du hast keinen Zugriff auf die App oder frühere Gespräche und siehst nur diesen Bericht.\n\nAUFTRAG: ${TASK[plan ? kind : 'new']}${note ? `\nMeine Anmerkung: ${note}` : ''}\n${task}\n\nKONTEXTBERICHT (Stand ${today})\n${S.join('\n\n') || '(keine Angaben freigegeben)'}\n\n=== PLANUNGSREGELN ===\n${RULES}\n\n=== FORMAT ===\n${FORMAT}`;
}
