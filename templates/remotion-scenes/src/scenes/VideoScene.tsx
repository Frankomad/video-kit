import React, {useState} from 'react';
import {AbsoluteFill, Freeze, interpolate, Loop, OffthreadVideo, useCurrentFrame, useVideoConfig} from 'remotion';
import {resolveAsset} from '../assets';
import {LowerThird} from '../components/LowerThird';
import {Placeholder} from '../components/Placeholder';
import {str} from '../motion';
import type {SceneProps} from './common';

/** B-roll clip: muted, cover-fit. Loops (default) or freezes on its last frame (`loop: false`) if shorter than the scene. */
export const VideoScene: React.FC<SceneProps> = ({props, durationInFrames, id, type, mediaDurations, missingMedia}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const [failed, setFailed] = useState(false);
  const src = str(props.src);
  const caption = str(props.caption);
  if (!src || failed || missingMedia?.includes(src)) return <Placeholder type={type} id={id} note={src ? `video not found: ${src}` : 'no video src'} />;

  const url = resolveAsset(src);
  const clipSec = mediaDurations?.[src];
  // 1 frame of safety so we never ask for a frame past the end of the file
  const clipFrames = clipSec ? Math.max(1, Math.floor(clipSec * fps) - 1) : null;
  const intro = interpolate(frame, [0, 8], [0, 1], {extrapolateRight: 'clamp'});
  const scale = interpolate(frame, [0, Math.max(1, durationInFrames)], [1.0, 1.03], {extrapolateRight: 'clamp'});

  const video = (
    <OffthreadVideo
      src={url}
      muted
      onError={() => setFailed(true)}
      style={{width: '100%', height: '100%', objectFit: 'cover'}}
    />
  );
  let body: React.ReactNode = video;
  if (clipFrames && clipFrames < durationInFrames + 10) {
    body =
      props.loop === false ? (
        <Freeze frame={clipFrames - 1} active={(f) => f >= clipFrames - 1}>
          {video}
        </Freeze>
      ) : (
        <Loop durationInFrames={clipFrames}>{video}</Loop>
      );
  }

  return (
    <AbsoluteFill style={{opacity: intro, backgroundColor: '#111', overflow: 'hidden'}}>
      <AbsoluteFill style={{transform: `scale(${scale})`}}>{body}</AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 75% at 50% 45%, rgba(0,0,0,0) 60%, rgba(10,14,28,0.32) 100%)'}} />
      <LowerThird text={caption} />
    </AbsoluteFill>
  );
};
