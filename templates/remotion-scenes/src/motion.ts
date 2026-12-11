import {Easing, interpolate, spring} from 'remotion';

export const easeOutCubic = Easing.out(Easing.cubic);
export const easeInOutCubic = Easing.inOut(Easing.cubic);

/** 0→1 over `dur` frames after `delay`, ease-out-cubic (house entrance curve: 12–18 frames). */
export const enter = (frame: number, delay = 0, dur = 15): number =>
  interpolate(frame, [delay, delay + dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: easeOutCubic,
  });

/** No-bounce spring (high damping) for UI elements. */
export const settle = (frame: number, fps: number, delay = 0, durationInFrames?: number): number =>
  spring({frame: frame - delay, fps, config: {damping: 200, stiffness: 120, mass: 0.9}, durationInFrames});

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Number formatting with fixed decimals and thousands separators. */
export const fmt = (v: number, decimals = 0): string => {
  const d = Math.max(0, Math.min(6, Math.round(decimals || 0)));
  const s = new Intl.NumberFormat('en-US', {minimumFractionDigits: d, maximumFractionDigits: d}).format(Math.abs(v));
  // real minus sign, not hyphen
  return (v < 0 && Number(s.replace(/,/g, '')) !== 0 ? '−' : '') + s;
};

/** Decimals needed to show a set of values faithfully (max 2). */
export const autoDecimals = (values: number[]): number => {
  let d = 0;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    const str = String(v);
    const i = str.indexOf('.');
    if (i >= 0) d = Math.max(d, Math.min(2, str.length - i - 1));
  }
  return d;
};

export const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};

export const str = (v: unknown, fallback = ''): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback;
