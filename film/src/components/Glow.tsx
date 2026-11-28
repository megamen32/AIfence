import React, {useMemo} from 'react';
import {AdditiveBlending, CanvasTexture, Color, SRGBColorSpace} from 'three';

let _tex: CanvasTexture | null = null;
export const glowTexture = () => {
  if (_tex) return _tex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const r = Math.hypot(x - 127.5, y - 127.5) / 128;
      const edge = Math.max(0, 1 - r);
      const a = Math.min(1, (Math.exp(-r * r * 26) * 0.9 + Math.exp(-r * r * 5) * 0.18 + Math.pow(edge, 3) * 0.1) * edge * edge * (3 - 2 * edge));
      const k = (y * 256 + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  _tex = new CanvasTexture(c);
  _tex.colorSpace = SRGBColorSpace;
  return _tex;
};

/** Additive soft light sprite. */
export const Glow: React.FC<{
  position?: [number, number, number];
  size: number;
  color?: string;
  opacity?: number;
}> = ({position = [0, 0, 0], size, color = '#EAF2FF', opacity = 1}) => {
  const tex = useMemo(() => glowTexture(), []);
  const col = useMemo(() => new Color(color), [color]);
  return (
    <sprite position={position} scale={[size, size, 1]}>
      <spriteMaterial
        map={tex}
        color={col}
        opacity={opacity}
        blending={AdditiveBlending}
        depthWrite={false}
        depthTest={false}
        transparent
        toneMapped={false}
      />
    </sprite>
  );
};
