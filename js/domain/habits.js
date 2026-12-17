// Dauerhafte Gewohnheiten: unabhängig vom Trainingsplan.
import { weekday, diffDays, addDays } from './dates.js';
export const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const CATEGORIES = ['Ernährung', 'Gewicht', 'Gesundheit', 'Bewegung', 'Schlaf', 'Sonstiges'];
const sch = (type, weekdays = []) => ({ type, weekdays, everyDays: 1, startDate: null });
export const defaultHabits = () => [
  { id: 'nutrition', name: 'Ernährung dokumentieren', description: 'Tägliche Ernährungserfassung, z. B. in FDDB.', category: 'Ernährung', kind: 'check', schedule: sch('daily'), active: true, reminder: null, linkedAppId: 'fddb', builtIn: true, order: 0 },
  { id: 'weight', name: 'Gewicht erfassen', description: 'Wiege dich an den Tagen, die du selbst festlegst.', category: 'Gewicht', kind: 'weight', schedule: sch('weekdays'), active: true, reminder: null, linkedAppId: null, builtIn: true, order: 1 },
];
export const TEMPLATES = [
  ['Trinkmenge erfassen', 'Gesundheit', 'Tägliche Trinkmenge festhalten.', 'daily'], ['Schlafdauer dokumentieren', 'Schlaf', 'Schlafdauer festhalten.', 'daily'],
  ['Regeneration bewerten', 'Gesundheit', 'Wie erholt fühlst du dich?', 'daily'], ['Spaziergang absolvieren', 'Bewegung', 'Ein Spaziergang an den gewählten Tagen.', 'weekdays'],
  ['Bewegungsziel erreichen', 'Bewegung', 'Tägliches Bewegungsziel erreicht.', 'daily'],
];
// kind 'check' wird per Hand abgehakt, kind 'weight' gilt als erledigt, sobald an dem Tag ein Gewicht eingetragen ist.
export function isDue(h, date) {
  if (!h.active) return false; const s = h.schedule || {};
  if (s.type === 'daily') return true;
  if (s.type === 'weekdays') return (s.weekdays || []).includes(weekday(date));
  if (s.type === 'interval') { const k = diffDays(s.startDate || date, date); return k >= 0 && k % Math.max(1, s.everyDays || 1) === 0; }
  return false; // 'optional': jederzeit möglich, nie fällig
}
export const isDone = (h, date, comps, weights) => h.kind === 'weight' ? weights.some(w => w.date === date) : comps.some(c => c.habitId === h.id && c.date === date);
export function scheduleText(h) {
  const s = h.schedule || {};
  return s.type === 'daily' ? 'täglich' : s.type === 'weekdays' ? ((s.weekdays || []).length ? (s.weekdays || []).slice().sort().map(d => WD[d - 1]).join(', ') : 'keine Tage gewählt') : s.type === 'interval' ? `alle ${s.everyDays || 1} Tage` : 'freiwillig, jederzeit';
}
export function adherence(h, comps, weights, from, to) {
  let due = 0, done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (isDue(h, d)) { due++; if (isDone(h, d, comps.filter(c => c.date === d), weights.filter(w => w.date === d))) done++; }
  return { due, done };
}
// Gewicht: alle Einträge bleiben erhalten; für Auswertungen zählt je Tag der letzte Eintrag.
export const dailyWeights = ws => { const m = new Map(); [...ws].sort((a, b) => (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1).forEach(w => m.set(w.date, w)); return [...m.values()]; };
