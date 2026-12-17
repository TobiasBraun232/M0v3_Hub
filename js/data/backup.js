import * as db from './db.js';
import { defaultHabits } from '../domain/habits.js';
const SCHEMA = '1.1';
const LISTS = ['categories', 'apps', 'sessionLogs', 'weightEntries', 'adaptationLog'];
export async function exportAll(appVersion) {
  const raw = await db.exportRaw();
  const data = { profile: raw.profile[0] || {}, settings: raw.settings[0] || {}, routine: raw.routine[0] || null, habits: raw.habits, habitCompletions: raw.habitCompletions, weightEntries: raw.weights, plans: raw.plans.map(p => ({ status: p.status, plan: p.plan })), gates: raw.meta.filter(m => m.key.startsWith('gate:')), categories: raw.categories, apps: raw.apps, sessionLogs: raw.sessionLogs, adaptationLog: raw.adaptationLog };
  return { kind: 'movehub-backup', schemaVersion: SCHEMA, exportedAt: new Date().toISOString(), appVersion, data };
}
// Prüft eine Sicherung (Format 1.0 und 1.1). Wirft verständliche Fehler, schreibt nichts.
export function checkBackup(b) {
  if (!b || b.kind !== 'movehub-backup') throw new Error('Das ist keine MoveHub-Sicherung.');
  if (String(b.schemaVersion || '').split('.')[0] !== '1') throw new Error(`Die Sicherung hat das Format ${b.schemaVersion}. Diese App-Version versteht nur 1.x. Bitte die App aktualisieren.`);
  const d = b.data || {};
  for (const k of [...LISTS, 'plans']) if (!Array.isArray(d[k])) throw new Error(`In der Sicherung fehlt die Liste „${k}“.`);
  for (const k of ['habits', 'habitCompletions']) if (d[k] != null && !Array.isArray(d[k])) throw new Error(`Die Liste „${k}“ in der Sicherung ist fehlerhaft.`);
  if (typeof d.profile !== 'object' || typeof d.settings !== 'object') throw new Error('In der Sicherung fehlen Profil oder Einstellungen.');
  d.plans.forEach((p, i) => { if (!p?.plan?.planId) throw new Error(`Plan ${i + 1} in der Sicherung ist unvollständig.`); });
  return { plans: d.plans.length, logs: d.sessionLogs.length, weights: d.weightEntries.length, apps: d.apps.length, habits: (d.habits || []).length, exportedAt: b.exportedAt };
}
const normW = (w, i) => ({ id: w.id || `w-${w.date}-${i}`, date: w.date, time: w.time ?? null, weightKg: w.weightKg, comment: w.comment ?? w.note ?? '' });
export async function restore(b) {
  checkBackup(b); const d = b.data;
  const meta = (await db.all('meta')).filter(m => m.key === 'createdAt');
  const comps = Array.isArray(d.habitCompletions) ? d.habitCompletions : (d.dailyChecks || []).filter(c => c.nutritionDocumented).map(c => ({ id: `nutrition|${c.date}`, habitId: 'nutrition', date: c.date, doneAt: null }));
  await db.replaceAll({
    meta: [...meta, { key: 'lastBackupAt', value: b.exportedAt }, { key: 'appsSeeded', value: true }, { key: 'habitsSeeded', value: true }, ...(Array.isArray(d.gates) ? d.gates.filter(g => /^gate:/.test(g?.key)) : [])],
    profile: [{ ...d.profile, id: 'main' }], settings: [{ ...d.settings, id: 'main' }], routine: d.routine ? [{ ...d.routine, id: 'main' }] : [],
    habits: d.habits?.length ? d.habits : defaultHabits(), habitCompletions: comps, weights: d.weightEntries.map(normW),
    plans: d.plans.map(p => ({ planId: p.plan.planId, status: p.status, updatedAt: p.plan.updatedAt, plan: p.plan })),
    categories: d.categories, apps: d.apps, sessionLogs: d.sessionLogs, adaptationLog: d.adaptationLog,
  });
}
export function download(obj, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
