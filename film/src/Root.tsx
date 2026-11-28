import React from 'react';
import {Composition} from 'remotion';
import {Film} from './Film';
import {FPS, TOTAL} from './style';

export const Root: React.FC = () => (
  <>
    <Composition id="AirlockFilm" component={Film} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="AirlockFilm4K" component={Film} durationInFrames={TOTAL} fps={FPS} width={3840} height={2160} />
  </>
);
