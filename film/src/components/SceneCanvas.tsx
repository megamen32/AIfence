import React, {useLayoutEffect} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useVideoConfig} from 'remotion';
import {Post} from './Post';
import {useThree} from '@react-three/fiber';
import {NoToneMapping, PerspectiveCamera, Vector3} from 'three';

export type RigState = {
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
  roll?: number;
};

/** Sets the camera from a deterministic per-frame state. */
export const CameraRig: React.FC<RigState> = ({pos, target, fov = 35, roll = 0}) => {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    camera.position.set(pos[0], pos[1], pos[2]);
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(new Vector3(target[0], target[1], target[2]));
    camera.fov = fov;
    camera.aspect = size.width / size.height;
    camera.near = 0.1;
    camera.far = 600;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });
  return null;
};

export const SceneCanvas: React.FC<{
  children: React.ReactNode;
  bloom?: number;
  radius?: number;
  threshold?: number;
}> = ({children, bloom = 0.8, radius = 0.7, threshold = 0.55}) => {
  const {width, height} = useVideoConfig();
  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1}
      flat
      gl={{antialias: false, alpha: false, toneMapping: NoToneMapping}}
      camera={{fov: 35, near: 0.1, far: 600, position: [0, 0, 10]}}
    >
      <color attach="background" args={['#000000']} />
      {children}
      {bloom > 0 && <Post intensity={bloom} radius={radius} threshold={threshold} />}
    </ThreeCanvas>
  );
};
