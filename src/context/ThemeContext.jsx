import React, { createContext, useContext, useState, useEffect } from 'react';

const ThemeContext = createContext({});

export const PRESET_ACCENTS = [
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

const loadSettings = () => {
  try { return JSON.parse(localStorage.getItem('vectorai_settings') ?? '{}'); } catch { return {}; }
};

const applyTheme = (hue, isDark) => {
  const r = document.documentElement;
  const s = 72; // saturation %
  r.style.setProperty('--a-50',  `hsl(${hue},${s}%,96%)`);
  r.style.setProperty('--a-100', `hsl(${hue},${s}%,90%)`);
  r.style.setProperty('--a-200', `hsl(${hue},${s}%,80%)`);
  r.style.setProperty('--a-300', `hsl(${hue},${s}%,68%)`);
  r.style.setProperty('--a-400', `hsl(${hue},${s}%,57%)`);
  r.style.setProperty('--a-500', `hsl(${hue},${s}%,48%)`);
  r.style.setProperty('--a-600', `hsl(${hue},${s-4}%,40%)`);
  r.style.setProperty('--a-700', `hsl(${hue},${s-8}%,32%)`);
  r.style.setProperty('--a-800', `hsl(${hue},${s-12}%,22%)`);
  r.style.setProperty('--a-900', `hsl(${hue},${s-16}%,14%)`);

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
    r.style.setProperty('--surface2', '#E5E7EB');
    r.style.setProperty('--border',   '#D1D5DB');
    r.style.setProperty('--text',     '#111827');
    r.style.setProperty('--text-2',   '#6B7280');
    r.style.setProperty('--canvas-bg','#E5E7EB');
  }
};

export function ThemeProvider({ children }) {
  const saved = loadSettings();
  const [accentHue, setAccentHueState] = useState(saved.accentHue ?? 217);
  const [isDark, setIsDarkState] = useState(saved.isDark ?? true);

  const setAccentHue = (hue) => {
    setAccentHueState(hue);
    localStorage.setItem('vectorai_settings', JSON.stringify({ accentHue: hue, isDark }));
  };
  const setIsDark = (dark) => {
    setIsDarkState(dark);
    localStorage.setItem('vectorai_settings', JSON.stringify({ accentHue, isDark: dark }));
  };

  useEffect(() => { applyTheme(accentHue, isDark); }, [accentHue, isDark]);
  // Apply on first render
  useEffect(() => { applyTheme(accentHue, isDark); }, []); // eslint-disable-line

  return (
    <ThemeContext.Provider value={{ accentHue, setAccentHue, isDark, setIsDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
