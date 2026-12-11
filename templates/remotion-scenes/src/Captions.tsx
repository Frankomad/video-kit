import React, {useMemo} from 'react';
import {useStyle} from './styles';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONTS} from './fonts';
import {useLayout} from './layout';
import {alpha, useTheme} from './theme';
import type {Word} from './types';

type Page = {startMs: number; endMs: number; words: Word[]};

const MAX_WORDS = 6;
const GAP_MS = 600;
const HOLD_MS = 350;

/** Group words into caption pages: ≤6 words, break on pauses > 600 ms and after sentence ends. */
export const paginate = (words: Word[]): Page[] => {
  const clean = words
    .filter((w) => w && typeof w.text === 'string' && w.text.trim() && Number.isFinite(w.startMs))
    .map((w) => ({text: w.text.trim(), startMs: Number(w.startMs), endMs: Number.isFinite(w.endMs) ? Number(w.endMs) : Number(w.startMs) + 250}))
    .sort((a, b) => a.startMs - b.startMs);
  const pages: Page[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) pages.push({startMs: cur[0].startMs, endMs: cur[cur.length - 1].endMs, words: cur});
    cur = [];
  };
  const endsSentence = (t: string) => /[.!?…]["”’)]?$/.test(t);
  // words left in the current sentence starting at i (stops at a pause or sentence end)
  const leftInSentence = (i: number) => {
    let k = i;
    while (k < clean.length) {
      if (k > i && clean[k].startMs - clean[k - 1].endMs > GAP_MS) break;
      if (endsSentence(clean[k].text)) return k - i + 1;
      k++;
    }
    return k - i;
  };
  clean.forEach((w, i) => {
    const prev = clean[i - 1];
    const pause = prev && w.startMs - prev.endMs > GAP_MS;
    const sentence = prev && endsSentence(prev.text);
    // full page → break, unless only 1–2 words of the sentence would be orphaned
    const full = cur.length >= MAX_WORDS && !(leftInSentence(i) <= 2 && cur.length < MAX_WORDS + 2);
    if (cur.length && (full || pause || sentence)) flush();
    cur.push(w);
  });
  flush();
  // a page stays up until the next one starts (or a short hold after its last word)
  return pages.map((p, i) => {
    const next = pages[i + 1];
    const hold = p.endMs + HOLD_MS;
    return {...p, endMs: next ? Math.min(next.startMs, Math.max(hold, p.endMs)) : hold};
  });
};

export const Captions: React.FC<{words: Word[]}> = ({words}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const {s, vertical, margin, captionBottom} = useLayout();
  const pages = useMemo(() => paginate(words), [words]);
  const ms = (frame / fps) * 1000;
  const page = pages.find((p) => ms >= p.startMs - 60 && ms < p.endMs);
  if (!page) return null;

  const since = ms - (page.startMs - 60);
  const inP = interpolate(since, [0, 140], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const fs = (vertical ? 60 : 44) * s;
  const st = useStyle();
  const box: React.CSSProperties =
    st.captions === 'solid'
      ? {background: alpha(theme.ink === '#0B0B0B' ? '#0B0B0B' : '#000000', 0.82), color: '#FFFFFF', borderRadius: st.radius * s, boxShadow: 'none'}
      : st.captions === 'none'
        ? {background: 'transparent', color: theme.ink, boxShadow: 'none', textShadow: `0 ${2 * s}px ${12 * s}px rgba(0,0,0,0.85)`}
        : {};
  const baseInk = (box.color as string) || theme.ink;

  // active word: the last word whose start has passed
  let active = -1;
  page.words.forEach((w, i) => {
    if (ms >= w.startMs - 40) active = i;
  });

  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', pointerEvents: 'none'}}>
      <div
        style={{
          marginBottom: captionBottom,
          maxWidth: vertical ? `calc(100% - ${margin * 2}px)` : 1500 * s,
          padding: vertical ? `${18 * s}px ${30 * s}px` : `${14 * s}px ${30 * s}px`,
          background: alpha(theme.bg, 0.94),
          borderRadius: 10 * s,
          boxShadow: `0 ${8 * s}px ${28 * s}px ${alpha(theme.ink, 0.16)}, 0 0 0 ${1 * s}px ${alpha(theme.ink, 0.06)}`,
          textAlign: 'center',
          fontFamily: FONTS.sans,
          fontWeight: 700,
          fontSize: fs,
          lineHeight: 1.2,
          letterSpacing: '-0.012em',
          color: theme.ink,
          opacity: inP,
          transform: `translateY(${(1 - inP) * 10 * s}px)`,
          textWrap: 'balance' as any,
          ...box,
        }}
      >
        {page.words.map((w, i) => {
          const isActive = i === active;
          return (
            <span key={i} style={{color: isActive ? theme.accent : baseInk}}>
              {w.text}
              {i < page.words.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
