import React, { useLayoutEffect, useRef } from 'react';
import { Icon } from './Icon';

/** Native modality keeps keyboard focus inside and restores the opener. */
export function Modal({
  children,
  onClose,
  label,
  busy,
  drawer = false,
}: {
  children: React.ReactNode;
  onClose: () => void;
  label: string;
  busy?: boolean;
  drawer?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={drawer ? 'diff-overlay' : 'overlay'}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
  );
}

/** Top-layer popovers avoid clipping by the file list's scroll container. */
export function MoreActions({
  label,
  children,
  disabled,
}: {
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const id = React.useId();
  const popup = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        className="tool-btn tool-btn--sm"
        ref={opener}
        aria-label={label}
        title={label}
        disabled={disabled}
        popoverTarget={id}
      >
        <Icon name="more" />
      </button>
      <div
        id={id}
        ref={popup}
        popover="auto"
        className="action-menu"
        onToggle={(event) => {
          const menu = event.currentTarget;
          if (!menu.matches(':popover-open')) return;
          const rect = opener.current!.getBoundingClientRect();
          menu.style.left =
            Math.max(4, Math.min(innerWidth - menu.offsetWidth - 4, rect.right - menu.offsetWidth)) + 'px';
          menu.style.top =
            (rect.bottom + menu.offsetHeight < innerHeight
              ? rect.bottom
              : Math.max(4, rect.top - menu.offsetHeight)) + 'px';
          menu.querySelector<HTMLButtonElement>('button:enabled')?.focus();
        }}
        onClick={(event) => {
          if ((event.target as Element).closest('button')) popup.current?.hidePopover();
        }}
      >
        {children}
      </div>
    </>
  );
}
