import React from 'react';
import {Composition} from 'remotion';
import {SceneVideo} from './SceneVideo';
import {calculateMetadata} from './metadata';
import {SAMPLE_PROPS} from './sample';
import type {VideoProps} from './types';
import './fonts';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Main"
      component={SceneVideo}
      width={1920}
      height={1080}
      fps={30}
      durationInFrames={30 * 10}
      defaultProps={SAMPLE_PROPS}
      calculateMetadata={calculateMetadata}
    />
    <Composition
      id="Vertical"
      component={SceneVideo}
      width={1080}
      height={1920}
      fps={30}
      durationInFrames={30 * 10}
      defaultProps={SAMPLE_PROPS}
      calculateMetadata={calculateMetadata}
    />
  </>
);

export type {VideoProps};
