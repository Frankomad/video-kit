import {createContext, useContext} from 'react';
import type {Theme} from './types';

export const DEFAULT_THEME: Theme = {
  bg: '#F3EFE6',
  ink: '#14213D',
  accent: '#F46036',
  up: '#1B998B',
  down: '#D1495B',
  muted: '#8A8F98',
  brand: null,
};

export const resolveTheme = (t?: Partial<Theme> | null): Theme => {
  const out = {...DEFAULT_THEME};
  if (t) {
    for (const [k, v] of Object.entries(t)) {
      if (v !== undefined && v !== null && v !== '') (out as any)[k] = v;
    }
  }
  return out;
};

export const ThemeContext = createContext<Theme>(DEFAULT_THEME);
export const useTheme = () => useContext(ThemeContext);

/** #RRGGBB + alpha → rgba() */
export const alpha = (hex: string, a: number): string => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

/** Mix two #RRGGBB colours (t=0 → a, t=1 → b). */
export const mix = (a: string, b: string, t: number): string => {
  const pa = /^#?([0-9a-f]{6})$/i.exec(a.trim());
  const pb = /^#?([0-9a-f]{6})$/i.exec(b.trim());
  if (!pa || !pb) return a;
  const na = parseInt(pa[1], 16);
  const nb = parseInt(pb[1], 16);
  const ch = (s: number) =>
    Math.round(((na >> s) & 255) * (1 - t) + ((nb >> s) & 255) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
};
