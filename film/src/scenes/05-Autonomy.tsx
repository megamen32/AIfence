import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {AdditiveBlending, Color, DoubleSide} from 'three';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {GlassPane} from '../components/GlassPane';
import {usePaneTexture} from '../components/useImageTexture';
import {Glow} from '../components/Glow';
import {Poly, Segs, circlePts} from '../components/Lines';
import {nodeTexture} from '../components/NodeTexture';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Headline} from '../components/Headline';
import {useFontReady} from '../font';
import {track} from '../components/track';
import {chPose, wsPose, appPose, CH_W, WS_W, APP_W} from './04-Product';
import {easeInOut, lerp, prog, smooth} from '../style';

type V3 = [number, number, number];
const CY = 1.5; // chain height
const RING_R = 1.7;
const NODE_X = [7.2, 13.8, 20.4, 27.0];
const NODE_W = 4.9;
const NODE_H = 2.2;
const NODE_LABELS = ['JOB 03:00', 'READ SOURCES', 'WRITE SNAPSHOT', 'DRAFT TASK'];
const ARRIVE = [100, 150, 200, 250];
const APPROVE_AT = 405;

const mixColor = (a: string, b: string, t: number) => '#' + new Color(a).lerp(new Color(b), t).getHexString();
const STEEL = '#7FA3D8';
const WHITE = '#FFFFFF';

const Node: React.FC<{i: number; on: number; white: number}> = ({i, on, white}) => {
  const tex = useMemo(() => nodeTexture(NODE_LABELS[i], 540, 240, {size: 42, spacing: 6}), [i]);
  return (
    <group position={[NODE_X[i], CY, 0]}>
      <Glow size={NODE_W * 1.15} opacity={0.12 * on * (0.6 + white * 0.8)} color={mixColor(STEEL, WHITE, white)} />
      <mesh>
        <planeGeometry args={[NODE_W, NODE_H]} />
        <meshBasicMaterial map={tex} transparent opacity={on} color={mixColor('#9DB6DA', WHITE, white)} toneMapped={false} depthWrite={false} side={DoubleSide} />
      </mesh>
    </group>
  );
};

export const Autonomy: React.FC = () => {
  const f = useSceneFrame();
  const ready = useFontReady();
  const ch = usePaneTexture('ui/chat.png');
  const ws = usePaneTexture('ui/workspace.png');
  const app = usePaneTexture('ui/app.png');
  const ticks = useMemo(
    () =>
      Array.from({length: 60}, (_, i) => {
        const a = Math.PI / 2 - (i / 60) * Math.PI * 2;
        const r0 = i % 5 === 0 ? RING_R - 0.28 : RING_R - 0.15;
        return [[Math.cos(a) * r0, Math.sin(a) * r0, 0], [Math.cos(a) * (RING_R - 0.04), Math.sin(a) * (RING_R - 0.04), 0]] as [V3, V3];
      }),
    []
  );
  const pillTex = useMemo(() => (ready ? nodeTexture('Approve', 380, 120, {pill: true, size: 48, spacing: 3, fill: 0.1, stroke: 0.7}) : null), [ready]);
  if (!ready || !ch || !ws || !app || !pillTex) return null;

  // ring clock: tick lit count, fire at f=60
  const lit = Math.min(60, Math.floor(f / 1));
  const fire = f - 60;
  const flash = fire >= 0 ? Math.exp(-fire / 9) : 0;
  const settle = smooth(60, 90, f);
  const waveT = prog(f, APPROVE_AT, APPROVE_AT + 55, easeInOut); // white sweeps back along the chain
  const approved = f >= APPROVE_AT;

  // chain
  const ringRight: V3 = [RING_R + 0.1, CY, 0];
  const segPts: [V3, V3][] = [
    [ringRight, [NODE_X[0] - NODE_W / 2, CY, 0]],
    [[NODE_X[0] + NODE_W / 2, CY, 0], [NODE_X[1] - NODE_W / 2, CY, 0]],
    [[NODE_X[1] + NODE_W / 2, CY, 0], [NODE_X[2] - NODE_W / 2, CY, 0]],
    [[NODE_X[2] + NODE_W / 2, CY, 0], [NODE_X[3] - NODE_W / 2, CY, 0]],
  ];
  const segStart = [66, 100, 150, 200];
  const segEnd = [100, 150, 200, 250];
  const xs = [0, ...NODE_X];
  // whiteness of element at chain position x during approve sweep (sweeps from the last node back to the ring)
  const whiteAt = (x: number) => {
    const pos = 1 - (x - 0) / (NODE_X[3] - 0); // 0 at last node, 1 at ring
    return smooth(pos - 0.08, pos + 0.02, waveT) * (approved ? 1 : 0);
  };

  const cam = track(f, [
    {f: 0, p: {x: -0.8, y: 0.3, z: 22.6}},
    {f: 70, p: {x: 0.3, y: 0.7, z: 16.5}},
    {f: 100, p: {x: 1.0, y: 0.9, z: 16.5}},
    {f: 300, p: {x: 19.0, y: 0.5, z: 24}, e: easeInOut},
    {f: 470, p: {x: 19.0, y: 0.5, z: 24.5}},
    {f: 540, p: {x: 15.5, y: 0.6, z: 34}, e: easeInOut},
  ]);

  const pillPulse = 0.55 + 0.25 * Math.sin(f / 14);
  const press = approved ? Math.exp(-(f - APPROVE_AT) / 12) : 0;
  const pillWhite = smooth(APPROVE_AT, APPROVE_AT + 14, f);
  const pulseR = approved ? prog(f, APPROVE_AT, APPROVE_AT + 40) : 0;
  const pillX = NODE_X[3];
  const pillY = CY - 2.9;
  const sil = 0.16 - 0.135 * smooth(0, 130, f);
  const ringCol = mixColor(STEEL, WHITE, Math.max(settle * 0.5, whiteAt(0)));

  return (
    <AbsoluteFill>
      <SceneCanvas bloom={0.85} threshold={0.45}>
        <CameraRig pos={[cam.x, cam.y, cam.z]} target={[cam.x, cam.y - 0.05, 0]} fov={35} />
        {/* the three panes, dimmed to silhouettes */}
        <GlassPane tex={ch} width={CH_W * 1.08} position={[-7.6, 0.1, -0.2]} rotation={[0, 0.3, 0]} brightness={sil} reflect={0.03} halo={0} />
        <GlassPane tex={app} width={APP_W * 0.76} position={[0, 0.1, -2.6]} brightness={sil} reflect={0.03} halo={0} />
        <GlassPane tex={ws} width={WS_W * 0.58} position={[8.6, 0.2, -0.2]} rotation={[0, -0.3, 0]} brightness={sil} reflect={0.03} halo={0} />

        {/* clock ring */}
        <group position={[0, CY, 0]}>
          <Poly points={circlePts(RING_R, 128)} loop color={ringCol} opacity={0.75 + 0.25 * settle} />
          <Poly points={circlePts(RING_R + 0.16, 128)} loop color={STEEL} opacity={0.25} />
          <Segs pairs={ticks.slice(0, Math.max(1, Math.min(60, lit)))} color={ringCol} opacity={0.9} />
          <Segs pairs={ticks.slice(Math.min(60, lit))} color={STEEL} opacity={0.18} />
          {f < 60 ? <Glow position={[Math.cos(Math.PI / 2 - (lit / 60) * Math.PI * 2) * RING_R, Math.sin(Math.PI / 2 - (lit / 60) * Math.PI * 2) * RING_R, 0]} size={0.7} opacity={0.9} /> : null}
          <Glow size={4.6} opacity={0.12 + 0.18 * settle} color={ringCol} />
          {fire >= 0 && fire < 40 ? (
            <>
              <Poly points={circlePts(RING_R, 128)} loop color="#FF6A2B" opacity={flash} />
              <Poly points={circlePts(RING_R * (1 + fire * 0.035), 128)} loop color="#FF6A2B" opacity={flash * 0.8} />
              <Poly points={circlePts(RING_R * (1 + fire * 0.07), 128)} loop color="#FF9A6B" opacity={flash * 0.4} />
              <Glow size={9 * (0.5 + flash)} color="#FF6A2B" opacity={flash * 0.8} />
              <Glow size={3 * (0.5 + flash)} color="#FFE2D2" opacity={flash} />
            </>
          ) : null}
        </group>

        {/* chain lines */}
        {segPts.map(([a, b], i) => {
          const d = prog(f, segStart[i], segEnd[i], easeInOut);
          if (d <= 0) return null;
          const end: V3 = [lerp(a[0], b[0], d), a[1], 0];
          const w = whiteAt((xs[i] + xs[i + 1]) / 2);
          const col = mixColor(STEEL, WHITE, w);
          const flow = (f * 0.02 + i * 0.3) % 1;
          return (
            <React.Fragment key={i}>
              <Poly points={[a, end]} color={col} opacity={0.55 + 0.4 * w} />
              {d >= 1 && f > APPROVE_AT + 30 ? <Glow position={[lerp(a[0], b[0], flow), a[1], 0]} size={0.6} opacity={0.9 * Math.sin(flow * Math.PI)} /> : null}
              {d < 1 ? <Glow position={end} size={0.9} color={col} opacity={0.95} /> : null}
            </React.Fragment>
          );
        })}
        {[0, 1, 2, 3].map((i) => (
          <Node key={i} i={i} on={smooth(ARRIVE[i] - 4, ARRIVE[i] + 16, f) * (0.55 + 0.45 * smooth(ARRIVE[i], ARRIVE[i] + 30, f))} white={whiteAt(NODE_X[i])} />
        ))}

        {/* Approve pill under the last node */}
        {f > 250 ? (
          <group position={[pillX, pillY, 0]}>
            <Poly points={[[0, 1.1 + 0.0, 0], [0, 0.45, 0]]} color={mixColor(STEEL, WHITE, pillWhite)} opacity={0.6 * smooth(250, 275, f)} />
            <Glow size={4.2} opacity={(0.2 + 0.22 * pillPulse + 0.4 * press) * smooth(250, 280, f)} color={mixColor(STEEL, WHITE, pillWhite)} />
            <mesh scale={[1 + press * 0.04, 1 + press * 0.04, 1]}>
              <planeGeometry args={[3.2, 1.01]} />
              <meshBasicMaterial map={pillTex} transparent opacity={smooth(250, 275, f) * (0.7 + 0.3 * pillPulse + 0.5 * press)} color={mixColor('#B9CCE8', WHITE, pillWhite)} toneMapped={false} depthWrite={false} />
            </mesh>
            {approved && pulseR < 1 ? (
              <>
                <Poly points={circlePts(0.5 + pulseR * 5.5, 96)} loop color="#FFFFFF" opacity={(1 - pulseR) * 0.7} rotation={[0, 0, 0]} />
                <Glow size={3 + pulseR * 4} opacity={(1 - pulseR) * 0.7} />
              </>
            ) : null}
          </group>
        ) : null}
      </SceneCanvas>
      <Stage>
        <Headline text="It works while you sleep." from={40} to={282} />
        <Headline text="It asks before it acts." from={300} to={520} />
      </Stage>
    </AbsoluteFill>
  );
};
