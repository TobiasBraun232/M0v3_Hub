const ID = /^[a-z0-9][a-z0-9_-]{1,63}$/, DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TYPES = ['walk', 'run_walk', 'run', 'strength', 'mobility', 'tennis', 'other'];
const TIMED = ['warmup', 'walk', 'jog', 'run', 'recovery', 'cooldown', 'rest'];
const REQ = ['schemaVersion', 'planId', 'planName', 'createdAt', 'updatedAt', 'startDate', 'profile', 'goals', 'phases', 'schedule', 'workouts', 'progressionRules', 'adaptationRules'];
const TOP = [...REQ, 'revision', 'description', 'source', 'safety', 'history', 'extensions', 'changeLog'];
const secs = b => b.kind === 'group' ? (b.repeat || 0) * (b.steps || []).reduce((s, x) => s + secs(x), 0) : b.durationSec || 0;
const timedOnly = b => b.kind === 'group' ? b.steps.every(timedOnly) : TIMED.includes(b.kind);

// Prüft einen Plan und alle Verweise. Schreibt nichts. Meldungen sind für Nutzer gedacht.
export function validatePlan(p) {
  const E = [], W = [], bad = (w, m) => E.push(`${w}: ${m}`);
  if (!p || typeof p !== 'object' || Array.isArray(p)) return { errors: ['Das JSON muss ein Objekt sein.'], warnings: [] };
  if (!/^\d+\.\d+$/.test(p.schemaVersion || '')) bad('schemaVersion', 'fehlt oder ungültig (erwartet z. B. "1.0")');
  else if (p.schemaVersion.split('.')[0] !== '1') bad('schemaVersion', `Version ${p.schemaVersion} wird von dieser App nicht unterstützt`);
  for (const k of REQ) if (p[k] == null) bad(k, 'Pflichtfeld fehlt');
  if (E.length) return { errors: E, warnings: W };
  if (!ID.test(p.planId)) bad('planId', 'ungültig (nur a–z, 0–9, - und _)');
  if (typeof p.planName !== 'string' || !p.planName.trim()) bad('planName', 'darf nicht leer sein');
  if (!DATE.test(p.startDate)) bad('startDate', 'erwartet JJJJ-MM-TT');
  if (p.changeLog != null && !(Array.isArray(p.changeLog) && p.changeLog.every(c => c && typeof c.summary === 'string'))) bad('changeLog', 'muss eine Liste mit Einträgen {revision, date, summary} sein');
  if (p.revision != null && !(Number.isInteger(p.revision) && p.revision >= 1)) bad('revision', 'muss eine ganze Zahl ab 1 sein');
  for (const k of ['goals', 'phases', 'schedule', 'workouts']) if (!Array.isArray(p[k]) || !p[k].length) bad(k, 'muss eine nicht leere Liste sein');
  if (!Array.isArray(p.progressionRules?.tracks)) bad('progressionRules.tracks', 'Liste fehlt');
  if (!Array.isArray(p.adaptationRules)) bad('adaptationRules', 'muss eine Liste sein');
  if (E.length) return { errors: E, warnings: W };
  const ids = (k, list) => { const s = new Set(); list.forEach((x, i) => { if (!x || !ID.test(x.id || '')) bad(`${k}[${i + 1}]`, 'id fehlt oder ist ungültig'); else if (s.has(x.id)) bad(`${k} "${x.id}"`, 'id kommt doppelt vor'); else s.add(x.id); }); return s; };
  const goals = ids('goals', p.goals), phases = ids('phases', p.phases), works = ids('workouts', p.workouts), tracks = ids('tracks', p.progressionRules.tracks);
  p.phases.forEach(ph => {
    if (!(Number.isInteger(ph.durationWeeks) && ph.durationWeeks >= 1 && ph.durationWeeks <= 52)) bad(`Phase "${ph.id}"`, 'durationWeeks muss 1 bis 52 sein');
    (ph.goalIds || []).forEach(g => goals.has(g) || bad(`Phase "${ph.id}"`, `Ziel "${g}" existiert nicht`));
    if (!p.schedule.some(s => s.phaseId === ph.id)) bad(`Phase "${ph.id}"`, 'hat kein Wochenmuster in schedule');
  });
  const blk = (b, n) => {
    if (!b || ![...TIMED, 'exercise', 'group'].includes(b.kind)) return bad(n, `Block mit unbekanntem kind "${b?.kind}"`);
    if (b.kind === 'group') { if (!(b.repeat >= 1) || !Array.isArray(b.steps) || !b.steps.length) return bad(n, 'group braucht repeat und steps'); b.steps.forEach(s => blk(s, n)); }
    else if (b.kind === 'exercise') { if (!b.name) bad(n, 'Übung ohne name'); if (!(b.reps || b.holdSec || b.durationSec)) bad(n, `Übung "${b.name}" braucht reps, holdSec oder durationSec`); }
    else if (!(b.durationSec > 0)) bad(n, `Block "${b.kind}" braucht durationSec`);
  };
  p.workouts.forEach(w => {
    const n = `Workout "${w.id}"`;
    if (!TYPES.includes(w.type)) bad(n, `type "${w.type}" ist unbekannt`);
    if (!(w.durationMin > 0)) bad(n, 'durationMin fehlt');
    if (!Array.isArray(w.blocks) || !w.blocks.length) return bad(n, 'blocks fehlt');
    w.blocks.forEach(b => blk(b, n));
    if (w.blocks.every(timedOnly) && Math.abs(w.blocks.reduce((s, b) => s + secs(b), 0) / 60 - w.durationMin) > 2) W.push(`${n}: Blockzeiten passen nicht zu durationMin`);
  });
  p.schedule.forEach(s => {
    if (!phases.has(s.phaseId)) bad('schedule', `Phase "${s.phaseId}" existiert nicht`);
    if (!Array.isArray(s.days)) return bad(`schedule "${s.phaseId}"`, 'days fehlt');
    s.days.forEach(d => {
      if (!(Number.isInteger(d.weekday) && d.weekday >= 1 && d.weekday <= 7)) bad(`schedule "${s.phaseId}"`, 'weekday muss 1 bis 7 sein');
      const ok = d.ref?.kind === 'workout' ? works : d.ref?.kind === 'track' ? tracks : null;
      if (!ok || !ok.has(d.ref.id)) bad(`schedule "${s.phaseId}"`, `Verweis ${d.ref?.kind} "${d.ref?.id}" existiert nicht`);
    });
  });
  p.progressionRules.tracks.forEach(t => {
    if (!Array.isArray(t.steps) || !t.steps.length) return bad(`Reihe "${t.id}"`, 'steps fehlt');
    t.steps.forEach(s => { if (!works.has(s.workoutId)) bad(`Reihe "${t.id}"`, `Workout "${s.workoutId}" existiert nicht`); if (!(Number.isInteger(s.plannedWeek) && s.plannedWeek >= 1)) bad(`Reihe "${t.id}"`, 'plannedWeek muss ab 1 sein'); });
  });
  (p.progressionRules.rules || []).forEach(r => (r.trackIds || []).forEach(t => tracks.has(t) || bad(`Regel "${r.id}"`, `Reihe "${t}" existiert nicht`)));
  Object.keys(p).filter(k => !TOP.includes(k)).forEach(k => W.push(`Unbekanntes Feld "${k}" wird ignoriert`));
  return { errors: E, warnings: W };
}
