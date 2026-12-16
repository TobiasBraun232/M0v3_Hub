import * as db from './db.js';
const SCHEMA = '1.0';
const LISTS = ['categories', 'apps', 'sessionLogs', 'weightEntries', 'dailyChecks', 'adaptationLog'];
export async function exportAll(appVersion) {
  const raw = await db.exportRaw();
  const data = { profile: raw.profile[0] || {}, settings: raw.settings[0] || {}, plans: raw.plans.map(p => ({ status: p.status, plan: p.plan })), gates: raw.meta.filter(m => m.key.startsWith('gate:')) };
  for (const k of LISTS) data[k] = raw[k];
  return { kind: 'movehub-backup', schemaVersion: SCHEMA, exportedAt: new Date().toISOString(), appVersion, data };
}
// Prüft eine Sicherungsdatei. Wirft verständliche Fehler, schreibt nichts.
export function checkBackup(b) {
  if (!b || b.kind !== 'movehub-backup') throw new Error('Das ist keine MoveHub-Sicherung.');
  const major = String(b.schemaVersion || '').split('.')[0];
  if (major !== SCHEMA.split('.')[0]) throw new Error(`Die Sicherung hat das Format ${b.schemaVersion}. Diese App-Version versteht nur ${SCHEMA.split('.')[0]}.x. Bitte die App aktualisieren.`);
  const d = b.data || {};
  for (const k of [...LISTS, 'plans']) if (!Array.isArray(d[k])) throw new Error(`In der Sicherung fehlt die Liste „${k}“.`);
  if (typeof d.profile !== 'object' || typeof d.settings !== 'object') throw new Error('In der Sicherung fehlen Profil oder Einstellungen.');
  d.plans.forEach((p, i) => { if (!p?.plan?.planId) throw new Error(`Plan ${i + 1} in der Sicherung ist unvollständig.`); });
  return { plans: d.plans.length, logs: d.sessionLogs.length, weights: d.weightEntries.length, apps: d.apps.length, exportedAt: b.exportedAt };
}
export async function restore(b) {
  checkBackup(b); const d = b.data;
  const meta = (await db.all('meta')).filter(m => m.key === 'createdAt');
  await db.replaceAll({
    meta: [...meta, { key: 'lastBackupAt', value: b.exportedAt }, { key: 'appsSeeded', value: true }, ...(Array.isArray(d.gates) ? d.gates.filter(g => /^gate:/.test(g?.key)) : [])],
    profile: [{ ...d.profile, id: 'main' }], settings: [{ ...d.settings, id: 'main' }],
    plans: d.plans.map(p => ({ planId: p.plan.planId, status: p.status, updatedAt: p.plan.updatedAt, plan: p.plan })),
    ...Object.fromEntries(LISTS.map(k => [k, d[k]])),
  });
}
export function download(obj, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
