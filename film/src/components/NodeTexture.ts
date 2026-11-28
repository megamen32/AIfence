import {CanvasTexture, SRGBColorSpace} from 'three';

const cache = new Map<string, CanvasTexture>();

/** Rounded glass node / pill with centred label, baked to a texture. */
export const nodeTexture = (text: string, w: number, h: number, opts: {pill?: boolean; size?: number; spacing?: number; weight?: number; fill?: number; stroke?: number} = {}) => {
  const {pill = false, size = 40, spacing = 5, weight = 600, fill = 0.05, stroke = 0.5} = opts;
  const key = [text, w, h, pill, size, spacing, weight, fill, stroke].join('|');
  let t = cache.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const r = pill ? h / 2 : h * 0.2;
  const m = 3;
  g.beginPath();
  g.roundRect(m, m, w - m * 2, h - m * 2, r);
  g.fillStyle = `rgba(190,215,255,${fill})`;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = `rgba(255,255,255,${stroke})`;
  g.stroke();
  g.font = `${weight} ${size}px "Inter Tight", system-ui, sans-serif`;
  (g as any).letterSpacing = `${spacing}px`;
  g.fillStyle = '#EAF2FF';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2 + spacing / 2, h / 2 + size * 0.04);
  t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
};
