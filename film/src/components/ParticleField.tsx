import React, {useMemo} from 'react';
import {AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial} from 'three';
import {mulberry32} from '../rng';

const vert = /* glsl */ `
attribute vec4 aR1;
attribute vec4 aR2;
uniform float uTime, uForm, uScale, uSize, uSpin, uChaos;
uniform vec3 uBox;
uniform vec3 uCenter;
varying float vB;
varying vec3 vCol;
void main(){
  // chaos
  vec3 c = (aR1.xyz-0.5)*uBox;
  vec3 vel = (aR2.xyz-0.5)*uChaos;
  c += vel*uTime;
  c += 0.35*vec3(sin(uTime*(0.3+aR2.x)+aR1.w*20.0), cos(uTime*(0.25+aR2.y)+aR2.w*20.0), sin(uTime*(0.2+aR2.z)+aR1.x*20.0));
  // orbit: some on the core ring, most in the trail band
  float h = aR1.w;
  float onCore = step(aR2.w, 0.28);
  float r = mix(1.0 + pow(h,2.2)*0.95, 1.0 + (h-0.5)*0.012, onCore);
  float ang = aR2.x*6.2831853 + uTime*uSpin*(0.35/pow(r,1.3));
  vec3 orb = vec3(cos(ang)*r, (aR1.y-0.5)*0.025, sin(ang)*r);
  float dl = aR2.y*0.35;
  float m = smoothstep(dl, dl+0.65, uForm);
  float sa = (1.0-m)*(1.0-m)*2.6;
  float cs = cos(sa), sn = sin(sa);
  vec3 c2 = c; c2.xz = vec2(cs*c.x - sn*c.z, sn*c.x + cs*c.z);
  vec3 p = mix(c2, orb, m*m*(3.0-2.0*m)) + uCenter;
  vec4 mv = modelViewMatrix*vec4(p,1.0);
  gl_Position = projectionMatrix*mv;
  float s = uSize*(0.5+aR2.z*1.3);
  gl_PointSize = max(1.2, s*uScale/(-mv.z));
  float tw = 0.65+0.35*sin(uTime*(1.0+aR1.x*2.0)+aR2.w*30.0);
  vB = (0.35+0.65*aR1.x)*tw*mix(0.8, 1.0, m);
  vCol = mix(vec3(0.44,0.56,0.72), vec3(0.92,0.96,1.0), aR1.x);
}
`;
const frag = /* glsl */ `
precision highp float;
varying float vB;
varying vec3 vCol;
uniform float uAlpha;
void main(){
  float d = length(gl_PointCoord-0.5)*2.0;
  float a = exp(-d*d*3.2);
  if(d>1.0) discard;
  gl_FragColor = vec4(vCol*a*vB*uAlpha, 1.0);
}
`;

export const ParticleField: React.FC<{
  count: number;
  seed: number;
  time: number;
  form: number;
  height: number;
  fov?: number;
  size?: number;
  spin?: number;
  box?: [number, number, number];
  chaos?: number;
  alpha?: number;
  center?: [number, number, number];
}> = ({
  count,
  seed,
  time,
  form,
  height,
  fov = 35,
  size = 0.05,
  spin = 1,
  box = [14, 8, 16],
  chaos = 0.6,
  alpha = 1,
  center = [0, 0, 0],
}) => {
  const {geo, mat} = useMemo(() => {
    const rnd = mulberry32(seed);
    const a1 = new Float32Array(count * 4);
    const a2 = new Float32Array(count * 4);
    for (let i = 0; i < count * 4; i++) {
      a1[i] = rnd();
      a2[i] = rnd();
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('aR1', new BufferAttribute(a1, 4));
    g.setAttribute('aR2', new BufferAttribute(a2, 4));
    const m = new ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uTime: {value: 0},
        uForm: {value: 0},
        uScale: {value: 1},
        uSize: {value: size},
        uSpin: {value: spin},
        uBox: {value: box},
        uChaos: {value: chaos},
        uAlpha: {value: 1},
        uCenter: {value: center},
      },
    });
    return {geo: g, mat: m};
  }, [count, seed]);
  mat.uniforms.uTime.value = time;
  mat.uniforms.uForm.value = form;
  mat.uniforms.uScale.value = (height * 0.5) / Math.tan((fov * Math.PI) / 360);
  mat.uniforms.uSize.value = size;
  mat.uniforms.uSpin.value = spin;
  mat.uniforms.uChaos.value = chaos;
  mat.uniforms.uAlpha.value = alpha;
  mat.uniforms.uBox.value = box;
  mat.uniforms.uCenter.value = center;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};
