// Startseite: reine Entscheidungslogik für die Statuskarte und die Entwicklung.
import { fmt } from './dates.js';
const kg = n => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });
const EF = { very_light: 'sehr leicht', light: 'leicht', medium: 'mittel', hard: 'anstrengend', very_hard: 'sehr anstrengend' };
// s: { state: 'none'|'upcoming'|'active'|'ended', startDate, sessions: [{name, min, optional, log}], pending, gate, recent, next: {date, name} }
export function statusCard(s) {
  const A = (label, href) => ({ label, href });
  if (s.state !== 'none' && s.recent) return { kind: 'care', label: 'Erholung', dot: 'hea', title: 'Auf deinen Körper hören', text: 'Du hast Beschwerden oder Krankheit gemeldet. MoveHub steigert vorerst nicht. Bei anhaltenden Beschwerden lass sie ärztlich abklären.', action: A('Heute im Detail', '#/tag') };
  if (s.pending > 0) return { kind: 'proposal', label: 'Plan', dot: 'mot', title: s.pending === 1 ? 'Ein Vorschlag zur Planänderung' : `${s.pending} Vorschläge zur Planänderung`, text: 'Auf Basis deiner Rückmeldungen liegt eine Anpassung bereit. Du entscheidest.', action: A('Ansehen', '#/tag') };
  if (s.gate) return { kind: 'gate', label: 'Hinweis', dot: 'hea', title: 'Hinweis vor der nächsten Phase', text: s.gate, action: A('Lesen und bestätigen', '#/tag') };
  if (s.state === 'none') return { kind: 'noplan', label: 'Training', dot: 'fit', title: 'Noch kein Trainingsplan', text: 'Importiere oder erstelle einen Plan, dann steht hier deine nächste Einheit.', action: A('Zu den Plänen', '#/plaene') };
  if (s.state === 'upcoming') return { kind: 'upcoming', label: 'Training', dot: 'fit', title: `Dein Plan startet am ${fmt(s.startDate)}`, text: 'Bis dahin gibt es noch keine geplante Einheit.', action: A('Plan ansehen', '#/plaene') };
  if (s.state === 'ended') return { kind: 'ended', label: 'Empfehlung', dot: 'iris', title: 'Dein Plan ist abgeschlossen', text: 'Lass mit ChatGPT einen Folgeplan oder eine Überprüfung vorbereiten. Der Bericht entsteht automatisch.', action: A('Mit ChatGPT planen', '#/plaene') };
  const must = s.sessions.filter(x => !x.optional), open = (must.length ? must : s.sessions).filter(x => !x.log);
  if (open.length) { const x = open[0]; return { kind: 'today', label: 'Training heute', dot: 'fit', title: x.name, text: `${x.min} Min${open.length > 1 ? ` · ${open.length - 1} weitere Einheit${open.length > 2 ? 'en' : ''} heute` : ''}`, action: A('Einheit ansehen', '#/tag') }; }
  if (s.sessions.length) { const l = s.sessions.find(x => x.log)?.log; return { kind: 'done', label: 'Training heute', dot: 'fit', title: 'Training abgeschlossen', text: l?.effort ? `Belastung: ${EF[l.effort]}. Gut gemacht, jetzt erholen.` : 'Gut gemacht, jetzt erholen.', action: A('Heute im Detail', '#/tag') }; }
  return { kind: 'rest', label: 'Erholung', dot: 'hea', title: 'Ruhetag', text: s.next ? `Erholung gehört zum Training. Nächste Einheit: ${fmt(s.next.date)}, ${s.next.name}.` : 'Erholung gehört zum Training.', action: A('Plan ansehen', '#/plaene') };
}
// Nur echte Daten. Keine Platzhalter, keine Nullwerte.
export function developmentFacts({ weights = [], logs = [], today, milestones = [], from7 }) {
  const out = [];
  if (weights.length) { const w = weights.at(-1); out.push({ label: 'Letztes Gewicht', value: `${kg(w.weightKg)} kg · ${fmt(w.date)}` }); }
  if (weights.length >= 2) { const d = Math.round((weights.at(-1).weightKg - weights[0].weightKg) * 10) / 10; out.push({ label: `Seit ${fmt(weights[0].date)}`, value: `${d > 0 ? '+' : d < 0 ? '−' : ''}${kg(Math.abs(d))} kg` }); }
  const done = logs.filter(l => l.status === 'completed' && l.refKey !== 'extra:tennis'), wk = done.filter(l => l.date >= from7);
  if (wk.length) out.push({ label: 'Letzte 7 Tage', value: `${wk.length} Einheit${wk.length > 1 ? 'en' : ''} · ${wk.reduce((s, l) => s + (l.actualDurationMin ?? l.plannedDurationMin ?? 0), 0)} Min` });
  else if (done.length) out.push({ label: 'Einheiten insgesamt', value: String(done.length) });
  if (milestones.length) out.push({ label: 'Meilenstein', value: milestones.at(-1) });
  return out;
}
