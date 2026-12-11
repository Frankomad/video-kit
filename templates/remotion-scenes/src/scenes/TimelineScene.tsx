import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {SceneHeader} from '../components/Bits';
import {FONTS, TABULAR} from '../fonts';
import {useLayout} from '../layout';
import {easeOutCubic, enter, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

type Ev = {date: string; label: string};

export const TimelineScene: React.FC<SceneProps> = ({props, durationInFrames}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW, contentH} = useLayout();
  const title = str(props.title);
  const events: Ev[] = (Array.isArray(props.events) ? props.events : []).map((e: any) => ({date: str(e?.date), label: str(e?.label)}));
  const n = Math.max(1, events.length);
  const first = title ? 12 : 4;
  const gap = Math.max(8, Math.min(45, (durationInFrames * 0.7 - first) / n));
  const at = (i: number) => first + i * gap;
  // index of the latest revealed event
  let current = -1;
  events.forEach((_, i) => {
    if (frame >= at(i)) current = i;
  });
  const lineTo = (i: number) =>
    interpolate(frame, [at(i) - gap * 0.9, at(i)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOutCubic});

  const nodeR = (vertical ? 13 : 12) * s;
  const dateFs = (vertical ? 44 : 44) * s;
  const labelFs = (vertical ? 36 : n > 5 ? 26 : 30) * s;

  if (vertical) {
    const listH = contentH - (title ? 200 * s : 0);
    const rowH = Math.min(220 * s, listH / n);
    const x0 = 16 * s;
    // progress of the spine: reaches node i at at(i)
    let spine = 0;
    events.forEach((_, i) => (spine = Math.max(spine, i === 0 ? lineTo(0) * 0.5 : i - 1 + 0.5 + lineTo(i))));
    return (
      <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`}}>
        <SceneHeader title={title} />
        <div style={{height: 48 * s}} />
        <div style={{position: 'relative', height: rowH * n}}>
          <div style={{position: 'absolute', left: x0 - 1.5 * s, top: rowH * 0.5 - rowH * 0.5, width: 3 * s, height: Math.min(n - 0.5, spine) * rowH, background: alpha(theme.ink, 0.35)}} />
          {events.map((e, i) => {
            const p = enter(frame, at(i), 16);
            const isCur = i === current;
            return (
              <div key={i} style={{position: 'absolute', top: i * rowH, left: 0, right: 0, height: rowH, display: 'flex', alignItems: 'flex-start', paddingTop: rowH * 0.5 - dateFs * 0.62}}>
                <div
                  style={{
                    position: 'absolute',
                    left: x0 - nodeR,
                    top: rowH * 0.5 - nodeR,
                    width: nodeR * 2,
                    height: nodeR * 2,
                    borderRadius: nodeR,
                    background: isCur ? theme.accent : theme.ink,
                    boxShadow: isCur ? `0 0 0 ${10 * s}px ${alpha(theme.accent, 0.18)}` : 'none',
                    transform: `scale(${p})`,
                  }}
                />
                <div style={{marginLeft: x0 + 48 * s, opacity: p, transform: `translateX(${(1 - p) * 24 * s}px)`, display: 'flex', flexDirection: 'column', gap: 6 * s}}>
                  <div style={{fontFamily: FONTS.sans, fontWeight: 700, fontSize: dateFs, color: isCur ? theme.accent : theme.ink, letterSpacing: '-0.01em', ...TABULAR}}>{e.date}</div>
                  <div style={{fontFamily: FONTS.sans, fontWeight: 500, fontSize: labelFs, lineHeight: 1.25, color: alpha(theme.ink, 0.8)}}>{e.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  }

  // horizontal (16:9)
  const slot = contentW / n;
  const cx = (i: number) => slot * (i + 0.5);
  let lineW = 0;
  events.forEach((_, i) => {
    const target = i === 0 ? cx(0) : cx(i);
    const prev = i === 0 ? 0 : cx(i - 1);
    const p = lineTo(i);
    if (p > 0) lineW = Math.max(lineW, prev + (target - prev) * p);
  });
  if (current === events.length - 1) lineW = Math.max(lineW, interpolate(frame, [at(n - 1), at(n - 1) + 20], [cx(n - 1), contentW], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOutCubic}));
  const axisY = 110 * s;

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`}}>
      <SceneHeader title={title} />
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}}>
        <div style={{position: 'relative', height: axisY + 160 * s}}>
          <div style={{position: 'absolute', left: 0, top: axisY - 1.5 * s, width: contentW, height: 3 * s, background: alpha(theme.ink, 0.1)}} />
          <div style={{position: 'absolute', left: 0, top: axisY - 1.5 * s, width: lineW, height: 3 * s, background: alpha(theme.ink, 0.6)}} />
          {events.map((e, i) => {
            const p = enter(frame, at(i), 16);
            const isCur = i === current;
            return (
              <React.Fragment key={i}>
                <div
                  style={{
                    position: 'absolute',
                    left: cx(i) - nodeR,
                    top: axisY - nodeR,
                    width: nodeR * 2,
                    height: nodeR * 2,
                    borderRadius: nodeR,
                    background: isCur ? theme.accent : theme.ink,
                    boxShadow: isCur ? `0 0 0 ${10 * s}px ${alpha(theme.accent, 0.18)}` : 'none',
                    transform: `scale(${p})`,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: cx(i) - slot / 2,
                    width: slot,
                    bottom: `calc(100% - ${axisY - 34 * s}px)`,
                    textAlign: 'center',
                    fontFamily: FONTS.sans,
                    fontWeight: 700,
                    fontSize: dateFs,
                    color: isCur ? theme.accent : theme.ink,
                    opacity: p,
                    transform: `translateY(${(1 - p) * 16 * s}px)`,
                    ...TABULAR,
                  }}
                >
                  {e.date}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    left: cx(i) - slot / 2 + 12 * s,
                    width: slot - 24 * s,
                    top: axisY + 38 * s,
                    textAlign: 'center',
                    fontFamily: FONTS.sans,
                    fontWeight: 500,
                    fontSize: labelFs,
                    lineHeight: 1.28,
                    color: alpha(theme.ink, 0.8),
                    opacity: p,
                    transform: `translateY(${(1 - p) * -10 * s}px)`,
                    textWrap: 'balance' as any,
                  }}
                >
                  {e.label}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
