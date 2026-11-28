import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {RingPlane} from '../components/RingPlane';
import {ParticleField} from '../components/ParticleField';
import {Constellation} from '../components/Constellation';
import {GridFloor} from '../components/GridFloor';
import {Rect} from '../components/Lines';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Wordmark} from '../components/Wordmark';
import {Haze} from './02-Ring';
import {infraCamera} from './06-Infra';
import {easeInOut, lerp, prog, smooth} from '../style';

export const Finale: React.FC = () => {
  const f = useSceneFrame();
  const {height} = useVideoConfig();
  const t = (f + 2760) / 30;
  const collapse = prog(f, 0, 70, (x) => x * x * (3 - 2 * x));
  const gscale = lerp(1, 0.105, collapse);
  const gfade = 1 - smooth(34, 72, f);
  const start = infraCamera(360);
  // camera: from the infra end pose into the ring view
  const k = prog(f, 0, 100, easeInOut);
  const az = lerp(1.35, 0.0, k) + Math.sin(f / 240 * Math.PI) * 0.05;
  const elev = lerp(0.86, 0.58, k);
  const dist = lerp(27, 4.7, k) - 0.25 * prog(f, 100, 240, (x) => x);
  const pos: [number, number, number] = [Math.sin(az) * Math.cos(elev) * dist, Math.sin(elev) * dist, Math.cos(az) * Math.cos(elev) * dist];
  const ty = lerp(-2.6, -0.8, k);
  const form = prog(f, 4, 96, easeInOut);
  const ringForm = prog(f, 20, 110, easeInOut);
  const intensity = 0.25 + 1.05 * prog(f, 30, 110);
  const swell = Math.exp(-(((f - 70) / 20) ** 2));
  const bloom = 0.9 + 0.55 * swell;
  const spin = t * 1.0 + Math.pow(1 - collapse, 2) * 0;
  void start;
  return (
    <AbsoluteFill>
      <SceneCanvas bloom={bloom} threshold={0.5}>
        <CameraRig pos={pos} target={[0, ty, 0]} fov={35} />
        {/* the world is pulled into the centre */}
        <group scale={[gscale, gscale, gscale]}>
          <GridFloor opacity={0.085 * gfade} fade={13} />
          <Constellation f={f + 360} snap={1} swapAt={-1} swapNode={-1} lock={1} boundary={1} fade={gfade} spin={(f + 360) * 0.0012 + collapse * 3.0} />
          {[0, 1, 2, 3, 4].map((i) => (
            <group key={i} position={[0, (i - 2) * 4.0 * (1 - collapse), 0]} rotation={[0, collapse * 0.5, 0]}>
              <Rect w={11} h={7} color="#8FB0DE" opacity={0.35 * gfade * smooth(0, 10, f)} rotation={[-Math.PI / 2, 0, 0]} />
            </group>
          ))}
        </group>
        <ParticleField
          count={2800}
          seed={21}
          time={t}
          form={form}
          height={height}
          size={0.018}
          spin={spin}
          box={[26, 4, 20]}
          chaos={0.2}
          alpha={0.9 - 0.45 * smooth(100, 180, f)}
        />
        <RingPlane time={spin * 1.6} intensity={intensity * (1 + 0.7 * swell)} form={ringForm} core={smooth(20, 100, f)} />
        <Haze k={smooth(40, 120, f) * (1.1 + 0.6 * swell)} />
      </SceneCanvas>
      <Stage>
        <Wordmark from={90} top={770} sub="One infrastructure. Unlimited intelligence." subFrom={140} />
      </Stage>
    </AbsoluteFill>
  );
};
