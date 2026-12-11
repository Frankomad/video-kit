import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {SceneHeader, SourceLine} from '../components/Bits';
import {estimateLines} from '../chart-utils';
import {FONTS, TABULAR} from '../fonts';
import {useLayout} from '../layout';
import {autoDecimals, enter, fmt, num, str} from '../motion';
import {alpha, useTheme} from '../theme';
import type {SceneProps} from './common';

type Item = {label: string; value: number; highlight: boolean};

export const BarsScene: React.FC<SceneProps> = ({props}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const {s, vertical, margin, top, bottom, contentW, contentH} = useLayout();

  const title = str(props.title);
  const unit = str(props.unit);
  const source = str(props.source);
  const hlProp = props.highlight;
  const hlSet = new Set<string>(Array.isArray(hlProp) ? hlProp.map((x: unknown) => str(x)) : hlProp ? [str(hlProp)] : []);
  let items: Item[] = (Array.isArray(props.items) ? props.items : []).map((it: any, i: number) => ({
    label: str(it?.label, `#${i + 1}`),
    value: num(it?.value, 0),
    highlight: it?.highlight === true || hlSet.has(str(it?.label)),
  }));
  if (items.length && !items.some((it) => it.highlight)) items = items.map((it, i) => ({...it, highlight: i === 0}));
  const decimals = props.decimals !== undefined ? Math.round(num(props.decimals, 0)) : autoDecimals(items.map((i) => i.value));
  const shortUnit = unit && unit.length <= 3 ? unit : '';

  const titleFs = (vertical ? 76 : 64) * s;
  const headerH =
    (title ? estimateLines(title, titleFs, contentW, 0.5) * titleFs * 1.06 : 0) + (unit ? (vertical ? 26 : 22) * s * 1.4 + 14 * s : 0) + 56 * s;
  const sourceH = source ? 52 * s : 0;
  const availH = contentH - headerH - sourceH;
  const n = Math.max(1, items.length);
  const rowH = Math.min((vertical ? 150 : 96) * s, availH / n);
  const barH = vertical ? rowH * 0.36 : rowH * 0.56;
  const labelFs = Math.min((vertical ? 36 : 30) * s, rowH * (vertical ? 0.3 : 0.36));
  const valueFs = labelFs * 1.02;

  const labelW = vertical ? 0 : 300 * s;
  const valueW = (vertical ? 200 : 190) * s;
  const maxPos = Math.max(0, ...items.map((i) => i.value));
  const maxNeg = Math.max(0, ...items.map((i) => -i.value));
  const hasNeg = maxNeg > 0;
  const trackW = contentW - labelW - valueW - (hasNeg ? valueW : 0);
  const total = maxPos + maxNeg || 1;
  const zeroX = (hasNeg ? valueW : 0) + (maxNeg / total) * trackW;
  const pxPer = trackW / total;

  return (
    <AbsoluteFill style={{padding: `${top}px ${margin}px ${bottom}px`, display: 'flex', flexDirection: 'column'}}>
      <SceneHeader title={title} unit={unit} />
      <div style={{height: 40 * s}} />
      <div style={{position: 'relative', display: 'flex', flexDirection: 'column'}}>
        {items.map((it, i) => {
          const delay = 8 + i * 4;
          const p = enter(frame, delay, 22);
          const rowP = enter(frame, delay - 4, 12);
          const w = Math.abs(it.value) * pxPer * p;
          const neg = it.value < 0;
          const color = neg ? (it.highlight ? theme.down : alpha(theme.down, 0.5)) : it.highlight ? theme.accent : alpha(theme.muted, 0.55);
          const valColor = neg ? theme.down : it.highlight ? theme.ink : alpha(theme.ink, 0.7);
          const valueText = `${neg ? '▼ ' : ''}${fmt(it.value * p, decimals)}${shortUnit}`;
          const labelEl = (
            <div
              style={{
                fontFamily: FONTS.sans,
                fontWeight: it.highlight ? 700 : 500,
                fontSize: labelFs,
                color: it.highlight ? theme.ink : alpha(theme.ink, 0.72),
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                opacity: rowP,
              }}
            >
              {it.label}
            </div>
          );
          return (
            <div key={i} style={{height: rowH, display: 'flex', flexDirection: vertical ? 'column' : 'row', justifyContent: 'center', alignItems: vertical ? 'stretch' : 'center', gap: vertical ? 10 * s : 0}}>
              {vertical ? labelEl : <div style={{width: labelW, paddingRight: 28 * s, textAlign: 'right'}}>{labelEl}</div>}
              <div style={{position: 'relative', width: contentW - labelW, height: barH}}>
                {/* zero axis */}
                <div style={{position: 'absolute', left: zeroX - 1 * s, top: -rowH * 0.18, width: 2 * s, height: barH + rowH * 0.36, background: alpha(theme.ink, 0.45), opacity: rowP}} />
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    height: barH,
                    left: neg ? zeroX - w : zeroX,
                    width: w,
                    background: color,
                    borderRadius: neg ? `${3 * s}px 0 0 ${3 * s}px` : `0 ${3 * s}px ${3 * s}px 0`,
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    top: barH / 2,
                    transform: 'translateY(-50%)',
                    ...(neg ? {right: contentW - labelW - (zeroX - w) + 16 * s} : {left: zeroX + w + 16 * s}),
                    fontFamily: FONTS.sans,
                    fontWeight: it.highlight ? 700 : 600,
                    fontSize: valueFs,
                    color: valColor,
                    whiteSpace: 'nowrap',
                    opacity: enter(frame, delay + 2, 10),
                    ...TABULAR,
                  }}
                >
                  {valueText}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{flex: 1}} />
      <SourceLine source={source} delay={14 + items.length * 4} />
    </AbsoluteFill>
  );
};
