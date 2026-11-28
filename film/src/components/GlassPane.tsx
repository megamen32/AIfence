import React from 'react';
import {AdditiveBlending, DoubleSide, Color} from 'three';
import {PaneTex} from './useImageTexture';
import {Glow} from './Glow';

/** A real screenshot as a floating glass pane in 3D (rounded, 1px border, soft floor reflection). */
export const GlassPane: React.FC<{
  tex: PaneTex;
  width: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  opacity?: number;
  brightness?: number;
  reflect?: number;
  halo?: number;
}> = ({tex, width, position = [0, 0, 0], rotation = [0, 0, 0], opacity = 1, brightness = 1, reflect = 0.16, halo = 0.12}) => {
  const h = width / tex.aspect;
  return (
    <group position={position} rotation={rotation}>
      {halo > 0 ? <Glow position={[0, 0, -0.3]} size={width * 1.5} color="#6F8FB8" opacity={halo * opacity} /> : null}
      <mesh>
        <planeGeometry args={[width, h]} />
        <meshBasicMaterial
          map={tex.texture}
          transparent
          opacity={opacity}
          color={new Color(brightness, brightness, brightness)}
          toneMapped={false}
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {reflect > 0 ? (
        <mesh position={[0, -h - 0.25, 0]} scale={[1, -1, 1]}>
          <planeGeometry args={[width, h]} />
          <meshBasicMaterial
            map={tex.texture}
            alphaMap={tex.reflect}
            transparent
            opacity={reflect * opacity * brightness}
            toneMapped={false}
            side={DoubleSide}
            depthWrite={false}
            blending={AdditiveBlending}
          />
        </mesh>
      ) : null}
    </group>
  );
};
