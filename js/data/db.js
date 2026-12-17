// IndexedDB-Schicht (siehe docs/ARCHITEKTUR.md, Abschnitt 3).
const NAME = 'movehub', VERSION = 2;
export const STORES = { meta: 'key', profile: 'id', settings: 'id', categories: 'id', apps: 'id', plans: 'planId', sessionLogs: 'id', adaptationLog: 'id', weightEntries: 'date', dailyChecks: 'date', weights: 'id', habits: 'id', habitCompletions: 'id', routine: 'id' };
// weightEntries und dailyChecks sind ab Version 2 Altbestand (werden nicht mehr beschrieben, nie gelöscht).
const INDEXES = {
  categories: [['order', 'order']], apps: [['categoryId', 'categoryId'], ['order', 'order']],
  plans: [['status', 'status'], ['updatedAt', 'updatedAt']],
  sessionLogs: [['planId', 'planId'], ['date', 'date'], ['planDate', ['planId', 'date']]],
  adaptationLog: [['planId', 'planId'], ['createdAt', 'createdAt']],
  weights: [['date', 'date']], habits: [['order', 'order']], habitCompletions: [['habitId', 'habitId'], ['date', 'date']],
};
let opening;
export const open = () => opening ??= new Promise((ok, fail) => {
  const r = indexedDB.open(NAME, VERSION);
  r.onupgradeneeded = e => {
    const tx = r.transaction;
    for (const [s, key] of Object.entries(STORES)) {
      if (r.result.objectStoreNames.contains(s)) continue;
      const st = r.result.createObjectStore(s, { keyPath: key });
      for (const [n, p] of INDEXES[s] || []) st.createIndex(n, p);
    }
    if (e.oldVersion >= 1 && e.oldVersion < 2) { // Migration 1 -> 2: nichts wird gelöscht, Altbestand bleibt liegen. Wiederholung ist harmlos (gleiche IDs).
      tx.objectStore('weightEntries').getAll().onsuccess = ev => ev.target.result.forEach(w => tx.objectStore('weights').put({ id: `w-${w.date}-alt`, date: w.date, time: null, weightKg: w.weightKg, comment: w.note || '' }));
      tx.objectStore('dailyChecks').getAll().onsuccess = ev => ev.target.result.filter(c => c.nutritionDocumented).forEach(c => tx.objectStore('habitCompletions').put({ id: `nutrition|${c.date}`, habitId: 'nutrition', date: c.date, doneAt: null }));
      tx.objectStore('meta').put({ key: 'migratedToV2', value: new Date().toISOString() });
    }
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
async function run(stores, mode, fn) {
  const db = await open();
  return new Promise((ok, fail) => {
    const t = db.transaction(stores, mode); let out;
    t.oncomplete = () => ok(out && 'result' in out ? out.result : out);
    t.onerror = t.onabort = () => fail(t.error);
    out = fn(t);
  });
}
export const get = (s, k) => run(s, 'readonly', t => t.objectStore(s).get(k));
export const all = s => run(s, 'readonly', t => t.objectStore(s).getAll());
export const put = (s, v) => run(s, 'readwrite', t => t.objectStore(s).put(v));
export const del = (s, k) => run(s, 'readwrite', t => t.objectStore(s).delete(k));
// Ersetzt den gesamten Inhalt in EINER Transaktion: bei Fehler bleibt alles unverändert.
export const replaceAll = data => run(Object.keys(STORES), 'readwrite', t => {
  for (const s of Object.keys(STORES)) { t.objectStore(s).clear(); for (const v of data[s] || []) t.objectStore(s).put(v); }
});
export const exportRaw = async () => Object.fromEntries(await Promise.all(Object.keys(STORES).map(async s => [s, await all(s)])));
// Vor einer Migration: Rohdaten im alten Format sichern (öffnet die bestehende Datenbank ohne Änderung).
export const needsMigration = async () => !!(await indexedDB.databases?.())?.find(d => d.name === NAME && d.version < VERSION);
export const legacyExport = () => new Promise((ok, fail) => {
  const r = indexedDB.open(NAME); r.onerror = () => fail(r.error);
  r.onsuccess = async () => {
    const d = r.result, out = {};
    for (const s of d.objectStoreNames) out[s] = await new Promise(res => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); });
    d.close(); ok(out);
  };
});
