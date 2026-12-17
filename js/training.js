import * as db from './data/db.js';
import { download } from './data/backup.js';
import { today, addDays, monday, fmt } from './domain/dates.js';
import { sessionsOn, weekNo, phaseAt, totalWeeks, delays, logId, phaseDates } from './domain/calendar.js';
import { validatePlan } from './domain/validate.js';
import { evaluate } from './domain/progression.js';
import { habitsToday } from './personal.js';
import { gptOpen, gptScreen } from './chatgpt.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ST = { completed: 'Erledigt', partial: 'Teilweise erledigt', not_done: 'Nicht erledigt', aborted: 'Abgebrochen' };
const EF = { very_light: 'sehr leicht', light: 'leicht', medium: 'mittel', hard: 'anstrengend', very_hard: 'sehr anstrengend' };
const KIND = { warmup: 'Aufwärmen', walk: 'Gehen', jog: 'Joggen', run: 'Laufen', recovery: 'Erholung', cooldown: 'Auslaufen', rest: 'Pause' };
const safe = u => /^https?:\/\/\S+$/i.test(u || '');
let ctx, st = { imp: null };
export const initTraining = c => { ctx = c; };
const dur = s => s % 60 === 0 ? `${s / 60} Min` : `${s} Sek.`;
const blockTxt = b => b.kind === 'group' ? `${b.repeat} × (${b.steps.map(blockTxt).join(' + ')})`
  : b.kind === 'exercise' ? `${b.name}: ${b.sets ? b.sets + ' × ' : ''}${b.reps ? b.reps + ' Wdh.' : b.holdSec ? b.holdSec + ' Sek. halten' : dur(b.durationSec)}${b.howTo ? ' – ' + b.howTo : ''}`
  : `${dur(b.durationSec)} ${b.label || KIND[b.kind]}`;
const load = async planId => ({ logs: (await db.all('sessionLogs')).filter(l => l.planId === planId), dl: delays(await db.all('adaptationLog'), planId) });
const status = (plan, s, logs) => logs.find(l => l.id === logId(plan, s));

function preview(plan, from, days, logs, dl) {
  const rows = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i), ss = sessionsOn(plan, d, dl);
    rows.push(`<div class="h"><span><b>${fmt(d)}</b></span><span class="mut">${ss.length ? ss.map(s => { const l = status(plan, s, logs); return `${esc(s.workout.name)} (${s.workout.durationMin} Min)${s.optional ? ' optional' : ''}${l ? ' · ' + ST[l.status] : ''}`; }).join('; ') : 'Ruhetag'}</span></div>`);
  }
  return rows.join('');
}

export async function plansScreen() {
  if (gptOpen()) return gptScreen();
  if (st.imp) return importView();
  const rows = (await db.all('plans')).sort((a, b) => (a.plan.planName).localeCompare(b.plan.planName));
  const btn = (a, id, t, c = '') => `<button class="btn ${c}" data-t="${a}" data-id="${esc(id)}">${t}</button>`;
  const card = r => `<div class="card"><div class="h"><h2>${esc(r.plan.planName)}</h2><span class="mut">${{ active: 'Aktiv', inactive: '', archived: 'Archiviert' }[r.status]}</span></div>
    <p class="mut">Revision ${r.plan.revision || 1} · Start ${fmt(r.plan.startDate)} · ${totalWeeks(r.plan)} Wochen</p>
    ${r.status === 'inactive' ? btn('act', r.planId, 'Als aktiven Plan festlegen', 'p') : ''}${r.status === 'archived' ? btn('unarch', r.planId, 'Wiederherstellen') : btn('arch', r.planId, 'Archivieren')}
    ${btn('exp', r.planId, 'Exportieren')}${btn('delp', r.planId, 'Löschen', 'd')}</div>`;
  const act = rows.find(r => r.status === 'active');
  let extra = '';
  if (act) {
    const { logs, dl } = await load(act.planId), p = act.plan;
    extra = `<div class="card"><h2>Die nächsten 14 Tage</h2>${preview(p, today(), 14, logs, dl)}</div>
    <details class="card"><summary><b>Ganzer Plan</b></summary>${p.phases.map((ph, i, a) => { const start = 1 + a.slice(0, i).reduce((s, x) => s + x.durationWeeks, 0), [f, t] = phaseDates(p, start, ph.durationWeeks); return `<p><b>${esc(ph.name)}</b> · ${ph.durationWeeks} Wochen<br><span class="mut">${fmt(f)} bis ${fmt(t)}. ${esc(ph.description)}</span></p>`; }).join('')}</details>`;
  }
  return `<h1>Trainingspläne</h1><button class="btn p" data-t="imp-new">Plan importieren</button><button class="btn" data-g="open">Mit ChatGPT erstellen oder anpassen</button>
  ${rows.length ? '' : '<div class="card"><p class="mut">Noch kein Plan. Importiere einen Plan als JSON-Datei oder per Einfügen.</p></div>'}${rows.map(card).join('')}${extra}`;
}

const diffHtml = (a, b) => {
  const an = new Map(a.workouts.map(w => [w.id, w.name])), bn = new Map(b.workouts.map(w => [w.id, w.name]));
  const add = [...bn].filter(([k]) => !an.has(k)).map(x => x[1]), del = [...an].filter(([k]) => !bn.has(k)).map(x => x[1]);
  return `<h2>Änderungen gegenüber Revision ${a.revision || 1}</h2><p class="mut">Wochen: ${totalWeeks(a)} → ${totalWeeks(b)} · Phasen: ${a.phases.length} → ${b.phases.length}${add.length ? `<br>Neue Einheiten: ${add.map(esc).join(', ')}` : ''}${del.length ? `<br>Entfallende Einheiten: ${del.map(esc).join(', ')}` : ''}</p><p class="mut">Unverändert bleiben: Profil, Alltagsroutine, Gewohnheiten, Wiegetage und dein Trainingsprotokoll.</p>`;
};
async function importView() {
  const i = st.imp, ex = i.plan && (await db.all('plans')).find(r => r.planId === i.plan.planId);
  let body = '';
  if (i.errors) body = i.errors.length ? `<div class="card"><h2>Der Plan kann nicht importiert werden</h2><ul>${i.errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul><p class="mut">Gib die Meldungen an ChatGPT zurück und bitte um eine korrigierte Fassung.</p></div>`
    : (() => { const p = i.plan, rev = p.revision || 1, newer = ex && rev > (ex.plan.revision || 1);
      return `<div class="card"><h2>${esc(p.planName)}</h2><p class="mut">${esc(p.description || '')}<br>Revision ${rev} · Start ${fmt(p.startDate)} · ${totalWeeks(p)} Wochen · ${p.phases.length} Phasen · ${p.workouts.length} Einheiten</p>
      ${i.warnings.length ? `<p class="mut">Hinweise:</p><ul>${i.warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}${ex ? diffHtml(ex.plan, p) : ''}${p.changeLog?.length ? `<h2>Beschreibung der Änderung</h2>${p.changeLog.slice(-2).map(c => `<p>${esc(c.summary)}</p>`).join('')}` : ''}<h2>Vorschau (erste 7 Tage)</h2>${preview(p, monday(p.startDate), 7, [], {})}</div>
      ${ex ? `<div class="card"><p>Ein Plan mit dieser ID ist schon gespeichert (Revision ${ex.plan.revision || 1}).</p>${newer ? `<button class="btn p" data-t="imp-go" data-m="replace">Ersetzen (Revision ${ex.plan.revision || 1} → ${rev})</button>` : '<p class="mut">Zum Ersetzen muss die Revision höher sein.</p>'}<button class="btn" data-t="imp-go" data-m="add">Als neuen Plan hinzufügen</button></div>`
        : '<button class="btn p" data-t="imp-go" data-m="new">Plan speichern</button>'}`; })();
  return `<h1>Plan importieren</h1><div class="card"><label for="plFile">JSON-Datei wählen</label><input id="plFile" type="file" accept="application/json,.json">
  <label for="plText">oder JSON hier einfügen</label><textarea id="plText" rows="6">${esc(i.text)}</textarea><button class="btn p" data-t="imp-check">Prüfen</button><button class="btn" data-t="imp-cancel">Abbrechen</button></div>${body}`;
}
async function check(text) {
  let plan, errors;
  text = text.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '');
  try { plan = JSON.parse(text); ({ errors, warnings: st.warn } = validatePlan(plan)); } catch (e) { errors = [`Das ist kein gültiges JSON (${e.message}).`]; st.warn = []; }
  st.imp = { text, plan, errors, warnings: st.warn };
}

const meta = k => db.get('meta', k).then(m => m?.value);
async function saveLog(plan, s, v) {
  const rec = { id: logId(plan, s), planId: plan.planId, date: s.date, refKey: s.refKey, workoutId: s.workout.id, status: v.status, plannedDurationMin: s.workout.durationMin, pain: { present: !!v.pain, location: v.location || '' }, illness: !!v.illness, loggedAt: new Date().toISOString() };
  if (s.track) rec.trackId = s.track.id; if (v.effort) rec.effort = v.effort; if (v.minutes) rec.actualDurationMin = v.minutes; if (v.comment) rec.comment = v.comment;
  if (v.status === 'not_done' || v.status === 'aborted') rec.reason = v.illness ? 'illness' : v.pain ? 'pain' : 'other';
  await db.put('sessionLogs', rec);
  if (v.pain) ctx.toast('Beschwerden vermerkt. Nicht einfach weitermachen; bei anhaltenden Beschwerden ärztlich abklären lassen.');
}

export async function todayScreen() {
  const hab = await habitsToday(today());
  const s = await db.get('settings', 'main'), last = (await meta('lastBackupAt')) || (await meta('createdAt')), days = Math.floor((Date.now() - new Date(last)) / 864e5);
  const reminder = days >= (s?.backupIntervalDays ?? 14) ? `<div class="card"><h2>Zeit für eine Datensicherung</h2><p class="mut">Die letzte Sicherung ist ${days} Tage her.</p><a class="btn p" href="#/einstellungen">Zur Sicherung</a></div>` : '';
  const rec = (await db.all('plans')).find(r => r.status === 'active');
  if (!rec) return `<p><a href="#/heute" class="state">← Zur Übersicht</a></p><h1>Heute im Detail</h1>${hab}<h2 class="sec">Training</h2><div class="card"><h2>Noch kein aktiver Plan</h2><p class="mut">Importiere einen Trainingsplan, dann steht hier deine Aufgabe für heute.</p><a class="btn p" href="#/plaene">Zu den Plänen</a></div>${reminder}`;
  const plan = rec.plan, d = today(), wk = weekNo(plan, d), { logs, dl } = await load(plan.planId), apps = await db.all('apps'), ph = wk >= 1 && phaseAt(plan, wk);
  let head = `<p><a href="#/heute" class="state">← Zur Übersicht</a></p><h1>Heute im Detail</h1><p class="mut">${fmt(d)}</p>${hab}<h2 class="sec">Training</h2><p class="mut">${esc(plan.planName)}</p>`;
  if (wk < 1) head += `<div class="card"><h2>Dein Plan startet am ${fmt(plan.startDate)}</h2></div>`;
  else if (!ph) return `${head}<div class="card"><h2>Plan abgeschlossen</h2><p class="mut">Du hast alle Wochen dieses Plans hinter dir. Importiere einen neuen oder überarbeiteten Plan.</p><a class="btn p" href="#/plaene">Zu den Plänen</a></div>${reminder}`;
  else if (ph.phase.gate && !(await meta(`gate:${plan.planId}:${ph.phase.id}`))) return `${head}<div class="card"><h2>Vor Phase „${esc(ph.phase.name)}“</h2><p>${esc(ph.phase.gate.message)}</p><p class="mut">MoveHub prüft das nicht. Bestätige erst, wenn es für dich passt.</p><button class="btn p" data-t="gate" data-id="${esc(ph.phase.id)}">Gelesen, weiter</button></div>${reminder}`;
  for (const p of evaluate(plan, logs, await db.all('adaptationLog'), d, new Date().toISOString())) await db.put('adaptationLog', p);
  const fxTxt = (e) => e.type === 'delay_steps' ? (e.delta > 0 ? 'Die nächste Steigerung rückt nach hinten.' : 'Du holst eine Stufe auf.') : e.type === 'skip_session' ? `Die Einheit am ${fmt(e.fromDate)} entfällt.` : '';
  const props = (await db.all('adaptationLog')).filter(a => a.planId === plan.planId && a.status === 'proposed').map(a => `<div class="card"><h2>Vorschlag zur Planänderung</h2><p>${esc(a.reason)}</p><p class="mut">${a.effects.map(fxTxt).join(' ')}</p><div class="bar"><button class="btn p" data-t="prop-yes" data-id="${esc(a.id)}">Annehmen</button><button class="btn" data-t="prop-no" data-id="${esc(a.id)}">Ablehnen</button></div></div>`).join('');
  const ss = wk >= 1 ? sessionsOn(plan, d, dl) : [];
  let missed = ''; for (let i = 1; i <= 3 && wk >= 1; i++) for (const m of sessionsOn(plan, addDays(d, -i), dl)) if (!m.optional && !status(plan, m, logs)) missed += `<div class="card"><h2>Nicht eingetragen</h2><p>${esc(m.workout.name)} am ${fmt(m.date)}</p><button class="btn" data-t="miss" data-key="${esc(m.refKey)}" data-d="${m.date}">Als nicht erledigt eintragen</button></div>`;
  const tl = logs.find(l => l.refKey === 'extra:tennis' && l.date === d);
  const tennis = `<div class="card"><h2>Tennis</h2>${tl ? `<p>Heute eingetragen (${EF[tl.effort]}).</p><button class="btn" data-t="tennis-undo">Eintrag entfernen</button>` : `<p class="mut">Tennis gespielt? Das kann eine Laufeinheit ersetzen.</p><div class="bar">${['light', 'medium', 'hard'].map(e => `<button class="btn" data-t="tennis" data-e="${e}">${EF[e]}</button>`).join('')}</div>`}</div>`;
  const card = s => {
    const w = s.workout, l = status(plan, s, logs), app = w.app?.appId !== 'none' && apps.find(a => a.id === w.app?.appId), url = app && (safe(app.launchUrl) ? app.launchUrl : safe(app.fallbackUrl) ? app.fallbackUrl : '');
    const f = `<form data-t-form="log" data-key="${esc(s.refKey)}"><select name="status">${Object.entries(ST).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <select name="effort"><option value="">Belastung wählen</option>${Object.entries(EF).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      <input name="minutes" type="number" inputmode="numeric" min="1" placeholder="Tatsächliche Minuten (optional)">
      <label><input type="checkbox" name="pain" style="width:auto;min-height:0"> Beschwerden oder Schmerzen</label><input name="location" placeholder="Wo? (optional)">
      <label><input type="checkbox" name="illness" style="width:auto;min-height:0"> Krank</label><textarea name="comment" placeholder="Anmerkung (optional)"></textarea><button class="btn p">Speichern</button></form>`;
    return `<div class="card"><div class="h"><h2>${esc(w.name)}</h2><span class="mut">${w.durationMin} Min</span></div><p class="mut">${esc(w.summary || '')}${s.optional ? ' (optional)' : ''}</p>
      ${w.app?.appId !== 'none' ? `<p>App: <b>${esc(app?.name || w.app.appId)}</b>${w.app.workoutName ? `<br>Suche dort nach: <b>${esc(w.app.workoutName)}</b></p><button class="btn" data-t="copy" data-v="${esc(w.app.workoutName)}">Workout-Namen kopieren</button>` : `${w.app.note ? `<br><span class="mut">${esc(w.app.note)}</span>` : ''}</p>`}${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${esc(app.name)} öffnen</a>` : ''}` : ''}
      <details><summary><b>Ablauf</b></summary><ul>${w.blocks.map(b => `<li>${esc(blockTxt(b))}</li>`).join('')}</ul></details>${w.safetyNote ? `<p class="mut">${esc(w.safetyNote)}</p>` : ''}
      ${l ? `<p><b>${ST[l.status]}</b>${l.effort ? ' · ' + EF[l.effort] : ''}${l.comment ? '<br>' + esc(l.comment) : ''}</p><button class="btn" data-t="undo" data-key="${esc(s.refKey)}">Rückmeldung ändern</button>`
        : `<div class="bar">${['light', 'medium', 'hard'].map(e => `<button class="btn" data-t="quick" data-key="${esc(s.refKey)}" data-e="${e}">Erledigt, ${EF[e]}</button>`).join('')}</div><details><summary>Ausführliche Rückmeldung</summary>${f}</details>`}</div>`;
  };
  let next = '';
  for (let i = 1; i <= 28 && !ss.length; i++) { const n = sessionsOn(plan, addDays(d, i), dl); if (n.length) { next = `<div class="card"><h2>Als Nächstes</h2><p>${fmt(addDays(d, i))}: ${n.map(x => esc(x.workout.name)).join(', ')}</p></div>`; break; } }
  const mo = monday(d); let plannedN = 0, doneN = 0;
  for (let i = 0; i < 7; i++) sessionsOn(plan, addDays(mo, i), dl).filter(x => !x.optional).forEach(x => { plannedN++; if (status(plan, x, logs)?.status === 'completed') doneN++; });
  const recent = logs.filter(l => l.date >= addDays(d, -7) && (l.pain?.present || l.illness)), sf = plan.safety || {};
  return `${head}${recent.length ? `<div class="card"><h2>Beschwerden oder Krankheit gemeldet</h2><p>Steigere nicht und hör auf deinen Körper. ${esc(sf.medicalNote || 'Bei anhaltenden Beschwerden ärztlich abklären lassen.')}</p></div>` : ''}
  ${props}${missed}${ss.length ? ss.map(card).join('') : wk >= 1 ? '<div class="card"><h2>Heute ist Ruhetag</h2><p class="mut">Erholung gehört zum Training.</p></div>' : ''}${next}${tennis}
  <div class="card"><h2>Diese Woche</h2><p>${doneN} von ${plannedN} Einheiten erledigt</p><p class="mut">Ziele: ${plan.goals.map(g => esc(g.title)).join(' · ')}</p></div>
  ${sf.stopSigns?.length ? `<details class="card"><summary><b>Bei diesen Warnzeichen abbrechen</b></summary><ul>${sf.stopSigns.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="mut">${esc(sf.disclaimer || '')}</p></details>` : ''}${reminder}`;
}

async function activePlan() { return (await db.all('plans')).find(r => r.status === 'active')?.plan; }
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-t]'); if (!el || !ctx) return;
  const a = el.dataset.t, id = el.dataset.id;
  try {
    const plans = await db.all('plans'), rec = plans.find(r => r.planId === id);
    if (a === 'imp-new') st.imp = { text: '' };
    else if (a === 'imp-cancel') st.imp = null;
    else if (a === 'imp-check') await check(document.getElementById('plText').value.trim());
    else if (a === 'imp-go') {
      const p = JSON.parse(JSON.stringify(st.imp.plan)), m = el.dataset.m, old = plans.find(r => r.planId === p.planId);
      if (m === 'replace' && !confirm(`Plan „${old.plan.planName}“ (Revision ${old.plan.revision || 1}) durch Revision ${p.revision || 1} ersetzen?\n\nDein Profil, deine Alltagsroutine, Gewohnheiten, Wiegetage und dein Trainingsprotokoll bleiben unverändert.`)) return;
      if (m === 'add') { p.planId = `${p.planId.slice(0, 50)}-${Date.now().toString(36)}`; p.revision = 1; }
      await db.put('plans', { planId: p.planId, status: m === 'replace' ? old.status : 'inactive', updatedAt: p.updatedAt, plan: p });
      st.imp = null; ctx.toast(m === 'replace' ? 'Plan ersetzt' : 'Plan gespeichert. Lege ihn bei Bedarf als aktiv fest.');
    } else if (a === 'act') { for (const r of plans) if (r.status === 'active') await db.put('plans', { ...r, status: 'inactive' }); await db.put('plans', { ...rec, status: 'active' }); }
    else if (a === 'arch') await db.put('plans', { ...rec, status: 'archived' });
    else if (a === 'unarch') await db.put('plans', { ...rec, status: 'inactive' });
    else if (a === 'exp') download(rec.plan, `${rec.planId}-r${rec.plan.revision || 1}.json`);
    else if (a === 'delp') { if (!confirm(`„${rec.plan.planName}“ löschen? Das Trainingsprotokoll bleibt erhalten.`)) return; await db.del('plans', id); }
    else if (a === 'gate') { const p = await activePlan(); await db.put('meta', { key: `gate:${p.planId}:${id}`, value: true }); }
    else if (a === 'copy') { await navigator.clipboard.writeText(el.dataset.v); return ctx.toast('Kopiert'); }
    else if (a === 'prop-yes' || a === 'prop-no') { const r = (await db.all('adaptationLog')).find(x => x.id === id); await db.put('adaptationLog', { ...r, status: a === 'prop-yes' ? 'accepted' : 'rejected', decidedAt: new Date().toISOString() }); }
    else if (a === 'tennis' || a === 'tennis-undo') {
      const p = await activePlan(), lid = `${p.planId}|${today()}|extra:tennis`;
      if (a === 'tennis-undo') await db.del('sessionLogs', lid); else await db.put('sessionLogs', { id: lid, planId: p.planId, date: today(), refKey: 'extra:tennis', workoutId: 'tennis', status: 'completed', effort: el.dataset.e, plannedDurationMin: 0, loggedAt: new Date().toISOString() });
    } else if (a === 'miss') { const p = await activePlan(), s = sessionsOn(p, el.dataset.d, delays(await db.all('adaptationLog'), p.planId)).find(x => x.refKey === el.dataset.key); await saveLog(p, s, { status: 'not_done' }); }
    else if (a === 'quick' || a === 'undo') {
      const p = await activePlan(), s = sessionsOn(p, today(), delays(await db.all('adaptationLog'), p.planId)).find(x => x.refKey === el.dataset.key);
      if (a === 'undo') await db.del('sessionLogs', logId(p, s)); else await saveLog(p, s, { status: 'completed', effort: el.dataset.e });
    }
    await ctx.render();
  } catch (err) { ctx.toast(`Fehlgeschlagen: ${err.message}`); }
});
document.addEventListener('submit', async e => {
  if (e.target.dataset.tForm !== 'log' || !ctx) return; e.preventDefault();
  try {
    const p = await activePlan(), s = sessionsOn(p, today(), delays(await db.all('adaptationLog'), p.planId)).find(x => x.refKey === e.target.dataset.key), f = new FormData(e.target);
    await saveLog(p, s, { status: f.get('status'), effort: f.get('effort'), minutes: Number(f.get('minutes')) || null, pain: f.get('pain'), location: f.get('location'), illness: f.get('illness'), comment: f.get('comment').trim() });
    await ctx.render();
  } catch (err) { ctx.toast(`Fehlgeschlagen: ${err.message}`); }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'plFile' || !e.target.files[0] || !ctx) return;
  await check(await e.target.files[0].text()); await ctx.render();
});

// Gemeinsamer Plankontext für die Startseite (ohne Oberfläche). Erzeugt bei Bedarf auch neue Vorschläge.
export async function planContext(d) {
  const rec = (await db.all('plans')).find(r => r.status === 'active'); if (!rec) return null;
  const plan = rec.plan, { logs, dl } = await load(plan.planId), wk = weekNo(plan, d), ph = wk >= 1 && phaseAt(plan, wk);
  for (const p of evaluate(plan, logs, await db.all('adaptationLog'), d, new Date().toISOString())) await db.put('adaptationLog', p);
  const pending = (await db.all('adaptationLog')).filter(a => a.planId === plan.planId && a.status === 'proposed').length;
  const ss = ph ? sessionsOn(plan, d, dl) : [];
  const gate = ph && ph.phase.gate && !(await meta(`gate:${plan.planId}:${ph.phase.id}`)) ? ph.phase.gate.message : null;
  let next = null; for (let i = 1; i <= 28 && !next && wk >= 1 && ph; i++) { const n = sessionsOn(plan, addDays(d, i), dl); if (n.length) next = { date: addDays(d, i), name: n[0].workout.name }; }
  return { plan, logs, wk, pending, gate, next, state: wk < 1 ? 'upcoming' : ph ? 'active' : 'ended', recent: logs.some(l => l.date >= addDays(d, -7) && (l.pain?.present || l.illness)), sessions: ss.map(s => ({ name: s.workout.name, min: s.workout.durationMin, optional: s.optional, log: status(plan, s, logs) })) };
}
