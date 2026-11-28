import React, {useMemo} from 'react';
import {AdditiveBlending, DoubleSide, ShaderMaterial} from 'three';

const vert = /* glsl */ `
varying vec2 vP;
void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }
`;
const frag = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform float uOp, uFade, uCell;
void main(){
  vec2 g = abs(fract(vP/uCell - 0.5) - 0.5) / fwidth(vP/uCell);
  float line = 1.0 - min(min(g.x, g.y), 1.0);
  float r = length(vP);
  float fade = exp(-pow(r/uFade, 2.0));
  gl_FragColor = vec4(vec3(0.45,0.6,0.85)*line*fade*uOp, 1.0);
}
`;

export const GridFloor: React.FC<{y?: number; opacity?: number; size?: number; fade?: number; cell?: number}> = ({y = -0.55, opacity = 0.2, size = 90, fade = 16, cell = 1.5}) => {
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        uniforms: {uOp: {value: 0}, uFade: {value: fade}, uCell: {value: cell}},
      }),
    [fade, cell]
  );
  mat.uniforms.uOp.value = opacity;
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={[size, size]} />
    </mesh>
  );
};
