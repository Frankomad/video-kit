import React from 'react';
import {useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {useLayout} from '../layout';
import {enter} from '../motion';
import {alpha, useTheme} from '../theme';

/** Caption lower-third for image / video scenes: paper tab with an accent bar. */
export const LowerThird: React.FC<{text: string; delay?: number}> = ({text, delay = 10}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical, margin, bottom} = useLayout();
  if (!text) return null;
  const p = enter(frame, delay, 18);
  const tp = enter(frame, delay + 5, 16);
  return (
    <div
      style={{
        position: 'absolute',
        left: margin,
        bottom: bottom + (vertical ? 10 : 0) * s,
        maxWidth: vertical ? `calc(100% - ${margin * 2}px)` : 1100 * s,
        display: 'flex',
        alignItems: 'stretch',
        transform: `translateX(${(1 - p) * -40 * s}px)`,
        opacity: p,
        boxShadow: `0 ${10 * s}px ${30 * s}px ${alpha('#000000', 0.18)}`,
      }}
    >
      <div style={{width: 8 * s, background: theme.accent, flexShrink: 0}} />
      <div
        style={{
          background: alpha(theme.bg, 0.96),
          padding: `${18 * s}px ${28 * s}px`,
          fontFamily: FONTS.sans,
          fontWeight: 600,
          fontSize: (vertical ? 36 : 32) * s,
          lineHeight: 1.25,
          color: theme.ink,
        }}
      >
        <span style={{opacity: tp}}>{text}</span>
      </div>
    </div>
  );
};
