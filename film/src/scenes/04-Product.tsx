import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import {AdditiveBlending, Euler, Vector3} from 'three';
import {CameraRig, SceneCanvas} from '../components/SceneCanvas';
import {GlassPane} from '../components/GlassPane';
import {usePaneTexture} from '../components/useImageTexture';
import {Glow} from '../components/Glow';
import {Poly, Rect} from '../components/Lines';
import {Stage, useSceneFrame} from '../components/SceneContext';
import {Headline} from '../components/Headline';
import {track, Pose} from '../components/track';
import {easeInOut, lerp, prog, smooth} from '../style';

type V3 = [number, number, number];

export const WS_W = 12.4;
export const CH_W = 4.4;
export const APP_W = 11;

/** Pane poses across the scene (keys are scene-local frames). */
export const wsPose = (f: number): Pose =>
  track(f, [
    {f: 0, p: {x: 0, y: 1.3, z: 0, rx: -1.3, ry: -0.12, sc: 1, op: 0, br: 1}},
    {f: 44, p: {x: 0, y: 1.3, z: 0, rx: 0, ry: -0.1, sc: 1, op: 1, br: 1}},
    {f: 172, p: {x: 0, y: 1.3, z: 0, rx: 0, ry: 0.08, sc: 1, op: 1, br: 1}, e: (t) => t},
    {f: 250, p: {x: 5.4, y: 0.9, z: -4.2, rx: 0, ry: -0.32, sc: 1, op: 1, br: 0.62}},
    {f: 330, p: {x: 5.4, y: 0.9, z: -4.2, rx: 0, ry: -0.32, sc: 1, op: 1, br: 0.62}},
    {f: 410, p: {x: 9.6, y: 0.5, z: -6.5, rx: 0, ry: -0.5, sc: 1, op: 1, br: 0.4}},
    {f: 470, p: {x: 9.6, y: 0.5, z: -6.5, rx: 0, ry: -0.5, sc: 1, op: 1, br: 0.4}},
    {f: 560, p: {x: 8.6, y: 0.2, z: -0.2, rx: 0, ry: -0.3, sc: 0.58, op: 1, br: 1}},
  ]);

export const chPose = (f: number): Pose =>
  track(f, [
    {f: 0, p: {x: -15, y: 1.2, z: -1, rx: 0, ry: 0.5, sc: 1, op: 0, br: 1}},
    {f: 178, p: {x: -15, y: 1.2, z: -1, rx: 0, ry: 0.5, sc: 1, op: 0, br: 1}},
    {f: 250, p: {x: -5.7, y: 1.1, z: 0.6, rx: 0, ry: 0.16, sc: 1, op: 1, br: 1}},
    {f: 330, p: {x: -5.7, y: 1.1, z: 0.6, rx: 0, ry: 0.16, sc: 1, op: 1, br: 1}},
    {f: 410, p: {x: -9.6, y: 0.7, z: -3, rx: 0, ry: 0.42, sc: 1, op: 1, br: 0.45}},
    {f: 470, p: {x: -9.6, y: 0.7, z: -3, rx: 0, ry: 0.42, sc: 1, op: 1, br: 0.45}},
    {f: 560, p: {x: -7.6, y: 0.1, z: -0.2, rx: 0, ry: 0.3, sc: 1.08, op: 1, br: 1}},
  ]);

export const appPose = (f: number): Pose =>
  track(f, [
    {f: 0, p: {x: 0, y: 0.7, z: -12, rx: 0, ry: 0, sc: 1, op: 0, br: 1}},
    {f: 334, p: {x: 0, y: 0.7, z: -12, rx: 0, ry: 0, sc: 1, op: 0, br: 1}},
    {f: 410, p: {x: 0.2, y: 0.55, z: 1.2, rx: 0, ry: 0.05, sc: 1, op: 1, br: 1}},
    {f: 470, p: {x: 0.2, y: 0.55, z: 1.2, rx: 0, ry: 0.05, sc: 1, op: 1, br: 1}},
    {f: 560, p: {x: 0, y: 0.1, z: -2.6, rx: 0, ry: 0, sc: 0.76, op: 1, br: 1}},
  ]);

/** World position of a point (u,v in 0..1 of the image) on a pane in a given pose. */
export const paneWorld = (p: Pose, w: number, aspect: number, u: number, v: number, lift = 0.02): V3 => {
  const sw = w * p.sc;
  const sh = sw / aspect;
  const v3 = new Vector3((u - 0.5) * sw, (0.5 - v) * sh, lift);
  v3.applyEuler(new Euler(p.rx, p.ry, 0, 'YXZ'));
  return [v3.x + p.x, v3.y + p.y, v3.z + p.z];
};

const bez = (a: V3, c: V3, b: V3, t: number): V3 => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], u * u * a[2] + 2 * u * t * c[2] + t * t * b[2]];
};

const Curve: React.FC<{a: V3; c: V3; b: V3; draw?: number; color?: string; opacity?: number; n?: number}> = ({a, c, b, draw = 1, color = '#EAF2FF', opacity = 0.5, n = 48}) => {
  const pts = useMemo(() => Array.from({length: n + 1}, (_, i) => bez(a, c, b, i / n)), [a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], n]);
  const k = Math.max(2, Math.round(pts.length * draw));
  return <Poly points={pts.slice(0, k)} color={color} opacity={opacity} />;
};

export const Product: React.FC = () => {
  const f = useSceneFrame();
  const ws = usePaneTexture('ui/workspace.png');
  const ch = usePaneTexture('ui/chat.png');
  const app = usePaneTexture('ui/app.png');
  if (!ws || !ch || !app) return null;

  const W = wsPose(f);
  const Ch = chPose(f);
  const Ap = appPose(f);
  const dim = 1 - 0.82 * prog(f, 548, 598, easeInOut);
  const cam = track(f, [
    {f: 0, p: {x: -2.6, y: 0.6, z: 18.6}},
    {f: 172, p: {x: 2.6, y: 0.6, z: 15.6}, e: (t) => t * t * (3 - 2 * t)},
    {f: 215, p: {x: 0, y: 0.8, z: 17.6}},
    {f: 410, p: {x: 0.6, y: 0.6, z: 17.2}},
    {f: 520, p: {x: 0, y: 0.4, z: 20.6}},
    {f: 600, p: {x: -0.8, y: 0.3, z: 22.6}},
  ]);
  const camPos: V3 = [cam.x, cam.y, cam.z];
  const camTgt: V3 = [cam.x * 0.8, cam.y - 0.1, 0];

  // ember pulse: chat send button -> Competitor Research card
  const from = paneWorld(chPose(300), CH_W, ch.aspect, 0.906, 0.96);
  const to = paneWorld(wsPose(300), WS_W, ws.aspect, 0.265, 0.7);
  const ctrl: V3 = [(from[0] + to[0]) / 2, Math.max(from[1], to[1]) + 3.2, Math.max(from[2], to[2]) + 3];
  const pT = prog(f, 252, 312, easeInOut);
  const emberOn = f > 250 && f < 372;
  const arrive = smooth(308, 316, f) * (1 - smooth(322, 372, f));
  const pPos = bez(from, ctrl, to, pT);
  const cardW = (215 / 1150) * WS_W;
  const cardH = (125 / 660) * (WS_W / ws.aspect);

  // arc connections (last beat)
  const arcOn = smooth(488, 520, f) * (1 - smooth(556, 598, f));
  const edge = (p: Pose, w: number, asp: number, u: number, v: number) => paneWorld(p, w, asp, u, v, 0.05);
  const chR = edge(Ch, CH_W, ch.aspect, 1, 0.5);
  const apL = edge(Ap, APP_W, app.aspect, 0, 0.5);
  const apR = edge(Ap, APP_W, app.aspect, 1, 0.5);
  const wsL = edge(W, WS_W, ws.aspect, 0, 0.5);
  const chT = edge(Ch, CH_W, ch.aspect, 0.5, 0);
  const wsT = edge(W, WS_W, ws.aspect, 0.5, 0);
  const mid = (a: V3, b: V3, dy: number, dz: number): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + dy, (a[2] + b[2]) / 2 + dz];
  const links: [V3, V3, V3, number][] = [
    [chR, mid(chR, apL, 0.8, 1.5), apL, 0],
    [apR, mid(apR, wsL, 0.8, 1.5), wsL, 0.33],
    [chT, mid(chT, wsT, 3.2, 2), wsT, 0.66],
  ];
  const intro = prog(f, 0, 44);

  return (
    <AbsoluteFill>
      <SceneCanvas bloom={0.7} threshold={0.6}>
        <CameraRig pos={camPos} target={camTgt} fov={35} />
        <GlassPane tex={ch} width={CH_W * Ch.sc} position={[Ch.x, Ch.y, Ch.z]} rotation={[Ch.rx, Ch.ry, 0]} opacity={Ch.op} brightness={Ch.br * dim} halo={0.1} reflect={0.07} />
        <GlassPane tex={ws} width={WS_W * W.sc} position={[W.x, W.y, W.z]} rotation={[W.rx, W.ry, 0]} opacity={W.op} brightness={W.br * dim} halo={0.1} reflect={0.07} />
        <GlassPane tex={app} width={APP_W * Ap.sc} position={[Ap.x, Ap.y, Ap.z]} rotation={[Ap.rx, Ap.ry, 0]} opacity={Ap.op} brightness={Ap.br * dim} halo={0.1} reflect={0.07} />
        {/* the top plane of the stack, tilting up to become the workspace */}
        {intro < 1 ? (
          <group position={[W.x, W.y, W.z]} rotation={[W.rx, W.ry, 0]}>
            <Rect w={WS_W} h={WS_W / ws.aspect} color="#EAF2FF" opacity={(1 - intro) * 0.9} />
            <Rect w={WS_W - 0.2} h={WS_W / ws.aspect - 0.2} color="#8FB0DE" opacity={(1 - intro) * 0.4} />
          </group>
        ) : null}
        {/* ember pulse: chat -> app card */}
        {emberOn ? (
          <>
            <Curve a={from} c={ctrl} b={to} draw={pT} color="#EAF2FF" opacity={0.35 * (1 - smooth(330, 372, f))} />
            {pT < 1
              ? [0, 1, 2, 3, 4, 5].map((i) => {
                  const q = bez(from, ctrl, to, Math.max(0, pT - i * 0.018));
                  return <Glow key={i} position={q} size={0.7 - i * 0.08} color="#FF6A2B" opacity={0.95 - i * 0.14} />;
                })
              : null}
            {pT < 1 ? <Glow position={pPos} size={0.25} color="#FFD2B8" opacity={1} /> : null}
            {arrive > 0 ? (
              <group position={[to[0], to[1], to[2] + 0.02]} rotation={[0, W.ry, 0]}>
                <Rect w={cardW} h={cardH} color="#FF6A2B" opacity={arrive} />
                <Rect w={cardW + 0.25} h={cardH + 0.25} color="#FF6A2B" opacity={arrive * 0.5} />
                <Glow position={[0, 0, 0.05]} size={2.4} color="#FF6A2B" opacity={arrive * 0.45} />
              </group>
            ) : null}
          </>
        ) : null}
        {arcOn > 0.01
          ? links.map(([a, c, b, off], i) => (
              <React.Fragment key={i}>
                <Curve a={a} c={c} b={b} opacity={0.55 * arcOn} />
                {[0, 1].map((j) => {
                  const t = (f * 0.012 + off + j * 0.5) % 1;
                  return <Glow key={j} position={bez(a, c, b, t)} size={0.5} opacity={arcOn * Math.sin(t * Math.PI)} />;
                })}
              </React.Fragment>
            ))
          : null}
      </SceneCanvas>
      <Stage>
        <Headline text="One workspace." sub="Every app, one place." from={30} to={168} />
        <Headline text="Ask in plain words." sub="The assistant picks the app and the tool." from={184} to={324} />
        <Headline text="Apps with real interfaces." from={340} to={470} />
      </Stage>
    </AbsoluteFill>
  );
};
