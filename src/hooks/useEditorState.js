import { useCallback, useEffect, useRef, useState } from 'react';
import { useHistory } from './useHistory';
import { moveElement, getBBox, genId } from '../utils/svgUtils';

const PROJECT_KEY = 'vectorai_project';
const DEBOUNCE_MS = 2000;

const mkLayer = (name = 'Layer 1') => ({ id: genId(), name, visible: true, locked: false });

const defaultState = () => ({
  layers: [{ id: 'layer_default', name: 'Layer 1', visible: true, locked: false }],
  elements: [],
});

const loadSaved = () => {
  try {
    const raw = localStorage.getItem(PROJECT_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const data = parsed.shapes ?? parsed;
    if (data && data.layers && Array.isArray(data.elements)) return { layers: data.layers, elements: data.elements };
    if (Array.isArray(data)) return {
      layers: [{ id: 'layer_default', name: 'Layer 1', visible: true, locked: false }],
      elements: data.map(el => ({ ...el, layerId: el.layerId ?? 'layer_default' })),
    };
    return defaultState();
  } catch { return defaultState(); }
};

export const useEditorState = () => {
  const savedData = loadSaved();
  const { present, push, setLive, commitSnapshot, undo, redo, clear, rollback, canUndo, canRedo, stepIndex, totalSteps, versions, currentTimestamp } = useHistory(savedData);

  const { layers, elements } = present;

  const [activeLayerId, setActiveLayerId] = useState(
    () => savedData.layers?.[savedData.layers.length - 1]?.id ?? 'layer_default'
  );

  const projectNameRef = useRef('Untitled Project');
  const saveTimerRef = useRef(null);

  useEffect(() => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      localStorage.setItem(PROJECT_KEY, JSON.stringify({
        shapes: { layers, elements },
        projectName: projectNameRef.current,
        timestamp: new Date().toISOString(),
      }));
    }, DEBOUNCE_MS);
    return () => clearTimeout(saveTimerRef.current);
  }, [layers, elements]);

  const forceSave = useCallback(() => {
    clearTimeout(saveTimerRef.current);
    const ts = new Date().toISOString();
    localStorage.setItem(PROJECT_KEY, JSON.stringify({ shapes: { layers, elements }, projectName: projectNameRef.current, timestamp: ts }));
    return ts;
  }, [layers, elements]);

  const setProjectName = useCallback((name) => { projectNameRef.current = name; }, []);

  const st = (ls, els) => ({ layers: ls, elements: els });

  // ── Element operations ──────────────────────────────────────────────────────
  const addElement = useCallback((el, label) => {
    const layerId = activeLayerId ?? layers[layers.length - 1]?.id;
    push(st(layers, [...elements, { ...el, layerId }]), label ?? `Add ${el.type}`);
  }, [layers, elements, activeLayerId, push]);

  const updateElement = useCallback((id, changes, label) => {
    push(st(layers, elements.map(el => el.id === id ? { ...el, ...changes } : el)), label ?? 'Edit');
  }, [layers, elements, push]);

  const deleteElements = useCallback((ids) => {
    push(st(layers, elements.filter(el => !ids.includes(el.id))), `Delete ${ids.length > 1 ? `${ids.length} shapes` : 'shape'}`);
  }, [layers, elements, push]);

  const moveElementsLive = useCallback((ids, dx, dy) => {
    setLive(st(layers, elements.map(el => ids.includes(el.id) ? moveElement(el, dx, dy) : el)));
  }, [layers, elements, setLive]);

  const commitMove = useCallback((snapshot, label = 'Move') => commitSnapshot(snapshot, label), [commitSnapshot]);

  const moveElements = useCallback((ids, dx, dy) => {
    push(st(layers, elements.map(el => ids.includes(el.id) ? moveElement(el, dx, dy) : el)), 'Move');
  }, [layers, elements, push]);

  const updateElementLive = useCallback((id, changes) => {
    setLive(st(layers, elements.map(el => el.id === id ? { ...el, ...changes } : el)));
  }, [layers, elements, setLive]);

  const duplicateElements = useCallback((ids) => {
    const copies = elements.filter(el => ids.includes(el.id)).map(el => ({
      ...el, id: genId(), name: (el.name ?? el.type) + ' Copy',
      ...(el.x  !== undefined ? { x: el.x + 10 }  : {}),
      ...(el.cx !== undefined ? { cx: el.cx + 10 } : {}),
      ...(el.x1 !== undefined ? { x1: el.x1 + 10, x2: el.x2 + 10 } : {}),
      ...(el.points && el.type === 'path' ? { points: el.points.map(p => ({ ...p, x: p.x + 10, y: p.y + 10 })) } : {}),
    }));
    push(st(layers, [...elements, ...copies]), `Duplicate ${copies.length > 1 ? `${copies.length} shapes` : 'shape'}`);
  }, [layers, elements, push]);

  // ── Alignment (single transaction) ─────────────────────────────────────────
  const alignElements = useCallback((ids, alignment) => {
    if (ids.length < 1) return;
    const targets = elements.filter(el => ids.includes(el.id));
    const bboxes = targets.map(el => ({ id: el.id, bb: getBBox(el) }));
    const minX = Math.min(...bboxes.map(b => b.bb.x));
    const maxX = Math.max(...bboxes.map(b => b.bb.x + b.bb.width));
    const minY = Math.min(...bboxes.map(b => b.bb.y));
    const maxY = Math.max(...bboxes.map(b => b.bb.y + b.bb.height));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    push(st(layers, elements.map(el => {
      if (!ids.includes(el.id)) return el;
      const bb = getBBox(el);
      let dx = 0, dy = 0;
      if (alignment === 'left')    dx = minX - bb.x;
      if (alignment === 'right')   dx = maxX - (bb.x + bb.width);
      if (alignment === 'top')     dy = minY - bb.y;
      if (alignment === 'bottom')  dy = maxY - (bb.y + bb.height);
      if (alignment === 'centerH') dx = cx - (bb.x + bb.width / 2);
      if (alignment === 'centerV') dy = cy - (bb.y + bb.height / 2);
      return moveElement(el, dx, dy);
    })), `Align ${ids.length} shapes (${alignment})`);
  }, [layers, elements, push]);

  const distributeElements = useCallback((ids, axis) => {
    if (ids.length < 3) return;
    const targets = elements.filter(el => ids.includes(el.id));
    const bboxes = targets.map(el => ({ id: el.id, bb: getBBox(el) }));
    if (axis === 'h') {
      bboxes.sort((a, b) => a.bb.x - b.bb.x);
      const totalW = bboxes.reduce((s, b) => s + b.bb.width, 0);
      const span = bboxes[bboxes.length - 1].bb.x + bboxes[bboxes.length - 1].bb.width - bboxes[0].bb.x;
      const gap = (span - totalW) / (bboxes.length - 1);
      let cursor = bboxes[0].bb.x;
      const moves = bboxes.map(b => { const dx = cursor - b.bb.x; cursor += b.bb.width + gap; return { id: b.id, dx, dy: 0 }; });
      push(st(layers, elements.map(el => { const m = moves.find(m => m.id === el.id); return m ? moveElement(el, m.dx, m.dy) : el; })), `Distribute ${ids.length} shapes`);
    } else {
      bboxes.sort((a, b) => a.bb.y - b.bb.y);
      const totalH = bboxes.reduce((s, b) => s + b.bb.height, 0);
      const span = bboxes[bboxes.length - 1].bb.y + bboxes[bboxes.length - 1].bb.height - bboxes[0].bb.y;
      const gap = (span - totalH) / (bboxes.length - 1);
      let cursor = bboxes[0].bb.y;
      const moves = bboxes.map(b => { const dy = cursor - b.bb.y; cursor += b.bb.height + gap; return { id: b.id, dx: 0, dy }; });
      push(st(layers, elements.map(el => { const m = moves.find(m => m.id === el.id); return m ? moveElement(el, m.dx, m.dy) : el; })), `Distribute ${ids.length} shapes`);
    }
  }, [layers, elements, push]);

  // ── Z-order ─────────────────────────────────────────────────────────────────
  const reorderElementZ = useCallback((id, dir) => {
    const idx = elements.findIndex(el => el.id === id);
    if (idx === -1) return;
    const newEls = [...elements];
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= newEls.length) return;
    [newEls[idx], newEls[target]] = [newEls[target], newEls[idx]];
    push(st(layers, newEls), 'Reorder');
  }, [layers, elements, push]);

  const bringToFront = useCallback((id) => {
    const idx = elements.findIndex(el => el.id === id);
    if (idx === -1) return;
    const newEls = [...elements]; const [el] = newEls.splice(idx, 1); newEls.push(el);
    push(st(layers, newEls), 'Bring to front');
  }, [layers, elements, push]);

  const sendToBack = useCallback((id) => {
    const idx = elements.findIndex(el => el.id === id);
    if (idx <= 0) return;
    const newEls = [...elements]; const [el] = newEls.splice(idx, 1); newEls.unshift(el);
    push(st(layers, newEls), 'Send to back');
  }, [layers, elements, push]);

  // ── Layer operations ─────────────────────────────────────────────────────────
  const addLayer = useCallback((name) => {
    const layer = mkLayer(name ?? `Layer ${layers.length + 1}`);
    push(st([...layers, layer], elements), 'Add layer');
    setActiveLayerId(layer.id);
    return layer.id;
  }, [layers, elements, push]);

  const deleteLayer = useCallback((id) => {
    const newLayers = layers.filter(l => l.id !== id);
    const newElements = elements.filter(el => el.layerId !== id);
    push(st(newLayers, newElements), 'Delete layer');
    if (activeLayerId === id) setActiveLayerId(newLayers[newLayers.length - 1]?.id ?? null);
  }, [layers, elements, activeLayerId, push]);

  const renameLayer = useCallback((id, name) => {
    push(st(layers.map(l => l.id === id ? { ...l, name } : l), elements), 'Rename layer');
  }, [layers, elements, push]);

  const updateLayer = useCallback((id, changes) => {
    push(st(layers.map(l => l.id === id ? { ...l, ...changes } : l), elements), 'Edit layer');
  }, [layers, elements, push]);

  const reorderLayers = useCallback((newLayers) => {
    push(st(newLayers, elements), 'Reorder layers');
  }, [elements, push]);

  const moveElementsToLayer = useCallback((ids, targetLayerId) => {
    push(st(layers, elements.map(el => ids.includes(el.id) ? { ...el, layerId: targetLayerId } : el)), 'Move to layer');
  }, [layers, elements, push]);

  const clearCanvas = useCallback(() => {
    const dl = { id: 'layer_default', name: 'Layer 1', visible: true, locked: false };
    clear({ layers: [dl], elements: [] });
    setActiveLayerId(dl.id);
  }, [clear]);

  const importState = useCallback((newState, label = 'Import') => {
    if (Array.isArray(newState)) {
      const layerId = activeLayerId ?? layers[0]?.id;
      push(st(layers, [...elements, ...newState.map(el => ({ ...el, layerId }))]), label);
    } else {
      push(newState, label);
    }
  }, [layers, elements, activeLayerId, push]);

  const reorderLayer = useCallback((newArray, id, dir) => {
    if (newArray !== null) { push(st(newArray, elements), 'Reorder layers'); return; }
    const idx = layers.findIndex(l => l.id === id);
    if (idx === -1) return;
    const newLayers = [...layers];
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= newLayers.length) return;
    [newLayers[idx], newLayers[target]] = [newLayers[target], newLayers[idx]];
    push(st(newLayers, elements), 'Reorder layers');
  }, [layers, elements, push]);

  // Rollback to a specific version entry
  const rollbackTo = useCallback((entry) => {
    if (!entry || !entry.state) return;
    rollback(entry);
  }, [rollback]);

  return {
    layers, elements, activeLayerId, setActiveLayerId,
    addElement, updateElement, deleteElements,
    moveElementsLive, commitMove, moveElements,
    updateElementLive, duplicateElements,
    alignElements, distributeElements,
    reorderElementZ, bringToFront, sendToBack,
    addLayer, deleteLayer, renameLayer, updateLayer,
    reorderLayer, reorderLayers, moveElementsToLayer,
    clearCanvas, importState,
    undo, redo, canUndo, canRedo, stepIndex, totalSteps,
    versions, currentTimestamp, rollbackTo,
    forceSave, setProjectName,
  };
};
