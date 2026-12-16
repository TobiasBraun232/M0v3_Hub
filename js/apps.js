import * as db from './data/db.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pl = id => `https://play.google.com/store/apps/details?id=${id}`;
// Nur Play-Store-Seiten und offizielle Webadressen. Keine erfundenen Deep Links; fehlt ein Startlink, gilt der Store-Link.
const CATS = [['training', 'Training'], ['ernaehrung', 'Ernährung'], ['gesundheit', 'Gesundheit'], ['audio', 'Audio'], ['ki', 'KI und Unterstützung']];
const APPS = [
  ['nrc', 'training', 'Nike Run Club', null, pl('com.nike.plusgps')], ['ntc', 'training', 'Nike Training Club', null, pl('com.nike.ntc')],
  ['fddb', 'ernaehrung', 'FDDB', null, pl('com.fddb')],
  ['tk-app', 'gesundheit', 'TK-App', null, pl('de.tk.tkapp')], ['tk-coach', 'gesundheit', 'TK-Coach', null, pl('de.tk.tkcoach')],
  ['health-connect', 'gesundheit', 'Health Connect', null, pl('com.google.android.apps.healthdata')],
  ['spotify', 'audio', 'Spotify', 'https://open.spotify.com', pl('com.spotify.music')],
  ['chatgpt', 'ki', 'ChatGPT', 'https://chatgpt.com', pl('com.openai.chatgpt')],
];
const safe = u => /^https?:\/\/\S+$/i.test(u || '');
let ctx, st = { edit: false, form: null };
export const initApps = c => { ctx = c; };

export async function seedApps() {
  if ((await db.get('meta', 'appsSeeded')) || (await db.all('categories')).length) return;
  for (const [i, [id, name]] of CATS.entries()) await db.put('categories', { id, name, order: i });
  for (const [i, [id, categoryId, name, launchUrl, fallbackUrl]] of APPS.entries()) await db.put('apps', { id, categoryId, name, order: i, launchUrl, fallbackUrl, icon: null, builtIn: true });
  await db.put('meta', { key: 'appsSeeded', value: true });
}
const byOrder = l => l.sort((a, b) => a.order - b.order);
const maxOrder = l => l.reduce((m, x) => Math.max(m, x.order), -1) + 1;

export async function appsScreen() {
  const cats = byOrder(await db.all('categories')), apps = byOrder(await db.all('apps'));
  if (st.form) return formView(cats);
  const icon = a => a.icon && /^data:image\//.test(a.icon) ? `<img src="${esc(a.icon)}" alt="">` : `<span>${esc(a.name.slice(0, 2).toUpperCase())}</span>`;
  const tile = a => {
    const inner = `${icon(a)}<b>${esc(a.name)}</b>`, main = safe(a.launchUrl) ? a.launchUrl : safe(a.fallbackUrl) ? a.fallbackUrl : '';
    if (st.edit) return `<div><button class="tile" data-ap="edit" data-id="${esc(a.id)}">${inner}</button></div>`;
    const store = safe(a.launchUrl) && safe(a.fallbackUrl) ? `<a class="sub" href="${esc(a.fallbackUrl)}" target="_blank" rel="noopener">Store</a>` : '';
    return `<div>${main ? `<a class="tile" href="${esc(main)}" target="_blank" rel="noopener">${inner}</a>` : `<button class="tile" data-ap="nolink">${inner}</button>`}${store}</div>`;
  };
  const mini = (act, id, t, label) => `<button class="mini" data-ap="${act}" data-id="${esc(id)}" aria-label="${label}">${t}</button>`;
  const sec = c => {
    const mine = apps.filter(a => a.categoryId === c.id);
    return `<section class="card"><div class="h"><h2>${esc(c.name)}</h2>${st.edit ? `<span class="bar">${mini('catup', c.id, '▲', 'Kategorie nach oben')}${mini('catdown', c.id, '▼', 'Kategorie nach unten')}${mini('catren', c.id, '✎', 'Kategorie umbenennen')}${mini('catdel', c.id, '✕', 'Kategorie löschen')}</span>` : ''}</div>
      ${mine.length ? `<div class="grid">${mine.map(tile).join('')}</div>` : '<p class="mut">Noch keine Apps.</p>'}</section>`;
  };
  return `<div class="h"><h1>Apps</h1><button class="mini wide" data-ap="toggle">${st.edit ? 'Fertig' : 'Bearbeiten'}</button></div>
  ${cats.length ? cats.map(sec).join('') : '<div class="card"><p class="mut">Noch keine Kategorien. Tippe auf „Bearbeiten“, um eine anzulegen.</p></div>'}
  ${st.edit ? '<button class="btn p" data-ap="addapp">App hinzufügen</button><button class="btn" data-ap="addcat">Kategorie hinzufügen</button>' : ''}`;
}

function formView(cats) {
  const f = st.form, prev = f.icon ? `<img src="${esc(f.icon)}" alt="">` : `<span>${esc((f.name || '?').slice(0, 2).toUpperCase())}</span>`;
  return `<h1>${f.id ? 'App bearbeiten' : 'App hinzufügen'}</h1><div class="card">
  <label for="apName">Name</label><input id="apName" maxlength="40" value="${esc(f.name)}">
  <label for="apCat">Kategorie</label><select id="apCat">${cats.map(c => `<option value="${esc(c.id)}" ${c.id === f.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
  <label for="apLaunch">Startlink (optional, beginnt mit https://)</label><input id="apLaunch" type="url" inputmode="url" value="${esc(f.launchUrl)}">
  <label for="apStore">Fallback-Link, z. B. Play Store (optional)</label><input id="apStore" type="url" inputmode="url" value="${esc(f.fallbackUrl)}">
  <label for="apIcon">Icon (optional)</label><div class="tile" id="apPrev">${prev}</div><input id="apIcon" type="file" accept="image/*">
  ${f.icon ? '<button class="btn" data-ap="rmicon">Icon entfernen</button>' : ''}
  <button class="btn p" data-ap="save">Speichern</button>
  ${f.id ? '<button class="btn" data-ap="up">Eine Position nach vorn</button><button class="btn" data-ap="down">Eine Position nach hinten</button><button class="btn d" data-ap="del">App löschen</button>' : ''}
  <button class="btn" data-ap="cancel">Abbrechen</button></div>`;
}
const val = id => document.getElementById(id)?.value;
function sync() {
  const f = st.form; if (!f || val('apName') === undefined) return;
  Object.assign(f, { name: val('apName').trim(), categoryId: val('apCat'), launchUrl: val('apLaunch').trim(), fallbackUrl: val('apStore').trim() });
}
async function swap(list, i, j, store) {
  if (j < 0 || j >= list.length) return false;
  [list[i].order, list[j].order] = [list[j].order, list[i].order];
  await db.put(store, list[i]); await db.put(store, list[j]); return true;
}

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-ap]'); if (!el || !ctx) return;
  const act = el.dataset.ap, id = el.dataset.id, f = st.form;
  try {
    const cats = byOrder(await db.all('categories')), apps = byOrder(await db.all('apps'));
    if (act === 'toggle') st.edit = !st.edit;
    else if (act === 'nolink') return ctx.toast('Für diese App ist kein Link hinterlegt.');
    else if (act === 'edit') st.form = { ...apps.find(a => a.id === id) };
    else if (act === 'addapp') { if (!cats.length) return ctx.toast('Lege zuerst eine Kategorie an.'); st.form = { id: null, name: '', categoryId: cats[0].id, launchUrl: '', fallbackUrl: '', icon: null }; }
    else if (act === 'addcat') { const n = (prompt('Name der neuen Kategorie:') || '').trim(); if (!n) return; await db.put('categories', { id: 'c-' + Date.now().toString(36), name: n, order: maxOrder(cats) }); }
    else if (act === 'catup' || act === 'catdown') { const i = cats.findIndex(c => c.id === id); await swap(cats, i, i + (act === 'catup' ? -1 : 1), 'categories'); }
    else if (act === 'catren') { const c = cats.find(x => x.id === id), n = (prompt('Neuer Name:', c.name) || '').trim(); if (!n) return; await db.put('categories', { ...c, name: n }); }
    else if (act === 'catdel') {
      if (apps.some(a => a.categoryId === id)) return ctx.toast('Die Kategorie enthält noch Apps. Verschiebe oder lösche sie zuerst.');
      if (!confirm('Kategorie wirklich löschen?')) return; await db.del('categories', id);
    } else if (f) {
      sync();
      if (act === 'cancel') st.form = null;
      else if (act === 'rmicon') f.icon = null;
      else if (act === 'save') {
        if (!f.name) return ctx.toast('Bitte einen Namen eingeben.');
        if ((f.launchUrl && !safe(f.launchUrl)) || (f.fallbackUrl && !safe(f.fallbackUrl))) return ctx.toast('Links müssen mit https:// beginnen.');
        const old = apps.find(a => a.id === f.id), moved = !old || old.categoryId !== f.categoryId;
        await db.put('apps', { ...old, id: f.id || 'a-' + Date.now().toString(36), name: f.name, categoryId: f.categoryId, launchUrl: f.launchUrl || null, fallbackUrl: f.fallbackUrl || null, icon: f.icon || null, builtIn: old?.builtIn || false, order: moved ? maxOrder(apps) : old.order });
        st.form = null; ctx.toast('App gespeichert');
      } else if (act === 'up' || act === 'down') {
        const mine = apps.filter(a => a.categoryId === f.categoryId), i = mine.findIndex(a => a.id === f.id);
        ctx.toast((await swap(mine, i, i + (act === 'up' ? -1 : 1), 'apps')) ? 'Verschoben' : 'Schon am Rand der Kategorie');
      } else if (act === 'del') { if (!confirm(`„${f.name}“ wirklich löschen?`)) return; await db.del('apps', f.id); st.form = null; }
    }
    await ctx.render();
  } catch (err) { ctx.toast(`Fehlgeschlagen: ${err.message}`); }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'apIcon' || !e.target.files[0] || !st.form) return;
  try {
    const bmp = await createImageBitmap(e.target.files[0]), c = document.createElement('canvas'), s = Math.min(96 / bmp.width, 96 / bmp.height, 1);
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    st.form.icon = c.toDataURL('image/png'); document.getElementById('apPrev').innerHTML = `<img src="${st.form.icon}" alt="">`;
  } catch { ctx.toast('Das Bild konnte nicht gelesen werden.'); }
});
