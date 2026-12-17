import * as db from './data/db.js';
import { today, addDays, diffDays, monday, fmt } from './domain/dates.js';
import { dailyWeights } from './domain/habits.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ST = { completed: 'Erledigt', partial: 'Teilweise', not_done: 'Nicht erledigt', aborted: 'Abgebrochen' };
const EF = { very_light: 'sehr leicht', light: 'leicht', medium: 'mittel', hard: 'anstrengend', very_hard: 'sehr anstrengend' };
const AS = { proposed: 'Vorgeschlagen', accepted: 'Bestätigt', rejected: 'Abgelehnt' };
const kg = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const svg = (t, b) => `<svg class="chart" viewBox="0 0 320 150" role="img" aria-label="${t}"><title>${t}</title>${b}</svg>`;
function weightChart(all) {
  const ws = all.slice(-30); if (ws.length < 2) return '';
  const t0 = ws[0].date, span = Math.max(1, diffDays(t0, ws.at(-1).date)), v = ws.map(w => w.weightKg), lo = Math.min(...v), hi = Math.max(...v), rg = hi - lo || 1;
  const X = w => 34 + diffDays(t0, w.date) / span * 270, Y = w => 108 - (w.weightKg - lo) / rg * 80;
  return svg('Gewichtsverlauf', `<polyline points="${ws.map(w => `${X(w).toFixed(1)},${Y(w).toFixed(1)}`).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>${ws.map(w => `<circle cx="${X(w).toFixed(1)}" cy="${Y(w).toFixed(1)}" r="3" fill="currentColor"/>`).join('')}<text x="2" y="32" class="ct">${kg(hi)}</text><text x="2" y="112" class="ct">${kg(lo)}</text><text x="34" y="142" class="ct">${fmt(t0)}</text><text x="304" y="142" text-anchor="end" class="ct">${fmt(ws.at(-1).date)}</text>`);
}
function minutesChart(logs, d) {
  const rows = []; for (let i = 7; i >= 0; i--) { const m = addDays(monday(d), -7 * i), e = addDays(m, 6); rows.push({ m, min: logs.filter(l => l.refKey !== 'extra:tennis' && l.date >= m && l.date <= e).reduce((s, l) => s + (l.status === 'completed' ? l.actualDurationMin ?? l.plannedDurationMin ?? 0 : l.status === 'partial' ? l.actualDurationMin ?? 0 : 0), 0) }); }
  const mx = Math.max(...rows.map(r => r.min), 1);
  return svg('Trainingsminuten pro Woche', rows.map((r, i) => `<rect x="${14 + i * 38}" y="${120 - r.min / mx * 90}" width="28" height="${r.min / mx * 90}" rx="4" fill="currentColor"/><text x="${28 + i * 38}" y="${114 - r.min / mx * 90}" text-anchor="middle" class="ct">${r.min}</text><text x="${28 + i * 38}" y="140" text-anchor="middle" class="ct">${r.m.slice(8)}.${r.m.slice(5, 7)}.</text>`).join(''));
}
export function milestones(logs) {
  const ok = logs.filter(l => l.status === 'completed' && l.refKey !== 'extra:tennis').sort((a, b) => a.date < b.date ? -1 : 1), out = [];
  for (const n of [1, 10, 25, 50, 100]) if (ok.length >= n) out.push(`${n === 1 ? 'Erste Einheit' : n + ' Einheiten'} geschafft (${fmt(ok[n - 1].date)})`);
  const wk = {}; ok.forEach(l => { const m = monday(l.date); wk[m] = (wk[m] || 0) + 1; });
  let best = 0, cur = 0, prev = null; for (const m of Object.keys(wk).sort()) { if (wk[m] < 2) { cur = 0; prev = null; continue; } cur = prev && diffDays(prev, m) === 7 ? cur + 1 : 1; prev = m; best = Math.max(best, cur); }
  if (best >= 2) out.push(`${best} Wochen in Folge mit mindestens 2 Einheiten`);
  return out;
}
let ctx; export const initHistory = c => { ctx = c; };
const weights = async () => (await db.all('weights')).sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1);
export const weightForm = () => `<form data-h-form="weight"><div class="row"><input name="kg" type="number" inputmode="decimal" step="0.1" min="30" max="400" placeholder="Gewicht in kg" aria-label="Gewicht in kg"><input name="comment" placeholder="Kommentar (optional)" aria-label="Kommentar"></div><button class="btn p">Gewicht speichern</button></form>`;

export async function progressScreen() {
  const raw = await weights(), ws = dailyWeights(raw), plans = await db.all('plans'), d = today();
  const logs = (await db.all('sessionLogs')).sort((a, b) => a.date + a.loggedAt < b.date + b.loggedAt ? 1 : -1);
  const adapt = (await db.all('adaptationLog')).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
  const names = Object.fromEntries(plans.flatMap(r => r.plan.workouts.map(w => [w.id, w.name])));
  const wk = logs.filter(l => l.date > addDays(d, -7) && l.refKey !== 'extra:tennis'), ok = wk.filter(l => l.status === 'completed'), min = wk.reduce((s, l) => s + (l.status === 'completed' ? l.actualDurationMin ?? l.plannedDurationMin ?? 0 : l.status === 'partial' ? l.actualDurationMin ?? 0 : 0), 0);
  const done = logs.filter(l => l.status === 'completed').length;
  const wl = ws.length >= 2 ? `<p>Seit ${fmt(ws[0].date)}: ${ws.at(-1).weightKg - ws[0].weightKg > 0 ? '+' : ''}${kg(ws.at(-1).weightKg - ws[0].weightKg)} kg (${ws.length} Einträge)</p>` : '';
  return `<h1>Fortschritt</h1>
  <div class="card"><h2>Die letzten 7 Tage</h2><p>${ok.length} Einheiten erledigt · ${min} Minuten</p><p class="mut">Insgesamt erledigt: ${done}.</p></div>
  <div class="card"><h2>Trainingsminuten pro Woche</h2>${logs.length ? minutesChart(logs, d) : '<p class="mut">Noch keine Daten.</p>'}</div>
  ${ws.length >= 2 ? `<div class="card"><h2>Gewichtsverlauf</h2>${weightChart(ws)}</div>` : ''}
  <div class="card"><h2>Meilensteine</h2>${milestones(logs).map(m => `<p>✓ ${esc(m)}</p>`).join('') || '<p class="mut">Der erste Meilenstein ist die erste erledigte Einheit.</p>'}</div>
  <div class="card"><h2>Gewicht</h2>${wl}<p class="mut">Im Diagramm zählt je Tag der letzte Eintrag. Alle Einträge bleiben gespeichert.</p>${weightForm()}${raw.length ? raw.slice(-8).reverse().map(w => `<div class="h"><span>${fmt(w.date)}${w.time ? ' ' + w.time : ''}${w.comment ? '<br><span class="mut">' + esc(w.comment) + '</span>' : ''}</span><span><b>${kg(w.weightKg)} kg</b> <button class="mini" data-h="wdel" data-id="${esc(w.id)}" aria-label="Eintrag löschen">✕</button></span></div>`).join('') : '<p class="mut">Noch kein Gewicht eingetragen.</p>'}</div>
  <div class="card"><h2>Trainingsverlauf</h2>${logs.length ? logs.slice(0, 20).map(l => `<p><b>${fmt(l.date)}</b> · ${esc(l.refKey === 'extra:tennis' ? 'Tennis' : names[l.workoutId] || l.workoutId)}<br><span class="mut">${ST[l.status]}${l.effort ? ' · ' + EF[l.effort] : ''}${l.actualDurationMin ? ' · ' + l.actualDurationMin + ' Min' : ''}${l.pain?.present ? ' · Beschwerden' : ''}${l.illness ? ' · krank' : ''}${l.comment ? '<br>' + esc(l.comment) : ''}</span></p>`).join('') : '<p class="mut">Noch keine Einheiten dokumentiert.</p>'}</div>
  <div class="card"><h2>Planänderungen</h2>${adapt.length ? adapt.slice(0, 15).map(a => `<p><b>${AS[a.status]}</b> · ${fmt(a.createdAt.slice(0, 10))}<br><span class="mut">${esc(a.reason)}</span></p>`).join('') : '<p class="mut">Bisher gab es keine Vorschläge. Der Plan läuft wie geplant.</p>'}</div>`;
}
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-h]'); if (!el || !ctx) return;
  try {
    if (el.dataset.h === 'wdel') { if (!confirm('Diesen Gewichtseintrag löschen?')) return; await db.del('weights', el.dataset.id); }
    await ctx.render();
  } catch (err) { ctx.toast(`Fehlgeschlagen: ${err.message}`); }
});
document.addEventListener('submit', async e => {
  if (e.target.dataset.hForm !== 'weight' || !ctx) return; e.preventDefault();
  const v = Number(String(new FormData(e.target).get('kg')).replace(',', '.'));
  if (!(v >= 30 && v <= 400)) return ctx.toast('Bitte ein Gewicht zwischen 30 und 400 kg eingeben.');
  const n = new Date(), p2 = x => String(x).padStart(2, '0');
  await db.put('weights', { id: 'w-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), date: today(), time: `${p2(n.getHours())}:${p2(n.getMinutes())}`, weightKg: Math.round(v * 10) / 10, comment: String(new FormData(e.target).get('comment') || '').trim() }); ctx.toast('Gewicht gespeichert'); await ctx.render();
});
