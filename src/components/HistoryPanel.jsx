import React, { useState, useEffect, useRef } from 'react';

export default function HistoryPanel({
  onUndo, onRedo, canUndo, canRedo,
  stepIndex, totalSteps,
  versions, currentTimestamp, onRollback,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const fmt = (ts) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  return (
    <div className="flex items-center gap-2" ref={ref}>
      <button onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)"
        className="flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        style={{ color: 'var(--text-2)' }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
        ↩ Undo
      </button>

      {/* Version counter — clickable to open panel */}
      <button
        onClick={() => setOpen(v => !v)}
        className="text-xs tabular-nums select-none px-2 py-1 rounded transition-colors min-w-[60px] text-center"
        style={{
          color: open ? 'var(--a-400)' : 'var(--text-2)',
          background: open ? 'var(--surface2)' : 'transparent',
          border: open ? '1px solid var(--border)' : '1px solid transparent',
        }}
        title="Version history">
        {totalSteps > 1 ? `v${stepIndex + 1} / ${totalSteps}` : '—'}
      </button>

      <button onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)"
        className="flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        style={{ color: 'var(--text-2)' }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
        Redo ↪
      </button>

      {/* Version panel popover */}
      {open && versions?.length > 0 && (
        <div className="absolute top-10 left-1/2 -translate-x-1/2 z-50 rounded-xl shadow-2xl overflow-hidden w-64"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
          onClick={e => e.stopPropagation()}
        >
          <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider accent-text"
            style={{ borderBottom: '1px solid var(--border)' }}>
            Version History
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: 260 }}>
            {[...versions].reverse().map((v, ri) => {
              const isCurrent = v.timestamp === currentTimestamp;
              const idx = versions.length - 1 - ri;
              return (
                <div key={v.timestamp}
                  onClick={() => { if (!isCurrent) { onRollback(v); setOpen(false); } }}
                  className="flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors"
                  style={{
                    background: isCurrent ? 'var(--a-900)' : 'transparent',
                    borderLeft: isCurrent ? '2px solid var(--a-500)' : '2px solid transparent',
                    cursor: isCurrent ? 'default' : 'pointer',
                  }}
                  onMouseEnter={e => { if (!isCurrent) e.currentTarget.style.background = 'var(--surface2)'; }}
                  onMouseLeave={e => { if (!isCurrent) e.currentTarget.style.background = 'transparent'; }}
                >
                  <span className="text-[10px] font-mono shrink-0" style={{ color: isCurrent ? 'var(--a-400)' : 'var(--text-2)' }}>
                    v{idx + 1}
                  </span>
                  <span className="text-xs flex-1 truncate" style={{ color: isCurrent ? 'var(--text)' : 'var(--text-2)' }}>
                    {v.label}
                    {isCurrent && <span className="ml-1 text-[10px]" style={{ color: 'var(--a-400)' }}>← current</span>}
                  </span>
                  <span className="text-[10px] shrink-0 font-mono" style={{ color: 'var(--text-2)' }}>
                    {fmt(v.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="px-3 py-1.5 text-[10px]" style={{ color: 'var(--text-2)', borderTop: '1px solid var(--border)' }}>
            Click a version to roll back
          </div>
        </div>
      )}
    </div>
  );
}
