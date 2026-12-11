import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Marker, SourceLine} from '../components/Bits';
import {FONTS, TABULAR} from '../fonts';
import {useLayout} from '../layout';
import {easeOutCubic, enter, fmt, num, settle, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

export const BigNumberScene: React.FC<SceneProps> = ({props, durationInFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW} = useLayout();

  const value = num(props.value, 0);
  const decimals = Math.max(0, Math.round(num(props.decimals, 0)));
  const prefix = str(props.prefix);
  const suffix = str(props.suffix);
  const label = str(props.label);
  const source = str(props.source);
  const kicker = str(props.kicker);

  // Count-up lands ~1 s after scene start (never later than 70% of the scene).
  const land = Math.min(Math.round(fps * 1.0), Math.max(8, Math.round(durationInFrames * 0.7)));
  const startC = Math.min(4, land - 2);
  const t = interpolate(frame, [startC, land], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOutCubic});
  const shown = value * t;
  const text = fmt(shown, decimals);
  const finalText = fmt(value, decimals);

  const appear = settle(frame, fps, 0, 20);
  const labelP = enter(frame, land - 6, 18);
  const markerP = enter(frame, land + 4, 16);
  const landed = frame >= land;
  // tiny "tick" when the number lands
  const pop = interpolate(frame, [land, land + 4, land + 12], [1, 1.018, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  // size the number so the final value fits the width
  const chars = (prefix + finalText + suffix).length;
  const maxFs = (vertical ? 420 : 400) * s;
  const fitFs = (contentW / Math.max(3, chars * 0.62 + (suffix ? 0 : 0))) * 1.0;
  const fs = Math.min(maxFs, fitFs);
  const isNeg = value < 0;

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`}}>
      <div style={{flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 28 * s}}>
        {kicker ? (
          <div style={{fontFamily: FONTS.mono, fontSize: (vertical ? 30 : 24) * s, letterSpacing: '0.16em', textTransform: 'uppercase', color: theme.accent, opacity: enter(frame, 0, 12)}}>
            {kicker}
          </div>
        ) : null}
        <div
          style={{
            fontFamily: FONTS.sans,
            fontWeight: 700,
            fontSize: fs,
            lineHeight: 0.9,
            letterSpacing: '-0.045em',
            color: theme.ink,
            ...TABULAR,
            display: 'flex',
            alignItems: 'baseline',
            opacity: appear,
            transform: `translateY(${(1 - appear) * 40 * s}px) scale(${pop})`,
            transformOrigin: 'left bottom',
            whiteSpace: 'nowrap',
          }}
        >
          {prefix ? <span style={{fontSize: '0.62em', color: alpha(theme.ink, 0.85), marginRight: '0.04em'}}>{prefix}</span> : null}
          <span style={{color: isNeg ? theme.down : theme.ink}}>{text}</span>
          {suffix ? (
            <span style={{fontSize: suffix.length > 2 ? '0.42em' : '0.62em', color: theme.accent, marginLeft: suffix.length > 2 ? '0.18em' : '0.03em', letterSpacing: '-0.02em'}}>
              {suffix}
            </span>
          ) : null}
        </div>
        {label ? (
          <div
            style={{
              fontFamily: FONTS.serif,
              fontWeight: 500,
              fontSize: (vertical ? 62 : 58) * s,
              lineHeight: 1.18,
              color: theme.ink,
              opacity: labelP,
              transform: `translateY(${(1 - labelP) * 16 * s}px)`,
              maxWidth: vertical ? contentW : 1300 * s,
              textWrap: 'balance' as any,
            }}
          >
            <Marker progress={landed ? markerP : 0} color={alpha(theme.accent, 0.28)}>
              {label}
            </Marker>
          </div>
        ) : null}
      </div>
      <SourceLine source={source} delay={land} />
    </AbsoluteFill>
  );
};
