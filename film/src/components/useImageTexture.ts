import {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import {CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter, LinearFilter} from 'three';

export type PaneTex = {texture: CanvasTexture; aspect: number; reflect: CanvasTexture};

const cache = new Map<string, PaneTex>();

/** Loads a screenshot, bakes rounded corners + 1px white 12% border into a texture. */
export const usePaneTexture = (file: string): PaneTex | null => {
  const [tex, setTex] = useState<PaneTex | null>(cache.get(file) ?? null);
  useEffect(() => {
    if (cache.has(file)) {
      setTex(cache.get(file)!);
      return;
    }
    const h = delayRender('pane ' + file);
    const img = new Image();
    img.onload = () => {
      const pad = 2;
      const w = img.naturalWidth + pad * 2;
      const hh = img.naturalHeight + pad * 2;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = hh;
      const g = c.getContext('2d')!;
      const rad = Math.round(img.naturalWidth * 0.0255);
      const rr = (x: number, y: number, ww: number, hhh: number, r: number) => {
        g.beginPath();
        g.moveTo(x + r, y);
        g.arcTo(x + ww, y, x + ww, y + hhh, r);
        g.arcTo(x + ww, y + hhh, x, y + hhh, r);
        g.arcTo(x, y + hhh, x, y, r);
        g.arcTo(x, y, x + ww, y, r);
        g.closePath();
      };
      g.save();
      rr(pad, pad, img.naturalWidth, img.naturalHeight, rad);
      g.clip();
      g.drawImage(img, pad, pad);
      // faint glass sheen
      const sheen = g.createLinearGradient(0, pad, img.naturalWidth * 0.6, img.naturalHeight);
      sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
      sheen.addColorStop(0.35, 'rgba(255,255,255,0.0)');
      g.fillStyle = sheen;
      g.fillRect(pad, pad, img.naturalWidth, img.naturalHeight);
      g.restore();
      g.lineWidth = 2;
      g.strokeStyle = 'rgba(255,255,255,0.14)';
      rr(pad + 1, pad + 1, img.naturalWidth - 2, img.naturalHeight - 2, rad);
      g.stroke();
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.generateMipmaps = true;
      // reflection fade mask
      const m = document.createElement('canvas');
      m.width = 4;
      m.height = 128;
      const mg = m.getContext('2d')!;
      const gr = mg.createLinearGradient(0, 128, 0, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      mg.fillStyle = gr;
      mg.fillRect(0, 0, 4, 128);
      const rt = new CanvasTexture(m);
      const res = {texture: t, aspect: w / hh, reflect: rt};
      cache.set(file, res);
      setTex(res);
      continueRender(h);
    };
    img.onerror = () => cancelRender(new Error('failed to load ' + file));
    img.src = staticFile(file);
  }, [file]);
  return tex;
};
