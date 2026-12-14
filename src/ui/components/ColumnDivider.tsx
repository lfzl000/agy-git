import React from 'react';

export function ColumnDivider({
  side,
  width,
  setWidth,
}: {
  side: 'left' | 'right';
  width: number;
  setWidth: (px: number) => void;
}) {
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
      aria-label={left ? '调整分支栏宽度' : '调整详情栏宽度'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={width}
      title="拖动调整宽度，双击复位"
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
