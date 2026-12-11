import React from 'react';
import type { CommitLogEntry } from '../../shared/types';
import { formatAbsoluteTime, formatRelativeTime } from '../time';

export interface HistoryTabProps {
  logs: CommitLogEntry[];
  busy: boolean;
  onInspectCommit: (entry: CommitLogEntry) => void;
}

export function HistoryTab({ logs, busy, onInspectCommit }: HistoryTabProps) {
  if (logs.length === 0) {
    return <div className="empty-state">当前仓库还没有任何提交记录。</div>;
  }

  return (
    <section className="group-card">
      <div className="group-header">
        <span className="group-title">最近提交 ({logs.length})</span>
      </div>
      <div className="file-list">
        {logs.map((entry) => (
          <div key={entry.hash} className="file-row" style={{ alignItems: 'flex-start', padding: '8px 10px' }}>
            <button
              type="button"
              className="file-path-btn"
              style={{ flexDirection: 'column', gap: 3 }}
              onClick={() => onInspectCommit(entry)}
              disabled={busy}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-info)',
                    fontWeight: 600,
                    fontSize: 11,
                  }}
                >
                  {entry.shortHash}
                </span>
                <span className="file-name" style={{ flex: 1 }}>
                  {entry.subject}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="group-meta" title={formatAbsoluteTime(entry.date)}>
                  {entry.author} · {formatRelativeTime(entry.date)}
                </span>
                {entry.sessionId && (
                  <span className="badge-session" title={`Antigravity-Session: ${entry.sessionId}`}>
                    会话 {entry.sessionId.slice(0, 8)}
                  </span>
                )}
              </div>
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
