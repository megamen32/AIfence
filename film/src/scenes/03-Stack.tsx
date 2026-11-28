import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {AdditiveBlending, DoubleSide} from 'three';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {Glow} from '../components/Glow';
import {Poly, Rect, Segs, boxEdges, circlePts} from '../components/Lines';
import {HexMembrane} from '../components/HexMembrane';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Headline} from '../components/Headline';
import {C, clamp01, easeInOut, ease, lerp, prog, smooth} from '../style';
import {mulberry32} from '../rng';

type V3 = [number, number, number];
const STEP = 9;
const PW = 11;
const PD = 7;
const A = [50, 160, 270, 380, 490];
const HOLD = 80;
const MOVE = 30;

const COL = {core: '#EAF2FF', steel: '#8FB0DE', dim: '#6F8FB8', ember: '#FF6A2B'};

/** The glass plane itself: faint fill, bright edge, fine grid. */
const GlassPlane: React.FC<{y: number; lit: number}> = ({y, lit}) => {
  const grid = useMemo(() => {
    const out: [V3, V3][] = [];
    for (let x = -PW / 2 + 1; x < PW / 2; x += 1) out.push([[x, 0, -PD / 2], [x, 0, PD / 2]]);
    for (let z = -PD / 2 + 1; z < PD / 2; z += 1) out.push([[-PW / 2, 0, z], [PW / 2, 0, z]]);
    return out;
  }, []);
  return (
    <group position={[0, y, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[PW, PD]} />
        <meshBasicMaterial color="#7FA3D8" transparent opacity={0.006 + 0.012 * lit} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <Segs pairs={grid} color={COL.dim} opacity={0.02 + 0.04 * lit} />
      <Rect w={PW} h={PD} color={COL.core} opacity={0.35 + 0.5 * lit} rotation={[-Math.PI / 2, 0, 0]} />
      <Rect w={PW - 0.12} h={PD - 0.12} color={COL.steel} opacity={0.15 + 0.2 * lit} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
};

const Cube: React.FC<{pos: V3; size: number; op: number; color?: string; rot?: number}> = ({pos, size, op, color = COL.core, rot = 0}) => {
  const e = useMemo(() => boxEdges(size, size, size), [size]);
  return (
    <group position={pos} rotation={[0, rot, 0]}>
      <Segs pairs={e} color={color} opacity={op} />
      <mesh>
        <boxGeometry args={[size * 0.98, size * 0.98, size * 0.98]} />
        <meshBasicMaterial color={color} transparent opacity={op * 0.18} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <Glow size={size * 2.2} color={color} opacity={op * 0.22} />
    </group>
  );
};

const Socket: React.FC<{x: number; z: number; flash?: number; lit: number}> = ({x, z, flash = 0, lit}) => (
  <group position={[x, 0.01, z]} rotation={[-Math.PI / 2, 0, 0]}>
    <Rect w={1.7} h={1.7} color={COL.core} opacity={(0.45 + 0.4 * lit) * (1 - flash)} />
    <Rect w={1.35} h={1.35} color={COL.steel} opacity={0.3 * lit * (1 - flash)} />
    {flash > 0 ? <Rect w={1.7} h={1.7} color={COL.ember} opacity={flash} /> : null}
    {flash > 0 ? <Rect w={1.7 + (1 - flash) * 1.4} h={1.7 + (1 - flash) * 1.4} color={COL.ember} opacity={flash * 0.7} /> : null}
  </group>
);

/** 1 / Models: three sockets, a glowing cube slides out of one and a new one slides in. */
const ModelsContent: React.FC<{f: number; lit: number}> = ({f, lit}) => {
  const xs = [-2.6, 0, 2.6];
  // swap cycle (period 120f): out 20-50, in 52-84, ember on seat 84-100
  const k = (f - A[0]) % 140;
  const outP = prog(k, 20, 52, easeInOut);
  const inP = prog(k, 50, 86, ease);
  const flash = k > 84 && f > A[0] ? Math.max(0, 1 - (k - 84) / 16) : 0;
  const base = 0.62;
  return (
    <>
      {xs.map((x, i) => (
        <Socket key={i} x={x} z={0} lit={lit} flash={i === 1 ? flash : 0} />
      ))}
      <Cube pos={[xs[0], base, 0]} size={0.85} op={0.45 + 0.5 * lit} rot={f * 0.004} />
      <Cube pos={[xs[2], base, 0]} size={0.85} op={0.45 + 0.5 * lit} rot={-f * 0.004} />
      {/* outgoing */}
      {outP < 1 ? (
        <Cube pos={[0, base + Math.sin(outP * Math.PI) * 0.4 + outP * 1.4, outP * 3.6]} size={0.85} op={(1 - outP) * (0.5 + 0.5 * lit)} rot={outP * 1.5} />
      ) : null}
      {/* incoming (a different one, slightly larger) */}
      {k > 50 ? <Cube pos={[0, base + (1 - inP) * 1.2, -3.2 * (1 - inP)]} size={0.85} op={Math.min(1, inP * 2) * (0.5 + 0.5 * lit)} rot={(1 - inP) * -1.5} color="#FFFFFF" /> : null}
      {k <= 20 ? <Cube pos={[0, base, 0]} size={0.85} op={0.5 + 0.5 * lit} /> : null}
      {k > 20 && k <= 50 && outP >= 1 ? null : null}
    </>
  );
};

/** 2 / Runtime: isolated cells, a ticking clock-ring, versioned file sheets. */
const RuntimeContent: React.FC<{f: number; lit: number}> = ({f, lit}) => {
  const cell = useMemo(() => boxEdges(1.3, 1.3, 1.3), []);
  const ticks = useMemo(
    () =>
      Array.from({length: 24}, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const r0 = i % 6 === 0 ? 0.82 : 0.92;
        return [[Math.cos(a) * r0, Math.sin(a) * r0, 0], [Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0]] as [V3, V3];
      }),
    []
  );
  const circ = useMemo(() => circlePts(1.12, 96), []);
  const step = Math.floor(f / 7);
  const ha = -step * ((Math.PI * 2) / 24) + Math.PI / 2;
  const sheets = 4;
  const appear = prog(f, A[1] + 20, A[1] + 60);
  return (
    <>
      {[-4.1, -2.5, -0.9].map((x, i) => (
        <group key={i} position={[x, 0.75, 0]}>
          <Segs pairs={cell} color={COL.steel} opacity={0.5 + 0.35 * lit} />
          <Cube pos={[0, 0, 0]} size={0.4} op={(0.5 + 0.5 * lit) * (0.7 + 0.3 * Math.sin(f / 9 + i * 2))} rot={f * 0.02 + i} />
        </group>
      ))}
      <group position={[1.7, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <Poly points={circ} loop color={COL.core} opacity={0.55 + 0.35 * lit} />
        <Poly points={circlePts(1.3, 96)} loop color={COL.steel} opacity={0.18 * lit} />
        <Segs pairs={ticks} color={COL.steel} opacity={0.5 * lit + 0.1} />
        <Poly points={[[0, 0, 0], [Math.cos(ha) * 0.95, Math.sin(ha) * 0.95, 0]]} color={COL.core} opacity={0.4 + 0.6 * lit} />
        <Glow position={[Math.cos(ha) * 1.05, Math.sin(ha) * 1.05, 0]} size={0.5} opacity={0.8 * lit} />
      </group>
      <group position={[4.1, 0, 0.2]}>
        {Array.from({length: sheets}, (_, i) => {
          const last = i === sheets - 1;
          const yy = 0.12 + i * 0.2 + (last ? (1 - appear) * 0.8 : 0);
          return (
            <group key={i} position={[i * 0.08, yy, -i * 0.12]} rotation={[-Math.PI / 2, 0, 0.04 * i]}>
              <Rect w={1.5} h={1.9} color={COL.core} opacity={(last ? appear : 1) * (0.28 + 0.45 * lit)} />
              <mesh>
                <planeGeometry args={[1.5, 1.9]} />
                <meshBasicMaterial color="#9DB6DA" transparent opacity={0.05 * lit} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} />
              </mesh>
            </group>
          );
        })}
      </group>
    </>
  );
};

const TILE_X = [-1.7, 0, 1.7];
const tilePos = (i: number): [number, number] => [TILE_X[i % 3], TILE_X[Math.floor(i / 3)] * 0.85];

/** 3 / Apps: nine glass tiles in a grid, each with a dot light. */
const AppsContent: React.FC<{f: number; lit: number}> = ({f, lit}) => (
  <>
    {Array.from({length: 9}, (_, i) => {
      const [x, z] = tilePos(i);
      const on = smooth(A[2] + i * 3, A[2] + i * 3 + 18, f);
      const flick = 0.75 + 0.25 * Math.sin(f / 11 + i * 1.7);
      return (
        <group key={i} position={[x, 0.01, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <Rect w={1.3} h={1.1} color={COL.core} opacity={0.3 + 0.5 * on} />
          <mesh>
            <planeGeometry args={[1.3, 1.1]} />
            <meshBasicMaterial color="#9DB6DA" transparent opacity={0.03 + 0.07 * on} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} />
          </mesh>
          <Glow position={[0, 0, 0.05]} size={0.55} opacity={on * flick * 0.9} />
        </group>
      );
    })}
  </>
);

const NODE_Y = 1.7;

/** 4 / Assistant: one bright node above the app grid with fine lines to every tile. */
const AssistantContent: React.FC<{f: number; lit: number; wave: number}> = ({f, lit}) => {
  const lines = useMemo(() => Array.from({length: 9}, (_, i) => {
    const [x, z] = tilePos(i);
    return [[0, NODE_Y, 0], [x, -STEP + 0.2, z]] as [V3, V3];
  }), []);
  return (
    <>
      <Glow position={[0, NODE_Y, 0]} size={2.0} opacity={0.3 * lit} />
      <Glow position={[0, NODE_Y, 0]} size={0.9} opacity={lit} />
      <mesh position={[0, NODE_Y, 0]}>
        <sphereGeometry args={[0.16, 24, 16]} />
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </mesh>
      <Poly points={circlePts(0.42, 64)} loop color={COL.core} opacity={0.5 * lit} position={[0, NODE_Y, 0]} rotation={[f * 0.01, 0.6, 0]} />
      <Poly points={circlePts(0.62, 64)} loop color={COL.steel} opacity={0.3 * lit} position={[0, NODE_Y, 0]} rotation={[0.4, f * 0.013, 0.8]} />
      <Segs pairs={lines} color={COL.core} opacity={0.12 + 0.3 * lit} />
      {lines.map(([a, b], i) => {
        const p = (f * 0.018 + i * 0.13) % 1;
        return <Glow key={i} position={[lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)]} size={0.32} opacity={0.9 * lit * Math.sin(p * Math.PI)} />;
      })}
    </>
  );
};

const UP_PTS: V3[] = [[-2.8, 0, 1.2], [-1.4, 0, -1.6], [0, 0, 0.4], [1.5, 0, -1.2], [2.9, 0, 1.0]];
const UP_TOP = 4.2; // line end above the grants plane, in plane-local y

/** 5 / Grants: a fine hexagonal membrane; light from the assistant passes through. */
const GrantsContent: React.FC<{f: number; lit: number}> = ({f, lit}) => {
  const hexPts = useMemo<[number, number][]>(() => {
    const total = UP_TOP + STEP - NODE_Y; // from assistant node to line end
    const tc = (STEP - NODE_Y) / total; // fraction at which lines cross the plane
    return UP_PTS.map((p) => [p[0] * 1, -p[2] * 1] as [number, number]).map(([x, y]) => [x * tc * 1, y * tc * 1] as [number, number]);
  }, []);
  return <HexMembrane size={[PW - 0.3, PD - 0.3]} time={f / 30} lit={0.6 + 0.6 * lit} boost={0.4 + lit} pts={hexPts} />;
};

const UpLines: React.FC<{f: number; lit: number}> = ({f, lit}) => {
  const baseY = 3 * STEP + NODE_Y; // assistant node world y
  const topY = 4 * STEP + UP_TOP;
  const total = topY - baseY;
  const tc = (4 * STEP - baseY) / total;
  const lines = useMemo(() => UP_PTS.map((p) => [[0, baseY, 0], [p[0] / tc * 1, topY, p[2] / tc * 1]] as [V3, V3]), [baseY, topY, tc]);
  return (
    <>
      <Segs pairs={lines} color={COL.core} opacity={0.1 + 0.35 * lit} />
      {lines.map(([a, b], i) => {
        const p = (f * 0.014 + i * 0.21) % 1;
        return <Glow key={i} position={[lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)]} size={0.34} opacity={0.95 * lit * Math.sin(p * Math.PI)} />;
      })}
    </>
  );
};

/** Light streaks rushing past while the camera comes through the ring. */
const Rush: React.FC<{f: number}> = ({f}) => {
  const segs = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({length: 260}, () => {
      const a = r() * Math.PI * 2;
      const rad = 0.6 + r() * 7;
      const y0 = -45 + r() * 45;
      const len = 3 + r() * 9;
      return [[Math.cos(a) * rad, y0, Math.sin(a) * rad], [Math.cos(a) * rad, y0 + len, Math.sin(a) * rad]] as [V3, V3];
    });
  }, []);
  const op = 1 - smooth(18, 58, f);
  if (op <= 0.01) return null;
  return <Segs pairs={segs} color={COL.core} opacity={0.75 * op} />;
};

export const Stack: React.FC = () => {
  const f = useSceneFrame();
  const lit = A.map((a) => smooth(a - 24, a + 16, f));

  // stage index along the stack
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const t0 = A[i] + HOLD;
    if (f >= t0) s = i + prog(f, t0, t0 + MOVE, easeInOut);
  }
  const pull = prog(f, 578, 652, easeInOut);
  const e0 = prog(f, 0, 56, (x) => 1 - Math.pow(1 - x, 3));
  const cx = -1.7;
  const sway = Math.sin(f / 110) * 0.7;
  const camY = lerp(-30, STEP * s + 5.8, e0);
  const tgtY = lerp(camY + 9, STEP * s - 0.4, e0);
  const camPos: V3 = [cx + sway - 0.0, camY, 9.8 - 0.3 * Math.sin(f / 140)];
  const camTgt: V3 = [cx + sway * 0.4, tgtY, e0 < 1 ? -1.5 * (1 - e0) : 0];
  const endPos: V3 = [20, 38, 60];
  const endTgt: V3 = [0, 16.5, 0];
  const pos: V3 = [lerp(camPos[0], endPos[0], pull), lerp(camPos[1], endPos[1], pull), lerp(camPos[2], endPos[2], pull)];
  const tgt: V3 = [lerp(camTgt[0], endTgt[0], pull), lerp(camTgt[1], endTgt[1], pull), lerp(camTgt[2], endTgt[2], pull)];

  // bottom -> top wave during the pull-back
  const waveY = ((f - 590) * 0.62) % 46 - 4;
  const wave = pull > 0.2 ? (i: number) => Math.exp(-(((waveY - STEP * i) / 4.2) ** 2)) * pull : () => 0;
  const labels = [
    ['Models', 'Any model. Open weights. Your keys.'],
    ['Runtime', 'Sandboxed code. Scheduled jobs. Versioned files.'],
    ['Apps', 'Each app: its own tools, UI and data.'],
    ['Assistant', 'One conversation. Every tool.'],
    ['Grants', 'Every action, under your permissions.'],
  ];
  const L = (i: number) => Math.min(1, lit[i] + wave(i) * 0.6);
  return (
    <AbsoluteFill>
      <SceneCanvas bloom={0.95} threshold={0.45}>
        <CameraRig pos={pos} target={tgt} fov={lerp(35, 38, pull)} />
        <Rush f={f} />
        {[0, 1, 2, 3, 4].map((i) => (
          <GlassPlane key={i} y={STEP * i} lit={L(i)} />
        ))}
        <group position={[0, 0, 0]}>
          <ModelsContent f={f} lit={L(0)} />
        </group>
        <group position={[0, STEP, 0]}>
          <RuntimeContent f={f} lit={L(1)} />
        </group>
        <group position={[0, STEP * 2, 0]}>
          <AppsContent f={f} lit={L(2)} />
        </group>
        <group position={[0, STEP * 3, 0]}>
          <AssistantContent f={f} lit={Math.max(L(3), 0.35 * L(2))} wave={0} />
        </group>
        <UpLines f={f} lit={Math.max(L(4), L(3) * 0.6)} />
        <group position={[0, STEP * 4, 0]}>
          <GrantsContent f={f} lit={L(4)} />
        </group>
        {pull > 0.1 ? <Glow position={[0, waveY + 0, 0]} size={5} opacity={0.18 * pull} color="#BFD6FF" /> : null}
      </SceneCanvas>
      <Stage>
        {labels.map(([t, sub], i) => (
          <Headline key={t} text={t} sub={sub} from={A[i] + 4} to={A[i] + HOLD + 2} align="left" left={150} top={410} />
        ))}
      </Stage>
    </AbsoluteFill>
  );
};
