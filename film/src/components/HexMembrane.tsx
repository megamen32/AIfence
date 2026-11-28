import React, {useMemo} from 'react';
import {AdditiveBlending, DoubleSide, ShaderMaterial, Vector2} from 'three';

const vert = /* glsl */ `
varying vec2 vP;
uniform vec2 uSize;
void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }
`;
const frag = /* glsl */ `
precision highp float;
varying vec2 vP;
uniform float uTime, uLit, uBoost;
uniform vec2 uSize;
uniform vec2 uPts[5];
float hexD(vec2 uv){
  vec2 r = vec2(1.0, 1.7320508); vec2 h = r*0.5;
  vec2 a = mod(uv, r) - h; vec2 b = mod(uv - h, r) - h;
  vec2 gv = dot(a,a) < dot(b,b) ? a : b;
  vec2 q = abs(gv);
  return max(dot(q, vec2(0.5, 0.8660254)), q.x);
}
void main(){
  float cell = 0.34;
  vec2 uv = vP/cell;
  float d = hexD(uv);
  float w = fwidth(d)*1.1 + 0.012;
  float edge = 1.0 - smoothstep(0.0, w, 0.5 - d);
  float pulse = 0.0;
  for(int i=0;i<5;i++){
    float dist = length(vP - uPts[i]);
    float rad = fract(uTime*0.45 + float(i)*0.19)*3.2;
    pulse += exp(-pow((dist-rad)/0.32,2.0))*(1.0-rad/3.2) + exp(-dist*dist*5.0)*0.8;
  }
  float fade = (1.0 - smoothstep(0.78, 1.0, abs(vP.x)/(uSize.x*0.5))) * (1.0 - smoothstep(0.78, 1.0, abs(vP.y)/(uSize.y*0.5)));
  float v = edge*(0.16 + 0.9*pulse*uBoost) * fade * uLit;
  // soft cell fill near pulses
  v += (0.03 + 0.12*pulse)*uLit*fade*(1.0-edge)*0.5;
  gl_FragColor = vec4(vec3(0.72,0.85,1.0)*v, 1.0);
}
`;

export const HexMembrane: React.FC<{size: [number, number]; time: number; lit: number; boost?: number; pts: [number, number][]}> = ({
  size,
  time,
  lit,
  boost = 1,
  pts,
}) => {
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
        uniforms: {
          uTime: {value: 0},
          uLit: {value: 1},
          uBoost: {value: 1},
          uSize: {value: new Vector2(size[0], size[1])},
          uPts: {value: pts.map((p) => new Vector2(p[0], p[1]))},
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  mat.uniforms.uTime.value = time;
  mat.uniforms.uLit.value = lit;
  mat.uniforms.uBoost.value = boost;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={size} />
    </mesh>
  );
};
