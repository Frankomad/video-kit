import React from 'react';
import {AbsoluteFill, Audio, Easing, interpolate, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {resolveAsset} from './assets';
import {Captions} from './Captions';
import {Grain, PaperBackground} from './components/Paper';
import {Placeholder, SceneErrorBoundary} from './components/Placeholder';
import {applyStyle, FONTS} from './fonts';
import {StyleContext} from './styles';
import {BrandOnContext, CaptionsOnContext, useLayout} from './layout';
import {BarsScene} from './scenes/BarsScene';
import {BigNumberScene} from './scenes/BigNumberScene';
import type {SceneProps} from './scenes/common';
import {BulletsScene} from './scenes/BulletsScene';
import {HeadlineScene} from './scenes/HeadlineScene';
import {ImageScene} from './scenes/ImageScene';
import {LineChartScene} from './scenes/LineChartScene';
import {QuoteScene} from './scenes/QuoteScene';
import {TimelineScene} from './scenes/TimelineScene';
import {TitleScene} from './scenes/TitleScene';
import {VideoScene} from './scenes/VideoScene';
import {alpha, resolveTheme, ThemeContext, useTheme} from './theme';
import {timeScenes} from './timing';
import type {VideoProps} from './types';

export const SCENES: Record<string, React.FC<SceneProps>> = {
  title: TitleScene,
  bignumber: BigNumberScene,
  linechart: LineChartScene,
  bars: BarsScene,
  headline: HeadlineScene,
  quote: QuoteScene,
  bullets: BulletsScene,
  timeline: TimelineScene,
  image: ImageScene,
  video: VideoScene,
};

/** Crossfade length between scenes, in frames. */
export const FADE = 8;

/**
 * Crossfade: the outgoing scene drops away fast (ease-out) while the incoming one comes up slowly (ease-in),
 * so two transparent layouts are never both legible at the same time.
 */
const SceneShell: React.FC<{fadeIn: boolean; fadeOutAt: number | null; children: React.ReactNode}> = ({fadeIn, fadeOutAt, children}) => {
  const frame = useCurrentFrame();
  const out = fadeOutAt === null ? 1 : interpolate(frame, [fadeOutAt, fadeOutAt + FADE], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const inn = fadeIn ? interpolate(frame, [0, FADE], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.quad)}) : 1;
  return <AbsoluteFill style={{opacity: out * inn}}>{children}</AbsoluteFill>;
};

const BrandMark: React.FC<{text: string}> = ({text}) => {
  const theme = useTheme();
  const {s, vertical, margin} = useLayout();
  return (
    <div
      style={{
        position: 'absolute',
        top: (vertical ? 110 : 40) * s,
        left: margin,
        display: 'flex',
        alignItems: 'center',
        gap: 12 * s,
        fontFamily: FONTS.mono,
        fontWeight: 600,
        fontSize: (vertical ? 24 : 18) * s,
        letterSpacing: '0.2em',
        textTransform: 'uppercase',
        color: alpha(theme.ink, 0.7),
        padding: `${6 * s}px ${10 * s}px`,
        background: alpha(theme.bg, 0.7),
        borderRadius: 4 * s,
      }}
    >
      <span style={{width: 12 * s, height: 12 * s, background: theme.accent, display: 'inline-block'}} />
      {text}
    </div>
  );
};

const musicEnvelope = (fps: number, total: number): number[] => {
  const a = Math.min(fps, Math.max(1, Math.floor(total / 4)));
  const c = Math.max(a + 1, total - Math.round(fps * 1.5));
  return [0, a, c, Math.max(c + 1, total)];
};

export const SceneVideo: React.FC<VideoProps> = (props) => {
  const {fps, durationInFrames} = useVideoConfig();
  const style = applyStyle(props.style);
  const theme = resolveTheme({...style.theme, ...(props.theme || {})});
  const scenes = timeScenes(props.scenes, fps, durationInFrames);
  const words = Array.isArray(props.words) ? props.words : [];
  const captionsOn = Boolean(props.captions) && words.length > 0;
  const music = props.music && typeof props.music === 'object' && props.music.src ? props.music : null;
  const musicVol = music ? Math.max(0, Math.min(1, Number(music.volume ?? 0.12))) : 0;

  return (
    <StyleContext.Provider value={style}>
    <ThemeContext.Provider value={theme}>
      <CaptionsOnContext.Provider value={captionsOn}>
      <BrandOnContext.Provider value={Boolean(theme.brand)}>
        <AbsoluteFill style={{backgroundColor: theme.bg}}>
          <PaperBackground />
          {scenes.map((sc, i) => {
            const isLast = i === scenes.length - 1;
            const Comp = SCENES[String(sc.type).toLowerCase()];
            return (
              <Sequence
                key={sc.id + i}
                name={`${sc.id} · ${sc.type}`}
                from={sc.from}
                durationInFrames={sc.durationInFrames + (isLast ? 0 : FADE)}
                premountFor={Math.round(fps)}
              >
                <SceneShell fadeIn={i > 0} fadeOutAt={isLast ? null : sc.durationInFrames}>
                  <SceneErrorBoundary type={sc.type} id={sc.id}>
                    {Comp ? (
                      <Comp
                        props={sc.props}
                        durationInFrames={sc.durationInFrames}
                        id={sc.id}
                        type={sc.type}
                        mediaDurations={props._mediaDurations}
                        missingMedia={props._missingMedia}
                      />
                    ) : (
                      <Placeholder type={sc.type} id={sc.id} />
                    )}
                  </SceneErrorBoundary>
                </SceneShell>
              </Sequence>
            );
          })}
          {style.grain > 0 ? <Grain opacity={style.grain} /> : null}
          {theme.brand ? <BrandMark text={theme.brand} /> : null}
          {captionsOn ? <Captions words={words} /> : null}
          {props.audio ? <Audio src={resolveAsset(props.audio)} /> : null}
          {music ? (
            <Audio
              src={resolveAsset(music.src)}
              loop
              volume={(f) =>
                musicVol *
                interpolate(f, musicEnvelope(fps, durationInFrames), [0, 1, 1, 0], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                })
              }
            />
          ) : null}
        </AbsoluteFill>
      </BrandOnContext.Provider>
      </CaptionsOnContext.Provider>
    </ThemeContext.Provider>
    </StyleContext.Provider>
  );
};
