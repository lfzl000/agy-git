import React from 'react';
import { useI18n } from '../i18n';

export function ColumnDivider({
  side,
  width,
  setWidth,
}: {
  side: 'left' | 'right';
  width: number;
  setWidth: (px: number) => void;
}) {
  const { t } = useI18n();
  const left = side === 'left';
  const min = left ? 136 : 242;
  const max = left ? 310 : 500;
  const update = (px: number) => setWidth(Math.round(Math.max(min, Math.min(max, px))));
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      tabIndex={0}
      className="split-handle split-handle--row"
      aria-label={left ? t.split.leftColumnLabel : t.split.rightColumnLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      title={t.split.columnTitle}
      onDoubleClick={() => setWidth(left ? 190 : 310)}
      onPointerDown={(e) => {
        if (e.button === 0) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const rect = e.currentTarget.parentElement!.getBoundingClientRect();
        update(left ? e.clientX - rect.left : rect.right - e.clientX);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        update(width + ((e.key === 'ArrowRight') === left ? 12 : -12));
      }}
    />
  );
}
