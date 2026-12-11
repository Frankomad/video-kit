import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {alpha, useTheme} from '../theme';
import {useStyle} from '../styles';

/** Warm paper background: flat colour + fibre texture + soft vignette. Sits under every scene. */
export const PaperBackground: React.FC = () => {
  const theme = useTheme();
  const style = useStyle();
  const {width, height} = useVideoConfig();
  if (style.background === 'clean') return <AbsoluteFill style={{backgroundColor: theme.bg}} />;
  if (style.background === 'grid') {
    const step = Math.round(width / 24);
    return (
      <AbsoluteFill style={{backgroundColor: theme.bg}}>
        <AbsoluteFill
          style={{
            backgroundImage: `linear-gradient(${alpha(theme.ink, 0.045)} 1px, transparent 1px), linear-gradient(90deg, ${alpha(theme.ink, 0.045)} 1px, transparent 1px)`,
            backgroundSize: `${step}px ${step}px`,
          }}
        />
        <AbsoluteFill style={{background: `radial-gradient(ellipse 80% 70% at 50% 40%, ${alpha(theme.accent, 0.06)} 0%, rgba(0,0,0,0) 60%)`}} />
      </AbsoluteFill>
    );
  }
  if (style.background === 'glow') {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: theme.bg,
          background: `radial-gradient(ellipse 70% 60% at 75% 20%, ${alpha(theme.accent, 0.14)} 0%, rgba(0,0,0,0) 60%), radial-gradient(ellipse 90% 80% at 10% 100%, ${alpha(theme.up, 0.1)} 0%, rgba(0,0,0,0) 55%), ${theme.bg}`,
        }}
      />
    );
  }
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
        <filter id="paper-fibre" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.0035" numOctaves={4} seed={7} />
          <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.34  0 0 0 0 0.22  0 0 0 0.9 -0.3" />
        </filter>
        <filter id="paper-tooth" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={3} />
          <feColorMatrix type="matrix" values="0 0 0 0 0.3  0 0 0 0 0.25  0 0 0 0 0.2  0 0 0 0.5 -0.15" />
        </filter>
        <rect width="100%" height="100%" filter="url(#paper-fibre)" opacity={0.2} />
        <rect width="100%" height="100%" filter="url(#paper-tooth)" opacity={0.35} />
      </svg>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 85% 75% at 50% 45%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 55%, ${alpha('#5A4632', 0.1)} 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** Animated film grain over the whole frame (including stills and video). */
export const Grain: React.FC<{opacity?: number}> = ({opacity = 0.09}) => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const seed = Math.floor(frame / 2) % 97; // grain re-rolls every 2 frames (film-like 15 fps grain)
  return (
    <AbsoluteFill style={{pointerEvents: 'none', mixBlendMode: 'multiply', opacity}}>
      <svg width={width} height={height}>
        <filter id={`grain-${seed}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={1} seed={seed} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="1" />
          </feComponentTransfer>
        </filter>
        <rect width="100%" height="100%" filter={`url(#grain-${seed})`} />
      </svg>
    </AbsoluteFill>
  );
};
