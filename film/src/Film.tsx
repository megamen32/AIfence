import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {loadInterTight} from './font';
import {SCENES, smooth} from './style';
import {SceneProvider} from './components/SceneContext';
import {Flare, GrainVignette} from './components/Overlay';
import {Noise} from './scenes/01-Noise';
import {Ring} from './scenes/02-Ring';
import {Stack} from './scenes/03-Stack';
import {Product} from './scenes/04-Product';
import {Autonomy} from './scenes/05-Autonomy';
import {Infra} from './scenes/06-Infra';
import {Finale} from './scenes/07-Finale';

loadInterTight();

const COMPONENTS = [Noise, Ring, Stack, Product, Autonomy, Infra, Finale];
const PRE = 14;
const POST = 14;

const Layer: React.FC<{i: number}> = ({i}) => {
  const frame = useCurrentFrame(); // relative to the sequence
  const s = SCENES[i];
  const pre = i === 0 ? 0 : PRE;
  const post = i === SCENES.length - 1 ? 0 : POST;
  const local = frame - pre;
  const fin = i === 0 ? 1 : smooth(-PRE, 8, local);
  const fout = i === SCENES.length - 1 ? 1 : 1 - smooth(s.dur - 4, s.dur + post, local);
  const Comp = COMPONENTS[i];
  void post;
  return (
    <SceneProvider value={{pre}}>
      <AbsoluteFill style={{background: '#000', mixBlendMode: 'screen', opacity: fin * fout}}>
        <Comp />
      </AbsoluteFill>
    </SceneProvider>
  );
};

export const Film: React.FC = () => {
  const frame = useCurrentFrame();
  // final fade to black over the last 30 frames
  const endFade = 1 - smooth(2970, 3000, frame);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <AbsoluteFill style={{opacity: endFade}}>
        {SCENES.map((s, i) => {
          const pre = i === 0 ? 0 : PRE;
          const post = i === SCENES.length - 1 ? 0 : POST;
          return (
            <Sequence key={s.id} from={s.from - pre} durationInFrames={s.dur + pre + post} name={s.id}>
              <Layer i={i} />
            </Sequence>
          );
        })}
        <Flare at={270} strength={0.55} width={7} />
        <Flare at={600} strength={1.0} width={11} />
        <Flare at={1260} strength={0.8} width={9} />
        <Flare at={1860} strength={0.35} width={8} tint="#6F8FB8" />
        <Flare at={2400} strength={0.6} width={8} />
        <Flare at={2760} strength={0.9} width={10} />
      </AbsoluteFill>
      <GrainVignette />
    </AbsoluteFill>
  );
};
