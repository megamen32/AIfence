import React from 'react';
import {AbsoluteFill} from 'remotion';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {Constellation} from '../components/Constellation';
import {GridFloor} from '../components/GridFloor';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Headline} from '../components/Headline';
import {easeInOut, lerp, prog, smooth} from '../style';

export const infraCamera = (f: number) => {
  const e = prog(f, 0, 360, (x) => x);
  const az = lerp(0.35, 1.35, easeInOut(e)) ;
  const elev = lerp(0.2, 0.86, easeInOut(prog(f, 0, 330, (x) => x)));
  const r = lerp(30, 27, e);
  return {
    pos: [Math.sin(az) * Math.cos(elev) * r, Math.sin(elev) * r, Math.cos(az) * Math.cos(elev) * r] as [number, number, number],
    target: [0, -2.6, 0] as [number, number, number],
  };
};

export const Infra: React.FC = () => {
  const f = useSceneFrame();
  const cam = infraCamera(f);
  const snap = prog(f, 130, 215, easeInOut);
  const lock = prog(f, 175, 235, (x) => x);
  const boundary = prog(f, 244, 308, easeInOut);
  return (
    <AbsoluteFill>
      <SceneCanvas bloom={0.85} threshold={0.45}>
        <CameraRig pos={cam.pos} target={cam.target} fov={35} />
        <GridFloor opacity={0.085 * smooth(0, 30, f)} fade={13} />
        <Constellation f={f} snap={snap} swapAt={62} swapNode={9} lock={lock} boundary={boundary} spin={f * 0.0012} fade={smooth(0, 24, f)} />
      </SceneCanvas>
      <Stage>
        <Headline text="Swap the model. Keep the system." from={8} to={112} />
        <Headline text="Pinned. Containerized. Self-hosted." from={128} to={232} />
        <Headline text="Your hardware. Your data." from={248} to={352} />
      </Stage>
    </AbsoluteFill>
  );
};
