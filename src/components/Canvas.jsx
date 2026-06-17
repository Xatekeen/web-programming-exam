import React, { useRef, useState, useCallback, useEffect } from 'react';
import { createShape, snapToGrid, starPoints, getBBox, buildPathD, genId } from '../utils/svgUtils';
import { toast } from './Toast';

const CANVAS_W = 800;
const CANVAS_H = 600;
const GRID = 10;
const HANDLE_SIZE = 8;
const PT_RADIUS = 5;       // path point handle radius
const MAX_PATH_POINTS = 50;
const CLOSE_DIST = 12;     // px distance to snap-close a path
const SEL_COLOR_SOLID = '#3B82F6';

const HANDLES = [
  { id: 'nw', cx: 0,   cy: 0,   cursor: 'nw-resize' },
  { id: 'n',  cx: 0.5, cy: 0,   cursor: 'n-resize'  },
  { id: 'ne', cx: 1,   cy: 0,   cursor: 'ne-resize' },
  { id: 'e',  cx: 1,   cy: 0.5, cursor: 'e-resize'  },
  { id: 'se', cx: 1,   cy: 1,   cursor: 'se-resize' },
  { id: 's',  cx: 0.5, cy: 1,   cursor: 's-resize'  },
  { id: 'sw', cx: 0,   cy: 1,   cursor: 'sw-resize' },
  { id: 'w',  cx: 0,   cy: 0.5, cursor: 'w-resize'  },
];

function applyResize(el, handle, dx, dy) {
  const bb = getBBox(el);
  let { x, y, width: w, height: h } = bb;
  const id = handle.id;
  if (id.includes('w')) { x += dx; w -= dx; }
  if (id.includes('e')) { w += dx; }
  if (id.includes('n')) { y += dy; h -= dy; }
  if (id.includes('s')) { h += dy; }
  if (w < 4) { if (id.includes('w')) x = bb.x + bb.width - 4; w = 4; }
  if (h < 4) { if (id.includes('n')) y = bb.y + bb.height - 4; h = 4; }
  if (el.type === 'rect') return { ...el, x, y, width: w, height: h };
  if (el.type === 'circle') { const r = Math.max(2, Math.min(w, h)/2); return { ...el, cx: x+w/2, cy: y+h/2, r }; }
  if (el.type === 'ellipse') return { ...el, cx: x+w/2, cy: y+h/2, rx: Math.max(2, w/2), ry: Math.max(2, h/2) };
  if (el.type === 'line') return { ...el, x2: el.x1+w, y2: el.y1+h };
  if (el.type === 'polygon') {
    const sx = w/(bb.width||1), sy = h/(bb.height||1);
    const pts = el.points.split(' ').map(p => { const [px,py] = p.split(',').map(Number); return `${x+(px-bb.x)*sx},${y+(py-bb.y)*sy}`; }).join(' ');
    return { ...el, points: pts, _origX: x, _origY: y, _origW: w, _origH: h };
  }
  if (el.type === 'star') { const r = Math.max(2, Math.min(w, h)/2); return { ...el, cx: x+w/2, cy: y+h/2, r }; }
  if (el.type === 'text') return { ...el, x, y, fontSize: Math.max(4, h) };
  return el;
}

function renderElement(el) {
  const props = {
    key: el.id,
    style: { opacity: el.opacity ?? 1 },
    fill: el.fill ?? 'none',
    stroke: el.stroke ?? 'none',
    strokeWidth: el.strokeWidth ?? 1,
  };
  if (el.type === 'rect')    return <rect    {...props} x={el.x} y={el.y} width={el.width} height={el.height} rx={el.rx ?? 0} />;
  if (el.type === 'circle')  return <circle  {...props} cx={el.cx} cy={el.cy} r={el.r} />;
  if (el.type === 'ellipse') return <ellipse {...props} cx={el.cx} cy={el.cy} rx={el.rx} ry={el.ry} />;
  if (el.type === 'line')    return <line    {...props} x1={el.x1} y1={el.y1} x2={el.x2} y2={el.y2} fill="none" />;
  if (el.type === 'text')    return <text    {...props} x={el.x} y={el.y} fontSize={el.fontSize ?? 20} fontFamily={el.fontFamily ?? 'sans-serif'} fontWeight={el.fontWeight ?? 'normal'}>{el.text}</text>;
  if (el.type === 'polygon') return <polygon {...props} points={el.points} />;
  if (el.type === 'star')    return <polygon {...props} points={starPoints(el.cx, el.cy, el.r, el.points5 ?? 5)} />;
  if (el.type === 'path')    return <path    {...props} d={buildPathD(el.points, el.closed)} fill={el.fill ?? 'none'} />;
  return null;
}

function SelectionOverlay({ el, onHandleMouseDown }) {
  const bb = getBBox(el);
  if (!bb) return null;
  const { x, y, width: w, height: h } = bb;
  const pad = 4;
  return (
    <g pointerEvents="none">
      <rect x={x-pad} y={y-pad} width={w+pad*2} height={h+pad*2}
        fill="none" stroke={SEL_COLOR_SOLID} strokeWidth={1.5} strokeDasharray="5 3" />
      {HANDLES.map(handle => {
        const hx = x - pad + handle.cx * (w + pad*2);
        const hy = y - pad + handle.cy * (h + pad*2);
        return (
          <rect key={handle.id} x={hx-HANDLE_SIZE/2} y={hy-HANDLE_SIZE/2}
            width={HANDLE_SIZE} height={HANDLE_SIZE}
            fill="white" stroke={SEL_COLOR_SOLID} strokeWidth={1.5}
            style={{ cursor: handle.cursor, pointerEvents: 'all' }}
            onMouseDown={e => { e.stopPropagation(); onHandleMouseDown(e, handle); }}
          />
        );
      })}
    </g>
  );
}

// Point handles for a selected path element
function PathEditOverlay({ el, onPointMouseDown, onPointRightClick }) {
  if (!el.points || el.points.length === 0) return null;
  return (
    <g>
      {/* Connecting lines */}
      {el.points.length > 1 && (
        <path d={buildPathD(el.points, el.closed)}
          fill="none" stroke={SEL_COLOR_SOLID} strokeWidth={1} strokeDasharray="4 2" pointerEvents="none" />
      )}
      {/* Point handles */}
      {el.points.map((pt, i) => (
        <circle key={i} cx={pt.x} cy={pt.y} r={PT_RADIUS}
          fill={i === 0 ? SEL_COLOR_SOLID : 'white'}
          stroke={SEL_COLOR_SOLID} strokeWidth={1.5}
          style={{ cursor: 'move', pointerEvents: 'all' }}
          onMouseDown={e => { e.stopPropagation(); onPointMouseDown(e, i); }}
          onContextMenu={e => { e.preventDefault(); e.stopPropagation(); onPointRightClick(i); }}
        />
      ))}
    </g>
  );
}

export default function Canvas({
  layers, elements, activeTool, selectedIds, activeLayerId,
  onSelect, onSelectMultiple, onAddElement,
  onMoveElementsLive, onCommitMove,
  onUpdateElementLive, onCommitResize,
  onUpdateElement, onDeleteElements, onDuplicateElements,
  snapEnabled,
}) {
  const svgRef = useRef(null);
  const [drawing, setDrawing] = useState(null);     // shape drawing in progress
  const [pathDraw, setPathDraw] = useState(null);   // { points, preview } for path tool
  const [dragState, setDragState] = useState(null); // { type, lastX, lastY, handle?, snapshot }
  const [marquee, setMarquee] = useState(null);
  const [editingText, setEditingText] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const textInputRef = useRef(null);

  const getSVGPoint = useCallback((e) => {
    const svg = svgRef.current;
    const rect = svg.getBoundingClientRect();
    let x = (e.clientX - rect.left) * (CANVAS_W / rect.width);
    let y = (e.clientY - rect.top)  * (CANVAS_H / rect.height);
    if (snapEnabled) { x = snapToGrid(x, GRID); y = snapToGrid(y, GRID); }
    return { x, y };
  }, [snapEnabled]);

  const orderedElements = [...layers].flatMap(layer =>
    elements.filter(el => el.layerId === layer.id)
  );

  const isEffectivelyHidden = useCallback((el) => {
    if (el.visible === false) return true;
    return layers.find(l => l.id === el.layerId)?.visible === false;
  }, [layers]);

  const isEffectivelyLocked = useCallback((el) => {
    if (el.locked) return true;
    return layers.find(l => l.id === el.layerId)?.locked === true;
  }, [layers]);

  // ── Path distance helper ────────────────────────────────────────────────────
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ── Handle canvas background mousedown ─────────────────────────────────────
  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    const pt = getSVGPoint(e);

    if (activeTool === 'path') {
      // Right-click handled in handleContextMenu
      if (pathDraw === null) {
        setPathDraw({ points: [pt], preview: pt });
      } else {
        if (pathDraw.points.length >= MAX_PATH_POINTS) {
          toast(`Max ${MAX_PATH_POINTS} points reached`, 'warning');
          return;
        }
        // Check if clicking close to first point → close path
        if (pathDraw.points.length >= 3 && dist(pt, pathDraw.points[0]) < CLOSE_DIST) {
          finishPath(pathDraw.points, true);
          return;
        }
        // Avoid duplicate points
        const last = pathDraw.points[pathDraw.points.length - 1];
        if (dist(pt, last) < 2) return;
        setPathDraw(prev => ({ ...prev, points: [...prev.points, pt], preview: pt }));
      }
      return;
    }

    if (activeTool === 'select') {
      onSelect(null);
      setMarquee({ startX: pt.x, startY: pt.y, currentX: pt.x, currentY: pt.y });
      return;
    }
    setDrawing({ startX: pt.x, startY: pt.y, currentX: pt.x, currentY: pt.y });
  }, [activeTool, getSVGPoint, onSelect, pathDraw]);

  const finishPath = useCallback((points, closed = false) => {
    if (!points || points.length < 2) {
      toast('Path needs at least 2 points', 'warning');
      setPathDraw(null);
      return;
    }
    const el = {
      id: genId(),
      type: 'path',
      name: `Path ${Date.now() % 1000}`,
      visible: true, locked: false,
      points,
      closed,
      fill: 'none',
      stroke: '#6366f1',
      strokeWidth: 2,
      opacity: 1,
    };
    onAddElement(el);
    setPathDraw(null);
    toast('Path created', 'success');
  }, [onAddElement]);

  // ── Mouse move ──────────────────────────────────────────────────────────────
  const handleMouseMove = useCallback((e) => {
    const pt = getSVGPoint(e);

    if (pathDraw) {
      setPathDraw(prev => prev ? { ...prev, preview: pt } : null);
      return;
    }
    if (marquee) { setMarquee(m => m ? { ...m, currentX: pt.x, currentY: pt.y } : null); return; }
    if (drawing) { setDrawing(d => d ? { ...d, currentX: pt.x, currentY: pt.y } : null); return; }

    if (dragState) {
      const dx = pt.x - dragState.lastX;
      const dy = pt.y - dragState.lastY;
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) return;
      if (dragState.type === 'move') {
        onMoveElementsLive(selectedIds, dx, dy);
      } else if (dragState.type === 'resize' && selectedIds.length === 1) {
        const el = elements.find(e => e.id === selectedIds[0]);
        if (el && el.type !== 'path') onUpdateElementLive(el.id, applyResize(el, dragState.handle, dx, dy));
      } else if (dragState.type === 'pathPoint') {
        const el = elements.find(e => e.id === dragState.elementId);
        if (el) {
          const newPts = el.points.map((p, i) => i === dragState.pointIdx ? { ...p, x: p.x + dx, y: p.y + dy } : p);
          onUpdateElementLive(el.id, { points: newPts });
        }
      }
      setDragState(d => ({ ...d, lastX: pt.x, lastY: pt.y }));
    }
  }, [pathDraw, marquee, drawing, dragState, getSVGPoint, onMoveElementsLive, onUpdateElementLive, selectedIds, elements]);

  // ── Mouse up ────────────────────────────────────────────────────────────────
  const handleMouseUp = useCallback(() => {
    if (dragState) {
      if (dragState.type === 'move' && onCommitMove) onCommitMove(dragState.snapshot, 'Move');
      if (dragState.type === 'resize' && onCommitResize) onCommitResize(dragState.snapshot, 'Resize');
      if (dragState.type === 'pathPoint' && onCommitMove) onCommitMove(dragState.snapshot, 'Edit path point');
      setDragState(null);
    }
    if (marquee) {
      const { startX, startY, currentX, currentY } = marquee;
      const rx = Math.min(startX, currentX), ry = Math.min(startY, currentY);
      const rw = Math.abs(currentX - startX), rh = Math.abs(currentY - startY);
      if (rw > 4 || rh > 4) {
        const hit = elements.filter(el => {
          if (isEffectivelyHidden(el)) return false;
          if (el.layerId !== activeLayerId) return false;
          const bb = getBBox(el);
          return bb && bb.x < rx + rw && bb.x + bb.width > rx && bb.y < ry + rh && bb.y + bb.height > ry;
        });
        if (hit.length > 0) onSelectMultiple(hit.map(el => el.id));
      }
      setMarquee(null);
    }
    if (drawing) {
      const { startX, startY, currentX, currentY } = drawing;
      const w = currentX - startX, h = currentY - startY;
      if (activeTool === 'text') {
        const text = prompt('Enter text:', 'Text');
        if (text?.trim()) { onAddElement(createShape('text', startX, startY + 20, 100, 20, { text })); toast('Text added', 'success'); }
      } else if (Math.abs(w) > 3 || Math.abs(h) > 3) {
        onAddElement(createShape(activeTool, startX, startY, w || 40, h || 40));
        toast(`${activeTool.charAt(0).toUpperCase() + activeTool.slice(1)} created`, 'success');
      }
      setDrawing(null);
    }
  }, [drawing, dragState, marquee, activeTool, activeLayerId, elements, isEffectivelyHidden,
      onAddElement, onCommitMove, onCommitResize, onSelectMultiple]);

  // ── Element mousedown (select + drag) ───────────────────────────────────────
  const handleElementMouseDown = useCallback((e, el) => {
    if (activeTool === 'path') return; // ignore elements while drawing path
    if (activeTool !== 'select') return;
    e.stopPropagation();
    onSelect(el.id, e.shiftKey || e.ctrlKey || e.metaKey);
    if (isEffectivelyLocked(el)) return;
    const pt = getSVGPoint(e);
    setDragState({ type: 'move', lastX: pt.x, lastY: pt.y, snapshot: { layers, elements } });
  }, [activeTool, onSelect, getSVGPoint, isEffectivelyLocked, layers, elements]);

  // ── Path point handle mousedown ──────────────────────────────────────────────
  const handlePathPointMouseDown = useCallback((e, pointIdx) => {
    const el = elements.find(el => el.id === selectedIds[0]);
    if (!el || el.type !== 'path') return;
    const pt = getSVGPoint(e);
    setDragState({ type: 'pathPoint', elementId: el.id, pointIdx, lastX: pt.x, lastY: pt.y, snapshot: { layers, elements } });
  }, [elements, selectedIds, getSVGPoint, layers]);

  // ── Path point right-click (delete point) ────────────────────────────────────
  const handlePathPointRightClick = useCallback((pointIdx) => {
    const el = elements.find(el => el.id === selectedIds[0]);
    if (!el || el.type !== 'path') return;
    const newPts = el.points.filter((_, i) => i !== pointIdx);
    if (newPts.length < 2) {
      toast('Path needs at least 2 points', 'warning');
      return;
    }
    onUpdateElement(el.id, { points: newPts }, 'Delete path point');
    toast('Point deleted', 'info');
  }, [elements, selectedIds, onUpdateElement]);

  // ── Resize handle drag ────────────────────────────────────────────────────────
  const handleHandleMouseDown = useCallback((e, handle) => {
    e.stopPropagation();
    const pt = getSVGPoint(e);
    setDragState({ type: 'resize', lastX: pt.x, lastY: pt.y, handle, snapshot: { layers, elements } });
  }, [getSVGPoint, layers, elements]);

  // ── Text editing ──────────────────────────────────────────────────────────────
  const commitTextEdit = useCallback(() => {
    if (!editingText) return;
    onUpdateElement(editingText.id, { text: editingText.value });
    setEditingText(null);
  }, [editingText, onUpdateElement]);

  const handleElementDoubleClick = useCallback((e, el) => {
    if (el.type === 'text') { e.stopPropagation(); setEditingText({ id: el.id, value: el.text ?? '' }); }
  }, []);

  // ── Right-click ───────────────────────────────────────────────────────────────
  const handleContextMenu = useCallback((e, el) => {
    e.preventDefault();
    // Finish path on right-click while drawing
    if (activeTool === 'path' && pathDraw) {
      finishPath(pathDraw.points, false);
      return;
    }
    setContextMenu({ x: e.clientX, y: e.clientY, ids: el ? [el.id] : selectedIds });
  }, [activeTool, pathDraw, finishPath, selectedIds]);

  // Keyboard: Enter to finish path, Escape to cancel
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Enter' && pathDraw) { e.preventDefault(); finishPath(pathDraw.points, false); }
      if (e.key === 'Escape' && pathDraw) { setPathDraw(null); toast('Path cancelled', 'info'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pathDraw, finishPath]);

  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  useEffect(() => {
    if (editingText) setTimeout(() => textInputRef.current?.focus(), 0);
  }, [editingText]);

  // ── Cursor ────────────────────────────────────────────────────────────────────
  const canvasCursor = activeTool === 'path' ? 'crosshair'
    : dragState ? (dragState.type === 'resize' ? dragState.handle?.cursor : 'move')
    : marquee ? 'crosshair'
    : activeTool === 'select' ? 'default' : 'crosshair';

  // ── Shape drawing preview ─────────────────────────────────────────────────────
  const previewEl = drawing ? (() => {
    const { startX, startY, currentX, currentY } = drawing;
    return createShape(activeTool, startX, startY, currentX - startX || 10, currentY - startY || 10,
      { fill: 'rgba(59,130,246,0.13)', stroke: '#3B82F6', strokeWidth: 1 });
  })() : null;

  // Selected path element (for overlay)
  const selectedPathEl = selectedIds.length === 1 ? elements.find(e => e.id === selectedIds[0] && e.type === 'path') : null;

  return (
    <div className="flex-1 flex items-center justify-center overflow-auto"
      style={{ background: 'var(--canvas-bg)', cursor: canvasCursor }}>

      {/* Path draw hint */}
      {activeTool === 'path' && (
        <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 text-xs px-3 py-1.5 rounded-full pointer-events-none"
          style={{ background: 'var(--surface)', color: 'var(--text-2)', border: '1px solid var(--border)' }}>
          {pathDraw
            ? `${pathDraw.points.length} pts — Click to add · Right-click or Enter to finish · Esc to cancel`
            : 'Click to start a path'}
        </div>
      )}

      <div className="relative">
        <svg ref={svgRef} className="main-canvas"
          width={CANVAS_W} height={CANVAS_H} viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
          style={{ background: '#fff', display: 'block', boxShadow: '0 0 0 1px #374151, 0 10px 40px rgba(0,0,0,0.5)' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onContextMenu={e => handleContextMenu(e, null)}
        >
          {/* Grid */}
          <defs>
            <pattern id="grid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
              <path d={`M ${GRID} 0 L 0 0 0 ${GRID}`} fill="none" stroke="#e5e7eb" strokeWidth="0.4" />
            </pattern>
          </defs>
          <rect width={CANVAS_W} height={CANVAS_H} fill="url(#grid)" pointerEvents="none" />

          {elements.length === 0 && !pathDraw && (
            <text x={CANVAS_W/2} y={CANVAS_H/2} textAnchor="middle" fill="#9CA3AF" fontSize="15" fontFamily="sans-serif" pointerEvents="none">
              Select a tool and draw on the canvas
            </text>
          )}

          {/* Elements */}
          {orderedElements.filter(el => !isEffectivelyHidden(el)).map(el => (
            <g key={el.id}
              style={{ cursor: isEffectivelyLocked(el) ? 'default' : activeTool === 'select' ? 'move' : 'crosshair' }}
              onMouseDown={e => handleElementMouseDown(e, el)}
              onDoubleClick={e => handleElementDoubleClick(e, el)}
              onContextMenu={e => handleContextMenu(e, el)}
            >
              {editingText?.id === el.id ? null : renderElement(el)}
            </g>
          ))}

          {/* Selection overlays */}
          {selectedPathEl ? (
            <PathEditOverlay el={selectedPathEl}
              onPointMouseDown={handlePathPointMouseDown}
              onPointRightClick={handlePathPointRightClick}
            />
          ) : selectedIds.length === 1 && (() => {
            const el = elements.find(e => e.id === selectedIds[0]);
            return el && !isEffectivelyHidden(el) ? <SelectionOverlay el={el} onHandleMouseDown={handleHandleMouseDown} /> : null;
          })()}

          {selectedIds.length > 1 && elements.filter(el => selectedIds.includes(el.id) && !isEffectivelyHidden(el)).map(el => {
            const bb = getBBox(el);
            return <rect key={`sel-${el.id}`} x={bb.x-2} y={bb.y-2} width={bb.width+4} height={bb.height+4}
              fill="none" stroke={SEL_COLOR_SOLID} strokeWidth={1} strokeDasharray="4 2" pointerEvents="none" />;
          })}

          {/* Shape drawing preview */}
          {previewEl && activeTool !== 'text' && renderElement({ ...previewEl, id: '__preview__' })}

          {/* Path drawing preview */}
          {pathDraw && pathDraw.points.length > 0 && (() => {
            const pts = pathDraw.preview ? [...pathDraw.points, pathDraw.preview] : pathDraw.points;
            const isNearClose = pathDraw.points.length >= 3 && pathDraw.preview &&
              dist(pathDraw.preview, pathDraw.points[0]) < CLOSE_DIST;
            return (
              <g pointerEvents="none">
                <path d={buildPathD(pts, false)} fill="none" stroke="#6366f1" strokeWidth={2} strokeDasharray={pathDraw.preview ? "6 3" : "none"} />
                {pathDraw.points.map((pt, i) => (
                  <circle key={i} cx={pt.x} cy={pt.y} r={i === 0 ? PT_RADIUS + 2 : PT_RADIUS}
                    fill={i === 0 ? (isNearClose ? '#22C55E' : '#6366f1') : 'white'}
                    stroke="#6366f1" strokeWidth={1.5} />
                ))}
              </g>
            );
          })()}

          {/* Marquee */}
          {marquee && (() => {
            const rx = Math.min(marquee.startX, marquee.currentX), ry = Math.min(marquee.startY, marquee.currentY);
            const rw = Math.abs(marquee.currentX - marquee.startX), rh = Math.abs(marquee.currentY - marquee.startY);
            return <rect x={rx} y={ry} width={rw} height={rh} fill="rgba(59,130,246,0.08)" stroke={SEL_COLOR_SOLID} strokeWidth={1} strokeDasharray="5 3" pointerEvents="none" />;
          })()}

          {/* Inline text editor */}
          {editingText && (() => {
            const el = elements.find(e => e.id === editingText.id);
            if (!el) return null;
            const w = Math.max(120, (editingText.value.length + 4) * (el.fontSize ?? 20) * 0.62);
            return (
              <foreignObject x={el.x - 2} y={el.y - (el.fontSize ?? 20) - 2} width={w} height={(el.fontSize ?? 20) + 10}>
                <input ref={textInputRef} value={editingText.value}
                  onChange={e => setEditingText(t => ({ ...t, value: e.target.value }))}
                  onBlur={commitTextEdit}
                  onKeyDown={e => { if (e.key === 'Enter') commitTextEdit(); if (e.key === 'Escape') setEditingText(null); e.stopPropagation(); }}
                  style={{ width: '100%', background: 'rgba(255,255,255,0.93)', border: '1.5px solid #3B82F6', borderRadius: 3, padding: '1px 4px', fontSize: el.fontSize ?? 20, fontFamily: el.fontFamily ?? 'sans-serif', fontWeight: el.fontWeight ?? 'normal', color: el.fill ?? '#111', outline: 'none' }}
                />
              </foreignObject>
            );
          })()}
        </svg>

        {/* Context menu */}
        {contextMenu && (
          <div className="fixed z-50 rounded-lg shadow-xl py-1 min-w-[160px] text-xs"
            style={{ left: contextMenu.x, top: contextMenu.y, background: 'var(--surface)', border: '1px solid var(--border)' }}
            onClick={e => e.stopPropagation()}
          >
            {contextMenu.ids?.length > 0 ? (
              <>
                <button onClick={() => { onDuplicateElements(contextMenu.ids); setContextMenu(null); toast('Duplicated', 'success'); }}
                  className="w-full text-left px-3 py-1.5" style={{ color: 'var(--text)' }}>
                  ⧉ Duplicate <span style={{ float: 'right', color: 'var(--text-2)' }}>Ctrl+D</span>
                </button>
                <div style={{ borderTop: '1px solid var(--border)', margin: '2px 0' }} />
                <button onClick={() => { onDeleteElements(contextMenu.ids); setContextMenu(null); toast('Deleted', 'info'); }}
                  className="w-full text-left px-3 py-1.5" style={{ color: '#F87171' }}>
                  🗑 Delete <span style={{ float: 'right', color: 'var(--text-2)' }}>Del</span>
                </button>
              </>
            ) : (
              <div className="px-3 py-1.5" style={{ color: 'var(--text-2)' }}>No shape selected</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
