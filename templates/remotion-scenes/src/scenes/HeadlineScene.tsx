import React from 'react';
import {AbsoluteFill, interpolate, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {Marker} from '../components/Bits';
import {FONTS} from '../fonts';
import {useLayout} from '../layout';
import {enter, settle, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const prettyDate = (d: string): string => {
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(d.trim());
  if (!m) return d;
  const mon = MONTHS[parseInt(m[2], 10) - 1];
  if (!mon) return d;
  return m[3] ? `${parseInt(m[3], 10)} ${mon} ${m[1]}` : `${mon} ${m[1]}`;
};

/** Jagged "torn" bottom edge as a CSS polygon. */
const tornClip = (seed: string, teeth = 46): string => {
  const pts: string[] = ['0% 0%', '100% 0%'];
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 100;
    const y = 100 - (i % 2 === 0 ? 0 : 1.2 + random(`${seed}-${i}`) * 1.8) - random(`${seed}-j${i}`) * 0.8;
    pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }
  return `polygon(${pts.join(', ')})`;
};

export const HeadlineScene: React.FC<SceneProps> = ({props, id}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW} = useLayout();

  const headline = str(props.headline, 'Headline');
  const outlet = str(props.outlet);
  const date = prettyDate(str(props.date));
  const cardW = vertical ? contentW + 20 * s : 1260 * s;
  const len = headline.length;
  const hFs = (vertical ? (len > 110 ? 54 : len > 70 ? 62 : 70) : len > 110 ? 54 : len > 70 ? 62 : 72) * s;

  const drop = settle(frame, fps, 0, 26);
  const rot = interpolate(drop, [0, 1], [-4.5, -1.3]);
  const ty = interpolate(drop, [0, 1], [90 * s, 0]);
  const markerP = enter(frame, 22, 20);
  const tapeP = enter(frame, 14, 10);
  const shadowK = interpolate(drop, [0, 1], [1.6, 1]);
  const bodyLines = vertical ? [0.94, 0.88, 0.97, 0.62] : [0.97, 0.91, 0.95, 0.58];

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`, justifyContent: 'center', alignItems: 'center'}}>
      <div
        style={{
          position: 'relative',
          width: cardW,
          transform: `translateY(${ty}px) rotate(${rot}deg)`,
          opacity: Math.min(1, drop * 2.5),
          filter: `drop-shadow(0 ${24 * s * shadowK}px ${34 * s * shadowK}px ${alpha(theme.ink, 0.2)}) drop-shadow(0 ${2 * s}px ${4 * s}px ${alpha(theme.ink, 0.12)})`,
        }}
      >
        <div
          style={{
            background: '#FCFAF5',
            clipPath: tornClip(id),
            padding: `${52 * s}px ${64 * s}px ${88 * s}px`,
            display: 'flex',
            flexDirection: 'column',
            gap: 26 * s,
            backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.6), rgba(0,0,0,0) 30%), linear-gradient(90deg, ${alpha(theme.ink, 0.02)}, rgba(0,0,0,0) 12%, rgba(0,0,0,0) 88%, ${alpha(theme.ink, 0.03)})`,
          }}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 24 * s, flexWrap: 'wrap'}}>
            <div style={{fontFamily: FONTS.mono, fontWeight: 600, fontSize: (vertical ? 28 : 24) * s, letterSpacing: '0.16em', textTransform: 'uppercase', color: theme.ink}}>
              {outlet}
            </div>
            <div style={{fontFamily: FONTS.mono, fontSize: (vertical ? 26 : 22) * s, letterSpacing: '0.06em', color: alpha(theme.ink, 0.55)}}>{date}</div>
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 5 * s}}>
            <div style={{height: 3 * s, background: theme.ink}} />
            <div style={{height: 1 * s, background: theme.ink}} />
          </div>
          <div
            style={{
              fontFamily: FONTS.serif,
              fontWeight: 600,
              fontSize: hFs,
              lineHeight: 1.12,
              letterSpacing: '-0.015em',
              color: theme.ink,
              textWrap: 'balance' as any,
              marginTop: 6 * s,
            }}
          >
            <Marker progress={markerP} color={alpha(theme.accent, 0.3)}>
              {headline}
            </Marker>
          </div>
          <div style={{display: 'flex', flexDirection: 'column', gap: 16 * s, marginTop: 14 * s}}>
            {bodyLines.map((w, i) => (
              <div key={i} style={{height: 12 * s, width: `${w * 100}%`, background: alpha(theme.ink, 0.075), borderRadius: 2 * s}} />
            ))}
          </div>
        </div>
        {/* tape */}
        <div
          style={{
            position: 'absolute',
            top: -22 * s,
            left: '50%',
            width: 200 * s,
            height: 50 * s,
            transform: `translateX(-50%) rotate(2.5deg) scale(${0.9 + 0.1 * tapeP})`,
            opacity: tapeP * 0.9,
            background: 'linear-gradient(90deg, rgba(236,226,200,0.82), rgba(245,238,218,0.72), rgba(236,226,200,0.82))',
            boxShadow: `0 ${1 * s}px ${3 * s}px rgba(0,0,0,0.08)`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
