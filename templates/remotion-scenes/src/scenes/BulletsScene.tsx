import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {SceneHeader} from '../components/Bits';
import {FONTS, TABULAR} from '../fonts';
import {useLayout} from '../layout';
import {enter, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

export const BulletsScene: React.FC<SceneProps> = ({props, durationInFrames}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW} = useLayout();
  const title = str(props.title);
  const items: string[] = (Array.isArray(props.items) ? props.items : []).map((x: unknown) => str(x)).filter(Boolean);
  const n = Math.max(1, items.length);
  const first = title ? 14 : 4;
  const gap = Math.max(6, Math.min(36, (durationInFrames * 0.6 - first) / n));
  const longest = Math.max(0, ...items.map((i) => i.length));
  const fs = (vertical ? (longest > 60 ? 42 : 50) : longest > 70 ? 40 : n > 5 ? 42 : 50) * s;

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`, justifyContent: vertical ? 'center' : 'center'}}>
      <div style={{maxWidth: vertical ? contentW : 1400 * s, display: 'flex', flexDirection: 'column'}}>
        <SceneHeader title={title} />
        <div style={{height: (vertical ? 48 : 40) * s}} />
        {items.map((it, i) => {
          const d = first + i * gap;
          const p = enter(frame, d, 16);
          const ruleP = enter(frame, d - 2, 20);
          // the newest item stays full strength, earlier ones settle back a little
          const nextAt = first + (i + 1) * gap;
          const dim = i < items.length - 1 ? interpolate(frame, [nextAt, nextAt + 10], [1, 0.7], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
          return (
            <div key={i} style={{position: 'relative', padding: `${(vertical ? 26 : 22) * s}px 0`}}>
              <div style={{position: 'absolute', top: 0, left: 0, height: 1.5 * s, width: `${ruleP * 100}%`, background: alpha(theme.ink, 0.16)}} />
              <div style={{display: 'flex', gap: 32 * s, alignItems: 'baseline', opacity: p * dim, transform: `translateX(${(1 - p) * 28 * s}px)`}}>
                <div style={{fontFamily: FONTS.mono, fontWeight: 600, fontSize: fs * 0.55, color: theme.accent, letterSpacing: '0.04em', minWidth: fs * 1.1, ...TABULAR}}>
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div style={{fontFamily: FONTS.sans, fontWeight: 500, fontSize: fs, lineHeight: 1.25, letterSpacing: '-0.01em', color: theme.ink, textWrap: 'pretty' as any}}>{it}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
