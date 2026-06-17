import React, { useState, useCallback, useEffect, useRef } from 'react';
import './index.css';

import { useEditorState } from './hooks/useEditorState';
import Canvas from './components/Canvas';
import Toolbar from './components/Toolbar';
import LayersPanel from './components/LayersPanel';
import Inspector from './components/Inspector';
import HistoryPanel from './components/HistoryPanel';
import SettingsModal from './components/SettingsModal';
import { ToastContainer, toast } from './components/Toast';
import { genId, starPoints, getBBox } from './utils/svgUtils';

const SUPPORTED_TAGS = new Set(['rect', 'circle', 'ellipse', 'line', 'polygon', 'text', 'path']);
const MOVE_STEP = 10;
const COMPONENTS_KEY = 'vectorai_components';

// ── Helpers ──────────────────────────────────────────────────────────────────
const loadComponents = () => {
  try { return JSON.parse(localStorage.getItem(COMPONENTS_KEY)) ?? []; } catch { return []; }
};

const parseSVGToElements = (svgString) => {
  const warnings = [];
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, 'image/svg+xml');
    doc.querySelectorAll('*').forEach(node => {
      const tag = node.tagName.toLowerCase();
      if (!SUPPORTED_TAGS.has(tag) && !['svg','defs','g','pattern','title','desc'].includes(tag)) warnings.push(tag);
    });
    const els = [];
    let i = 0;
    for (const node of doc.querySelectorAll('rect, circle, ellipse, line, polygon, text')) {
      const tag = node.tagName.toLowerCase();
      const base = {
        id: genId(), type: tag, name: `${tag} ${++i}`, visible: true, locked: false,
        fill: node.getAttribute('fill') ?? '#6366f1',
        stroke: node.getAttribute('stroke') ?? 'none',
        strokeWidth: Number(node.getAttribute('stroke-width') ?? 1),
        opacity: Number(node.getAttribute('opacity') ?? 1),
      };
      if (tag === 'rect') els.push({ ...base, x: +node.getAttribute('x'), y: +node.getAttribute('y'), width: +node.getAttribute('width'), height: +node.getAttribute('height'), rx: +(node.getAttribute('rx') ?? 0) });
      else if (tag === 'circle') els.push({ ...base, cx: +node.getAttribute('cx'), cy: +node.getAttribute('cy'), r: +node.getAttribute('r') });
      else if (tag === 'ellipse') els.push({ ...base, cx: +node.getAttribute('cx'), cy: +node.getAttribute('cy'), rx: +node.getAttribute('rx'), ry: +node.getAttribute('ry') });
      else if (tag === 'line') els.push({ ...base, x1: +node.getAttribute('x1'), y1: +node.getAttribute('y1'), x2: +node.getAttribute('x2'), y2: +node.getAttribute('y2') });
      else if (tag === 'polygon') {
        const pts = node.getAttribute('points') ?? '';
        const coords = pts.split(/[\s,]+/).map(Number).filter(n => !isNaN(n));
        const xs = coords.filter((_, i) => i % 2 === 0), ys = coords.filter((_, i) => i % 2 === 1);
        els.push({ ...base, points: pts, _origX: Math.min(...xs), _origY: Math.min(...ys), _origW: Math.max(...xs) - Math.min(...xs), _origH: Math.max(...ys) - Math.min(...ys) });
      } else if (tag === 'text') {
        els.push({ ...base, x: +node.getAttribute('x'), y: +node.getAttribute('y'), text: node.textContent, fontSize: +(node.getAttribute('font-size') ?? 20), fontFamily: node.getAttribute('font-family') ?? 'sans-serif', fontWeight: node.getAttribute('font-weight') ?? 'normal' });
      }
    }
    return { els, warnings: [...new Set(warnings)] };
  } catch (err) { return { els: [], warnings: [err.message] }; }
};

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [activeTool, setActiveTool] = useState('select');
  const [selectedIds, setSelectedIds] = useState([]);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [rightTab, setRightTab] = useState('inspector');
  const [savedAt, setSavedAt] = useState(null);
  const [projectName, setProjectNameState] = useState('Untitled Project');
  const [clipboard, setClipboard] = useState([]);
  const [components, setComponents] = useState(loadComponents);
  const importInputRef = useRef(null);

  const {
    layers, elements, activeLayerId, setActiveLayerId,
    addElement, updateElement, deleteElements,
    moveElementsLive, commitMove, moveElements,
    updateElementLive, duplicateElements,
    alignElements, distributeElements,
    reorderElementZ, bringToFront, sendToBack,
    addLayer, deleteLayer, renameLayer, updateLayer, reorderLayers, moveElementsToLayer,
    clearCanvas, importState,
    undo, redo, canUndo, canRedo, stepIndex, totalSteps,
    versions, currentTimestamp, rollbackTo,
    forceSave, setProjectName,
  } = useEditorState();

  useEffect(() => { window._alignElements = alignElements; }, [alignElements]);

  // Poll auto-save timestamp
  useEffect(() => {
    const interval = setInterval(() => {
      try {
        const raw = localStorage.getItem('vectorai_project');
        if (raw) { const { timestamp } = JSON.parse(raw); if (timestamp !== savedAt) setSavedAt(timestamp); }
      } catch {}
    }, 2500);
    return () => clearInterval(interval);
  }, [savedAt]);

  const handleSelect = useCallback((id, shift) => {
    if (id === null) { setSelectedIds([]); return; }
    if (shift) setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    else setSelectedIds([id]);
  }, []);

  const handleToolChange = useCallback((tool) => {
    setActiveTool(tool);
    if (tool !== 'select') setSelectedIds([]);
  }, []);

  const handleForceSave = useCallback(() => {
    const ts = forceSave(); setSavedAt(ts); toast('Project saved', 'success');
  }, [forceSave]);

  const handleNewProject = () => {
    if (elements.length > 0 && !confirm('Start a new project? Unsaved changes will be lost.')) return;
    clearCanvas(); setSelectedIds([]); setProjectNameState('Untitled Project'); setProjectName('Untitled Project'); setSavedAt(null);
    toast('New project started', 'info');
  };

  const handleExport = useCallback(() => {
    const orderedEls = [...layers].flatMap(l => elements.filter(el => el.layerId === l.id && l.visible !== false));
    const svgContent = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">`,
      ...orderedEls.filter(el => el.visible !== false).map(el => {
        const style = `fill="${el.fill ?? 'none'}" stroke="${el.stroke ?? 'none'}" stroke-width="${el.strokeWidth ?? 1}" opacity="${el.opacity ?? 1}"`;
        if (el.type === 'rect')    return `  <rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" rx="${el.rx ?? 0}" ${style}/>`;
        if (el.type === 'circle')  return `  <circle cx="${el.cx}" cy="${el.cy}" r="${el.r}" ${style}/>`;
        if (el.type === 'ellipse') return `  <ellipse cx="${el.cx}" cy="${el.cy}" rx="${el.rx}" ry="${el.ry}" ${style}/>`;
        if (el.type === 'line')    return `  <line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}" ${style}/>`;
        if (el.type === 'polygon') return `  <polygon points="${el.points}" ${style}/>`;
        if (el.type === 'star')    return `  <polygon points="${starPoints(el.cx, el.cy, el.r, el.points5 ?? 5)}" ${style}/>`;
        if (el.type === 'text')    return `  <text x="${el.x}" y="${el.y}" font-size="${el.fontSize}" font-family="${el.fontFamily ?? 'sans-serif'}" font-weight="${el.fontWeight ?? 'normal'}" ${style}>${el.text}</text>`;
        if (el.type === 'path') {
          const d = el.points?.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + (el.closed ? ' Z' : '');
          return `  <path d="${d}" ${style}/>`;
        }
        return null;
      }).filter(Boolean),
      `</svg>`,
    ].join('\n');
    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${projectName.replace(/\s+/g, '-')}.svg`; a.click();
    URL.revokeObjectURL(url);
    toast('SVG exported', 'success');
  }, [elements, layers, projectName]);

  const handleImportFile = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const { els, warnings } = parseSVGToElements(ev.target.result);
      if (els.length) { importState(els, 'Import SVG'); toast(`Imported ${els.length} shapes`, 'success'); if (warnings.length) toast(`Skipped: ${warnings.join(', ')}`, 'warning'); }
      else toast('No supported shapes found', 'error');
    };
    reader.readAsText(file); e.target.value = '';
  };


  const handleCopy = useCallback(() => {
    const copied = elements.filter(el => selectedIds.includes(el.id));
    if (copied.length) { setClipboard(copied); toast(`Copied ${copied.length}`, 'info'); }
  }, [elements, selectedIds]);

  const handlePaste = useCallback(() => {
    if (!clipboard.length) return;
    const pasted = clipboard.map(el => ({ ...el, id: genId(), name: (el.name ?? el.type) + ' Copy',
      ...(el.x  !== undefined ? { x: el.x + 20 }  : {}),
      ...(el.cx !== undefined ? { cx: el.cx + 20 } : {}),
      ...(el.x1 !== undefined ? { x1: el.x1 + 20, x2: el.x2 + 20 } : {}),
      ...(el.points && el.type === 'path' ? { points: el.points.map(p => ({ ...p, x: p.x + 20, y: p.y + 20 })) } : {}),
    }));
    importState(pasted, 'Paste'); setSelectedIds(pasted.map(e => e.id));
    toast(`Pasted ${pasted.length}`, 'success');
  }, [clipboard, importState]);

  // ── Components ──────────────────────────────────────────────────────────────
  const handleSaveComponent = useCallback(() => {
    const sel = elements.filter(el => selectedIds.includes(el.id));
    if (sel.length === 0) { toast('Select shapes first', 'warning'); return; }
    const name = prompt('Component name:', `Component ${components.length + 1}`);
    if (!name?.trim()) { toast('Name required', 'warning'); return; }
    if (components.some(c => c.name === name.trim())) { toast('Name already used', 'warning'); return; }
    const bboxes = sel.map(e => getBBox(e));
    const bounds = {
      x: Math.min(...bboxes.map(b => b.x)),
      y: Math.min(...bboxes.map(b => b.y)),
      width: Math.max(...bboxes.map(b => b.x + b.width)) - Math.min(...bboxes.map(b => b.x)),
      height: Math.max(...bboxes.map(b => b.y + b.height)) - Math.min(...bboxes.map(b => b.y)),
    };
    const comp = { id: genId(), name: name.trim(), elements: sel, bounds, createdAt: Date.now() };
    const updated = [...components, comp];
    setComponents(updated);
    localStorage.setItem(COMPONENTS_KEY, JSON.stringify(updated));
    toast(`Saved component "${comp.name}"`, 'success');
  }, [elements, selectedIds, components]);

  const handleAddComponent = useCallback((comp) => {
    // Place component copies offset from original position
    const offset = { x: 40, y: 40 };
    const newEls = comp.elements.map(el => ({
      ...el, id: genId(), name: (el.name ?? el.type),
      ...(el.x  !== undefined ? { x: el.x + offset.x }  : {}),
      ...(el.cx !== undefined ? { cx: el.cx + offset.x } : {}),
      ...(el.x1 !== undefined ? { x1: el.x1 + offset.x, x2: el.x2 + offset.x } : {}),
      ...(el.y  !== undefined ? { y: el.y + offset.y }   : {}),
      ...(el.cy !== undefined ? { cy: el.cy + offset.y } : {}),
      ...(el.y1 !== undefined ? { y1: el.y1 + offset.y, y2: el.y2 + offset.y } : {}),
      ...(el.points && el.type === 'path' ? { points: el.points.map(p => ({ ...p, x: p.x + offset.x, y: p.y + offset.y })) } : {}),
    }));
    importState(newEls, `Add component "${comp.name}"`);
    setSelectedIds(newEls.map(e => e.id));
    toast(`Added "${comp.name}"`, 'success');
  }, [importState]);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl) {
        switch (e.key.toLowerCase()) {
          case 'z': e.preventDefault(); undo(); return;
          case 'y': e.preventDefault(); redo(); return;
          case 'a': e.preventDefault();
            setSelectedIds(elements.filter(el => {
              const layer = layers.find(l => l.id === el.layerId);
              return el.visible !== false && !el.locked && layer?.visible !== false && !layer?.locked;
            }).map(el => el.id)); return;
          case 'd': e.preventDefault();
            if (selectedIds.length) { duplicateElements(selectedIds); toast('Duplicated', 'success'); } return;
          case 's': e.preventDefault(); handleForceSave(); return;
          case 'e': e.preventDefault(); handleExport(); return;
          case 'i': e.preventDefault(); importInputRef.current?.click(); return;
          case 'c': e.preventDefault(); handleCopy(); return;
          case 'v': e.preventDefault(); handlePaste(); return;
          case ']': e.preventDefault();
            if (selectedIds.length === 1) { if (e.shiftKey) bringToFront(selectedIds[0]); else reorderElementZ(selectedIds[0], 'up'); } return;
          case '[': e.preventDefault();
            if (selectedIds.length === 1) { if (e.shiftKey) sendToBack(selectedIds[0]); else reorderElementZ(selectedIds[0], 'down'); } return;
        }
        return;
      }

      const toolKeys = { v: 'select', r: 'rect', c: 'circle', e: 'ellipse', l: 'line', t: 'triangle', s: 'star', x: 'text', p: 'path' };
      if (toolKeys[e.key]) { handleToolChange(toolKeys[e.key]); return; }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length) {
        deleteElements(selectedIds); setSelectedIds([]); toast('Deleted', 'info'); return;
      }
      if (e.key === 'Escape') { setSelectedIds([]); handleToolChange('select'); return; }

      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key) && selectedIds.length) {
        e.preventDefault();
        const step = e.shiftKey ? 1 : MOVE_STEP;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        moveElements(selectedIds, dx, dy);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIds, elements, layers, undo, redo, duplicateElements, deleteElements, handleForceSave, handleExport, handleCopy, handlePaste, moveElements, reorderElementZ, bringToFront, sendToBack, handleToolChange]);

  const savedLabel = savedAt ? `Saved ${new Date(savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : null;

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <input ref={importInputRef} type="file" accept=".svg" className="hidden" onChange={handleImportFile} />

      {/* Header */}
      <header className="flex items-center gap-3 px-4 py-2 shrink-0 flex-wrap relative z-30"
        style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2 shrink-0">
          <span className="accent-text text-lg">⬡</span>
          <input value={projectName}
            onChange={e => { setProjectNameState(e.target.value); setProjectName(e.target.value); }}
            className="text-sm font-semibold outline-none rounded px-1 w-40"
            style={{ background: 'transparent', color: 'var(--text)' }} />
        </div>

        <div className="w-px h-5" style={{ background: 'var(--border)' }} />

        <HistoryPanel
          onUndo={undo} onRedo={redo} canUndo={canUndo} canRedo={canRedo}
          stepIndex={stepIndex} totalSteps={totalSteps}
          versions={versions} currentTimestamp={currentTimestamp}
          onRollback={rollbackTo}
        />

        <div className="w-px h-5" style={{ background: 'var(--border)' }} />

        <label className="flex items-center gap-1.5 text-xs cursor-pointer select-none" style={{ color: 'var(--text-2)' }}>
          <input type="checkbox" checked={snapEnabled} onChange={e => setSnapEnabled(e.target.checked)} className="accent-blue-500" />
          Snap
        </label>

        <div className="flex-1" />

        {savedLabel && <span className="text-xs" style={{ color: '#34D399' }}>✓ {savedLabel}</span>}

        <button onClick={handleForceSave}
          className="px-2 py-1.5 rounded text-xs font-semibold transition-colors accent-bg accent-bg-hover text-white"
          title="Save (Ctrl+S)">💾 Save</button>
        <button onClick={handleNewProject}
          className="px-2 py-1.5 rounded text-xs font-semibold transition-colors"
          style={{ background: 'var(--surface2)', color: 'var(--text-2)' }}>New</button>

        <div className="w-px h-5" style={{ background: 'var(--border)' }} />

        <button onClick={handleExport}
          className="px-2 py-1.5 rounded text-xs font-semibold transition-colors"
          style={{ background: 'var(--surface2)', color: 'var(--text-2)' }}
          title="Export SVG (Ctrl+E)">↑ Export</button>
        <label className="px-2 py-1.5 rounded text-xs font-semibold cursor-pointer transition-colors"
          style={{ background: 'var(--surface2)', color: 'var(--text-2)' }}
          title="Import SVG (Ctrl+I)">
          ↓ Import<input type="file" accept=".svg" className="hidden" onChange={handleImportFile} />
        </label>
        <button onClick={() => { if (elements.length === 0 || confirm('Clear canvas?')) { clearCanvas(); setSelectedIds([]); toast('Canvas cleared', 'info'); } }}
          className="px-2 py-1.5 rounded text-xs font-semibold transition-colors"
          style={{ background: 'var(--surface2)', color: '#F87171' }}>Clear</button>

        <div className="w-px h-5" style={{ background: 'var(--border)' }} />

        <button onClick={() => setShowSettings(true)}
          className="px-2 py-1.5 rounded text-xs font-semibold transition-colors"
          style={{ background: 'var(--surface2)', color: 'var(--text-2)' }}
          title="Settings">⚙ Settings</button>

        <span className="text-xs shrink-0" style={{ color: 'var(--text-2)' }}>
          {elements.length} el{elements.length !== 1 ? 's' : ''}
          {selectedIds.length > 0 && ` · ${selectedIds.length} sel`}
          {components.length > 0 && ` · ${components.length} comp`}
        </span>
      </header>

      {/* Main layout */}
      <div className="flex flex-1 overflow-hidden">
        <Toolbar
          activeTool={activeTool}
          onToolChange={handleToolChange}
          selectedCount={selectedIds.length}
          onAlign={(a) => { alignElements(selectedIds, a); toast(`Aligned ${a}`, 'info'); }}
          onDistribute={(axis) => { distributeElements(selectedIds, axis); toast('Distributed', 'info'); }}
          components={components}
          onSaveComponent={handleSaveComponent}
          onAddComponent={handleAddComponent}
        />

        <Canvas
          layers={layers}
          elements={elements}
          activeTool={activeTool}
          selectedIds={selectedIds}
          activeLayerId={activeLayerId}
          onSelect={handleSelect}
          onSelectMultiple={(ids) => setSelectedIds(ids)}
          onAddElement={(el) => { addElement(el); setSelectedIds([el.id]); setActiveTool('select'); }}
          onMoveElementsLive={moveElementsLive}
          onCommitMove={commitMove}
          onUpdateElementLive={updateElementLive}
          onCommitResize={commitMove}
          onUpdateElement={updateElement}
          onDeleteElements={(ids) => { deleteElements(ids); setSelectedIds([]); toast('Deleted', 'info'); }}
          onDuplicateElements={(ids) => { duplicateElements(ids); toast('Duplicated', 'success'); }}
          snapEnabled={snapEnabled}
        />

        {/* Right panel */}
        <div className="w-64 flex flex-col shrink-0" style={{ background: 'var(--surface)', borderLeft: '1px solid var(--border)' }}>
          <div className="flex shrink-0" style={{ borderBottom: '1px solid var(--border)' }}>
            {['inspector', 'layers'].map(tab => (
              <button key={tab} onClick={() => setRightTab(tab)}
                className="flex-1 py-2 text-xs font-semibold capitalize transition-colors"
                style={{
                  background: rightTab === tab ? 'var(--bg)' : 'transparent',
                  color: rightTab === tab ? 'var(--a-400)' : 'var(--text-2)',
                  borderBottom: rightTab === tab ? '2px solid var(--a-500)' : '2px solid transparent',
                }}>
                {tab}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-hidden flex flex-col">
            {rightTab === 'inspector' ? (
              <Inspector elements={elements} selectedIds={selectedIds} onUpdate={updateElement} allElements={elements} />
            ) : (
              <LayersPanel
                layers={layers} elements={elements}
                activeLayerId={activeLayerId} selectedIds={selectedIds}
                onSetActiveLayer={setActiveLayerId}
                onSelectElement={handleSelect}
                onAddLayer={addLayer} onDeleteLayer={deleteLayer}
                onRenameLayer={renameLayer} onUpdateLayer={updateLayer}
                onReorderLayers={reorderLayers}
                onMoveElementsToLayer={moveElementsToLayer}
                onDeleteElements={(ids) => { deleteElements(ids); setSelectedIds([]); toast('Deleted', 'info'); }}
                onDuplicateElements={(ids) => { duplicateElements(ids); toast('Duplicated', 'success'); }}
              />
            )}
          </div>
        </div>

      </div>

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      <ToastContainer />
    </div>
  );
}
