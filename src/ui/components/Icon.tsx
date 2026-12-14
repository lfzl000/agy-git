/**
 * Inline line icons (16×16 optical grid, 1.45px uniform stroke).
 *
 * The panel ships as one self-contained HTML file with no icon font or sprite,
 * so icons live here as normalized stroke paths styled via `currentColor`.
 */
import React from 'react';

export type IconName =
  | 'refresh'
  | 'folder'
  | 'branch'
  | 'remote'
  | 'tag'
  | 'stash'
  | 'revert'
  | 'reset'
  | 'discard'
  | 'sparkle'
  | 'check'
  | 'document'
  | 'arrow-up'
  | 'pull'
  | 'arrow-down'
  | 'plus'
  | 'minus'
  | 'close'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-left'
  | 'stage-all'
  | 'trash'
  | 'tree'
  | 'list'
  | 'more'
  | 'zap';

export interface IconProps {
  name: IconName;
  /** Extra class for size variants; `.icon` is always applied. */
  className?: string;
  /** Accessible name. Omit inside a button that already has a text label. */
  title?: string;
}

/**
 * Clean 16×16 geometric paths aligned to the pixel grid (Lucide / Codicons
 * proportions). Single path string per icon keeps attributes uniform.
 */
const PATHS: Record<IconName, string> = {
  refresh: 'M13.5 8a5.5 5.5 0 1 1-1.45-3.75L13.5 5.75M13.5 2.5v3.25h-3.25',
  folder: 'M2 4.25c0-.69.56-1.25 1.25-1.25h3.1l1.4 1.5h5c.69 0 1.25.56 1.25 1.25v6c0 .69-.56 1.25-1.25 1.25h-9.5C2.56 13 2 12.44 2 11.75z',
  branch: 'M5 4.75a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5 14.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM11.5 6.25a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM5 4.75v6.5M11.5 6.25c0 2.75-2 3.75-6.5 3.75',
  remote: 'M8 2.25a5.75 5.75 0 1 0 0 11.5 5.75 5.75 0 0 0 0-11.5ZM2.5 8h11M8 2.25c1.55 1.55 2.4 3.6 2.4 5.75s-.85 4.2-2.4 5.75C6.45 12.2 5.6 10.15 5.6 8s.85-4.2 2.4-5.75Z',
  tag: 'M2.5 3.5a1 1 0 0 1 1-1h3.67a1 1 0 0 1 .71.29l5.33 5.33a1 1 0 0 1 0 1.42l-3.67 3.67a1 1 0 0 1-1.42 0L2.79 7.88a1 1 0 0 1-.29-.71ZM5.5 5.5h.01',
  stash: 'M2.25 8.5h3.25l1 1.75h3l1-1.75h3.25M2.25 8.5 3.6 3.5h8.8l1.35 5v4a1 1 0 0 1-1 1H3.25a1 1 0 0 1-1-1z',
  revert: 'M5.5 4.5 2.5 7.5l3 3M2.5 7.5h6.75a3.25 3.25 0 1 1 0 6.5H7',
  reset: 'M2.75 3.25v9.5M13.25 8H6M9 4.75 5.75 8 9 11.25',
  discard: 'M2.75 6.5h6.5a3.5 3.5 0 1 1 0 7H6.5M5.25 4 2.75 6.5 5.25 9',
  sparkle: 'M8 2.5 9.15 6.85 13.5 8 9.15 9.15 8 13.5 6.85 9.15 2.5 8 6.85 6.85z',
  check: 'M3.25 8.5 6.5 11.75 12.75 4.75',
  document: 'M4 2.25h5.25L12.5 5.5v8.25H4zM9.25 2.25V5.5h3.25',
  'arrow-up': 'M8 12.75V3.25M4.5 6.75 8 3.25l3.5 3.5',
  pull: 'M8 2.5v7.75M4.75 7 8 10.25 11.25 7M3 12.75h10',
  'arrow-down': 'M8 3.25v9.5M4.5 9.25 8 12.75l3.5-3.5',
  plus: 'M8 3.5v9M3.5 8h9',
  minus: 'M3.5 8h9',
  close: 'M4.25 4.25l7.5 7.5M11.75 4.25l-7.5 7.5',
  'chevron-right': 'M6 3.75 10.25 8 6 12.25',
  'chevron-down': 'M3.75 6 8 10.25 12.25 6',
  'chevron-left': 'M10 3.75 5.75 8 10 12.25',
  'stage-all': 'M3.5 4.5h4M5.5 2.5v4M2.5 10.5h9M2.5 13h6',
  trash: 'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8.25a.75.75 0 0 0 .75.75h4.3a.75.75 0 0 0 .75-.75l.6-8.25M6.75 7.25v3.5M9.25 7.25v3.5',
  tree: 'M3 3.5h5M3 8h3.5M6.5 8v4.5h4M6.5 8h4M3 3.5v4.5',
  list: 'M3 4.25h10M3 8h10M3 11.75h10',
  more: 'M3.75 8a.75.75 0 1 1 0-.01M8 8a.75.75 0 1 1 0-.01M12.25 8a.75.75 0 1 1 0-.01',
  zap: 'M9 2 3.75 8.75H8L7 14l5.25-6.75H8z',
};

export function Icon({ name, className, title }: IconProps) {
  return (
    <svg
      /* Inlined (not a `classes` variable) so the class-name gate can see the
         literal `icon`: a variable reference makes every `.icon` rule look
         unreferenced and the gate would demand it be deleted. */
      className={`icon${className ? ` ${className}` : ''}`}
      viewBox="0 0 16 16"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      focusable="false"
    >
      {title && <title>{title}</title>}
      <path d={PATHS[name]} />
    </svg>
  );
}

/**
 * A button's icon + label pair.
 *
 * `aria-hidden` on the icon and the label as the accessible name keeps screen
 * readers clean.
 */
export function IconLabel({ name, children }: { name: IconName; children: React.ReactNode }) {
  return (
    <>
      <Icon name={name} className="icon--button" />
      <span>{children}</span>
    </>
  );
}
