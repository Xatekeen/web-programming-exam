import React from 'react';

const tools = [
  { id: 'select',   icon: '↖', label: 'Select',    key: 'V' },
  { id: 'rect',     icon: '▭', label: 'Rectangle', key: 'R' },
  { id: 'circle',   icon: '○', label: 'Circle',    key: 'C' },
  { id: 'ellipse',  icon: '⬭', label: 'Ellipse',   key: 'E' },
  { id: 'line',     icon: '╱', label: 'Line',      key: 'L' },
  { id: 'triangle', icon: '△', label: 'Triangle',  key: 'T' },
  { id: 'star',     icon: '★', label: 'Star',      key: 'S' },
  { id: 'text',     icon: 'T', label: 'Text',      key: 'X' },
  { id: 'path',     icon: '✏', label: 'Path',      key: 'P' },
];

const ALIGN_ACTIONS = [
  { id: 'left',    icon: '⇤', label: 'Align Left' },
  { id: 'right',   icon: '⇥', label: 'Align Right' },
  { id: 'top',     icon: '⇡', label: 'Align Top' },
  { id: 'bottom',  icon: '⇣', label: 'Align Bottom' },
  { id: 'centerH', icon: '↔', label: 'Center H' },
  { id: 'centerV', icon: '↕', label: 'Center V' },
];

const DISTRIBUTE_ACTIONS = [
  { id: 'h', icon: '⇹', label: 'Distribute H' },
  { id: 'v', icon: '⇳', label: 'Distribute V' },
];

export default function Toolbar({
  activeTool, onToolChange,
  selectedCount = 0, onAlign, onDistribute,
  components = [], onAddComponent, onSaveComponent,
}) {
  return (
    <div className="flex flex-col items-center gap-1 p-2 w-14 select-none shrink-0 overflow-y-auto"
      style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}>
      <div className="text-[10px] font-bold mb-1 tracking-widest accent-text">V</div>

      {/* Tool buttons */}
      {tools.map(t => (
        <button key={t.id} title={`${t.label} (${t.key})`}
          onClick={() => onToolChange(t.id)}
          className="w-10 h-10 rounded-lg text-base flex flex-col items-center justify-center transition-all relative"
          style={{
            background: activeTool === t.id ? 'var(--a-500)' : 'transparent',
            color: activeTool === t.id ? '#fff' : 'var(--text-2)',
            boxShadow: activeTool === t.id ? '0 2px 8px rgba(0,0,0,0.3)' : 'none',
          }}
          onMouseEnter={e => { if (activeTool !== t.id) e.currentTarget.style.background = 'var(--surface2)'; }}
          onMouseLeave={e => { if (activeTool !== t.id) e.currentTarget.style.background = 'transparent'; }}
        >
          <span>{t.icon}</span>
          <span className="text-[8px] opacity-60 leading-none mt-0.5">{t.key}</span>
        </button>
      ))}

      {/* Alignment — shown when 2+ selected */}
      {selectedCount >= 2 && onAlign && (
        <>
          <div className="w-8 my-1" style={{ borderTop: '1px solid var(--border)' }} />
          <div className="text-[8px] uppercase tracking-wider text-center" style={{ color: 'var(--text-2)' }}>Align</div>
          {ALIGN_ACTIONS.map(a => (
            <button key={a.id} title={a.label} onClick={() => onAlign(a.id)}
              className="w-10 h-10 rounded-lg text-base flex items-center justify-center transition-colors"
              style={{ color: 'var(--text-2)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              {a.icon}
            </button>
          ))}
          {selectedCount >= 3 && onDistribute && (
            <>
              <div className="text-[8px] uppercase tracking-wider text-center mt-1" style={{ color: 'var(--text-2)' }}>Dist.</div>
              {DISTRIBUTE_ACTIONS.map(a => (
                <button key={a.id} title={a.label} onClick={() => onDistribute(a.id)}
                  className="w-10 h-10 rounded-lg text-base flex items-center justify-center transition-colors"
                  style={{ color: 'var(--text-2)' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  {a.icon}
                </button>
              ))}
            </>
          )}
        </>
      )}

      {/* Save as Component — shown when 1+ selected */}
      {selectedCount >= 1 && onSaveComponent && (
        <>
          <div className="w-8 my-1" style={{ borderTop: '1px solid var(--border)' }} />
          <button title="Save as Component" onClick={onSaveComponent}
            className="w-10 h-10 rounded-lg text-xs flex flex-col items-center justify-center transition-colors gap-0.5"
            style={{ color: 'var(--a-400)' }}
            onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
            <span>⊞</span>
            <span className="text-[8px] leading-none">Comp.</span>
          </button>
        </>
      )}

      {/* Components section */}
      {components.length > 0 && (
        <>
          <div className="w-8 my-1" style={{ borderTop: '1px solid var(--border)' }} />
          <div className="text-[8px] uppercase tracking-wider text-center" style={{ color: 'var(--text-2)' }}>
            Comps ({components.length})
          </div>
          {components.map(c => (
            <button key={c.id} title={`Add "${c.name}" to canvas`}
              onClick={() => onAddComponent?.(c)}
              className="w-10 h-10 rounded-lg text-[9px] flex flex-col items-center justify-center transition-colors text-center leading-tight"
              style={{ color: 'var(--text-2)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--surface2)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
              <span className="text-base">⊡</span>
              <span className="truncate w-9 text-center">{c.name.slice(0, 4)}</span>
            </button>
          ))}
        </>
      )}
    </div>
  );
}
