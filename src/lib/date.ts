import type { DayAvailability, Energy } from '../types';

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

export function diffDays(from: string, to: string): number {
  const a = parseDate(from).getTime();
  const b = parseDate(to).getTime();
  return Math.round((b - a) / 86400000);
}

/** Monday-based start of week. */
export function startOfWeek(dateStr: string): string {
  const d = parseDate(dateStr);
  const day = d.getDay();
  const shift = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + shift);
  return toDateStr(d);
}

/** Monday-based week index difference, used for weekly analytics. */
export function startOfMonth(dateStr: string): string {
  const d = parseDate(dateStr);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(total: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(total)));
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`;
}

export function formatTime12(time: string): string {
  const mins = timeToMinutes(time);
  let h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${pad2(m)} ${suffix}`;
}

export function formatDateLong(dateStr: string): string {
  const d = parseDate(dateStr);
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateShort(dateStr: string): string {
  const d = parseDate(dateStr);
  return `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

export function formatDateMedium(dateStr: string): string {
  const d = parseDate(dateStr);
  return `${DAY_SHORT[d.getDay()]}, ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`;
}

export function formatMonthYear(dateStr: string): string {
  const d = parseDate(dateStr);
  return `${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function relativeDueLabel(dateStr: string): string {
  const n = diffDays(todayStr(), dateStr);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  if (n < 0) return `${Math.abs(n)} day${Math.abs(n) === 1 ? '' : 's'} overdue`;
  return `In ${n} day${n === 1 ? '' : 's'}`;
}

export function sessionDateTime(dateStr: string, time: string): Date {
  const d = parseDate(dateStr);
  const mins = timeToMinutes(time);
  d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  return d;
}

export function nowMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function roundUpToStep(mins: number, step = 5): number {
  return Math.ceil(mins / step) * step;
}

export function overlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export function greeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function durationLabel(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function hoursLabel(minutes: number): string {
  const h = minutes / 60;
  if (h === 0) return '0h';
  if (h < 10) return `${h.toFixed(1).replace(/\.0$/, '')}h`;
  return `${Math.round(h)}h`;
}

export function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function defaultAvailability(start = '16:00', hours = 2): DayAvailability[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    enabled: day !== 0,
    start: day === 0 || day === 6 ? '10:00' : start,
    hours: day === 0 ? 0 : day === 6 ? 3 : hours,
  }));
}

export function energyMeta(energy: Energy): { label: string; hint: string; emoji: string } {
  return {
    Low: {
      label: 'Low energy',
      hint: 'Lighter tasks: revision, easy practice and quiz drills. Hard topics wait.',
      emoji: '🌙',
    },
    Medium: {
      label: 'Steady energy',
      hint: 'A balanced plan with steady progress across subjects.',
      emoji: '⚡',
    },
    High: {
      label: 'High energy',
      hint: 'Hard topics go first while your focus is at its best.',
      emoji: '🔥',
    },
  }[energy];
}
