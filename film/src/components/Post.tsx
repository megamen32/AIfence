import React, {useEffect, useMemo} from 'react';
import {useFrame, useThree} from '@react-three/fiber';
import {BloomEffect, EffectComposer, EffectPass, RenderPass, KernelSize} from 'postprocessing';
import {HalfFloatType} from 'three';

/** Bloom post-processing driven manually (Remotion advances the R3F loop once per frame). */
export const Post: React.FC<{intensity: number; radius: number; threshold: number}> = ({intensity, radius, threshold}) => {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const {composer, bloom} = useMemo(() => {
    const c = new EffectComposer(gl, {frameBufferType: HalfFloatType, multisampling: 4});
    c.addPass(new RenderPass(scene, camera));
    const b = new BloomEffect({
      mipmapBlur: true,
      intensity,
      radius,
      luminanceThreshold: threshold,
      luminanceSmoothing: 0.25,
      kernelSize: KernelSize.LARGE,
    });
    c.addPass(new EffectPass(camera, b));
    return {composer: c, bloom: b};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setSize(size.width, size.height, false);
  }, [composer, size]);
  useEffect(() => () => composer.dispose(), [composer]);
  bloom.intensity = intensity;
  bloom.mipmapBlurPass.radius = radius;
  bloom.luminanceMaterial.threshold = threshold;
  useFrame((_, delta) => {
    composer.render(delta);
  }, 1);
  return null;
};
