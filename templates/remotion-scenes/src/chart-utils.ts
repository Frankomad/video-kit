/** Nice tick values covering [min, max]. */
export const niceTicks = (min: number, max: number, count = 5): number[] => {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step * 0.5; v += step) out.push(Number(v.toFixed(10)));
  return out;
};

export const decimalsOfStep = (ticks: number[]): number => {
  if (ticks.length < 2) return 0;
  const step = Math.abs(ticks[1] - ticks[0]);
  if (step >= 1) return 0;
  return Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
};

/** Push labels apart vertically so they don't overlap; keeps order. */
export const spreadLabels = (ys: number[], minGap: number, lo: number, hi: number): number[] => {
  const idx = ys.map((y, i) => ({y, i})).sort((a, b) => a.y - b.y);
  const out = idx.map((d) => d.y);
  for (let k = 1; k < out.length; k++) if (out[k] - out[k - 1] < minGap) out[k] = out[k - 1] + minGap;
  // if we overflowed the bottom, shift up
  const over = out.length ? out[out.length - 1] - hi : 0;
  if (over > 0) for (let k = out.length - 1; k >= 0; k--) {
    out[k] -= over;
    if (k > 0 && out[k] - out[k - 1] >= minGap) break;
  }
  for (let k = out.length - 2; k >= 0; k--) if (out[k + 1] - out[k] < minGap) out[k] = out[k + 1] - minGap;
  const res = new Array<number>(ys.length);
  idx.forEach((d, k) => (res[d.i] = Math.max(lo, out[k])));
  return res;
};

/** Rough line-count estimate for wrapped text (for layout budgeting). */
export const estimateLines = (text: string, fontSize: number, width: number, charW = 0.5): number => {
  if (!text) return 0;
  const perLine = Math.max(8, Math.floor(width / (fontSize * charW)));
  const words = text.split(/\s+/);
  let lines = 1;
  let cur = 0;
  for (const w of words) {
    if (cur + w.length + (cur ? 1 : 0) > perLine) {
      lines++;
      cur = w.length;
    } else cur += w.length + (cur ? 1 : 0);
  }
  return lines;
};
