import React, {useMemo} from 'react';
import {AdditiveBlending, BufferGeometry, Float32BufferAttribute, Vector3} from 'three';

type V3 = [number, number, number];

const mat = (color: string, opacity: number) => (
  <lineBasicMaterial
    color={color}
    transparent
    opacity={opacity}
    blending={AdditiveBlending}
    depthWrite={false}
    toneMapped={false}
  />
);

export const Poly: React.FC<{points: V3[]; color?: string; opacity?: number; loop?: boolean; position?: V3; rotation?: V3; scale?: V3 | number}> = ({
  points,
  color = '#EAF2FF',
  opacity = 1,
  loop = false,
  position,
  rotation,
  scale,
}) => {
  const geo = useMemo(() => new BufferGeometry().setFromPoints(points.map((p) => new Vector3(...p))), [points]);
  const Tag: any = loop ? 'lineLoop' : 'line';
  return (
    <Tag geometry={geo} position={position} rotation={rotation} scale={scale}>
      {mat(color, opacity)}
    </Tag>
  );
};

export const Segs: React.FC<{pairs: [V3, V3][]; color?: string; opacity?: number; position?: V3; rotation?: V3}> = ({
  pairs,
  color = '#EAF2FF',
  opacity = 1,
  position,
  rotation,
}) => {
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    const a: number[] = [];
    pairs.forEach(([p, q]) => a.push(...p, ...q));
    g.setAttribute('position', new Float32BufferAttribute(a, 3));
    return g;
  }, [pairs]);
  return (
    <lineSegments geometry={geo} position={position} rotation={rotation}>
      {mat(color, opacity)}
    </lineSegments>
  );
};

export const rectPts = (w: number, h: number): V3[] => [
  [-w / 2, -h / 2, 0],
  [w / 2, -h / 2, 0],
  [w / 2, h / 2, 0],
  [-w / 2, h / 2, 0],
];

export const Rect: React.FC<{w: number; h: number; color?: string; opacity?: number; position?: V3; rotation?: V3}> = ({
  w,
  h,
  color,
  opacity,
  position,
  rotation,
}) => {
  const pts = useMemo(() => rectPts(w, h), [w, h]);
  return <Poly points={pts} loop color={color} opacity={opacity} position={position} rotation={rotation} />;
};

export const circlePts = (r: number, n = 96): V3[] =>
  Array.from({length: n}, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r, 0] as V3;
  });

export const boxEdges = (w: number, h: number, d: number): [V3, V3][] => {
  const x = w / 2, y = h / 2, z = d / 2;
  const c: V3[] = [
    [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z],
    [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z],
  ];
  const e = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  return e.map(([a, b]) => [c[a], c[b]]);
};
