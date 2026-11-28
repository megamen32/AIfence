import {CanvasTexture, SRGBColorSpace} from 'three';

const cache = new Map<string, CanvasTexture>();

/** Small text label baked to a texture (canvas 2D). */
export const labelTexture = (
  text: string,
  opts: {font?: string; size?: number; color?: string; weight?: number; spacing?: number; padX?: number; padY?: number} = {}
): {tex: CanvasTexture; aspect: number} => {
  const {font = '"Inter Tight", system-ui, sans-serif', size = 64, color = '#B9C6DA', weight = 500, spacing = 0, padX = 8, padY = 8} = opts;
  const key = [text, font, size, color, weight, spacing].join('|');
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  g.font = `${weight} ${size}px ${font}`;
  (g as any).letterSpacing = `${spacing}px`;
  const w = Math.ceil(g.measureText(text).width) + padX * 2;
  const h = Math.ceil(size * 1.3) + padY * 2;
  c.width = w;
  c.height = h;
  const g2 = c.getContext('2d')!;
  g2.font = `${weight} ${size}px ${font}`;
  (g2 as any).letterSpacing = `${spacing}px`;
  g2.fillStyle = color;
  g2.textBaseline = 'middle';
  g2.fillText(text, padX, h / 2 + size * 0.04);
  let tex = cache.get(key);
  if (!tex) {
    tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    cache.set(key, tex);
  }
  return {tex, aspect: w / h};
};
