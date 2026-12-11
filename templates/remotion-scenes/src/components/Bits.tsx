import React from 'react';
import {useCurrentFrame} from 'remotion';
import {FONTS} from '../fonts';
import {useLayout} from '../layout';
import {enter} from '../motion';
import {alpha, useTheme} from '../theme';

/** Small uppercase mono kicker with an accent tick. */
export const Kicker: React.FC<{text: string; delay?: number; color?: string; size?: number}> = ({text, delay = 0, color, size}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical} = useLayout();
  const p = enter(frame, delay, 14);
  const fs = size ?? (vertical ? 30 : 24) * s;
  if (!text) return null;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: fs * 0.6,
        fontFamily: FONTS.mono,
        fontWeight: 500,
        fontSize: fs,
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
        color: color ?? theme.accent,
        opacity: p,
        transform: `translateY(${(1 - p) * 12 * s}px)`,
      }}
    >
      <span style={{width: fs * 1.6 * p, height: fs * 0.22, background: color ?? theme.accent, display: 'inline-block'}} />
      <span>{text}</span>
    </div>
  );
};

/** The small "Source: …" line every data scene carries. */
export const SourceLine: React.FC<{source?: string; delay?: number; style?: React.CSSProperties}> = ({source, delay = 12, style}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical} = useLayout();
  if (!source) return null;
  const p = enter(frame, delay, 18);
  return (
    <div
      style={{
        fontFamily: FONTS.mono,
        fontSize: (vertical ? 24 : 19) * s,
        letterSpacing: '0.06em',
        color: alpha(theme.ink, 0.6),
        opacity: p,
        display: 'flex',
        alignItems: 'center',
        gap: 12 * s,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        ...style,
      }}
    >
      <span style={{textTransform: 'uppercase', letterSpacing: '0.14em', color: alpha(theme.ink, 0.45)}}>Source</span>
      <span style={{width: 18 * s, height: 1.5 * s, background: alpha(theme.ink, 0.35), flexShrink: 0}} />
      <span style={{overflow: 'hidden', textOverflow: 'ellipsis'}}>{source}</span>
    </div>
  );
};

/** Inline marker-highlighter sweep behind text (works across wrapped lines). */
export const Marker: React.FC<{children: React.ReactNode; progress: number; color: string}> = ({children, progress, color}) => (
  <span
    style={{
      backgroundImage: `linear-gradient(${color}, ${color})`,
      backgroundRepeat: 'no-repeat',
      backgroundSize: `${Math.max(0, Math.min(1, progress)) * 100}% 38%`,
      backgroundPosition: '0 88%',
      WebkitBoxDecorationBreak: 'clone',
      boxDecorationBreak: 'clone',
      padding: '0 0.08em',
    }}
  >
    {children}
  </span>
);

/** Words that rise out of a clipped line, staggered. */
export const RiseWords: React.FC<{text: string; delay?: number; stagger?: number; dur?: number; lineHeight?: number}> = ({
  text,
  delay = 0,
  stagger = 2.5,
  dur = 16,
  lineHeight = 1.08,
}) => {
  const frame = useCurrentFrame();
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((w, i) => {
        const p = enter(frame, delay + i * stagger, dur);
        return (
          <span
            key={i}
            style={{display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', lineHeight, paddingBottom: '0.12em', marginBottom: '-0.12em'}}
          >
            <span style={{display: 'inline-block', transform: `translateY(${(1 - p) * 105}%)`, opacity: Math.min(1, p * 1.6)}}>
              {w}
              {i < words.length - 1 ? ' ' : ''}
            </span>
          </span>
        );
      })}
    </>
  );
};

/** Scene title block used by chart / list scenes: serif title + mono unit line. */
export const SceneHeader: React.FC<{title?: string; unit?: string; kicker?: string; delay?: number}> = ({title, unit, kicker, delay = 0}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical} = useLayout();
  const pu = enter(frame, delay + 8, 16);
  return (
    <div style={{display: 'flex', flexDirection: 'column', gap: 14 * s}}>
      {kicker ? <Kicker text={kicker} delay={delay} /> : null}
      {title ? (
        <div
          style={{
            fontFamily: FONTS.serif,
            fontWeight: 600,
            fontSize: (vertical ? 76 : 64) * s,
            lineHeight: 1.06,
            letterSpacing: '-0.015em',
            color: theme.ink,
            textWrap: 'balance' as any,
          }}
        >
          <RiseWords text={title} delay={delay} stagger={2} />
        </div>
      ) : null}
      {unit ? (
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: (vertical ? 26 : 22) * s,
            letterSpacing: '0.04em',
            color: alpha(theme.ink, 0.55),
            opacity: pu,
          }}
        >
          {unit}
        </div>
      ) : null}
    </div>
  );
};
