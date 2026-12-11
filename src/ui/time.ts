/**
 * Locale-aware rendering of the ISO-8601 timestamps Git hands us.
 *
 * `git log --date=relative` and `git stash list --date=relative` are localized
 * by Git itself, and the runner pins `LC_ALL=C`, so the panel used to show
 * literal English ("2 hours ago") in a Chinese UI. Git now emits `%cI` and this
 * module formats it.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

function parse(iso: string | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Short relative form ("3 分钟前" / "3 min ago"). Falls back to the absolute
 * date when the timestamp is missing or unparseable, so a row never renders an
 * empty cell.
 */
export function formatRelativeTime(iso: string | undefined, now: number = Date.now()): string {
  const date = parse(iso);
  if (!date) return '';
  const delta = now - date.getTime();
  if (delta < 0) return date.toLocaleString();

  if (delta < MINUTE) return '刚刚';
  if (delta < HOUR) return `${Math.floor(delta / MINUTE)} 分钟前`;
  if (delta < DAY) return `${Math.floor(delta / HOUR)} 小时前`;
  if (delta < WEEK) return `${Math.floor(delta / DAY)} 天前`;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

/** Full local timestamp for the hover title of a relative cell. */
export function formatAbsoluteTime(iso: string | undefined): string {
  const date = parse(iso);
  if (!date) return '';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
