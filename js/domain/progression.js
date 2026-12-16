// Regelwerk: reine Funktion. Gleiche Eingabe liefert gleiche Vorschläge. Nichts wird still geändert.
import { weekNo, effStep, delays, sessionsOn } from './calendar.js';
import { addDays, fmt } from './dates.js';
const bad = l => l.pain?.present || l.illness;
const EFN = { hard: 'anstrengend', very_hard: 'sehr anstrengend' };
const why = l => l.illness ? 'fiel wegen Krankheit aus' : l.pain?.present ? 'ging mit Beschwerden einher' : EFN[l.effort] ? `war ${EFN[l.effort]}` : l.status === 'aborted' ? 'wurde abgebrochen' : l.status === 'partial' ? 'wurde nur teilweise geschafft' : 'wurde nicht geschafft';

export function evaluate(plan, logs, adapt, today, now) {
  const out = [], mine = adapt.filter(a => a.planId === plan.planId), seen = new Set(mine.map(a => a.id)), dl = delays(adapt, plan.planId), wk = weekNo(plan, today);
  const rules = plan.progressionRules.rules || [], lim = plan.progressionRules.limits?.maxStepsPerTrackPerWeek ?? 1;
  const push = (id, ruleId, reason, effects) => { if (!seen.has(id)) { seen.add(id); out.push({ id, planId: plan.planId, createdAt: now, status: 'proposed', ruleId, reason, effects }); } };
  for (const t of plan.progressionRules.tracks) {
    const rule = rules.find(r => (r.trackIds || []).includes(t.id)) || rules.find(r => (r.workoutTypes || []).includes(t.workoutType));
    if (!rule || mine.some(a => a.status === 'proposed' && a.effects.some(e => e.trackId === t.id))) continue;
    const L = logs.filter(l => l.trackId === t.id).sort((a, b) => (a.date + a.loggedAt < b.date + b.loggedAt ? -1 : 1));
    if (!L.length) continue;
    const last = L[L.length - 1], eff = effStep(t, wk, dl), r = rule.repeat || {};
    const problem = l => (r.efforts || []).includes(l.effort) || (r.statuses || []).includes(l.status) || (bad(l) && l.status !== 'completed');
    let n = 0; for (let i = L.length - 1; i >= 0 && problem(L[i]); i--) n++;
    const rg = rule.regress;
    if (n > 0 && eff > 0) {
      if (rg && n >= rg.problemSessionsInRow && n % rg.problemSessionsInRow === 0)
        push(`regress|${t.id}|${last.id}`, rule.id, `Die letzten ${n} Einheiten „${t.name}“ waren schwierig. Ich schlage vor, ${rg.stepsBack === 1 ? 'eine Stufe' : rg.stepsBack + ' Stufen'} zurückzugehen.`, [{ type: 'delay_steps', trackId: t.id, delta: Math.min(rg.stepsBack, eff) }]);
      else push(`repeat|${t.id}|${last.id}`, rule.id, `Die letzte Einheit „${t.name}“ (${fmt(last.date)}) ${why(last)}. Wir wiederholen die Stufe, bevor es weitergeht.`, [{ type: 'delay_steps', trackId: t.id, delta: 1 }]);
    } else if (n === 0 && (dl[t.id] || 0) > 0 && rule.advance) {
      const adv = rule.advance, k = L.slice(-adv.minSessionsInRow);
      const ok = k.length >= adv.minSessionsInRow && k.every(l => l.status === 'completed' && !bad(l) && (!l.effort || adv.allowedEfforts.includes(l.effort)));
      const recent = mine.filter(a => a.status === 'accepted' && a.decidedAt >= addDays(today, -7) && a.effects.some(e => e.trackId === t.id && e.delta < 0)).length;
      if (ok && recent < lim) push(`advance|${t.id}|${last.id}`, rule.id, `${adv.minSessionsInRow} Einheiten „${t.name}“ in Folge waren gut verträglich. Du kannst wieder eine Stufe aufholen.`, [{ type: 'delay_steps', trackId: t.id, delta: -1 }]);
    }
  }
  const tr = (plan.adaptationRules || []).find(r => r.trigger?.event === 'tennis_played');
  if (tr) {
    const pr = tr.action.params || {}, types = pr.replaceWorkoutTypes || ['run_walk', 'run'], span = pr.withinDays ?? 1;
    for (const l of logs.filter(x => x.refKey === 'extra:tennis')) for (let i = 0; i <= span; i++) {
      const d = addDays(l.date, i);
      for (const s of sessionsOn(plan, d, dl)) {
        if (!types.includes(s.workout.type) || s.optional || logs.some(x => x.id === `${plan.planId}|${d}|${s.refKey}`)) continue;
        const fx = [{ type: 'skip_session', fromDate: d, refKey: s.refKey, workoutId: s.workout.id }];
        if (s.track && effStep(s.track, s.week, dl) > 0) fx.push({ type: 'delay_steps', trackId: s.track.id, delta: 1 });
        push(`tennis|${l.id}|${d}|${s.refKey}`, tr.id, `${tr.message} Betroffen: „${s.workout.name}“ am ${fmt(d)}.`, fx);
      }
    }
  }
  return out;
}
