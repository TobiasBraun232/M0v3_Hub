import * as db from './data/db.js';
import { today } from './domain/dates.js';
import { buildPrompt, SECTIONS, KINDS } from './domain/report.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let ctx, st = { open: false, kind: 'new', note: '', sec: Object.fromEntries(SECTIONS.map(s => [s[0], true])) };
export const gptOpen = () => st.open;
export const initChatgpt = c => { ctx = c; };
async function build() {
  const rec = (await db.all('plans')).find(r => r.status === 'active'), plan = rec?.plan;
  if (!plan) st.kind = 'new';
  const logs = plan ? (await db.all('sessionLogs')).filter(l => l.planId === plan.planId) : [];
  const weights = (await db.all('weightEntries')).sort((a, b) => a.date < b.date ? -1 : 1);
  return { plan, prompt: buildPrompt(st.kind, st.note.trim(), st.sec, { profile: await db.get('profile', 'main') || {}, plan, logs, weights, adapt: (await db.all('adaptationLog')).filter(a => a.planId === plan?.planId), today: today() }) };
}
export async function gptScreen() {
  const { plan, prompt } = await build();
  return `<h1>Mit ChatGPT planen</h1><div class="card"><p class="mut">MoveHub kann deinen ChatGPT-Verlauf nicht sehen. Stattdessen erstellt es diesen Bericht, den du an ChatGPT gibst. Prüfe ihn unten, bevor du ihn kopierst. Regeln und Formatvorgabe sind immer enthalten.</p>
  <form id="gptForm"><label for="gKind">Was soll ChatGPT tun?</label><select id="gKind" name="kind">${KINDS.map(([k, l]) => `<option value="${k}" ${k === st.kind ? 'selected' : ''} ${k !== 'new' && !plan ? 'disabled' : ''}>${l}</option>`).join('')}</select>
  <label for="gNote">Anmerkung (optional)</label><textarea id="gNote" name="note">${esc(st.note)}</textarea>
  <p class="mut">Welche Angaben sollen in den Bericht?</p>${SECTIONS.map(([k, l]) => `<label><input type="checkbox" name="${k}" style="width:auto;min-height:0" ${st.sec[k] ? 'checked' : ''}> ${l}</label>`).join('')}</form></div>
  <div class="card"><h2>Vorschau</h2><textarea id="gPrompt" rows="12" readonly>${esc(prompt)}</textarea>
  <button class="btn p" data-g="go">Kopieren und ChatGPT öffnen</button><button class="btn" data-g="copy">Nur kopieren</button>
  <p class="mut">Danach: Antwort von ChatGPT kopieren, in MoveHub unter Pläne auf „Plan importieren“ tippen und einfügen. Fehlermeldungen kannst du an ChatGPT zurückgeben.</p>
  <button class="btn" data-g="close">Zurück</button></div>`;
}
document.addEventListener('click', async e => {
  const a = e.target.closest('[data-g]')?.dataset.g; if (!a || !ctx) return;
  if (a === 'open') st.open = true; else if (a === 'close') st.open = false;
  else {
    try { await navigator.clipboard.writeText(document.getElementById('gPrompt').value); ctx.toast('Bericht kopiert. In ChatGPT einfügen.'); if (a === 'go') window.open('https://chatgpt.com', '_blank', 'noopener'); }
    catch { ctx.toast('Kopieren nicht erlaubt. Markiere den Text in der Vorschau und kopiere ihn von Hand.'); }
    return;
  }
  await ctx.render();
});
document.addEventListener('input', async e => {
  const f = e.target.closest('#gptForm'); if (!f || !ctx) return;
  const d = new FormData(f); st.kind = d.get('kind'); st.note = d.get('note') || ''; for (const [k] of SECTIONS) st.sec[k] = d.has(k);
  document.getElementById('gPrompt').value = (await build()).prompt;
});
