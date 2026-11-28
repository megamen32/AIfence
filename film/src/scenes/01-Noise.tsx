import React, {useMemo} from 'react';
import {AbsoluteFill, useVideoConfig} from 'remotion';
import {AdditiveBlending, DoubleSide} from 'three';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {ParticleField} from '../components/ParticleField';
import {Glow} from '../components/Glow';
import {Poly, rectPts} from '../components/Lines';
import {labelTexture} from '../components/LabelTexture';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Headline} from '../components/Headline';
import {mulberry32} from '../rng';
import {smooth} from '../style';

const LABELS = ['model', 'tool', 'prompt', 'api_key', 'agent', 'dataset', 'cron', 'webhook', 'token'];

type ChipDef = {
  base: [number, number, number];
  vel: [number, number, number];
  rot: [number, number, number];
  spin: [number, number, number];
  w: number;
  h: number;
  label: string | null;
  ph: number;
};

const Chip: React.FC<{c: ChipDef; t: number; alpha: number}> = ({c, t, alpha}) => {
  const pts = useMemo(() => rectPts(c.w, c.h), [c]);
  const lab = useMemo(
    () =>
      c.label
        ? labelTexture(c.label, {font: 'ui-monospace, "DejaVu Sans Mono", Menlo, monospace', size: 56, color: '#C9D6EA', weight: 400, spacing: 2})
        : null,
    [c.label]
  );
  const pos: [number, number, number] = [
    c.base[0] + c.vel[0] * t + Math.sin(t * 0.4 + c.ph) * 0.3,
    c.base[1] + c.vel[1] * t + Math.cos(t * 0.35 + c.ph) * 0.25,
    c.base[2] + c.vel[2] * t,
  ];
  const rot: [number, number, number] = [c.rot[0] + c.spin[0] * t, c.rot[1] + c.spin[1] * t, c.rot[2] + c.spin[2] * t];
  const lh = c.h * 0.26;
  return (
    <group position={pos} rotation={rot}>
      <mesh>
        <planeGeometry args={[c.w, c.h]} />
        <meshBasicMaterial color="#9DB6DA" transparent opacity={0.03 * alpha} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <Poly points={pts} loop color="#9DB6DA" opacity={0.42 * alpha} />
      {lab ? (
        <mesh position={[0, 0, 0.002]}>
          <planeGeometry args={[lh * lab.aspect, lh]} />
          <meshBasicMaterial map={lab.tex} transparent opacity={0.9 * alpha} depthWrite={false} blending={AdditiveBlending} side={DoubleSide} toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
};

export const Noise: React.FC = () => {
  const f = useSceneFrame();
  const {height} = useVideoConfig();
  const t = f / 30;
  const chips = useMemo<ChipDef[]>(() => {
    const r = mulberry32(2024);
    return Array.from({length: 40}, (_, i) => {
      const w = 0.5 + r() * 0.7;
      return {
        base: [(r() - 0.5) * 17, (r() - 0.5) * 9, -13 + r() * 14] as [number, number, number],
        vel: [(r() - 0.5) * 0.35, (r() - 0.5) * 0.25, (r() - 0.5) * 0.3] as [number, number, number],
        rot: [(r() - 0.5) * 1.4, (r() - 0.5) * 1.4, (r() - 0.5) * 1.2] as [number, number, number],
        spin: [(r() - 0.5) * 0.25, (r() - 0.5) * 0.3, (r() - 0.5) * 0.2] as [number, number, number],
        w,
        h: w * (0.5 + r() * 0.25),
        label: i < LABELS.length ? LABELS[i] : null,
        ph: r() * 6.28,
      };
    });
  }, []);
  const chipAlpha = smooth(35, 95, f);
  const dot = smooth(0, 22, f) * (1 - smooth(34, 80, f) * 0.85);
  const breathe = 0.5 + 0.5 * Math.sin(f / 30 * 2.2);
  const camZ = 9 - 4.2 * (f / 270);
  return (
    <AbsoluteFill>
      <SceneCanvas bloom={0.9} threshold={0.35}>
        <CameraRig
          pos={[Math.sin(f / 270 * 2.0) * 0.35, Math.cos(f / 270 * 1.6) * 0.18, camZ]}
          target={[0, 0, -4]}
          fov={35}
        />
        <Glow size={0.55 + 0.16 * breathe} opacity={dot} />
        <Glow size={0.12} opacity={dot} color="#FFFFFF" />
        <ParticleField
          count={1500}
          seed={5}
          time={t}
          form={0}
          height={height}
          size={0.045}
          box={[20, 11, 24]}
          chaos={0.5}
          alpha={smooth(24, 80, f) * 0.9}
          center={[0, 0, -4]}
        />
        {chips.map((c, i) => (
          <Chip key={i} c={c} t={t} alpha={chipAlpha} />
        ))}
      </SceneCanvas>
      <Stage>
        <Headline text="Models. Tools. Data. Agents." from={40} to={135} top={800} />
        <Headline text="Powerful. And disconnected." from={150} to={252} top={800} />
      </Stage>
    </AbsoluteFill>
  );
};
