import React, { useState, useCallback, useEffect, useRef } from 'react';

// Singleton event bus
const listeners = new Set();
export const toast = (message, type = 'info', duration = 2500) => {
  const id = Date.now() + Math.random();
  listeners.forEach(fn => fn({ id, message, type, duration }));
};

const ICONS = { info: 'ℹ', success: '✓', error: '✕', warning: '⚠' };
const COLORS = {
  info:    'bg-gray-800 border-gray-600 text-gray-200',
  success: 'bg-gray-800 border-green-600 text-green-300',
  error:   'bg-gray-800 border-red-600 text-red-300',
  warning: 'bg-gray-800 border-yellow-600 text-yellow-300',
};

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    const handler = (t) => {
      setToasts(prev => [...prev.slice(-4), t]); // max 5
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), t.duration);
    };
    listeners.add(handler);
    return () => listeners.delete(handler);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div key={t.id}
          className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs shadow-xl animate-fade-in ${COLORS[t.type]}`}
          style={{ animation: 'fadeIn 0.15s ease' }}
        >
          <span className="font-bold">{ICONS[t.type]}</span>
          {t.message}
        </div>
      ))}
    </div>
  );
}
