import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {SceneHeader, SourceLine} from '../components/Bits';
import {decimalsOfStep, estimateLines, niceTicks, spreadLabels} from '../chart-utils';
import {FONTS, TABULAR} from '../fonts';
import {useLayout} from '../layout';
import {autoDecimals, easeInOutCubic, enter, fmt, num, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

type Pt = {x: string; y: number};
type Series = {name: string; points: Pt[]};

const isNumericX = (xs: string[]) => xs.length > 0 && xs.every((x) => /^-?\d+(\.\d+)?$/.test(x.trim()));

export const LineChartScene: React.FC<SceneProps> = ({props, durationInFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const L = useLayout();
  const {s, vertical, margin, top, bottom, contentW, contentH} = L;

  const title = str(props.title);
  const unit = str(props.unit);
  const source = str(props.source);
  const rawSeries: any[] = Array.isArray(props.series) ? props.series : [];
  const series: Series[] = rawSeries
    .map((sr, i) => ({
      name: str(sr?.name, `Series ${i + 1}`),
      points: (Array.isArray(sr?.points) ? sr.points : [])
        .map((p: any) => ({x: str(p?.x), y: num(p?.y, NaN)}))
        .filter((p: Pt) => Number.isFinite(p.y)),
    }))
    .filter((sr) => sr.points.length > 0);
  const hlName = str(props.highlight) || series[0]?.name;
  const hlIndex = Math.max(0, series.findIndex((sr) => sr.name === hlName));

  // --- layout budget -------------------------------------------------------
  const titleFs = (vertical ? 76 : 64) * s;
  const headerH =
    (title ? estimateLines(title, titleFs, contentW, 0.5) * titleFs * 1.06 : 0) + (unit ? (vertical ? 26 : 22) * s * 1.4 + 14 * s : 0) + 44 * s;
  const sourceH = source ? 44 * s : 0;
  const W = contentW;
  const H = Math.max(200 * s, contentH - headerH - sourceH);
  const tickFs = (vertical ? 24 : 20) * s;
  const gutL = (vertical ? 90 : 96) * s;
  const gutR = (vertical ? 270 : 250) * s;
  const gutB = 52 * s;
  const gutT = 26 * s;
  const px0 = gutL;
  const px1 = W - gutR;
  const py0 = gutT;
  const py1 = H - gutB;

  if (series.length === 0) {
    return (
      <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`}}>
        <SceneHeader title={title || 'Line chart'} unit={unit} />
        <div style={{fontFamily: FONTS.mono, color: theme.muted, fontSize: 24 * s, marginTop: 40 * s}}>no data</div>
      </AbsoluteFill>
    );
  }

  // --- scales --------------------------------------------------------------
  const xsOrdered: string[] = [];
  for (const sr of series) for (const p of sr.points) if (!xsOrdered.includes(p.x)) xsOrdered.push(p.x);
  const numeric = isNumericX(xsOrdered);
  if (numeric) xsOrdered.sort((a, b) => parseFloat(a) - parseFloat(b));
  const xmin = numeric ? parseFloat(xsOrdered[0]) : 0;
  const xmax = numeric ? parseFloat(xsOrdered[xsOrdered.length - 1]) : xsOrdered.length - 1;
  const xOf = (x: string) => {
    const v = numeric ? parseFloat(x) : xsOrdered.indexOf(x);
    return xmax === xmin ? (px0 + px1) / 2 : px0 + ((v - xmin) / (xmax - xmin)) * (px1 - px0);
  };
  const allY = series.flatMap((sr) => sr.points.map((p) => p.y));
  const ymin = Math.min(...allY);
  const ymax = Math.max(...allY);
  const ticks = niceTicks(ymin, ymax, 5);
  const t0 = ticks[0];
  const t1 = ticks[ticks.length - 1];
  const yOf = (y: number) => py1 - ((y - t0) / (t1 - t0 || 1)) * (py1 - py0);
  const tickDec = decimalsOfStep(ticks);
  const valDec = props.decimals !== undefined ? Math.round(num(props.decimals, 0)) : autoDecimals(allY);

  // x tick selection
  const maxXTicks = vertical ? 4 : 7;
  const xTicks: string[] = [];
  if (xsOrdered.length <= maxXTicks) xTicks.push(...xsOrdered);
  else {
    // regular index step so ticks are evenly spaced (e.g. every 2nd year)
    const last = xsOrdered.length - 1;
    const minStep = Math.ceil(last / (maxXTicks - 1));
    let step = minStep;
    // prefer a step that lands exactly on the last point (e.g. 2015, 2020, 2025)
    for (let k = minStep; k <= Math.min(last, minStep * 2); k++) if (last % k === 0) { step = k; break; }
    for (let k = 0; k < xsOrdered.length; k += step) xTicks.push(xsOrdered[k]);
    const lastX = xsOrdered[last];
    if (xTicks[xTicks.length - 1] !== lastX) {
      // replace the previous tick if the last one would crowd it
      if (last % step < step * 0.6) xTicks.pop();
      xTicks.push(lastX);
    }
  }

  // --- timing --------------------------------------------------------------
  const drawStart = 10;
  const drawFrames = Math.round(Math.min(fps * 4, Math.max(fps * 1.2, durationInFrames * 0.55)));
  const drawEnd = drawStart + drawFrames;
  const p = interpolate(frame, [drawStart, drawEnd], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOutCubic});
  const headX = px0 + p * (px1 - px0);
  const gridP = enter(frame, 0, 18);
  const endP = enter(frame, drawEnd - 4, 14);

  const pathOf = (pts: Pt[]) => pts.map((pt, i) => `${i ? 'L' : 'M'}${xOf(pt.x).toFixed(2)},${yOf(pt.y).toFixed(2)}`).join(' ');
  const yAt = (pts: Pt[], x: number): number | null => {
    const xy = pts.map((pt) => [xOf(pt.x), pt.y] as const).sort((a, b) => a[0] - b[0]);
    if (x < xy[0][0]) return null;
    for (let i = 1; i < xy.length; i++) {
      if (x <= xy[i][0]) {
        const [xa, ya] = xy[i - 1];
        const [xb, yb] = xy[i];
        return ya + ((x - xa) / (xb - xa || 1)) * (yb - ya);
      }
    }
    return xy[xy.length - 1][1];
  };

  const hl = series[hlIndex];
  const hlPts = [...hl.points].sort((a, b) => xOf(a.x) - xOf(b.x));
  const hlFirst = hlPts[0].y;
  const hlLast = hlPts[hlPts.length - 1].y;
  const hlLastX = xOf(hlPts[hlPts.length - 1].x);
  const headXhl = Math.min(headX, hlLastX);
  const headY = yAt(hlPts, headXhl);
  const change = hlFirst !== 0 ? ((hlLast - hlFirst) / Math.abs(hlFirst)) * 100 : null;
  const up = hlLast >= hlFirst;

  // end labels for the grey series (collision-avoided against the highlight's final label)
  const endYs = series.map((sr) => {
    const pts = [...sr.points].sort((a, b) => xOf(a.x) - xOf(b.x));
    return yOf(pts[pts.length - 1].y);
  });
  const labelGap = 34 * s;
  const spread = spreadLabels(
    endYs.map((y, i) => (i === hlIndex ? y - 6 * s : y)),
    labelGap,
    py0,
    py1,
  );
  // make room for the (taller) highlight label block
  const hlBlock = 64 * s;
  const greyYs = spread.map((y, i) => {
    if (i === hlIndex) return y;
    const d = y - endYs[hlIndex];
    if (Math.abs(d) < hlBlock) return endYs[hlIndex] + Math.sign(d || 1) * hlBlock;
    return y;
  });

  const clipId = `lc-clip-${Math.round(W)}-${Math.round(H)}`;
  const gradId = `lc-grad-${Math.round(W)}`;
  const strokeHl = (vertical ? 7 : 6) * s;
  const strokeGrey = 3.5 * s;
  const labelFs = (vertical ? 30 : 30) * s;

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`, display: 'flex', flexDirection: 'column'}}>
      <SceneHeader title={title} unit={unit} />
      <div style={{height: 36 * s}} />
      <svg width={W} height={H} style={{overflow: 'visible'}}>
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={-50 * s} width={headX + 2 * s} height={H + 100 * s} />
          </clipPath>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.accent} stopOpacity={0.2} />
            <stop offset="100%" stopColor={theme.accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        {/* grid + y ticks */}
        <g opacity={gridP}>
          {ticks.map((tv, i) => (
            <g key={i}>
              <line
                x1={px0}
                x2={px1}
                y1={yOf(tv)}
                y2={yOf(tv)}
                stroke={i === 0 ? alpha(theme.ink, 0.55) : alpha(theme.ink, 0.1)}
                strokeWidth={(i === 0 ? 2 : 1.5) * s}
              />
              <text
                x={px0 - 18 * s}
                y={yOf(tv)}
                dy="0.35em"
                textAnchor="end"
                fontFamily={FONTS.mono}
                fontSize={tickFs}
                fill={alpha(theme.ink, 0.55)}
                style={TABULAR}
              >
                {fmt(tv, tickDec)}
              </text>
            </g>
          ))}
          {xTicks.map((xv, i) => (
            <g key={xv + i}>
              <line x1={xOf(xv)} x2={xOf(xv)} y1={py1} y2={py1 + 10 * s} stroke={alpha(theme.ink, 0.55)} strokeWidth={2 * s} />
              <text
                x={xOf(xv)}
                y={py1 + 20 * s + tickFs * 0.8}
                textAnchor={xOf(xv) <= px0 + 1 ? 'start' : xOf(xv) >= px1 - 1 ? 'end' : 'middle'}
                fontFamily={FONTS.mono}
                fontSize={tickFs}
                fill={alpha(theme.ink, 0.6)}
                style={TABULAR}
              >
                {xv}
              </text>
            </g>
          ))}
        </g>
        {/* series */}
        <g clipPath={`url(#${clipId})`}>
          <path
            d={`${pathOf(hlPts)} L${hlLastX},${py1} L${xOf(hlPts[0].x)},${py1} Z`}
            fill={`url(#${gradId})`}
          />
          {series.map((sr, i) =>
            i === hlIndex ? null : (
              <path
                key={i}
                d={pathOf([...sr.points].sort((a, b) => xOf(a.x) - xOf(b.x)))}
                fill="none"
                stroke={alpha(theme.muted, 0.75)}
                strokeWidth={strokeGrey}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ),
          )}
          <path d={pathOf(hlPts)} fill="none" stroke={theme.accent} strokeWidth={strokeHl} strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {/* grey end labels */}
        {series.map((sr, i) => {
          if (i === hlIndex) return null;
          const pts = [...sr.points].sort((a, b) => xOf(a.x) - xOf(b.x));
          const last = pts[pts.length - 1];
          const lx = xOf(last.x);
          return (
            <g key={i} opacity={endP}>
              <circle cx={lx} cy={yOf(last.y)} r={5 * s} fill={theme.muted} />
              <text x={lx + 18 * s} y={greyYs[i]} dy="0.35em" fontFamily={FONTS.sans} fontSize={labelFs * 0.8} fill={alpha(theme.ink, 0.6)} style={TABULAR}>
                <tspan fontWeight={600}>{fmt(last.y, valDec)}</tspan>
                <tspan dx={10 * s} fontFamily={FONTS.mono} fontSize={labelFs * 0.62} fill={alpha(theme.ink, 0.5)}>
                  {sr.name}
                </tspan>
              </text>
            </g>
          );
        })}
        {/* highlight head: dot + live value */}
        {headY !== null && p > 0 ? (
          <g>
            <circle cx={headXhl} cy={yOf(headY)} r={16 * s} fill={alpha(theme.accent, 0.18)} />
            <circle cx={headXhl} cy={yOf(headY)} r={8 * s} fill={theme.accent} stroke={theme.bg} strokeWidth={3 * s} />
            <g transform={`translate(${headXhl + 22 * s}, ${yOf(headY)})`}>
              <text
                y={endP > 0 ? -labelFs * 0.55 : 0}
                dy="0.35em"
                fontFamily={FONTS.sans}
                fontWeight={700}
                fontSize={labelFs * 1.25}
                fill={theme.accent}
                style={{...TABULAR, paintOrder: 'stroke'}}
                stroke={theme.bg}
                strokeWidth={8 * s}
                strokeLinejoin="round"
              >
                {fmt(headY, valDec)}
              </text>
              <text
                y={labelFs * 0.75}
                dy="0.35em"
                opacity={endP}
                fontFamily={FONTS.mono}
                fontSize={labelFs * 0.62}
                fill={alpha(theme.ink, 0.75)}
                style={TABULAR}
              >
                <tspan fontWeight={600} fill={up ? theme.up : theme.down}>
                  {change !== null ? `${up ? '▲' : '▼'} ${change >= 0 ? '+' : '−'}${Math.abs(change).toFixed(Math.abs(change) < 10 ? 1 : 0)}%` : ''}
                </tspan>
                <tspan dx={change !== null ? 10 * s : 0}>{hl.name}</tspan>
              </text>
            </g>
          </g>
        ) : null}
      </svg>
      <div style={{flex: 1}} />
      <SourceLine source={source} delay={drawStart + 6} />
    </AbsoluteFill>
  );
};
