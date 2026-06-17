import React, { useState, useEffect } from 'react';

const PRESET_HUES = [
  { label: 'Blue',   hue: 217 },
  { label: 'Indigo', hue: 245 },
  { label: 'Purple', hue: 270 },
  { label: 'Pink',   hue: 330 },
  { label: 'Red',    hue: 4   },
  { label: 'Orange', hue: 25  },
  { label: 'Amber',  hue: 43  },
  { label: 'Green',  hue: 142 },
  { label: 'Teal',   hue: 172 },
  { label: 'Cyan',   hue: 197 },
];

const SHORTCUTS = [
  { category: 'Tools' },
  { key: 'V',       desc: 'Select tool' },
  { key: 'R',       desc: 'Rectangle' },
  { key: 'C',       desc: 'Circle' },
  { key: 'E',       desc: 'Ellipse' },
  { key: 'L',       desc: 'Line' },
  { key: 'S',       desc: 'Star' },
  { key: 'X',       desc: 'Text' },
  { category: 'Edit' },
  { key: 'Ctrl+Z',  desc: 'Undo' },
  { key: 'Ctrl+Y',  desc: 'Redo' },
  { key: 'Ctrl+D',  desc: 'Duplicate selection' },
  { key: 'Ctrl+A',  desc: 'Select all' },
  { key: 'Ctrl+C',  desc: 'Copy' },
  { key: 'Ctrl+V',  desc: 'Paste' },
  { key: 'Delete',  desc: 'Delete selection' },
  { key: 'Escape',  desc: 'Deselect / select tool' },
  { category: 'Move & Order' },
  { key: '↑↓←→',   desc: 'Move 10px' },
  { key: 'Shift+↑↓←→', desc: 'Move 1px' },
  { key: 'Ctrl+]', desc: 'Move forward' },
  { key: 'Ctrl+[', desc: 'Move back' },
  { key: 'Ctrl+Shift+]', desc: 'Bring to front' },
  { key: 'Ctrl+Shift+[', desc: 'Send to back' },
  { category: 'File' },
  { key: 'Ctrl+S',  desc: 'Save project' },
  { key: 'Ctrl+E',  desc: 'Export SVG' },
  { key: 'Ctrl+I',  desc: 'Import SVG' },
];

const SETTINGS_KEY = 'vectorai_settings';

const loadSettings = () => {
  try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {}; } catch { return {}; }
};

const applyTheme = (hue, isDark) => {
  const r = document.documentElement;
  const s = 72;
  const shades = [
    ['--a-50',  96], ['--a-100', 90], ['--a-200', 80],
    ['--a-300', 70], ['--a-400', 57], ['--a-500', 48],
    ['--a-600', 40], ['--a-700', 32], ['--a-800', 24],
    ['--a-900', 14],
  ];
  shades.forEach(([v, l]) => r.style.setProperty(v, `hsl(${hue},${s}%,${l}%)`));
  if (isDark) {
    r.style.setProperty('--bg',       '#111827');
    r.style.setProperty('--surface',  '#1F2937');
    r.style.setProperty('--surface2', '#374151');
    r.style.setProperty('--border',   '#374151');
    r.style.setProperty('--text',     '#F9FAFB');
    r.style.setProperty('--text-2',   '#9CA3AF');
    r.style.setProperty('--canvas-bg','#1F2937');
  } else {
    r.style.setProperty('--bg',       '#F3F4F6');
    r.style.setProperty('--surface',  '#FFFFFF');
    r.style.setProperty('--surface2', '#F9FAFB');
    r.style.setProperty('--border',   '#E5E7EB');
    r.style.setProperty('--text',     '#111827');
    r.style.setProperty('--text-2',   '#6B7280');
    r.style.setProperty('--canvas-bg','#E5E7EB');
  }
};

export default function SettingsModal({ onClose }) {
  const saved = loadSettings();
  const [hue, setHue] = useState(saved.hue ?? 217);
  const [isDark, setIsDark] = useState(saved.isDark ?? true);

  // Apply on mount
  useEffect(() => { applyTheme(hue, isDark); }, []);

  const handleHue = (h) => {
    setHue(h);
    applyTheme(h, isDark);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ hue: h, isDark }));
  };

  const handleDark = (dark) => {
    setIsDark(dark);
    applyTheme(hue, dark);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ hue, isDark: dark }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}
    >
      <div className="w-[500px] max-h-[85vh] flex flex-col rounded-xl shadow-2xl overflow-hidden"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 shrink-0"
          style={{ borderBottom: '1px solid var(--border)' }}>
          <h2 className="font-bold text-sm accent-text">⚙ Settings</h2>
          <button onClick={onClose} className="text-lg leading-none transition-opacity hover:opacity-60"
            style={{ color: 'var(--text-2)' }}>✕</button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 space-y-6">
          {/* Theme color */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-2)' }}>Accent Color</h3>

            {/* Preset swatches */}
            <div className="flex flex-wrap gap-2 mb-3">
              {PRESET_HUES.map(p => {
                const active = Math.abs(hue - p.hue) < 5;
                return (
                  <button key={p.hue} onClick={() => handleHue(p.hue)}
                    title={p.label}
                    className="w-7 h-7 rounded-full transition-transform hover:scale-110 relative"
                    style={{
                      background: `hsl(${p.hue},72%,48%)`,
                      boxShadow: active ? `0 0 0 2px var(--surface), 0 0 0 4px hsl(${p.hue},72%,48%)` : 'none',
                      transform: active ? 'scale(1.15)' : 'scale(1)',
                    }}
                  />
                );
              })}
            </div>

            {/* Fine-tune slider */}
            <div className="flex items-center gap-3">
              <span className="text-xs" style={{ color: 'var(--text-2)' }}>Custom hue</span>
              <input type="range" min={0} max={360} value={hue}
                onChange={e => handleHue(Number(e.target.value))}
                className="flex-1 h-2 rounded cursor-pointer"
                style={{
                  accentColor: `hsl(${hue},72%,48%)`,
                  background: `linear-gradient(to right, hsl(0,72%,48%), hsl(60,72%,48%), hsl(120,72%,48%), hsl(180,72%,48%), hsl(240,72%,48%), hsl(300,72%,48%), hsl(360,72%,48%))`,
                }}
              />
              <div className="w-6 h-6 rounded-full shrink-0" style={{ background: `hsl(${hue},72%,48%)` }} />
            </div>
          </section>

          {/* Dark / Light mode */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-2)' }}>Appearance</h3>
            <div className="flex gap-3">
              {[true, false].map(dark => (
                <button key={String(dark)} onClick={() => handleDark(dark)}
                  className="flex-1 py-2.5 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2"
                  style={{
                    background: isDark === dark ? 'var(--a-500)' : 'var(--surface2)',
                    color: isDark === dark ? '#fff' : 'var(--text-2)',
                    border: isDark === dark ? '2px solid var(--a-400)' : '2px solid transparent',
                  }}>
                  {dark ? '🌙 Dark' : '☀ Light'}
                </button>
              ))}
            </div>
          </section>

          {/* Shortcuts index */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--text-2)' }}>Keyboard Shortcuts</h3>
            <div className="rounded-lg overflow-y-auto text-xs" style={{ border: '1px solid var(--border)', maxHeight: 260 }}>
              {SHORTCUTS.map((item, i) => {
                if (item.category) {
                  return (
                    <div key={i} className="px-3 py-1.5 font-semibold uppercase tracking-wider text-[10px]"
                      style={{ background: 'var(--surface2)', color: 'var(--a-400)', borderTop: i > 0 ? '1px solid var(--border)' : 'none' }}>
                      {item.category}
                    </div>
                  );
                }
                return (
                  <div key={i} className="flex items-center justify-between px-3 py-1.5"
                    style={{ borderTop: '1px solid var(--border)', color: 'var(--text)' }}>
                    <span style={{ color: 'var(--text-2)' }}>{item.desc}</span>
                    <kbd className="px-1.5 py-0.5 rounded font-mono text-[10px]"
                      style={{ background: 'var(--surface2)', color: 'var(--text)', border: '1px solid var(--border)' }}>
                      {item.key}
                    </kbd>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 shrink-0 flex justify-end"
          style={{ borderTop: '1px solid var(--border)' }}>
          <button onClick={onClose}
            className="px-4 py-1.5 rounded text-xs font-semibold transition-colors accent-bg accent-bg-hover text-white">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// Auto-apply saved settings on module load (for page refresh)
(() => {
  try {
    const s = JSON.parse(localStorage.getItem(SETTINGS_KEY));
    if (s) applyTheme(s.hue ?? 217, s.isDark ?? true);
  } catch {}
})();
