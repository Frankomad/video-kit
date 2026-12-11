import React, {useState} from 'react';
import {AbsoluteFill, Easing, Img, interpolate, useCurrentFrame} from 'remotion';
import {resolveAsset} from '../assets';
import {LowerThird} from '../components/LowerThird';
import {Placeholder} from '../components/Placeholder';
import {str} from '../motion';
import type {SceneProps} from './common';

/** Ken Burns still: push-in | pan-left | pan-right, with a counter-moving vignette for a touch of parallax. */
export const ImageScene: React.FC<SceneProps> = ({props, durationInFrames, id, type, missingMedia}) => {
  const frame = useCurrentFrame();
  const [failed, setFailed] = useState(false);
  const src = str(props.src);
  const caption = str(props.caption);
  const motion = str(props.motion, 'push-in');
  if (!src || failed || missingMedia?.includes(src)) return <Placeholder type={type} id={id} note={src ? `image not found: ${src}` : 'no image src'} />;

  const t = interpolate(frame, [0, Math.max(1, durationInFrames)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.sin),
  });
  const intro = interpolate(frame, [0, 10], [0, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  let scale = 1;
  let tx = 0;
  let ty = 0;
  if (motion === 'pan-left') {
    scale = 1.12;
    tx = interpolate(t, [0, 1], [3.5, -3.5]);
  } else if (motion === 'pan-right') {
    scale = 1.12;
    tx = interpolate(t, [0, 1], [-3.5, 3.5]);
  } else {
    scale = interpolate(t, [0, 1], [1.01, 1.07]);
    ty = interpolate(t, [0, 1], [0, -0.6]);
  }
  // vignette drifts slightly against the image = cheap depth cue
  const vx = -tx * 0.6;

  return (
    <AbsoluteFill style={{opacity: intro, overflow: 'hidden', backgroundColor: '#111'}}>
      <AbsoluteFill style={{transform: `translate(${tx}%, ${ty}%) scale(${scale})`}}>
        <Img
          src={resolveAsset(src)}
          onError={() => setFailed(true)}
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          transform: `translateX(${vx}%) scale(1.1)`,
          background: 'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(0,0,0,0) 55%, rgba(10,14,28,0.38) 100%)',
        }}
      />
      {/* warm paper tint so stills sit inside the house palette */}
      <AbsoluteFill style={{background: 'rgba(243,239,230,0.06)', mixBlendMode: 'multiply'}} />
      <LowerThird text={caption} />
    </AbsoluteFill>
  );
};
