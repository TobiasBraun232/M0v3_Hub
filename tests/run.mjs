// Tests der domain-Schicht: node tests/run.mjs
import { readFileSync } from 'node:fs';
import { validatePlan } from '../js/domain/validate.js';
import { sessionsOn, weekNo, delays } from '../js/domain/calendar.js';
import { addDays, weekday, monday } from '../js/domain/dates.js';
const plan = JSON.parse(readFileSync(new URL('../examples/beispielplan-einstieg.json', import.meta.url)));
let fails = 0;
const t = (name, ok, info = '') => { console.log(`${ok ? 'OK  ' : 'FEHLER'} ${name} ${ok ? '' : info}`); if (!ok) fails++; };
const first = (d, dl) => sessionsOn(plan, d, dl).map(s => s.workout.id).join(',');
const r = validatePlan(plan); t('Beispielplan ist gültig', r.errors.length === 0, r.errors.join('; '));
t('Wochentag Montag=1, Sonntag=7', weekday('2026-01-05') === 1 && weekday('2026-01-11') === 7);
t('Woche 1 beginnt am Montag', weekNo(plan, '2026-01-05') === 1 && weekNo(plan, '2026-01-11') === 1 && weekNo(plan, '2026-01-12') === 2);
t('Montag Woche 1: Kraft 1', first('2026-01-05') === 'w-str-1', first('2026-01-05'));
t('Mittwoch Woche 1: Gehen 30', first('2026-01-07') === 'w-walk-30');
t('Mittwoch Woche 3: Joggen 1', first('2026-01-21') === 'w-rw-1', first('2026-01-21'));
t('Mittwoch Woche 6: Joggen 4', first('2026-02-11') === 'w-rw-4');
t('Mit 1 Stufe Verzögerung: Joggen 3', first('2026-02-11', { 't-runwalk': 1 }) === 'w-rw-3');
t('Verzögerung kann nicht unter die erste Stufe', first('2026-01-21', { 't-runwalk': 5 }) === 'w-rw-1');
t('Ruhetag (Dienstag) ohne Einheit', first('2026-01-06') === '');
t('Nach Planende keine Einheiten', first('2026-02-16') === '');
t('Vor Planstart keine Einheiten', first('2025-12-29') === '');
t('Monatsgrenze/Jahreswechsel rechnet richtig', addDays('2026-12-31', 1) === '2027-01-01' && monday('2027-01-01') === '2026-12-28');
const ad = [{ planId: plan.planId, status: 'accepted', effects: [{ type: 'delay_steps', trackId: 't-runwalk', delta: 2 }] }, { planId: plan.planId, status: 'rejected', effects: [{ type: 'delay_steps', trackId: 't-runwalk', delta: 9 }] }];
t('Nur bestätigte Anpassungen zählen', delays(ad, plan.planId)['t-runwalk'] === 2);
const bad = JSON.parse(JSON.stringify(plan)); delete bad.goals; bad.workouts[0].type = 'swim'; bad.schedule[0].days[0].ref.id = 'gibt-es-nicht'; bad.neu = 1;
const rb = validatePlan(bad); t('Fehlerhafter Plan wird abgelehnt', rb.errors.length > 0);
const b2 = JSON.parse(JSON.stringify(plan)); b2.workouts[0].type = 'swim'; b2.schedule[0].days[0].ref.id = 'gibt-es-nicht'; b2.neu = 1;
const r2 = validatePlan(b2); t('Fehler nennen Ursache und Ort', r2.errors.some(e => e.includes('swim')) && r2.errors.some(e => e.includes('gibt-es-nicht')) && r2.warnings.some(w => w.includes('neu')), r2.errors.join('; '));
t('Kein Objekt wird abgefangen', validatePlan([]).errors.length === 1 && validatePlan(null).errors.length === 1);
t('Höhere Hauptversion wird abgelehnt', validatePlan({ ...plan, schemaVersion: '2.0' }).errors.length > 0);

// --- Trainingssteuerung (progression.js) ---
import { evaluate } from '../js/domain/progression.js';
const L = (date, trackId, o = {}) => ({ id: `${plan.planId}|${date}|track:${trackId}`, planId: plan.planId, date, refKey: `track:${trackId}`, trackId, workoutId: 'x', status: 'completed', loggedAt: date + 'T08:00:00Z', ...o });
const ev = (logs, today, adapt = []) => evaluate(plan, logs, adapt, today, '2026-02-01T00:00:00Z');
const acc = (effects, extra = {}) => ({ id: 'a' + Math.random(), planId: plan.planId, status: 'accepted', decidedAt: '2026-02-03T00:00:00Z', effects, ...extra });
let p = ev([L('2026-01-21', 't-runwalk', { effort: 'hard' })], '2026-01-28');
t('Anstrengend nach Stufenwechsel: Stufe wiederholen (+1)', p.length === 1 && p[0].effects[0].delta === 1 && p[0].status === 'proposed' && p[0].reason.length > 10, JSON.stringify(p));
t('Auf der ersten Stufe gibt es nichts zu wiederholen', ev([L('2026-01-21', 't-runwalk', { effort: 'hard' })], '2026-01-22').length === 0);
p = ev([L('2026-01-28', 't-runwalk', { effort: 'very_hard' }), L('2026-02-04', 't-runwalk', { status: 'aborted' })], '2026-02-05');
t('Zwei Probleme in Folge: Reduzieren', p.length === 1 && p[0].id.startsWith('regress') && p[0].effects[0].delta === 1, JSON.stringify(p));
p = ev([L('2026-01-28', 't-runwalk', { status: 'not_done', illness: true, reason: 'illness' })], '2026-02-04');
t('Krankheitsausfall: keine Steigerung, Begründung nennt Krankheit', p.length === 1 && p[0].reason.includes('Krankheit'), JSON.stringify(p));
const delayed = [acc([{ type: 'delay_steps', trackId: 't-runwalk', delta: 1 }])];
const good = ['2026-02-04', '2026-02-11'].map(d => L(d, 't-runwalk', { effort: 'light' }));
p = ev(good, '2026-02-12', delayed);
t('Zwei gute Einheiten bei Verzögerung: Aufholen (-1)', p.length === 1 && p[0].effects[0].delta === -1, JSON.stringify(p));
t('Mit Beschwerden kein Aufholen', ev([good[0], { ...good[1], pain: { present: true } }], '2026-02-12', delayed).length === 0);
t('Ohne Verzögerung kein Aufholen', ev(good, '2026-02-12').length === 0);
t('Gleicher Vorschlag wird nicht doppelt erzeugt', ev(good, '2026-02-12', [...delayed, { id: p[0].id, planId: plan.planId, status: 'rejected', effects: [] }]).length === 0);
t('Offener Vorschlag je Reihe blockiert weitere', ev(good, '2026-02-12', [...delayed, { id: 'p', planId: plan.planId, status: 'proposed', effects: [{ type: 'delay_steps', trackId: 't-runwalk', delta: 1 }] }]).length === 0);
const tennis = { id: `${plan.planId}|2026-02-10|extra:tennis`, planId: plan.planId, date: '2026-02-10', refKey: 'extra:tennis', workoutId: 'tennis', status: 'completed', effort: 'medium', loggedAt: '2026-02-10T18:00:00Z' };
p = ev([tennis], '2026-02-10');
t('Tennis: Laufeinheit am Folgetag kann entfallen', p.length === 1 && p[0].effects[0].type === 'skip_session' && p[0].effects[0].fromDate === '2026-02-11', JSON.stringify(p));
const sk = delays([acc(p[0].effects)], plan.planId);
t('Bestätigtes Entfallen entfernt die Einheit aus dem Kalender', sessionsOn(plan, '2026-02-11', sk).length === 0 && sessionsOn(plan, '2026-02-11', delays([], plan.planId)).length === 1);
t('Abgelehnte Vorschläge ändern den Kalender nicht', sessionsOn(plan, '2026-02-11', delays([{ ...acc(p[0].effects), status: 'rejected' }], plan.planId)).length === 1);


// --- Kontextbericht (report.js) ---
import { buildPrompt, SECTIONS } from '../js/domain/report.js';
const all = Object.fromEntries(SECTIONS.map(s => [s[0], true]));
const dat = { profile: { ageYears: 30, goals: 'Ausdauer' }, plan, logs: [L('2026-02-04', 't-runwalk', { effort: 'light', workoutId: 'w-rw-2', comment: 'gut' })], weights: [{ date: '2026-02-01', weightKg: 91 }], adapt: [], today: '2026-02-12' };
const rp = buildPrompt('review', 'Knie zwickt manchmal', all, dat);
t('Prompt: Überarbeitung behält planId und erhöht Revision', rp.includes('planId "beispiel-einstieg"') && rp.includes('revision 2') && rp.includes('startDate "2026-01-05"'));
t('Prompt: Protokoll, Gewicht, Profil und Anmerkung enthalten', rp.includes('Gehen und Joggen 2') && rp.includes('91 kg') && rp.includes('Ausdauer') && rp.includes('Knie zwickt'));
t('Prompt: abgewählte Abschnitte fehlen', !buildPrompt('review', '', { ...all, logs: false, weight: false }, dat).includes('TRAININGSPROTOKOLL') && !buildPrompt('review', '', { ...all, weight: false }, dat).includes('GEWICHTSVERLAUF'));
t('Prompt: Formatvorgabe und Regeln immer enthalten', buildPrompt('new', '', Object.fromEntries(SECTIONS.map(s => [s[0], false])), dat).includes('schemaVersion') && buildPrompt('new', '', {}, dat).includes('PLANUNGSREGELN'));
t('Prompt: neuer Plan startet am nächsten Montag', buildPrompt('new', '', all, dat).includes('startDate 2026-02-16 (ein Montag)'));
t('Prompt ohne Plan fällt auf „neuer Plan“ zurück', buildPrompt('review', '', all, { ...dat, plan: null }).includes('Erstelle einen neuen, vollständigen'));
t('Aktueller Plan als JSON im Bericht lässt sich wieder einlesen', (() => { const m = rp.match(/### AKTUELLER PLAN \(JSON\)\n(.*)\n/); return m && validatePlan(JSON.parse(m[1])).errors.length === 0; })());


// --- Gewohnheiten (habits.js) und Kontext-Ebenen (Version 1.1) ---
import { defaultHabits, isDue, isDone, scheduleText, adherence, dailyWeights } from '../js/domain/habits.js';
const [nutri, wgt] = defaultHabits();
const mo = '2026-02-09', di = '2026-02-10', do_ = '2026-02-12';  // Montag, Dienstag, Donnerstag
t('Ernährung ist täglich fällig, auch ohne Plan', isDue(nutri, mo) && isDue(nutri, di));
t('Wiegetage: ohne Auswahl nie fällig', !isDue(wgt, mo) && !isDue(wgt, do_));
const w2 = { ...wgt, schedule: { ...wgt.schedule, weekdays: [1, 4] } };
t('Wiegetage Mo und Do: nur dort fällig', isDue(w2, mo) && isDue(w2, do_) && !isDue(w2, di));
t('Deaktivierte Gewohnheit ist nie fällig', !isDue({ ...nutri, active: false }, mo));
t('Gewicht am Wiegetag erledigt, sobald ein Eintrag existiert (auch früher am Tag)', !isDone(w2, mo, [], []) && isDone(w2, mo, [], [{ date: mo, time: '06:30', weightKg: 90 }]));
t('Freiwillige Aufgabe wird nie fällig', !isDue({ ...nutri, schedule: { type: 'optional' } }, mo));
t('Intervall alle 3 Tage ab Startdatum', isDue({ ...nutri, schedule: { type: 'interval', everyDays: 3, startDate: mo } }, '2026-02-12') && !isDue({ ...nutri, schedule: { type: 'interval', everyDays: 3, startDate: mo } }, di));
t('Ernährung wird per Abhaken erledigt', isDone(nutri, mo, [{ habitId: 'nutrition', date: mo }], []) && !isDone(nutri, di, [{ habitId: 'nutrition', date: mo }], []));
t('Wiegetage lesbar', scheduleText(w2) === 'Mo, Do' && scheduleText(wgt) === 'keine Tage gewählt');
t('Mehrere Einträge am Tag bleiben, Auswertung nimmt den letzten', (() => { const r = [{ date: mo, time: '07:00', weightKg: 91 }, { date: mo, time: '21:00', weightKg: 92 }, { date: di, time: '07:00', weightKg: 90 }]; const d = dailyWeights(r); return r.length === 3 && d.length === 2 && d[0].weightKg === 92; })());
t('Einhaltung der letzten Tage wird gezählt', adherence(nutri, [{ habitId: 'nutrition', date: mo }, { habitId: 'nutrition', date: di }], [], '2026-02-09', '2026-02-12').done === 2);
const hab = [nutri, w2], comp = [{ habitId: 'nutrition', date: mo }];
const full = buildPrompt('new', '', all, { ...dat, habits: hab, completions: comp, apps: [{ id: 'fddb', name: 'FDDB' }, { id: 'nrc', name: 'Nike Run Club' }], routine: { days: { 1: { status: 'no_training', work: '8–16', windows: [] }, 3: { windows: [{ from: '18:00', to: '19:00' }] } }, preferredTimes: 'abends' }, settings: { promptExtra: 'Bitte kurze Sätze.' } });
t('Prompt: fünf Ebenen in fester Reihenfolge', ['=== 1. STANDARD-REGELN', '=== 2. PERSÖNLICHE', '=== 3. DAUERHAFTE GEWOHNHEITEN', '=== 4. AKTUELLER FORTSCHRITT', '=== 5. AUFTRAG'].map(x => full.indexOf(x)).every((v, i, a) => v >= 0 && (i === 0 || v > a[i - 1])));
t('Prompt: Standard-Version, Gewohnheiten getrennt vom Plan, Zusatzregeln', full.includes('Version 2.0') && full.includes('unabhängig vom Trainingsplan') && full.includes('Ernährung dokumentieren') && full.includes('Gewicht erfassen (Gewicht, Mo, Do') && full.includes('Bitte kurze Sätze.'));
t('Prompt: Alltagsroutine und App-Liste enthalten', full.includes('Mo: Training nicht möglich; Arbeit: 8–16') && full.includes('Mi: Trainingsfenster: 18:00–19:00') && full.includes('Bevorzugte Trainingszeiten: abends') && full.includes('nrc = Nike Run Club'));
t('Prompt: ohne Routine und ohne Gewohnheiten fehlen diese Ebenen, nichts erfunden', (() => { const p = buildPrompt('new', '', all, dat); return !p.includes('ALLTAGSROUTINE') && !p.includes('=== 3.') && !p.includes('Arbeit:'); })());
t('Prompt: Gewohnheiten abwählbar', !buildPrompt('new', '', { ...all, habits: false }, { ...dat, habits: hab }).includes('=== 3.') && !buildPrompt('new', '', { ...all, routine: false }, { ...dat, routine: { preferredTimes: 'x' } }).includes('ALLTAGSROUTINE'));
t('Prompt: Fortschrittsbewertung verlangt Text statt JSON', (() => { const p = buildPrompt('assess', '', all, dat); return p.includes('nicht als JSON') && !p.includes('FORMAT (verbindlich)'); })());
t('Prompt: Anpassung nennt changeLog und aktuelle Planwoche', rp.includes('changeLog') && buildPrompt('review', '', all, { ...dat, today: '2026-01-21' }).includes('Planwoche 3'));
t('Plan mit changeLog ist gültig, ungültiges changeLog nicht', validatePlan({ ...plan, changeLog: [{ revision: 2, summary: 'x' }] }).errors.length === 0 && validatePlan({ ...plan, changeLog: 'x' }).errors.length === 1);


// --- Startseite (domain/home.js) ---
import { statusCard, developmentFacts } from '../js/domain/home.js';
const sess = (o = {}) => ({ name: 'Kraft Basis 1', min: 25, optional: false, log: null, ...o });
const S = (o) => statusCard({ state: 'active', startDate: '2026-02-09', sessions: [], pending: 0, gate: null, recent: false, next: null, ...o });
t('Status: ohne Plan', S({ state: 'none' }).kind === 'noplan' && S({ state: 'none' }).action.href === '#/plaene');
t('Status: Plan startet später', S({ state: 'upcoming' }).kind === 'upcoming');
t('Status: Plan abgeschlossen empfiehlt ChatGPT (Iris)', S({ state: 'ended' }).kind === 'ended' && S({ state: 'ended' }).dot === 'iris');
t('Status: heutige Einheit', (() => { const x = S({ sessions: [sess()] }); return x.kind === 'today' && x.title === 'Kraft Basis 1' && x.text.startsWith('25 Min'); })());
t('Status: Pflichteinheit vor optionaler', S({ sessions: [sess({ name: 'Spaziergang', optional: true }), sess()] }).title === 'Kraft Basis 1');
t('Status: Training abgeschlossen', (() => { const x = S({ sessions: [sess({ log: { effort: 'medium' } })] }); return x.kind === 'done' && x.text.includes('mittel'); })());
t('Status: Ruhetag zeigt nächste Einheit', (() => { const x = S({ next: { date: '2026-02-11', name: 'Gehen' } }); return x.kind === 'rest' && x.text.includes('Gehen') && S({}).kind === 'rest'; })());
t('Status: Beschwerden haben Vorrang vor allem', S({ recent: true, pending: 2, sessions: [sess()], gate: 'x' }).kind === 'care');
t('Status: Vorschlag vor Phasenhinweis und Training', S({ pending: 1, gate: 'x', sessions: [sess()] }).kind === 'proposal' && S({ gate: 'x', sessions: [sess()] }).kind === 'gate');
t('Entwicklung: ohne Daten keine Fakten', developmentFacts({ today: '2026-02-12', from7: '2026-02-06' }).length === 0);
t('Entwicklung: nur echte Daten, Gewichtsveränderung mit Vorzeichen', (() => { const f = developmentFacts({ weights: [{ date: '2026-01-05', weightKg: 92 }, { date: '2026-02-09', weightKg: 90.5 }], today: '2026-02-12', from7: '2026-02-06' }); return f.length === 2 && f[0].value.startsWith('90,5 kg') && f[1].value === '−1,5 kg'; })());
t('Entwicklung: Einheiten der letzten 7 Tage, Tennis zählt nicht', (() => { const f = developmentFacts({ logs: [{ status: 'completed', date: '2026-02-10', refKey: 'track:x', plannedDurationMin: 30 }, { status: 'completed', date: '2026-02-10', refKey: 'extra:tennis' }], today: '2026-02-12', from7: '2026-02-06' }); return f.length === 1 && f[0].value === '1 Einheit · 30 Min'; })());

console.log(fails ? `\n${fails} Test(s) fehlgeschlagen` : '\nAlle Tests bestanden'); process.exit(fails ? 1 : 0);
