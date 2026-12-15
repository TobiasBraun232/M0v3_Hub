// IndexedDB-Schicht (siehe docs/ARCHITEKTUR.md, Abschnitt 3).
const NAME = 'movehub', VERSION = 1;
export const STORES = { meta: 'key', profile: 'id', settings: 'id', categories: 'id', apps: 'id', plans: 'planId', sessionLogs: 'id', adaptationLog: 'id', weightEntries: 'date', dailyChecks: 'date' };
const INDEXES = {
  categories: [['order', 'order']], apps: [['categoryId', 'categoryId'], ['order', 'order']],
  plans: [['status', 'status'], ['updatedAt', 'updatedAt']],
  sessionLogs: [['planId', 'planId'], ['date', 'date'], ['planDate', ['planId', 'date']]],
  adaptationLog: [['planId', 'planId'], ['createdAt', 'createdAt']],
};
let opening;
export const open = () => opening ??= new Promise((ok, fail) => {
  const r = indexedDB.open(NAME, VERSION);
  r.onupgradeneeded = e => {
    // Migrationen: ab Version 2 hier je Schritt eine Funktion ergänzen. Stores werden nie gelöscht.
    for (const [s, key] of Object.entries(STORES)) {
      if (r.result.objectStoreNames.contains(s)) continue;
      const st = r.result.createObjectStore(s, { keyPath: key });
      for (const [n, p] of INDEXES[s] || []) st.createIndex(n, p);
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
