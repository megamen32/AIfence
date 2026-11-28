import React, {useMemo} from 'react';
import {AdditiveBlending, DoubleSide, ShaderMaterial} from 'three';
import {HASH} from './glsl';

const vert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }
`;
const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uIntensity, uForm, uSize, uCore;
${HASH}
float layer(float r, float a, float dens, float seed, float t){
  float x = r*dens;
  float k0 = floor(x);
  float acc = 0.0;
  float px = fwidth(r);
  for(int j=-1;j<=1;j++){
    float kk = k0 + float(j);
    float k = kk + seed*977.0;
    float h1=h11(k), h2=h11(k+3.1), h3=h11(k+7.7), h4=h11(k+11.3), h5=h11(k+19.9);
    float rc = (kk + 0.12 + 0.76*h1)/dens;
    float d = abs(r-rc);
    float w = mix(0.0006, 0.0022, h2*h2) + px*0.55;
    float line = 1.0 - smoothstep(0.0, w, d);
    float m = 1.0 + floor(h5*3.0);
    float dirn = h4>0.5 ? 1.0 : -1.0;
    float spd = (0.018 + 0.05*h3) / (0.6 + rc);
    float f = fract(a*0.15915494*m + t*dirn*spd*m + h4*13.0);
    float arc = pow(0.5+0.5*sin(6.2831853*f), 1.2 + 2.2*h1);
    arc = mix(arc, 1.0, 0.10*h3);
    float fall = exp(-max(rc-1.0,0.0)*2.6) * smoothstep(0.50, 0.98, rc);
    float wgt = (0.16 + 0.84*h3*h3) * fall;
    float vis = smoothstep(h5*0.75, h5*0.75+0.25, uForm);
    acc += line*arc*wgt*vis;
  }
  return acc;
}
void main(){
  vec2 p = (vUv-0.5)*2.0*uSize;
  float r = length(p);
  float a = atan(p.y, p.x);
  float t = uTime;
  float v = 0.0;
  v += layer(r, a, 46.0, 0.0, t)*1.15;
  v += layer(r, a, 120.0, 1.0, t)*0.95;
  v += layer(r, a, 260.0, 2.0, t)*0.55;
  // core ring + glow (brighter on the inner side, as in the long exposure)
  float d = r - 1.0;
  float px = fwidth(r);
  float cw = 0.0105 + px*0.6;
  float core = (1.0 - smoothstep(0.0, cw, abs(d)))*2.6;
  float inner = d < 0.0 ? 1.0 : 0.55;
  float glow = exp(-abs(d)/0.022)*0.8*inner + exp(-abs(d)/0.07)*0.16*inner;
  float coreV = (core + glow) * uCore;
  // secondary bright rails
  float rail = (1.0 - smoothstep(0.0, 0.0035+px*0.6, abs(r-1.085)))*0.55 + (1.0 - smoothstep(0.0, 0.003+px*0.6, abs(r-1.2)))*0.3;
  v = v + coreV + rail*uCore*smoothstep(0.2,1.0,uForm);
  vec3 steel = vec3(0.435,0.56,0.72);
  vec3 white = vec3(0.92,0.95,1.0);
  vec3 col = mix(steel, white, clamp(v*0.9, 0.0, 1.0));
  float mask = 1.0 - smoothstep(0.88, 1.0, r/uSize);
  gl_FragColor = vec4(col*v*uIntensity*mask, 1.0);
}
`;

export const RingPlane: React.FC<{
  time: number;
  intensity?: number;
  form?: number;
  core?: number;
  size?: number;
}> = ({time, intensity = 1, form = 1, core = 1, size = 1.9}) => {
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
          uIntensity: {value: 1},
          uForm: {value: 1},
          uSize: {value: size},
          uCore: {value: 1},
        },
      }),
    [size]
  );
  mat.uniforms.uTime.value = time;
  mat.uniforms.uIntensity.value = intensity;
  mat.uniforms.uForm.value = form;
  mat.uniforms.uCore.value = core;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={mat}>
      <planeGeometry args={[size * 2, size * 2]} />
    </mesh>
  );
};
