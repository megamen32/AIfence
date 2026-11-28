import React, {createContext, useContext} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';

const Ctx = createContext<{pre: number}>({pre: 0});
export const SceneProvider = Ctx.Provider;

/** Frame relative to the scene's nominal start (negative during the lead-in). */
export const useSceneFrame = () => {
  const f = useCurrentFrame();
  const {pre} = useContext(Ctx);
  return f - pre;
};

export const useStage = () => {
  const {width, height} = useVideoConfig();
  return {width, height, scale: width / 1920};
};

export const Stage: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {scale} = useStage();
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: 1920,
        height: 1080,
        transform: `scale(${scale})`,
        transformOrigin: '0 0',
        pointerEvents: 'none',
      }}
    >
      {children}
    </div>
  );
};
