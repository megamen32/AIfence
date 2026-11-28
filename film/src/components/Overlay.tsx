import React from 'react';
import {staticFile, useCurrentFrame} from 'remotion';
import {mulberry32} from '../rng';

/** Global film grain (3%) + gentle vignette. Grain offset is seeded by frame. */
export const GrainVignette: React.FC = () => {
  const frame = useCurrentFrame();
  const r = mulberry32(frame * 7919 + 13);
  const ox = Math.floor(r() * 512);
  const oy = Math.floor(r() * 512);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `url(${staticFile('grain.png')})`,
          backgroundSize: '512px 512px',
          backgroundPosition: `${ox}px ${oy}px`,
          mixBlendMode: 'screen',
          opacity: 0.035,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse 75% 75% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)',
        }}
      />
    </>
  );
};

/** Light flare used to pass between scenes. */
export const Flare: React.FC<{at: number; strength?: number; width?: number; tint?: string}> = ({
  at,
  strength = 0.85,
  width = 8,
  tint = '#BFD6FF',
}) => {
  const f = useCurrentFrame();
  const d = (f - at) / width;
  const k = Math.exp(-d * d) * strength;
  if (k < 0.004) return null;
  return (
    <div style={{position: 'absolute', inset: 0, mixBlendMode: 'screen', opacity: Math.min(1, k)}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse 60% 70% at 50% 50%, #ffffff 0%, ${tint} 28%, rgba(111,143,184,0.45) 60%, rgba(0,0,0,0) 100%)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '-10%',
          width: '120%',
          top: '47%',
          height: '6%',
          background: `linear-gradient(90deg, rgba(255,255,255,0), #fff 30%, #fff 70%, rgba(255,255,255,0))`,
          filter: 'blur(14px)',
        }}
      />
    </div>
  );
};
