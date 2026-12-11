/**
 * Inline line icons.
 *
 * The panel ships as one self-contained HTML file with no icon font or sprite,
 * and the host injects no icon set, so icons have to be drawn here. They used to
 * be emoji (🤖 ⚡ 🏷 ↩ …) — which the operating system renders in its own colour,
 * with its own weight, at its own size, and which cannot take `currentColor`.
 * In a dense toolbar that reads as a chat app rather than a Git client.
 *
 * These are 16×16 stroke paths in the same visual family as the host's own
 * chrome: 1.5px strokes, round caps, no fill, `currentColor`. Size and colour
 * come from CSS (`.icon` / `.icon--sm`), so a button restyles them for free.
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
  | 'list';

export interface IconProps {
  name: IconName;
  /** Extra class for size variants; `.icon` is always applied. */
  className?: string;
  /** Accessible name. Omit inside a button that already has a text label. */
  title?: string;
}

/**
 * Path data per icon, drawn on a 16×16 grid.
 *
 * Kept as data rather than many components so the shared `svg` attributes
 * (viewBox, stroke, caps) cannot drift between them.
 */
const PATHS: Record<IconName, string> = {
  // Circular arrow, opening at the top right.
  refresh: 'M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2v3h-3',
  folder: 'M2 4.5h4l1.5 1.5h6.5v7.5H2z',
  // Two commits on a vertical line with a third branching right.
  branch: 'M5 3.5v9M5 6.5c0-1.5 1-2 3-2h3M8 12.5h3',
  remote: 'M8 2.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5A5.5 5.5 0 0 1 2.5 8 5.5 5.5 0 0 1 8 2.5zM2.5 8h11M8 2.5c1.6 1.7 2.4 3.6 2.4 5.5S9.6 11.8 8 13.5c-1.6-1.7-2.4-3.6-2.4-5.5S6.4 4.2 8 2.5z',
  // Price-tag outline with its hole.
  tag: 'M2.5 2.5h5l6 6-5 5-6-6zM5.5 5.5h.01',
  // A drawer/tray: stash shelves work aside.
  stash: 'M2 8.5h3l1 2h4l1-2h3M2 8.5 3.5 3h9L14 8.5v4.5H2z',
  // Undo arrow: the shape people read as "revert".
  revert: 'M3 8h7a3.5 3.5 0 0 1 0 7H7M6 4.5 2.5 8 6 11.5',
  // A commit pointer moving left to an earlier node.
  reset: 'M2.5 3v10M13.5 8H6M9.5 4.5 6 8l3.5 3.5',
  // A stroke through the undo arrow's meaning: discard local edits.
  discard: 'M3 7.5h7a3.5 3.5 0 0 1 0 7H7M6 4 2.5 7.5 6 11M11.5 2.5l3 3M14.5 2.5l-3 3',
  // Four-point spark: "generate", without the AI emoji's face.
  sparkle: 'M8 2.5 9.3 6.7 13.5 8l-4.2 1.3L8 13.5 6.7 9.3 2.5 8l4.2-1.3zM13 11.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z',
  check: 'M3 8.5 6.5 12 13 4.5',
  document: 'M4 2h5l3.5 3.5V14H4zM9 2v3.5h3.5',
  'arrow-up': 'M8 13V3M4.5 6.5 8 3l3.5 3.5',
  'arrow-down': 'M8 3v10M4.5 9.5 8 13l3.5-3.5',
  plus: 'M8 3.5v9M3.5 8h9',
  minus: 'M3.5 8h9',
  close: 'M4 4l8 8M12 4l-8 8',
  'chevron-right': 'M6 3.5 10.5 8 6 12.5',
  'chevron-down': 'M3.5 6 8 10.5 12.5 6',
  'chevron-left': 'M10 3.5 5.5 8l4.5 4.5',
  // Two plus signs: stage the picked rows, then the rest of the work tree.
  'stage-all': 'M3.5 4.5h4M5.5 2.5v4M2.5 10.5h9M2.5 13h6',
  // A bin with its lid: "discard everything", not the single-row undo arrow.
  trash: 'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5 5 13h6l.5-8.5M7 7v3.5M9 7v3.5',
  // Indented lines: a nested tree.
  tree: 'M2.5 3.5h6M2.5 7.5h4M2.5 11.5h6M12.5 3.5v8M11 7.5h3',
  // Three flush lines: a flat list.
  list: 'M2.5 4h11M2.5 8h11M2.5 12h11',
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
      strokeWidth="1.5"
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
 * `aria-hidden` on the icon and the label as the accessible name is the whole
 * point: the emoji used to be part of the visible string AND of the name read
 * out by a screen reader ("robot face AI generate").
 */
export function IconLabel({ name, children }: { name: IconName; children: React.ReactNode }) {
  return (
    <>
      <Icon name={name} className="icon--button" />
      <span>{children}</span>
    </>
  );
}
