import React, { useState, useRef, useEffect } from 'react';

const TYPE_ICON = { rect: '▭', circle: '○', ellipse: '⬭', line: '╱', polygon: '△', star: '★', text: 'T' };

export default function LayersPanel({
  layers, elements, activeLayerId, selectedIds,
  onSetActiveLayer, onSelectElement,
  onAddLayer, onDeleteLayer, onRenameLayer, onUpdateLayer, onReorderLayers,
  onDeleteElements, onDuplicateElements,
  onMoveElementsToLayer,
}) {
  const [expanded, setExpanded] = useState(() => {
    const m = {}; layers.forEach(l => { m[l.id] = true; }); return m;
  });
  const [editingLayerId, setEditingLayerId] = useState(null);
  const [editName, setEditName] = useState('');
  const [contextMenu, setContextMenu] = useState(null);

  // Layer drag state
  const [dragLayerId, setDragLayerId] = useState(null);
  const [dragOverLayerId, setDragOverLayerId] = useState(null);

  // Element drag state: dragging element IDs from one layer to another
  const [dragElIds, setDragElIds] = useState(null);       // ids being dragged
  const [dropTargetLayerId, setDropTargetLayerId] = useState(null); // layer row being hovered

  const editInputRef = useRef(null);

  useEffect(() => {
    setExpanded(prev => {
      const next = { ...prev };
      layers.forEach(l => { if (!(l.id in next)) next[l.id] = true; });
      return next;
    });
  }, [layers]);

  useEffect(() => {
    if (editingLayerId && editInputRef.current) { editInputRef.current.focus(); editInputRef.current.select(); }
  }, [editingLayerId]);

  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const startEdit = (layer, e) => { e.stopPropagation(); setEditingLayerId(layer.id); setEditName(layer.name); };
  const commitEdit = (id) => { if (editName.trim()) onRenameLayer(id, editName.trim()); setEditingLayerId(null); };
  const toggleExpand = (id, e) => { e.stopPropagation(); setExpanded(prev => ({ ...prev, [id]: !prev[id] })); };

  // ── Layer drag-to-reorder ──────────────────────────────────────────────────
  const handleLayerDragStart = (e, id) => {
    if (dragElIds) return; // element drag takes priority
    setDragLayerId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('type', 'layer');
  };
  const handleLayerDragOver = (e, id) => {
    e.preventDefault();
    if (dragElIds) {
      setDropTargetLayerId(id);
    } else {
      setDragOverLayerId(id);
    }
  };
  const handleLayerDrop = (e, targetId) => {
    e.preventDefault();
    // Element drop into a layer
    if (dragElIds) {
      const sourceLayerId = elements.find(el => dragElIds.includes(el.id))?.layerId;
      if (sourceLayerId !== targetId && onMoveElementsToLayer) {
        onMoveElementsToLayer(dragElIds, targetId);
      }
      setDragElIds(null);
      setDropTargetLayerId(null);
      return;
    }
    // Layer reorder drop
    if (!dragLayerId || dragLayerId === targetId) { setDragLayerId(null); setDragOverLayerId(null); return; }
    const fromIdx = layers.findIndex(l => l.id === dragLayerId);
    const toIdx   = layers.findIndex(l => l.id === targetId);
    const newLayers = [...layers];
    const [moved] = newLayers.splice(fromIdx, 1);
    newLayers.splice(toIdx, 0, moved);
    onReorderLayers(newLayers);
    setDragLayerId(null);
    setDragOverLayerId(null);
  };
  const handleLayerDragEnd = () => { setDragLayerId(null); setDragOverLayerId(null); setDropTargetLayerId(null); };

  // ── Element drag-to-layer ──────────────────────────────────────────────────
  const handleElDragStart = (e, el) => {
    e.stopPropagation();
    // If the dragged element is part of a multi-selection, drag all selected; otherwise just this one
    const ids = selectedIds.includes(el.id) && selectedIds.length > 1
      ? selectedIds
      : [el.id];
    setDragElIds(ids);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('type', 'element');
    e.dataTransfer.setData('elIds', JSON.stringify(ids));
  };
  const handleElDragEnd = () => { setDragElIds(null); setDropTargetLayerId(null); };

  const layerElements = (layerId) => elements.filter(el => el.layerId === layerId);
  const displayLayers = [...layers].reverse(); // top layer first

  return (
    <div className="flex-1 flex flex-col overflow-hidden" style={{ background: 'var(--surface)' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
        <span className="text-xs font-semibold accent-text uppercase tracking-wider">Layers</span>
        <button onClick={() => onAddLayer()}
          className="text-xs px-2 py-0.5 rounded transition-colors"
          style={{ background: 'var(--surface2)', color: 'var(--text-2)' }}
          title="Add new layer">
          + Layer
        </button>
      </div>

      {/* Layer list */}
      <div className="flex-1 overflow-y-auto">
        {displayLayers.length === 0 && (
          <p className="text-xs text-center mt-8 px-4" style={{ color: 'var(--text-2)' }}>No layers. Click "+ Layer" to add one.</p>
        )}

        {displayLayers.map(layer => {
          const isActive = layer.id === activeLayerId;
          const els = layerElements(layer.id);
          const isExpanded = expanded[layer.id];
          const isDraggingLayerOver = dragOverLayerId === layer.id && dragLayerId !== layer.id && !dragElIds;
          const isElDropTarget = dropTargetLayerId === layer.id && dragElIds !== null;

          return (
            <div key={layer.id}
              draggable={!dragElIds}
              onDragStart={e => handleLayerDragStart(e, layer.id)}
              onDragOver={e => handleLayerDragOver(e, layer.id)}
              onDrop={e => handleLayerDrop(e, layer.id)}
              onDragEnd={handleLayerDragEnd}
              style={{ opacity: dragLayerId === layer.id ? 0.5 : 1 }}
            >
              {/* Layer row */}
              <div
                onClick={() => onSetActiveLayer(layer.id)}
                onDoubleClick={e => startEdit(layer, e)}
                onContextMenu={e => { e.preventDefault(); e.stopPropagation(); setContextMenu({ type: 'layer', id: layer.id, x: e.clientX, y: e.clientY }); }}
                className="flex items-center gap-1.5 px-2 py-1.5 cursor-pointer group select-none"
                style={{
                  background: isElDropTarget
                    ? 'color-mix(in srgb, var(--a-500) 25%, transparent)'
                    : isActive ? 'var(--a-900)' : 'transparent',
                  borderLeft: isActive ? '2px solid var(--a-500)' : '2px solid transparent',
                  borderTop: isDraggingLayerOver ? '2px solid var(--a-400)' : undefined,
                  outline: isElDropTarget ? '1px dashed var(--a-400)' : 'none',
                }}
              >
                {/* Expand toggle */}
                <button onClick={e => toggleExpand(layer.id, e)} className="text-xs shrink-0" style={{ color: 'var(--text-2)', width: 12 }}>
                  {isExpanded ? '▾' : '▸'}
                </button>

                {/* Name */}
                <div className="flex-1 min-w-0">
                  {editingLayerId === layer.id ? (
                    <input ref={editInputRef} value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onBlur={() => commitEdit(layer.id)}
                      onKeyDown={e => { if (e.key === 'Enter') commitEdit(layer.id); if (e.key === 'Escape') setEditingLayerId(null); e.stopPropagation(); }}
                      onClick={e => e.stopPropagation()}
                      className="w-full rounded px-1 text-xs outline-none"
                      style={{ background: 'var(--bg)', border: '1px solid var(--a-500)', color: 'var(--text)' }}
                    />
                  ) : (
                    <span className="text-xs font-semibold truncate block" style={{ color: isActive ? 'var(--text)' : 'var(--text-2)' }}>
                      {layer.name}
                      <span className="ml-1 font-normal" style={{ color: 'var(--text-2)', opacity: 0.7 }}>({els.length})</span>
                    </span>
                  )}
                </div>

                {/* Visibility / lock */}
                <button title={layer.visible ? 'Hide layer' : 'Show layer'}
                  onClick={e => { e.stopPropagation(); onUpdateLayer(layer.id, { visible: !layer.visible }); }}
                  className="w-5 h-5 flex items-center justify-center rounded text-xs shrink-0"
                  style={{ color: 'var(--text-2)', opacity: layer.visible ? (isActive ? 1 : 0) : 1 }}>
                  <span className="group-hover:opacity-100">{layer.visible ? '👁' : '🙈'}</span>
                </button>
                <button title={layer.locked ? 'Unlock' : 'Lock layer'}
                  onClick={e => { e.stopPropagation(); onUpdateLayer(layer.id, { locked: !layer.locked }); }}
                  className="w-5 h-5 flex items-center justify-center rounded text-xs shrink-0"
                  style={{ color: layer.locked ? '#F59E0B' : 'var(--text-2)', opacity: layer.locked ? 1 : (isActive ? 1 : 0) }}>
                  <span className="group-hover:opacity-100">{layer.locked ? '🔒' : '🔓'}</span>
                </button>
              </div>

              {/* Elements within layer */}
              {isExpanded && (
                <div style={{ paddingLeft: 20 }}>
                  {els.length === 0 && (
                    <div className="px-3 py-1 text-xs italic" style={{ color: 'var(--text-2)' }}>Empty layer</div>
                  )}
                  {els.map(el => {
                    const isSel = selectedIds.includes(el.id);
                    const isDraggingThis = dragElIds?.includes(el.id);
                    return (
                      <div key={el.id}
                        draggable
                        onDragStart={e => handleElDragStart(e, el)}
                        onDragEnd={handleElDragEnd}
                        onClick={e => {
                          if (!layer.locked) onSelectElement(el.id, e.shiftKey || e.ctrlKey || e.metaKey);
                        }}
                        onContextMenu={e => { e.preventDefault(); e.stopPropagation(); setContextMenu({ type: 'element', id: el.id, x: e.clientX, y: e.clientY }); }}
                        className="flex items-center gap-1.5 px-2 py-1 cursor-grab group select-none"
                        style={{
                          background: isSel ? 'color-mix(in srgb, var(--a-500) 20%, transparent)' : 'transparent',
                          borderLeft: isSel ? '2px solid var(--a-400)' : '2px solid transparent',
                          opacity: (layer.visible === false || el.visible === false) ? 0.4 : isDraggingThis ? 0.4 : 1,
                        }}
                      >
                        <span className="text-xs shrink-0" style={{ color: 'var(--text-2)', width: 14, textAlign: 'center' }}>
                          {TYPE_ICON[el.type] ?? '◻'}
                        </span>
                        <span className="text-xs truncate flex-1" style={{ color: isSel ? 'var(--text)' : 'var(--text-2)' }}>
                          {el.name ?? el.type}
                        </span>
                        {el.locked && <span className="text-xs" style={{ color: '#F59E0B' }}>🔒</span>}
                        {el.visible === false && <span className="text-xs" style={{ color: 'var(--text-2)' }}>🙈</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Alignment tools */}
      {selectedIds.length >= 2 && (
        <div className="px-2 py-1.5 shrink-0 flex flex-wrap gap-1" style={{ borderTop: '1px solid var(--border)' }}>
          {[['left','⇤'],['right','⇥'],['top','⇡'],['bottom','⇣'],['centerH','↔'],['centerV','↕']].map(([a,icon]) => (
            <button key={a} title={`Align ${a}`} onClick={() => window._alignElements?.(selectedIds, a)}
              className="w-7 h-7 rounded text-sm flex items-center justify-center transition-colors"
              style={{ color: 'var(--text-2)', background: 'var(--surface2)' }}>
              {icon}
            </button>
          ))}
        </div>
      )}

      {/* Context menu */}
      {contextMenu && (
        <div className="fixed z-50 rounded-lg shadow-xl py-1 min-w-[150px] text-xs"
          style={{ left: contextMenu.x, top: contextMenu.y, background: 'var(--surface)', border: '1px solid var(--border)' }}
          onClick={e => e.stopPropagation()}
        >
          {contextMenu.type === 'layer' ? (
            <>
              <button onClick={() => { const l = layers.find(l => l.id === contextMenu.id); if (l) { setEditingLayerId(l.id); setEditName(l.name); } setContextMenu(null); }}
                className="w-full text-left px-3 py-1.5" style={{ color: 'var(--text)' }}
                onMouseEnter={e => e.target.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.target.style.background = 'transparent'}>
                ✏️ Rename layer
              </button>
              <button onClick={() => { onAddLayer(); setContextMenu(null); }}
                className="w-full text-left px-3 py-1.5" style={{ color: 'var(--text)' }}
                onMouseEnter={e => e.target.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.target.style.background = 'transparent'}>
                + Add layer
              </button>
              <div style={{ borderTop: '1px solid var(--border)', margin: '2px 0' }} />
              <button onClick={() => { if (layers.length > 1) onDeleteLayer(contextMenu.id); setContextMenu(null); }}
                disabled={layers.length <= 1}
                className="w-full text-left px-3 py-1.5" style={{ color: layers.length > 1 ? '#F87171' : 'var(--text-2)' }}
                onMouseEnter={e => e.target.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.target.style.background = 'transparent'}>
                🗑 Delete layer {layers.length <= 1 ? '(need 1+)' : ''}
              </button>
            </>
          ) : (
            <>
              <button onClick={() => { onDuplicateElements([contextMenu.id]); setContextMenu(null); }}
                className="w-full text-left px-3 py-1.5" style={{ color: 'var(--text)' }}
                onMouseEnter={e => e.target.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.target.style.background = 'transparent'}>
                ⧉ Duplicate
              </button>
              <div style={{ borderTop: '1px solid var(--border)', margin: '2px 0' }} />
              <button onClick={() => { onDeleteElements([contextMenu.id]); setContextMenu(null); }}
                className="w-full text-left px-3 py-1.5" style={{ color: '#F87171' }}
                onMouseEnter={e => e.target.style.background = 'var(--surface2)'}
                onMouseLeave={e => e.target.style.background = 'transparent'}>
                🗑 Delete
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
