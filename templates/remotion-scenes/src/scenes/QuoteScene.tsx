import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {useLayout} from '../layout';
import {enter, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

export const QuoteScene: React.FC<SceneProps> = ({props}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW} = useLayout();
  const quote = str(props.quote).replace(/^["“”]+|["“”]+$/g, '');
  const author = str(props.author);
  const source = str(props.source);
  const len = quote.length;
  const fs = (vertical ? (len < 90 ? 70 : len < 180 ? 56 : 46) : len < 90 ? 76 : len < 180 ? 60 : 48) * s;
  const words = quote.split(/\s+/).filter(Boolean);
  const stagger = Math.max(0.6, Math.min(2, 30 / Math.max(1, words.length)));
  const markP = enter(frame, 0, 16);
  const attrDelay = 8 + words.length * stagger;
  const attrP = enter(frame, attrDelay, 16);

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`, justifyContent: 'center'}}>
      <div style={{position: 'relative', maxWidth: vertical ? contentW : 1440 * s, marginLeft: 0, marginTop: 120 * s}}>
        <div
          style={{
            position: 'absolute',
            left: -14 * s,
            top: (vertical ? -210 : -200) * s,
            fontFamily: FONTS.serif,
            fontWeight: 700,
            fontSize: 300 * s,
            lineHeight: 1,
            color: theme.accent,
            opacity: markP,
            transform: `translateY(${(1 - markP) * 30 * s}px)`,
          }}
        >
          “
        </div>
        <div
          style={{
            fontFamily: FONTS.serif,
            fontStyle: 'italic',
            fontWeight: 400,
            fontSize: fs,
            lineHeight: 1.22,
            letterSpacing: '-0.01em',
            color: theme.ink,
            textWrap: 'pretty' as any,
          }}
        >
          {words.map((w, i) => {
            const p = enter(frame, 6 + i * stagger, 14);
            return (
              <span key={i} style={{opacity: 0.08 + 0.92 * p}}>
                {w}
                {i < words.length - 1 ? ' ' : ''}
              </span>
            );
          })}
        </div>
        {author || source ? (
          <div style={{display: 'flex', alignItems: 'center', gap: 22 * s, marginTop: 48 * s, opacity: attrP, transform: `translateY(${(1 - attrP) * 12 * s}px)`}}>
            <div style={{width: 56 * s, height: 4 * s, background: theme.accent}} />
            <div style={{display: 'flex', flexDirection: vertical ? 'column' : 'row', alignItems: vertical ? 'flex-start' : 'baseline', gap: (vertical ? 6 : 18) * s}}>
              {author ? <div style={{fontFamily: FONTS.sans, fontWeight: 700, fontSize: (vertical ? 36 : 32) * s, color: theme.ink}}>{author}</div> : null}
              {source ? (
                <div style={{fontFamily: FONTS.mono, fontSize: (vertical ? 24 : 22) * s, letterSpacing: '0.06em', color: alpha(theme.ink, 0.55)}}>{source}</div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
