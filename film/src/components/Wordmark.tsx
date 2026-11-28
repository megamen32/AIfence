import React from 'react';
import {C, FONT, textMotion} from '../style';
import {useSceneFrame} from './SceneContext';

export const Wordmark: React.FC<{from: number; to?: number; top?: number; sub?: string; subFrom?: number}> = ({
  from,
  to = 99999,
  top = 760,
  sub,
  subFrom = from + 50,
}) => {
  const f = useSceneFrame();
  const m = textMotion(f, from, to);
  const s = textMotion(f, subFrom, to);
  return (
    <div style={{position: 'absolute', left: 0, width: 1920, top, textAlign: 'center'}}>
      <div
        style={{
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: 180,
          lineHeight: 1,
          letterSpacing: '0.32em',
          paddingLeft: '0.32em',
          color: C.white,
          opacity: m.opacity,
          filter: `blur(${m.blur}px)`,
          transform: `translateY(${m.y}px)`,
        }}
      >
        AIRLOCK
      </div>
      {sub ? (
        <div
          style={{
            marginTop: 26,
            fontFamily: FONT,
            fontWeight: 400,
            fontSize: 40,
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
