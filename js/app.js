import * as db from './data/db.js';
import { exportAll, checkBackup, restore, download } from './data/backup.js';
import { seedApps, appsScreen, initApps } from './apps.js';
import { todayScreen, plansScreen, initTraining } from './training.js';
import { progressScreen, initHistory } from './history.js';
import { initChatgpt } from './chatgpt.js';
import { seedHabits, personalSections, initPersonal } from './personal.js';
import { homeScreen } from './home.js';
export const VERSION = '1.2.0';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NAV = [
  ['heute', 'Übersicht', 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  ['plaene', 'Pläne', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 10h18M8 2v4M16 2v4'],
  ['apps', 'Apps', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  ['fortschritt', 'Fortschritt', 'M4 20V10M10 20V4M16 20v-8M22 20H2'],
  ['einstellungen', 'Einstellungen', 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6'],
];
const SOON = { plaene: ['Trainingspläne', 'Phase 3'], apps: ['Apps', 'Phase 2'], fortschritt: ['Fortschritt', 'Phase 5'] };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const num = v => (v === '' || v == null ? null : Number(v));
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3500); };
const meta = async k => (await db.get('meta', k))?.value;

async function seed() {
  if (!(await db.get('meta', 'createdAt'))) await db.put('meta', { key: 'createdAt', value: new Date().toISOString() });
  if (!(await db.get('profile', 'main'))) await db.put('profile', { id: 'main' });
  if (!(await db.get('settings', 'main'))) await db.put('settings', { id: 'main', backupIntervalDays: 14 });
  await seedApps();
  await seedHabits();
  if (navigator.storage?.persist && !(await navigator.storage.persisted())) navigator.storage.persist().catch(() => {});
}

async function einstellungen() {
  const p = await db.get('profile', 'main') || {}, s = await db.get('settings', 'main') || {}, last = await meta('lastBackupAt');
  const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
  const f = (id, label, v, extra = '') => `<div><label for="${id}">${label}</label><input id="${id}" name="${id}" value="${esc(v)}" ${extra}></div>`;
  return `<h1>Einstellungen</h1>
  <form class="card" data-form="profile"><h2>Persönliches Profil</h2><p class="mut">Bleibt auf diesem Gerät und fließt später in den Bericht für ChatGPT ein.</p>
  <div class="row">${f('ageYears', 'Alter', p.ageYears ?? '', 'type=number inputmode=numeric min=10 max=110')}${f('heightCm', 'Größe (cm)', p.heightCm ?? '', 'type=number inputmode=decimal min=100 max=250')}</div>
  <div class="row">${f('weightKg', 'Gewicht (kg)', p.weightKg ?? '', 'type=number inputmode=decimal step=0.1 min=30 max=400')}${f('sessionsPerWeek', 'Einheiten pro Woche', p.sessionsPerWeek ?? '', 'placeholder="z. B. 3–4"')}</div>
  <label for="goals">Ziele</label><textarea id="goals" name="goals">${esc(p.goals)}</textarea>
  <label for="background">Sportliche Ausgangssituation</label><textarea id="background" name="background">${esc(p.background)}</textarea>
  <label for="healthNotes">Gesundheitlich relevante Trainingshinweise</label><textarea id="healthNotes" name="healthNotes">${esc(p.healthNotes)}</textarea>
  <label for="preferred">Bevorzugte Trainingsarten</label><input id="preferred" name="preferred" value="${esc(p.preferred)}">
  <label for="facilities">Vorhandene Trainingsmöglichkeiten</label><input id="facilities" name="facilities" value="${esc(p.facilities)}">
  <label for="usedApps">Verwendete Fitness- und Gesundheits-Apps</label><input id="usedApps" name="usedApps" value="${esc(p.usedApps)}">
  <label for="notes">Weitere Notizen</label><textarea id="notes" name="notes">${esc(p.notes)}</textarea>
  <button class="btn p">Profil speichern</button></form>
  ${await personalSections()}
  <form class="card" data-form="settings"><h2>Datensicherung</h2>
  <p class="mut">Letzte Sicherung: ${last ? new Date(last).toLocaleString('de-DE') : 'noch nie'}</p>
  ${f('backupIntervalDays', 'Erinnerung nach (Tagen)', s.backupIntervalDays ?? 14, 'type=number inputmode=numeric min=1 max=365')}
  <button class="btn" data-act="export" type="button">Alle Daten sichern (Datei)</button>
  <button class="btn" data-act="pick" type="button">Sicherung wiederherstellen</button>
  <input id="file" type="file" accept="application/json,.json" hidden>
  <button class="btn" type="submit">Erinnerung speichern</button></form>
  <div class="card"><h2>Speicher</h2><p class="mut">${persisted ? 'Der Browser schützt deine Daten vor automatischem Löschen.' : 'Der Browser kann Daten bei Speichermangel löschen. Sichere deshalb regelmäßig.'}</p>
  ${persisted ? '' : '<button class="btn" data-act="persist" type="button">Speicher schützen</button>'}</div>
  <div class="card"><h2>Information</h2><p class="mut">MoveHub ${VERSION}. Kein Ersatz für ärztliche Beratung. Bei Beschwerden Training abbrechen und ärztlich abklären lassen.</p></div>
  <div class="card"><h2>Lokale Daten zurücksetzen</h2><p class="mut">Löscht alles auf diesem Gerät. Vorher sichern.</p><button class="btn d" data-act="reset" type="button">Alles löschen</button></div>`;
}

const SCREENS = { heute: homeScreen, tag: todayScreen, plaene: plansScreen, einstellungen, apps: appsScreen, fortschritt: progressScreen };
async function render() {
  const key = (location.hash.match(/^#\/(\w+)/) || [])[1] || 'heute', known = NAV.some(n => n[0] === key) || key === 'tag' ? key : 'heute', cur = known === 'tag' ? 'heute' : known;
  $('#nav').innerHTML = NAV.map(([k, l, d]) => `<a href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${l}</a>`).join('');
  try {
    $('#view').innerHTML = SCREENS[known] ? await SCREENS[known]()
      : `<h1>${SOON[known][0]}</h1><div class="card"><h2>Kommt in ${SOON[known][1]}</h2><p class="mut">Dieser Bereich ist noch nicht gebaut.</p></div>`;
  } catch (e) { $('#view').innerHTML = `<h1>Fehler</h1><div class="card"><p>Die Daten konnten nicht gelesen werden: ${esc(e.message)}</p></div>`; }
  scrollTo(0, 0);
}

const exportNow = async () => {
  download(await exportAll(VERSION), `movehub-sicherung-${today()}.json`);
  await db.put('meta', { key: 'lastBackupAt', value: new Date().toISOString() });
};
document.addEventListener('submit', async e => {
  const form = e.target.closest('form'); if (!form?.dataset.form) return; e.preventDefault();
  const v = Object.fromEntries(new FormData(form));
  if (form.dataset.form === 'profile') {
    await db.put('profile', { ...(await db.get('profile', 'main')), id: 'main', background: v.background.trim(), healthNotes: v.healthNotes.trim(), preferred: v.preferred.trim(), facilities: v.facilities.trim(), usedApps: v.usedApps.trim(), ageYears: num(v.ageYears), heightCm: num(v.heightCm), weightKg: num(v.weightKg), sessionsPerWeek: v.sessionsPerWeek.trim(), goals: v.goals.trim(), notes: v.notes.trim() });
    toast('Profil gespeichert');
  } else {
    const s = await db.get('settings', 'main') || { id: 'main' }, n = num(v.backupIntervalDays);
    if (!n || n < 1) return toast('Bitte eine Zahl ab 1 eingeben.');
    await db.put('settings', { ...s, backupIntervalDays: n }); toast('Erinnerung gespeichert');
  }
});
document.addEventListener('click', async e => {
  const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
  try {
    if (act === 'export') { await exportNow(); toast('Sicherung wurde heruntergeladen'); await render(); }
    if (act === 'pick') $('#file').click();
    if (act === 'persist') { toast((await navigator.storage.persist()) ? 'Speicher ist geschützt' : 'Der Browser hat den Schutz abgelehnt'); await render(); }
    if (act === 'reset') {
      if (prompt('Alle lokalen Daten werden unwiderruflich gelöscht. Zum Bestätigen LÖSCHEN eingeben:') !== 'LÖSCHEN') return toast('Nichts gelöscht');
      await db.replaceAll({}); await seed(); toast('Alle lokalen Daten wurden gelöscht'); await render();
    }
  } catch (err) { toast(`Fehlgeschlagen: ${err.message}`); }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'file' || !e.target.files[0]) return;
  try {
    const b = JSON.parse(await e.target.files[0].text()), c = checkBackup(b);
    const when = c.exportedAt ? new Date(c.exportedAt).toLocaleString('de-DE') : 'unbekannt';
    if (!confirm(`Sicherung vom ${when}: ${c.plans} Pläne, ${c.logs} Protokolleinträge, ${c.weights} Gewichtswerte.\n\nAlle aktuellen Daten werden ersetzt. Fortfahren?`)) return;
    if (confirm('Den aktuellen Stand vorher als Datei sichern? (OK = ja, Abbrechen = nein)')) await exportNow();
    await restore(b); toast('Sicherung wiederhergestellt'); await render();
  } catch (err) { toast(err instanceof SyntaxError ? 'Die Datei ist kein gültiges JSON.' : err.message); }
  e.target.value = '';
});

function watchUpdates(reg) {
  const show = w => { const b = $('#banner'); b.hidden = false; b.innerHTML = 'Neue Version verfügbar <button>Jetzt aktualisieren</button>'; b.querySelector('button').onclick = () => w.postMessage('SKIP_WAITING'); };
  if (reg.waiting && navigator.serviceWorker.controller) show(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) show(w); }); });
}
addEventListener('hashchange', render);
initApps({ render, toast });
initTraining({ render, toast });
initHistory({ render, toast });
initChatgpt({ render, toast });
initPersonal({ render, toast });
(async () => {
  try {
    if (await db.needsMigration() && confirm('MoveHub 1.1 erweitert die Datenstruktur. Deine Daten bleiben erhalten. Soll vorher eine Sicherungsdatei mit den bisherigen Daten gespeichert werden? (Empfohlen)')) download({ kind: 'movehub-rohdaten-vor-update', exportedAt: new Date().toISOString(), data: await db.legacyExport() }, `movehub-rohdaten-vor-update-${today()}.json`);
    await seed();
  } catch (e) { $('#view').innerHTML = `<h1>Speicher nicht verfügbar</h1><div class="card"><p>MoveHub kann hier keine Daten speichern (${esc(e.message)}). Im privaten Modus ist das oft blockiert.</p></div>`; return; }
  await render();
  if ('serviceWorker' in navigator) {
    let reloaded = false; const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } }); // nur bei Updates neu laden, nicht beim ersten Besuch
    navigator.serviceWorker.register('sw.js').then(watchUpdates).catch(() => {});
  }
})();
