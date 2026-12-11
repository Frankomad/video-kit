import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Kicker, RiseWords} from '../components/Bits';
import {FONTS} from '../fonts';
import {useLayout} from '../layout';
import {enter} from '../motion';
import {alpha, useTheme} from '../theme';
import {str} from '../motion';
import type {SceneProps} from './common';

export const TitleScene: React.FC<SceneProps> = ({props}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW} = useLayout();
  const title = str(props.title, 'Untitled');
  const kicker = str(props.kicker);
  const subtitle = str(props.subtitle);
  const words = title.split(/\s+/).length;
  const long = title.length > 48;
  const fs = vertical ? (long ? 104 : 128) * s : (long ? 104 : 132) * s;
  const ruleP = enter(frame, 4 + words * 3, 22);
  const subP = enter(frame, 10 + words * 3, 18);

  return (
    <AbsoluteFill
      style={{
        padding: `${top}px ${margin}px ${bottom}px`,
        justifyContent: vertical ? 'center' : 'center',
      }}
    >
      <div style={{display: 'flex', flexDirection: 'column', gap: 36 * s, maxWidth: vertical ? contentW : 1480 * s}}>
        <Kicker text={kicker} delay={0} size={(vertical ? 34 : 28) * s} />
        <div
          style={{
            fontFamily: FONTS.serif,
            fontWeight: 600,
            fontSize: fs,
            lineHeight: 1.02,
            letterSpacing: '-0.025em',
            color: theme.ink,
            textWrap: 'balance' as any,
            fontVariationSettings: '"opsz" 144',
          }}
        >
          <RiseWords text={title} delay={4} stagger={3} dur={18} lineHeight={1.02} />
        </div>
        <div style={{height: 8 * s, width: (vertical ? 260 : 320) * s * ruleP, background: theme.accent, marginTop: 8 * s}} />
        {subtitle ? (
          <div
            style={{
              fontFamily: FONTS.sans,
              fontSize: (vertical ? 40 : 34) * s,
              lineHeight: 1.35,
              color: alpha(theme.ink, 0.72),
              opacity: subP,
              transform: `translateY(${(1 - subP) * 14 * s}px)`,
              maxWidth: 1100 * s,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
