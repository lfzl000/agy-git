/**
 * Locale-aware rendering of the ISO-8601 timestamps Git hands us.
 *
 * `git log --date=relative` and `git stash list --date=relative` are localized
 * by Git itself, and the runner pins `LC_ALL=C`, so the panel used to show
 * literal English ("2 hours ago") in a Chinese UI. Git now emits `%cI` and this
 * module formats it.
 */

import type { UiLocale } from '../shared/types';
import { getMessages } from './i18n';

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
 * Short relative form ("3 分钟前" / "3m ago"). Falls back to the absolute
 * date when the timestamp is missing or unparseable, so a row never renders an
 * empty cell.
 */
export function formatRelativeTime(
  iso: string | undefined,
  now: number = Date.now(),
  locale: UiLocale = 'zh',
): string {
  const date = parse(iso);
  if (!date) return '';
  const t = getMessages(locale).time;
  const delta = now - date.getTime();
  if (delta < 0) return date.toLocaleString(t.intlLocale);

  if (delta < MINUTE) return t.justNow;
  if (delta < HOUR) return t.minutesAgo(Math.floor(delta / MINUTE));
  if (delta < DAY) return t.hoursAgo(Math.floor(delta / HOUR));
  if (delta < WEEK) return t.daysAgo(Math.floor(delta / DAY));
  return new Intl.DateTimeFormat(t.intlLocale, { dateStyle: 'medium' }).format(date);
}

/** Full local timestamp for the hover title of a relative cell. */
export function formatAbsoluteTime(iso: string | undefined, locale: UiLocale = 'zh'): string {
  const date = parse(iso);
  if (!date) return '';
  const t = getMessages(locale).time;
  return new Intl.DateTimeFormat(t.intlLocale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
