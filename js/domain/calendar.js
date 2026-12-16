import { monday, addDays, diffDays, weekday } from './dates.js';
export const SKIP = Symbol('skip'); // delays() liefert unter diesem Schlüssel die entfallenen Einheiten mit
export const weekNo = (plan, date) => Math.floor(diffDays(monday(plan.startDate), date) / 7) + 1;
export const totalWeeks = plan => plan.phases.reduce((s, p) => s + p.durationWeeks, 0);
export function phaseAt(plan, wk) {
  let start = 1;
  for (const phase of plan.phases) { if (wk >= start && wk < start + phase.durationWeeks) return { phase, start }; start += phase.durationWeeks; }
  return null;
}
// Verzögerung je Reihe und entfallene Einheiten aus bestätigten Anpassungen.
export function delays(adapt, planId) {
  const d = {}, skip = new Set();
  for (const a of adapt) if (a.planId === planId && a.status === 'accepted') for (const e of a.effects || []) {
    if (e.type === 'delay_steps') d[e.trackId] = Math.max(0, (d[e.trackId] || 0) + e.delta);
    if (e.type === 'skip_session') skip.add(`${e.fromDate}|${e.refKey}`);
  }
  d[SKIP] = skip; return d;
}
// Tatsächliche Stufe: geplante Stufe der Woche minus Verzögerung, nie unter der ersten.
export function effStep(t, wk, dl = {}) {
  let i = 0; t.steps.forEach((s, k) => { if (s.plannedWeek <= wk) i = k; });
  return Math.max(0, i - (dl[t.id] || 0));
}
export function resolve(plan, ref, wk, dl = {}) {
  if (ref.kind === 'workout') return { workout: plan.workouts.find(w => w.id === ref.id) };
  const t = plan.progressionRules.tracks.find(x => x.id === ref.id), i = effStep(t, wk, dl);
  return { workout: plan.workouts.find(w => w.id === t.steps[i].workoutId), track: t, step: i };
}
export function sessionsOn(plan, date, dl = {}) {
  const wk = weekNo(plan, date), ph = wk >= 1 && phaseAt(plan, wk), sch = ph && plan.schedule.find(s => s.phaseId === ph.phase.id);
  if (!sch) return [];
  return sch.days.filter(d => d.weekday === weekday(date) && !dl[SKIP]?.has(`${date}|${d.ref.kind}:${d.ref.id}`))
    .map(d => ({ date, week: wk, phase: ph.phase, optional: !!d.optional, refKey: `${d.ref.kind}:${d.ref.id}`, ...resolve(plan, d.ref, wk, dl) }));
}
export const logId = (plan, s) => `${plan.planId}|${s.date}|${s.refKey}`;
export const phaseDates = (plan, start, weeks) => { const from = addDays(monday(plan.startDate), (start - 1) * 7); return [from, addDays(from, weeks * 7 - 1)]; };
