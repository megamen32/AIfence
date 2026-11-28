import React from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {AdditiveBlending, DoubleSide} from 'three';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {RingPlane} from '../components/RingPlane';
import {ParticleField} from '../components/ParticleField';
import {Glow, glowTexture} from '../components/Glow';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Wordmark} from '../components/Wordmark';
import {prog, smooth, easeInOut} from '../style';

export const FloorGlow: React.FC<{y: number; size: number; opacity: number; sx?: number}> = ({y, size, opacity, sx = 1}) => (
  <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[sx, 1, 1]}>
    <planeGeometry args={[size, size]} />
    <meshBasicMaterial
      map={glowTexture()}
      color="#6F8FB8"
      transparent
      opacity={opacity}
      blending={AdditiveBlending}
      depthWrite={false}
      toneMapped={false}
      side={DoubleSide}
    />
  </mesh>
);

export const Haze: React.FC<{k: number; y?: number}> = ({k, y = -0.2}) => (
  <>
    <Glow position={[0, y, 1.35]} size={1} color="#6F8FB8" opacity={0.0} />
    <sprite position={[0, y, 1.5]} scale={[6.2, 0.55, 1]}>
      <spriteMaterial map={glowTexture()} color="#6F8FB8" opacity={0.30 * k} blending={AdditiveBlending} depthWrite={false} depthTest={false} transparent toneMapped={false} />
    </sprite>
    <sprite position={[0, y, 1.5]} scale={[3.4, 0.2, 1]}>
      <spriteMaterial map={glowTexture()} color="#CFE0FF" opacity={0.28 * k} blending={AdditiveBlending} depthWrite={false} depthTest={false} transparent toneMapped={false} />
    </sprite>
  </>
);

export const Ring: React.FC = () => {
  const f = useSceneFrame();
  const {height} = useVideoConfig();
  const t = (f + 270) / 30;

  const form = prog(f, 0, 150, easeInOut);
  const ringForm = prog(f, 70, 210, easeInOut);
  const intensity = 0.35 + 0.65 * prog(f, 60, 190);
  const swell = Math.exp(-(((f - 150) / 26) ** 2));
  const bloom = 0.85 + 0.9 * swell;
  // camera: slow orbit and dolly, then push through the hole in the last 50 frames
  const az = Math.sin(f / 330 * Math.PI) * 0.12;
  const dist = 5.2 - 0.35 * prog(f, 0, 270, (x) => x);
  const dive = prog(f, 272, 332, (x) => x * x * x);
  const elev = 0.58 - dive * 0.5;
  const camY = Math.sin(elev) * dist * (1 - dive) + (-0.6 * dive);
  const camR = Math.cos(elev) * dist * (1 - dive * 0.92);
  const pos: [number, number, number] = [Math.sin(az) * camR, camY + 0.15 * 0, Math.cos(az) * camR];
  const target: [number, number, number] = [0, -0.8 * (1 - dive) - 2.5 * dive, 0];
  const spin = t * 1.0;
  const ringI = intensity * (1 + 0.6 * swell);
  return (
    <AbsoluteFill>
      <SceneCanvas bloom={bloom + dive * 0.8}>
        <CameraRig pos={pos} target={target} fov={35} />
        <ParticleField
          count={2400}
          seed={11}
          time={t}
          form={form}
          height={height}
          size={0.022}
          spin={spin}
          box={[16, 7, 14]}
          chaos={0.5}
          alpha={0.85 - 0.5 * smooth(120, 260, f)}
        />
        <RingPlane time={spin * 1.6} intensity={ringI} form={ringForm} core={smooth(60, 180, f)} />
        <Haze k={smooth(60, 200, f) * (1 + 0.5 * swell)} />
        <Glow position={[0, 0, 0]} size={0.5} opacity={0.25 * (1 - smooth(0, 60, f))} />
      </SceneCanvas>
      <Stage>
        <Wordmark from={170} to={262} top={770} sub="The infrastructure for autonomous AI." subFrom={230} />
      </Stage>
    </AbsoluteFill>
  );
};
