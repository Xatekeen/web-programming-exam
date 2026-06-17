import { useState, useCallback } from 'react';

const MAX_HISTORY = 50;
const VERSIONS_SHOWN = 10;

const mkEntry = (state, label = 'Edit') => ({ state, label, timestamp: Date.now() });

export const useHistory = (initialState) => {
  const [past, setPast] = useState([]);                               // [{state, label, timestamp}]
  const [present, setPresent] = useState(mkEntry(initialState, 'Initial'));
  const [future, setFuture] = useState([]);                           // [{state, label, timestamp}]

  // Normal push — saves present to past, moves to new state
  const push = useCallback((newState, label = 'Edit') => {
    setPast(prev => [...prev.slice(-(MAX_HISTORY - 1)), present]);
    setPresent(mkEntry(newState, label));
    setFuture([]);
  }, [present]);

  // Live (no history) — used during drag
  const setLive = useCallback((newState) => {
    setPresent(prev => ({ ...prev, state: newState }));
  }, []);

  // Commit after live drag: push pre-drag snapshot to past, label the now-current present
  const commitSnapshot = useCallback((preSnapshot, label = 'Move') => {
    if (preSnapshot === undefined) return;
    setPast(prev => [...prev.slice(-(MAX_HISTORY - 1)), mkEntry(preSnapshot, label)]);
    setPresent(prev => ({ ...prev, label }));
    setFuture([]);
  }, []);

  const undo = useCallback(() => {
    setPast(prev => {
      if (prev.length === 0) return prev;
      const newPast = prev.slice(0, -1);
      setFuture(f => [present, ...f]);
      setPresent(prev[prev.length - 1]);
      return newPast;
    });
  }, [present]);

  const redo = useCallback(() => {
    setFuture(prev => {
      if (prev.length === 0) return prev;
      const [next, ...rest] = prev;
      setPast(p => [...p, present]);
      setPresent(next);
      return rest;
    });
  }, [present]);

  // Jump to a past entry by timestamp
  const rollback = useCallback((entry) => {
    setPast(prev => {
      const idx = prev.findIndex(e => e.timestamp === entry.timestamp);
      if (idx === -1) return prev;
      setFuture([]);
      setPresent(prev[idx]);
      return prev.slice(0, idx);
    });
  }, []);

  const clear = useCallback((newInitial) => {
    setPast([]);
    setPresent(mkEntry(newInitial, 'New Project'));
    setFuture([]);
  }, []);

  // Last N past entries + present (for version panel display)
  const versions = [...past.slice(-(VERSIONS_SHOWN - 1)), present];

  return {
    present: present.state,   // raw {layers, elements} — backward compat
    push, setLive, commitSnapshot, undo, redo, clear, rollback,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    stepIndex: past.length,
    totalSteps: past.length + 1 + future.length,
    versions,                 // [{state, label, timestamp}] newest last
    currentTimestamp: present.timestamp,
  };
};
