/**
 * Dates of visits, always shown in Morocco's time zone (Africa/Casablanca), whatever the
 * phone's own setting. Calendar days are handled as "YYYY-MM-DD" keys: plain text, no time zone.
 */
const ZONE = 'Africa/Casablanca';

function parts(date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  try {
    return Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, ...options }).formatToParts(date).map((part) => [part.type, part.value])
    );
  } catch {
    // Very old Intl without time zones: fall back to the phone's time.
    return Object.fromEntries(new Intl.DateTimeFormat('en-GB', options).formatToParts(date).map((part) => [part.type, part.value]));
  }
}

/** "2026-12-19" for the Casablanca day of an instant. */
function dayKeyOf(input: string | Date): string {
  const p = parts(new Date(input), { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${p.year}-${p.month}-${p.day}`;
}

function todayKey(): string {
  return dayKeyOf(new Date());
}

/** Day keys are calendar dates: compute on them at noon UTC, so no DST edge can shift the day. */
function keyToUtcNoon(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function addDays(key: string, days: number): string {
  const date = keyToUtcNoon(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
function isoWeekday(key: string): number {
  const day = keyToUtcNoon(key).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Monday of the week containing the day. */
function startOfWeek(key: string): string {
  return addDays(key, 1 - isoWeekday(key));
}

function startOfMonth(key: string): string {
  return `${key.slice(0, 7)}-01`;
}

function addMonths(key: string, months: number): string {
  const date = keyToUtcNoon(startOfMonth(key));
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

const fr = (key: string, options: Intl.DateTimeFormatOptions) =>
  keyToUtcNoon(key).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...options });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Lun" */
function weekdayShort(key: string): string {
  return capitalize(fr(key, { weekday: 'short' }).replace('.', ''));
}

/** "Décembre 2026" */
function monthLabel(key: string): string {
  return capitalize(fr(key, { month: 'long', year: 'numeric' }));
}

/** "Samedi 19 décembre" (+ year when not this year). */
function dayLabel(key: string): string {
  const sameYear = key.slice(0, 4) === todayKey().slice(0, 4);
  return capitalize(fr(key, { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) }));
}

/** "15 h 30", in Casablanca time. */
function timeLabel(input: string | Date): string {
  const p = parts(new Date(input), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${p.hour} h ${p.minute}`;
}

/** "Samedi 19 décembre à 15 h 30" */
function dateTimeLabel(input: string): string {
  return `${dayLabel(dayKeyOf(input))} à ${timeLabel(input)}`;
}

/** Instant of a Casablanca local date and time ("2026-12-19", "15:30"). Morocco is UTC+1, UTC+0 in Ramadan. */
function casablancaInstant(key: string, hhmm: string): Date {
  const [hour, minute] = hhmm.split(':').map(Number);
  const [year, month, day] = key.split('-').map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  // Find the offset the zone had at that moment and correct for it (twice covers DST changes).
  let instant = guess;
  for (let i = 0; i < 2; i++) {
    const p = parts(new Date(instant), { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const shown = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
    instant += guess - shown;
  }
  return new Date(instant);
}

/** "Dans 2 h 35 min", "Dans 3 jours", "Maintenant". */
function countdownLabel(target: string, now = Date.now()): string {
  const minutes = Math.round((new Date(target).getTime() - now) / 60000);
  if (minutes <= 0) return 'Maintenant';
  if (minutes < 60) return `Dans ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Dans ${hours} h ${String(minutes % 60).padStart(2, '0')} min`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'Demain' : `Dans ${days} jours`;
}

function durationLabel(startsAt: string, endsAt: string): string {
  const minutes = Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60000);
  return minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`;
}

export {
  addDays,
  addMonths,
  casablancaInstant,
  countdownLabel,
  dateTimeLabel,
  dayKeyOf,
  dayLabel,
  durationLabel,
  isoWeekday,
  monthLabel,
  startOfMonth,
  startOfWeek,
  timeLabel,
  todayKey,
  weekdayShort,
};
