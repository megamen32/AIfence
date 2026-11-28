import React, {useMemo} from 'react';
import {AdditiveBlending, DoubleSide} from 'three';
import {Glow} from './Glow';
import {Poly, Segs, boxEdges, circlePts} from './Lines';
import {mulberry32} from '../rng';
import {lerp, smooth} from '../style';

type V3 = [number, number, number];
const COLS = 6;
const ROWS = 4;
const N = COLS * ROWS;

export const GRID_R = 10.2;

const buildData = () => {
  const r = mulberry32(606);
  const scatter: V3[] = [];
  const grid: V3[] = [];
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * 9.5;
    scatter.push([Math.cos(a) * rad, (r() - 0.5) * 2.4, Math.sin(a) * rad * 0.7]);
    grid.push([((i % COLS) - (COLS - 1) / 2) * 3.0, 0, (Math.floor(i / COLS) - (ROWS - 1) / 2) * 2.5]);
  }
  // nearest-neighbour links in the scattered layout
  const pairs = new Set<string>();
  const linksA: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const d = scatter.map((p, j) => ({j, d: (p[0] - scatter[i][0]) ** 2 + (p[1] - scatter[i][1]) ** 2 + (p[2] - scatter[i][2]) ** 2})).filter((x) => x.j !== i).sort((a, b) => a.d - b.d);
    for (let k = 0; k < 2; k++) {
      const j = d[k].j;
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (!pairs.has(key)) {
        pairs.add(key);
        linksA.push([i, j]);
      }
    }
  }
  const linksB: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    if (i % COLS < COLS - 1) linksB.push([i, i + 1]);
    if (i + COLS < N) linksB.push([i, i + COLS]);
  }
  // snap order / delay per node
  const delay = Array.from({length: N}, () => r() * 0.45);
  return {scatter, grid, linksA, linksB, delay};
};

const DATA = buildData();

export type ConstProps = {
  f: number; // frame in scene
  snap: number; // 0..1 overall snap-to-rows progress
  swapAt: number; // frame when the swapped node fires, < 0 for never
  swapNode: number;
  lock: number; // 0..1 lock rings
  boundary: number; // 0..1 boundary ring drawn
  fade?: number; // overall opacity
  spin: number; // radians of world rotation
};

const Cube = React.memo(({size, op}: {size: number; op: number}) => {
  const e = useMemo(() => boxEdges(size, size, size), [size]);
  return <Segs pairs={e} color="#EAF2FF" opacity={op} />;
});

export const Constellation: React.FC<ConstProps> = ({f, snap, swapAt, swapNode, lock, boundary, fade = 1, spin}) => {
  const pos = useMemo(() => [] as V3[], []);
  pos.length = 0;
  for (let i = 0; i < N; i++) {
    const s = smooth(DATA.delay[i], DATA.delay[i] + 0.55, snap);
    const a = DATA.scatter[i];
    const b = DATA.grid[i];
    const bob = (1 - s) * Math.sin(f / 40 + i) * 0.25;
    pos.push([lerp(a[0], b[0], s), lerp(a[1], b[1], s) + bob, lerp(a[2], b[2], s)]);
  }
  const swapT = swapAt >= 0 ? f - swapAt : -1;
  const swapFlash = swapT >= 0 ? Math.exp(-swapT / 8) : 0;
  const swapDone = swapT >= 8 ? smooth(8, 28, swapT) : 0;
  const linkA = DATA.linksA.map(([i, j]) => [pos[i], pos[j]] as [V3, V3]);
  const linkB = DATA.linksB.map(([i, j]) => [pos[i], pos[j]] as [V3, V3]);
  const mixK = smooth(0.35, 0.8, snap);
  const brPts = useMemo(() => circlePts(GRID_R, 256).map(([x, y]) => [x, 0, y] as V3), []);
  const k = Math.max(2, Math.round(brPts.length * boundary));
  return (
    <group rotation={[0, spin, 0]}>
      <group>
        {linkA.length ? <Segs pairs={linkA} color="#8FB0DE" opacity={0.28 * (1 - mixK) * fade} /> : null}
        <Segs pairs={linkB} color="#8FB0DE" opacity={0.32 * mixK * fade} />
        {pos.map((p, i) => {
          const sw = i === swapNode;
          const coreOp = 0.55 * fade;
          return (
            <group key={i} position={p}>
              <Cube size={0.5} op={0.75 * fade} />
              <mesh>
                <boxGeometry args={[0.48, 0.48, 0.48]} />
                <meshBasicMaterial color="#9DB6DA" transparent opacity={0.1 * fade} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
              </mesh>
              <Glow size={sw ? 1.2 + 1.4 * swapFlash + 0.5 * swapDone : 1.1} opacity={sw ? (0.55 + 0.4 * swapDone) * fade : coreOp} color={sw && swapFlash > 0.05 ? '#FF6A2B' : '#EAF2FF'} />
              {sw && swapFlash > 0.05 ? <Glow size={0.5} color="#FFE2D2" opacity={swapFlash * fade} /> : null}
              {sw && swapT >= 0 && swapT < 30 ? (
                <group rotation={[-Math.PI / 2, 0, 0]}>
                  <Poly points={circlePts(0.5 + swapT * 0.09, 64)} loop color="#FF6A2B" opacity={Math.max(0, 1 - swapT / 30) * 0.7 * fade} />
                </group>
              ) : null}
              {lock > 0.01 ? (
                <group position={[0, -0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <Poly points={circlePts(0.62, 48)} loop color="#EAF2FF" opacity={0.75 * smooth(i / N * 0.5, i / N * 0.5 + 0.5, lock) * fade} />
                  <Poly points={circlePts(0.72, 48)} loop color="#8FB0DE" opacity={0.35 * smooth(i / N * 0.5, i / N * 0.5 + 0.5, lock) * fade} />
                </group>
              ) : null}
            </group>
          );
        })}
      </group>
      {boundary > 0.001 ? (
        <>
          <Poly points={brPts.slice(0, k)} color="#FFFFFF" opacity={0.95 * fade} position={[0, -0.2, 0]} />
          <Poly points={brPts.slice(0, k)} color="#8FB0DE" opacity={0.5 * fade} position={[0, 0.0, 0]} scale={1.0} />
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[GRID_R, GRID_R, 1.0, 128, 1, true, 0, Math.PI * 2 * boundary]} />
            <meshBasicMaterial color="#6F8FB8" transparent opacity={0.07 * fade} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
          </mesh>
        </>
      ) : null}
    </group>
  );
};
