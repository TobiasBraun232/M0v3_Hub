// Gewohnheiten (Einstellungen + Heute) und Alltagsroutine.
import * as db from './data/db.js';
import { today } from './domain/dates.js';
import { WD, CATEGORIES, TEMPLATES, defaultHabits, isDue, isDone, scheduleText } from './domain/habits.js';
import { weightForm } from './history.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = u => /^https?:\/\/\S+$/i.test(u || '');
const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
let ctx; export const initPersonal = c => { ctx = c; };
const kg = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
export async function seedHabits() {
  if ((await db.get('meta', 'habitsSeeded')) || (await db.all('habits')).length) return;
  for (const h of defaultHabits()) await db.put('habits', h);
  await db.put('meta', { key: 'habitsSeeded', value: true });
}

// ---------- Heute ----------
export async function habitsToday(d) {
  const hs = (await db.all('habits')).sort((a, b) => a.order - b.order), comps = (await db.all('habitCompletions')).filter(c => c.date === d);
  const ws = (await db.all('weights')).filter(w => w.date === d).sort((a, b) => (a.time || '') < (b.time || '') ? -1 : 1), apps = await db.all('apps');
  const link = h => { const a = apps.find(x => x.id === h.linkedAppId), u = a && (safe(a.launchUrl) ? a.launchUrl : safe(a.fallbackUrl) ? a.fallbackUrl : ''); return u ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${esc(a.name)} öffnen</a>` : ''; };
  const row = h => {
    const done = isDone(h, d, comps, ws);
    if (h.kind === 'weight') return done ? `<div class="card habit done"><h2>✓ Gewicht eingetragen</h2><p class="mut">Heute zuletzt: ${kg(ws.at(-1).weightKg)} kg</p></div>` : `<div class="card habit"><h2>Heute ist dein Wiegetag – Gewicht eintragen.</h2>${weightForm()}</div>`;
    const label = h.id === 'nutrition' ? (done ? 'Ernährung dokumentiert' : 'Ernährung noch nicht dokumentiert') : h.name;
    return `<div class="card habit ${done ? 'done' : ''}"><div class="h"><h2>${done ? '✓ ' : ''}${esc(label)}</h2><span class="mut">${done ? 'Erledigt' : 'Offen'}</span></div><p class="mut">${esc(h.description)}</p>${h.reminder?.enabled ? `<p class="mut">Erinnerung gedacht für ${esc(h.reminder.time)}</p>` : ''}
      ${done ? `<button class="btn" data-p="undo" data-id="${esc(h.id)}">Zurücknehmen</button>` : `<button class="btn p" data-p="done" data-id="${esc(h.id)}">${h.id === 'nutrition' ? 'Als dokumentiert markieren' : 'Erledigt'}</button>`}${link(h)}</div>`;
  };
  const due = hs.filter(h => isDue(h, d)), opt = hs.filter(h => h.active && h.schedule?.type === 'optional');
  return `<h2 class="sec">Gewohnheiten</h2>${due.length ? due.map(row).join('') : '<div class="card"><p class="mut">Heute stehen keine festen Gewohnheiten an.</p></div>'}
  ${opt.length ? `<details class="card"><summary><b>Freiwillige Gewohnheiten</b></summary>${opt.map(row).join('')}</details>` : ''}
  <details class="card"><summary><b>Gewicht manuell eintragen</b></summary>${weightForm()}</details>`;
}

// ---------- Einstellungen ----------
const routineForm = r => {
  const x = i => r.days?.[i] || {}, w = (i, n) => (x(i).windows || [])[n] || {};
  return `<details class="card"><summary><b>Alltagsroutine und Verfügbarkeit</b></summary><p class="mut">Alles optional. Leere Felder werden nicht an ChatGPT übergeben, die Trainingsplanung funktioniert auch ohne.</p>
  <form data-p-form="routine">${DAYS.map((n, i0) => { const i = i0 + 1; return `<details><summary>${n}${x(i).status && x(i).status !== 'normal' ? ' · ' + (x(i).status === 'rest' ? 'Ruhetag' : 'kein Training') : ''}</summary>
    <label for="d${i}s">Tag</label><select id="d${i}s" name="d${i}_status"><option value="normal">Normal</option><option value="no_training" ${x(i).status === 'no_training' ? 'selected' : ''}>Training nicht möglich</option><option value="rest" ${x(i).status === 'rest' ? 'selected' : ''}>Bevorzugter Ruhetag</option></select>
    <label for="d${i}w">Arbeitszeiten</label><input id="d${i}w" name="d${i}_work" value="${esc(x(i).work)}" placeholder="z. B. 8–16 Uhr">
    <label for="d${i}c">Regelmäßige Termine, Familienzeiten</label><input id="d${i}c" name="d${i}_com" value="${esc(x(i).commitments)}">
    <p class="mut">Verfügbare Trainingsfenster</p><div class="row"><input type="time" name="d${i}_f1" value="${esc(w(i, 0).from)}" aria-label="Fenster 1 von"><input type="time" name="d${i}_t1" value="${esc(w(i, 0).to)}" aria-label="Fenster 1 bis"></div>
    <div class="row"><input type="time" name="d${i}_f2" value="${esc(w(i, 1).from)}" aria-label="Fenster 2 von"><input type="time" name="d${i}_t2" value="${esc(w(i, 1).to)}" aria-label="Fenster 2 bis"></div></details>`; }).join('')}
  <label for="rPref">Bevorzugte Trainingszeiten</label><input id="rPref" name="preferredTimes" value="${esc(r.preferredTimes)}" placeholder="z. B. abends, nach der Arbeit">
  <label for="rFlex">Flexible Zeitfenster</label><input id="rFlex" name="flexible" value="${esc(r.flexible)}"><button class="btn p">Alltagsroutine speichern</button></form></details>`;
};
const habitCard = (h, apps) => {
  const s = h.schedule || {}, app = apps.find(a => a.id === h.linkedAppId), sel = d => (s.weekdays || []).includes(d);
  return `<div class="card"><div class="h"><h2>${esc(h.name)}</h2><button class="mini wide" data-p="toggle" data-id="${esc(h.id)}" aria-pressed="${!!h.active}">${h.active ? 'Aktiv' : 'Aus'}</button></div>
  <p class="mut">${esc(h.category)} · ${esc(scheduleText(h))}${app ? ' · App: ' + esc(app.name) : ''}</p>
  ${s.type === 'weekdays' ? `<p class="mut">${h.kind === 'weight' ? 'Wiegetage' : 'Tage'} wählen:</p><div class="bar" role="group" aria-label="Wochentage">${WD.map((n, i) => `<button class="mini chip ${sel(i + 1) ? 'on' : ''}" data-p="day" data-id="${esc(h.id)}" data-d="${i + 1}" aria-pressed="${sel(i + 1)}">${n}</button>`).join('')}</div><button class="btn" data-p="cleardays" data-id="${esc(h.id)}">Alle Tage abwählen</button>` : ''}
  <details><summary>Bearbeiten</summary><form data-p-form="habit" data-id="${esc(h.id)}">
  <label>Name<input name="name" value="${esc(h.name)}" maxlength="60"></label><label>Beschreibung<input name="description" value="${esc(h.description)}"></label>
  <label>Kategorie<select name="category">${CATEGORIES.map(c => `<option ${c === h.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  <label>Rhythmus<select name="type">${[['daily', 'Täglich'], ['weekdays', 'An bestimmten Wochentagen'], ['interval', 'Alle n Tage'], ['optional', 'Freiwillig, jederzeit']].map(([v, l]) => `<option value="${v}" ${s.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label>Bei „Alle n Tage“: n<input name="everyDays" type="number" min="1" max="365" value="${s.everyDays || 1}"></label>
  <label><input type="checkbox" name="remind" style="width:auto;min-height:0" ${h.reminder?.enabled ? 'checked' : ''}> Erinnerung (Uhrzeit wird auf „Heute“ angezeigt; Handy-Benachrichtigungen gibt es nicht)</label><input type="time" name="remindTime" value="${esc(h.reminder?.time || '20:00')}" aria-label="Uhrzeit der Erinnerung">
  <label>Verknüpfte App<select name="app"><option value="">Keine</option>${apps.map(a => `<option value="${esc(a.id)}" ${a.id === h.linkedAppId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
  <button class="btn p">Speichern</button>${h.builtIn ? '' : `<button class="btn d" type="button" data-p="del" data-id="${esc(h.id)}">Gewohnheit löschen</button>`}</form></details></div>`;
};
export async function personalSections() {
  const hs = (await db.all('habits')).sort((a, b) => a.order - b.order), apps = await db.all('apps'), r = await db.get('routine', 'main') || {};
  return `${routineForm(r)}<h2 class="sec">Gewohnheiten und tägliche Aufgaben</h2><p class="mut">Gelten unabhängig vom Trainingsplan.</p>${hs.map(h => habitCard(h, apps)).join('')}
  <div class="card"><label>Neue Gewohnheit aus Vorlage<select id="tpl">${TEMPLATES.map((t, i) => `<option value="${i}">${t[0]}</option>`).join('')}</select></label><button class="btn" data-p="addtpl">Vorlage hinzufügen (zunächst aus)</button><button class="btn" data-p="addown">Eigene Gewohnheit anlegen</button></div>`;
}

const newHabit = async (o) => { const hs = await db.all('habits'); await db.put('habits', { id: 'h-' + Date.now().toString(36), kind: 'check', active: false, reminder: null, linkedAppId: null, builtIn: false, order: hs.reduce((m, x) => Math.max(m, x.order), -1) + 1, ...o, schedule: { type: o.type || 'daily', weekdays: [], everyDays: 1, startDate: today() } }); };
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-p]'); if (!el || !ctx) return;
  const a = el.dataset.p, id = el.dataset.id;
  try {
    const h = id && await db.get('habits', id);
    if (a === 'done') await db.put('habitCompletions', { id: `${id}|${today()}`, habitId: id, date: today(), doneAt: new Date().toISOString() });
    else if (a === 'undo') await db.del('habitCompletions', `${id}|${today()}`);
    else if (a === 'toggle') await db.put('habits', { ...h, active: !h.active });
    else if (a === 'day') { const set = new Set(h.schedule.weekdays), n = Number(el.dataset.d); set.has(n) ? set.delete(n) : set.add(n); await db.put('habits', { ...h, schedule: { ...h.schedule, weekdays: [...set].sort() } }); }
    else if (a === 'cleardays') await db.put('habits', { ...h, schedule: { ...h.schedule, weekdays: [] } });
    else if (a === 'addtpl') { const [name, category, description, type] = TEMPLATES[Number(document.getElementById('tpl').value)]; await newHabit({ name, category, description, type }); ctx.toast('Hinzugefügt. Aktiviere sie bei Bedarf.'); }
    else if (a === 'addown') await newHabit({ name: 'Neue Gewohnheit', category: 'Sonstiges', description: '' });
    else if (a === 'del') { if (!confirm(`„${h.name}“ löschen? Bisherige Abhakungen werden ebenfalls entfernt.`)) return; await db.del('habits', id); for (const c of (await db.all('habitCompletions')).filter(c => c.habitId === id)) await db.del('habitCompletions', c.id); }
    await ctx.render();
  } catch (err) { ctx.toast(`Fehlgeschlagen: ${err.message}`); }
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form'); if (!f?.dataset.pForm || !ctx) return; e.preventDefault();
  const v = Object.fromEntries(new FormData(f));
  try {
    if (f.dataset.pForm === 'habit') {
      const h = await db.get('habits', f.dataset.id), n = Math.max(1, Number(v.everyDays) || 1);
      await db.put('habits', { ...h, name: v.name.trim() || h.name, description: v.description.trim(), category: v.category, linkedAppId: v.app || null, reminder: v.remind ? { enabled: true, time: v.remindTime || '20:00' } : null, schedule: { ...h.schedule, type: v.type, everyDays: n, startDate: h.schedule.startDate || today() } });
      ctx.toast('Gespeichert');
    } else {
      const days = {};
      for (let i = 1; i <= 7; i++) { const w = [[v[`d${i}_f1`], v[`d${i}_t1`]], [v[`d${i}_f2`], v[`d${i}_t2`]]].filter(x => x[0] && x[1]).map(([from, to]) => ({ from, to })); days[i] = { status: v[`d${i}_status`], work: v[`d${i}_work`].trim(), commitments: v[`d${i}_com`].trim(), windows: w }; }
      await db.put('routine', { id: 'main', days, preferredTimes: v.preferredTimes.trim(), flexible: v.flexible.trim(), updatedAt: new Date().toISOString() }); ctx.toast('Alltagsroutine gespeichert');
    }
    await ctx.render();
  } catch (err) { ctx.toast(`Fehlgeschlagen: ${err.message}`); }
});
