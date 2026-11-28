import React from 'react';
import {C, FONT, textMotion} from '../style';
import {useSceneFrame} from './SceneContext';

/**
 * Headline + sub with the film's text motion.
 * in: opacity 0->1, blur 12->0, y 24->0 over 22f (ease 0.16,1,0.3,1); out: 14f, blur -> 8px.
 * `from`/`to` are scene-local frames. Positions are in 1080p stage pixels.
 */
export const Headline: React.FC<{
  text: string;
  sub?: string;
  from: number;
  to: number;
  align?: 'center' | 'left';
  /** top of the block in px (1080p) */
  top?: number;
  left?: number;
  size?: number;
  subSize?: number;
}> = ({text, sub, from, to, align = 'center', top = 790, left = 160, size: sizeProp = 128, subSize = 36}) => {
  let size = sizeProp;
  const f = useSceneFrame();
  const m = textMotion(f, from, to);
  const s = textMotion(f, from + 5, to);
  if (m.opacity <= 0.001 && s.opacity <= 0.001) return null;
  // keep a single line inside the frame: shrink only the long ones
  const fit = Math.min(size, Math.floor(1720 / (text.length * 0.5)));
  size = fit;
  const common: React.CSSProperties =
    align === 'center'
      ? {left: 0, width: 1920, textAlign: 'center'}
      : {left, width: 1920 - left, textAlign: 'left'};
  return (
    <div style={{position: 'absolute', top, ...common}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: size,
          lineHeight: 1.02,
          letterSpacing: '-0.035em',
          wordSpacing: '0.07em',
          color: C.white,
          opacity: m.opacity,
          filter: `blur(${m.blur}px)`,
          transform: `translateY(${m.y}px)`,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
      {sub ? (
        <div
          style={{
            marginTop: 22,
            fontFamily: FONT,
            fontWeight: 400,
            fontSize: subSize,
            letterSpacing: '-0.005em',
            color: C.sub,
            opacity: s.opacity,
            filter: `blur(${s.blur}px)`,
            transform: `translateY(${s.y}px)`,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
};
