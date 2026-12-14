/**
 * Draggable divider between the list pane and the diff pane.
 *
 * Pointer events are bound to `window` for the duration of a drag rather than
 * using `setPointerCapture`: capture rewrites the target of the subsequent
 * `click`, and the handle also needs a plain click-to-focus behaviour and a
 * double-click reset. Binding globally keeps the divider tracking the pointer
 * even when it moves over the panes, which is what a real divider does.
 */
import React, { useCallback, useEffect, useRef } from 'react';
import { useI18n } from '../i18n';
import { splitFromPointer, type SplitController } from '../split';

export interface SplitHandleProps {
  /** `row`: panes side by side. `column`: panes stacked. */
  direction: 'row' | 'column';
  split: SplitController;
  /** Element whose box defines the 0–100% track. Passed as the element itself:
   *  a fresh `{ current }` object each render would invalidate `onPointerDown`
   *  on every parent update for no reason. */
  container: HTMLElement | null;
}

export function SplitHandle({ direction, split, container }: SplitHandleProps) {
  const { t } = useI18n();
  // The drag reads the container box once at pointerdown; layout does not
  // change mid-drag, and re-reading per move would force a layout each frame.
  const dragRef = useRef<{ rect: DOMRect } | null>(null);

  // Only the stable setter is read from the controller. Depending on the whole
  // `split` object would rebuild these callbacks on every pointermove — the
  // ratio is their own output, so that is a feedback loop: the listeners were
  // replaced (and torn down by the cleanup effect) mid-drag, which is why the
  // divider moved one or two pixels and then stopped.
  const applySplit = split.setSplit;

  const onPointerMove = useCallback(
    (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      event.preventDefault();
      applySplit(splitFromPointer(direction, event.clientX, event.clientY, drag.rect));
    },
    [direction, applySplit],
  );

  // Detach whatever the last drag attached. Held in a ref so the function that
  // calls it does not have to name itself (a self-referencing useCallback never
  // memoises, which restarted the teardown effect on every render).
  const detachRef = useRef<(() => void) | null>(null);

  const endDrag = useCallback(() => {
    detachRef.current?.();
    detachRef.current = null;
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      if (!container) return;
      event.preventDefault();
      dragRef.current = { rect: (event.currentTarget.parentElement ?? container).getBoundingClientRect() };

      const move = (event: PointerEvent) => onPointerMove(event);
      const stop = () => endDrag();
      detachRef.current = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', stop);
        window.removeEventListener('pointercancel', stop);
        document.body.classList.remove('splitting');
        delete document.body.dataset.splitAxis;
      };

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      // Suppresses text selection and shows a resize cursor across the panel
      // while the pointer is between the panes.
      document.body.classList.add('splitting');
      document.body.dataset.splitAxis = direction;
    },
    [container, endDrag, onPointerMove],
  );

  // A drag that outlives the component would otherwise leak window listeners.
  // `endDrag` is stable, so this only runs on unmount.
  useEffect(() => endDrag, [endDrag]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      split.setSplit(split.split - step);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      split.setSplit(split.split + step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      split.resetSplit();
    }
  };

  return (
    <div
      className={`split-handle split-handle--${direction}`}
      role="separator"
      aria-orientation={direction === 'row' ? 'vertical' : 'horizontal'}
      aria-valuenow={Math.round(split.split)}
      aria-valuemin={30}
      aria-valuemax={75}
      aria-label={direction === 'row' ? t.split.rowLabel : t.split.columnLabel}
      tabIndex={0}
      title={t.split.title}
      onPointerDown={onPointerDown}
      onDoubleClick={split.resetSplit}
      onKeyDown={onKeyDown}
    />
  );
}
