// Startseite „Übersicht“ (Personal Health Command Center).
import * as db from './data/db.js';
import { today, addDays } from './domain/dates.js';
import { isDue, isDone, dailyWeights } from './domain/habits.js';
import { statusCard, developmentFacts } from './domain/home.js';
import { planContext } from './training.js';
import { weightForm, milestones } from './history.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = u => /^https?:\/\/\S+$/i.test(u || '');
const I = { plans: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 10h18M8 2v4M16 2v4', apps: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', prog: 'M4 20V10M10 20V4M16 20v-8M22 20H2', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' };
const TILES = [['#/plaene', 'Trainingspläne', 'Planen und trainieren', I.plans], ['#/apps', 'Apps', 'Deine Anwendungen', I.apps], ['#/fortschritt', 'Fortschritt', 'Deine Entwicklung', I.prog], ['#/einstellungen', 'Einstellungen', 'Profil und Routinen', I.set]];
const COLOR = { Ernährung: 'nut', Gewicht: 'hea', Gesundheit: 'hea', Schlaf: 'hea', Bewegung: 'fit' };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const task = (c, title, sub, state, act, done) => `<div class="task ${done ? 'done' : ''}"><span class="dot" style="--c:var(--${c})"></span><div class="tt"><b>${done ? '✓ ' : ''}${esc(title)}</b><span>${sub}</span></div>${state ? `<span class="state">${state}</span>` : ''}${act || ''}</div>`;

export async function homeScreen() {
  const d = today(), pc = await planContext(d), hs = (await db.all('habits')).sort((a, b) => a.order - b.order), comps = (await db.all('habitCompletions')).filter(c => c.date === d);
  const allW = await db.all('weights'), wToday = allW.filter(w => w.date === d).sort((a, b) => (a.time || '') < (b.time || '') ? -1 : 1), apps = await db.all('apps'), settings = await db.get('settings', 'main') || {};
  const st = statusCard({ state: pc?.state || 'none', startDate: pc?.plan.startDate, sessions: pc?.sessions || [], pending: pc?.pending || 0, gate: pc?.gate, recent: pc?.recent, next: pc?.next });
  const rows = [];
  for (const h of hs.filter(x => isDue(x, d))) {
    const done = isDone(h, d, comps, wToday), c = COLOR[h.category] || 'mot', app = apps.find(a => a.id === h.linkedAppId), u = app && (safe(app.launchUrl) ? app.launchUrl : safe(app.fallbackUrl) ? app.fallbackUrl : '');
    if (h.kind === 'weight') rows.push(done ? task(c, 'Gewicht eingetragen', `${wToday.at(-1).weightKg.toLocaleString('de-DE')} kg`, 'Erledigt', '', true) : task(c, 'Heute ist dein Wiegetag', 'Gewicht eintragen.', 'Offen', '<button class="a" data-o="open" data-d="wDlg">Eintragen</button>'));
    else rows.push(task(c, h.name, `${esc(h.description)}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener">${esc(app.name)} öffnen</a>` : ''}`, done ? 'Erledigt' : 'Offen', `<button class="a" data-p="${done ? 'undo' : 'done'}" data-id="${esc(h.id)}" aria-label="${done ? 'Zurücknehmen' : 'Als erledigt markieren'}">${done ? '↺' : '✓'}</button>`, done));
  }
  if (pc?.state === 'active') {
    for (const s of pc.sessions) rows.push(task('fit', s.name, `${s.min} Min${s.optional ? ' · optional' : ''}`, s.log ? 'Erledigt' : 'Geplant', '<a class="a" href="#/tag">Ansehen</a>', !!s.log));
    if (!pc.sessions.length) rows.push(task('hea', 'Ruhetag', 'Heute ist bewusst frei. Erholung gehört zum Training.', '', '', false));
    const tl = pc.logs.find(l => l.refKey === 'extra:tennis' && l.date === d);
    rows.push(tl ? task('fit', 'Tennis eingetragen', 'Zählt als Aktivität.', 'Erledigt', '', true) : task('fit', 'Tennis gespielt?', 'Optional eintragen.', '', '<button class="a" data-o="open" data-d="tDlg">Eintragen</button>'));
  }
  const last = (await db.get('meta', 'lastBackupAt'))?.value || (await db.get('meta', 'createdAt'))?.value, days = Math.floor((Date.now() - new Date(last)) / 864e5);
  if (days >= (settings.backupIntervalDays ?? 14)) rows.push(task('mot', 'Datensicherung', `Die letzte ist ${days} Tage her.`, '', '<a class="a" href="#/einstellungen">Sichern</a>'));
  const wd = dailyWeights(allW), logs = await db.all('sessionLogs'), facts = developmentFacts({ weights: wd, logs, today: d, from7: addDays(d, -6), milestones: milestones(logs) });
  return `<header class="brand"><span class="logo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="13" width="4" height="7" rx="1" fill="#F6F8FA"/><rect x="10" y="9" width="4" height="11" rx="1" fill="#F6F8FA"/><rect x="16" y="4" width="4" height="16" rx="1" fill="#E9762B"/></svg></span><div><b>MoveHub</b><small>Fitness &amp; Health Hub</small></div><a class="prof" href="#/einstellungen" aria-label="Profil und Einstellungen">${svg(I.user)}</a></header>
  <p class="motto">Everything connected. One intelligent hub.</p>
  <nav class="tiles" aria-label="Bereiche">${TILES.map(([h, t, s, p]) => `<a class="tile2" href="${h}"><i>${svg(p)}</i><div><b>${t}</b><span>${s}</span></div></a>`).join('')}</nav>
  <section class="status" aria-label="Status"><div class="lbl"><span class="dot d-${st.dot}"></span>${esc(st.label)}</div><h2>${esc(st.title)}</h2><p>${esc(st.text)}</p><a class="act" href="${st.action.href}">${esc(st.action.label)}</a></section>
  <section class="card day" aria-label="Dein Tag"><h2>Dein Tag</h2>${rows.length ? rows.join('') : '<p class="mut">Heute ist nichts offen.</p>'}
  <div><button class="linkbtn" data-o="open" data-d="wDlg">Gewicht freiwillig eintragen</button><a class="linkbtn" href="#/tag">Heute im Detail</a></div></section>
  <section class="card facts" aria-label="Deine Entwicklung"><h2>Deine Entwicklung</h2>${facts.length ? facts.map(f => `<p><span>${esc(f.label)}</span><b>${esc(f.value)}</b></p>`).join('') : '<p class="mut">Sobald du Gewicht oder Einheiten einträgst, erscheint hier deine Entwicklung.</p>'}<a class="linkbtn" href="#/fortschritt">Zum Fortschritt</a></section>
  <dialog id="wDlg"><h2>Gewicht eintragen</h2>${weightForm()}<button class="btn" data-o="close">Abbrechen</button></dialog>
  <dialog id="tDlg"><h2>Tennis gespielt</h2><p class="mut">Wie anstrengend war es?</p><div class="bar">${[['light', 'Leicht'], ['medium', 'Mittel'], ['hard', 'Anstrengend']].map(([e, l]) => `<button class="btn" data-t="tennis" data-e="${e}">${l}</button>`).join('')}</div><button class="btn" data-o="close">Abbrechen</button></dialog>`;
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-o]'); if (!el) return;
  if (el.dataset.o === 'open') document.getElementById(el.dataset.d)?.showModal(); else el.closest('dialog')?.close();
});
