import React from 'react';

const TYPE_LABELS = {
  rect: 'Rectangle', circle: 'Circle', ellipse: 'Ellipse',
  line: 'Line', polygon: 'Polygon', star: 'Star', text: 'Text', path: 'Path',
};

const Field = ({ label, children }) => (
  <div className="flex items-center gap-2 mb-2">
    <span className="text-xs w-16 shrink-0" style={{ color: 'var(--text-2)' }}>{label}</span>
    <div className="flex-1 min-w-0">{children}</div>
  </div>
);

const NumInput = ({ value, onChange, min, max, step = 1 }) => (
  <input type="number" value={Math.round((value ?? 0) * 10) / 10}
    onChange={e => onChange(Number(e.target.value))}
    min={min} max={max} step={step}
    className="w-full rounded px-2 py-1 text-xs outline-none"
    style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }}
  />
);

const ColorRow = ({ label, value, onChange }) => (
  <Field label={label}>
    <div className="flex items-center gap-1">
      <input type="color" value={value === 'none' ? '#000000' : (value ?? '#6366f1')}
        onChange={e => onChange(e.target.value)}
        className="w-8 h-7 rounded cursor-pointer p-0.5"
        style={{ border: '1px solid var(--border)', background: 'transparent' }} />
      <span className="text-xs flex-1 truncate" style={{ color: 'var(--text-2)' }}>{value ?? 'none'}</span>
      <button onClick={() => onChange('none')}
        className="text-[10px] rounded px-1 transition-colors"
        style={{ color: 'var(--text-2)', border: '1px solid var(--border)' }}>✕</button>
    </div>
  </Field>
);

export default function Inspector({ elements, selectedIds, onUpdate, allElements }) {
  const selected = elements.filter(el => selectedIds.includes(el.id));
  const el = selected[0];

  if (!el) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
        <div className="text-3xl mb-3 opacity-30">↖</div>
        <p className="text-xs" style={{ color: 'var(--text-2)' }}>Select an element<br />to view its properties</p>
      </div>
    );
  }

  const u = (changes, label) => onUpdate(el.id, changes, label);
  const multi = selected.length > 1;

  return (
    <div className="flex-1 p-3 overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold uppercase tracking-wider accent-text">
          {multi ? `${selected.length} elements` : (TYPE_LABELS[el.type] ?? el.type)}
        </span>
        {!multi && (
          <span className="text-[10px] font-mono" style={{ color: 'var(--text-2)' }}>{el.id.slice(0, 8)}</span>
        )}
      </div>

      {!multi && (
        <>
          <Field label="Name">
            <input value={el.name ?? ''} onChange={e => u({ name: e.target.value })}
              className="w-full rounded px-2 py-1 text-xs outline-none"
              style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }} />
          </Field>

          <div className="flex items-center gap-4 mb-3">
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--text-2)' }}>
              <input type="checkbox" checked={el.visible !== false} onChange={e => u({ visible: e.target.checked })} className="accent-blue-500 w-3 h-3" />
              Visible
            </label>
            <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--text-2)' }}>
              <input type="checkbox" checked={!!el.locked} onChange={e => u({ locked: e.target.checked })} className="accent-yellow-500 w-3 h-3" />
              Locked
            </label>
          </div>

          {allElements && (
            <Field label="Z-Index">
              <span className="text-xs font-mono" style={{ color: 'var(--text-2)' }}>
                {allElements.findIndex(e => e.id === el.id) + 1} / {allElements.length}
              </span>
            </Field>
          )}

          {/* Appearance */}
          <div className="text-[10px] uppercase tracking-wider mb-2 mt-4 font-semibold" style={{ color: 'var(--text-2)' }}>Appearance</div>
          <ColorRow label="Fill" value={el.fill} onChange={v => u({ fill: v })} />
          <ColorRow label="Stroke" value={el.stroke} onChange={v => u({ stroke: v })} />
          <Field label="S.Width">
            <NumInput value={el.strokeWidth ?? 1} onChange={v => u({ strokeWidth: Math.max(0, v) })} min={0} max={50} />
          </Field>
          <Field label="Opacity">
            <div className="flex items-center gap-2">
              <input type="range" min={0} max={1} step={0.01} value={el.opacity ?? 1}
                onChange={e => u({ opacity: Number(e.target.value) })}
                className="flex-1 accent-blue-500" />
              <span className="text-xs w-7 text-right" style={{ color: 'var(--text-2)' }}>{Math.round((el.opacity ?? 1) * 100)}%</span>
            </div>
          </Field>

          {/* Geometry */}
          {el.type !== 'path' && (
            <div className="text-[10px] uppercase tracking-wider mb-2 mt-4 font-semibold" style={{ color: 'var(--text-2)' }}>Geometry</div>
          )}

          {el.type === 'rect' && (
            <>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <Field label="X"><NumInput value={el.x} onChange={v => u({ x: v })} /></Field>
                <Field label="Y"><NumInput value={el.y} onChange={v => u({ y: v })} /></Field>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-2">
                <Field label="W"><NumInput value={el.width} onChange={v => u({ width: Math.max(1, v) })} min={1} /></Field>
                <Field label="H"><NumInput value={el.height} onChange={v => u({ height: Math.max(1, v) })} min={1} /></Field>
              </div>
              <Field label="Radius"><NumInput value={el.rx ?? 0} onChange={v => u({ rx: Math.max(0, v) })} min={0} /></Field>
            </>
          )}
          {el.type === 'circle' && (
            <>
              <Field label="CX"><NumInput value={el.cx} onChange={v => u({ cx: v })} /></Field>
              <Field label="CY"><NumInput value={el.cy} onChange={v => u({ cy: v })} /></Field>
              <Field label="Radius"><NumInput value={el.r} onChange={v => u({ r: Math.max(1, v) })} min={1} /></Field>
            </>
          )}
          {el.type === 'ellipse' && (
            <>
              <Field label="CX"><NumInput value={el.cx} onChange={v => u({ cx: v })} /></Field>
              <Field label="CY"><NumInput value={el.cy} onChange={v => u({ cy: v })} /></Field>
              <Field label="RX"><NumInput value={el.rx} onChange={v => u({ rx: Math.max(1, v) })} min={1} /></Field>
              <Field label="RY"><NumInput value={el.ry} onChange={v => u({ ry: Math.max(1, v) })} min={1} /></Field>
            </>
          )}
          {el.type === 'line' && (
            <>
              <Field label="X1"><NumInput value={el.x1} onChange={v => u({ x1: v })} /></Field>
              <Field label="Y1"><NumInput value={el.y1} onChange={v => u({ y1: v })} /></Field>
              <Field label="X2"><NumInput value={el.x2} onChange={v => u({ x2: v })} /></Field>
              <Field label="Y2"><NumInput value={el.y2} onChange={v => u({ y2: v })} /></Field>
            </>
          )}
          {el.type === 'text' && (
            <>
              <div className="text-[10px] uppercase tracking-wider mb-2 mt-4 font-semibold" style={{ color: 'var(--text-2)' }}>Text</div>
              <Field label="Content">
                <input value={el.text ?? ''} onChange={e => u({ text: e.target.value })}
                  className="w-full rounded px-2 py-1 text-xs outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }} />
              </Field>
              <Field label="X"><NumInput value={el.x} onChange={v => u({ x: v })} /></Field>
              <Field label="Y"><NumInput value={el.y} onChange={v => u({ y: v })} /></Field>
              <Field label="Size"><NumInput value={el.fontSize ?? 20} onChange={v => u({ fontSize: Math.max(4, v) })} min={4} /></Field>
              <Field label="Weight">
                <select value={el.fontWeight ?? 'normal'} onChange={e => u({ fontWeight: e.target.value })}
                  className="w-full rounded px-2 py-1 text-xs outline-none"
                  style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                  <option value="normal">Normal</option>
                  <option value="bold">Bold</option>
                </select>
              </Field>
            </>
          )}
          {el.type === 'path' && (
            <>
              <div className="text-[10px] uppercase tracking-wider mb-2 mt-4 font-semibold" style={{ color: 'var(--text-2)' }}>Path</div>
              <Field label="Points">
                <span className="text-xs font-mono" style={{ color: 'var(--text-2)' }}>
                  {el.points?.length ?? 0} / 50
                </span>
              </Field>
              <Field label="Closed">
                <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: 'var(--text-2)' }}>
                  <input type="checkbox" checked={!!el.closed} onChange={e => u({ closed: e.target.checked })} className="accent-blue-500 w-3 h-3" />
                  Close path
                </label>
              </Field>
              <p className="text-[10px] mt-2 rounded px-2 py-1.5 leading-relaxed" style={{ color: 'var(--text-2)', background: 'var(--surface2)' }}>
                Select the path, then drag its points on the canvas. Right-click a point to delete it.
              </p>
            </>
          )}
        </>
      )}

      {/* Multi-select batch edit */}
      {multi && (
        <>
          <div className="text-[10px] uppercase tracking-wider mb-2 font-semibold" style={{ color: 'var(--text-2)' }}>Batch Edit</div>
          <Field label="Fill">
            <input type="color" defaultValue="#6366f1"
              onChange={e => selected.forEach(s => onUpdate(s.id, { fill: e.target.value }))}
              className="w-8 h-7 rounded cursor-pointer p-0.5"
              style={{ border: '1px solid var(--border)', background: 'transparent' }} />
          </Field>
          <Field label="Stroke">
            <input type="color" defaultValue="#1F2937"
              onChange={e => selected.forEach(s => onUpdate(s.id, { stroke: e.target.value }))}
              className="w-8 h-7 rounded cursor-pointer p-0.5"
              style={{ border: '1px solid var(--border)', background: 'transparent' }} />
          </Field>
          <Field label="Opacity">
            <input type="range" min={0} max={1} step={0.01} defaultValue={1}
              onChange={e => selected.forEach(s => onUpdate(s.id, { opacity: Number(e.target.value) }))}
              className="w-full accent-blue-500" />
          </Field>
        </>
      )}
    </div>
  );
}
