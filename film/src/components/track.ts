import {ease, lerp, prog} from '../style';

export type Pose = Record<string, number>;
export type Key = {f: number; p: Pose; e?: (t: number) => number};

/** Eased keyframe track over numeric pose fields. Holds the first/last pose outside the range. */
export const track = (f: number, keys: Key[]): Pose => {
  if (f <= keys[0].f) return keys[0].p;
  for (let i = 1; i < keys.length; i++) {
    if (f <= keys[i].f) {
      const a = keys[i - 1];
      const b = keys[i];
      const t = prog(f, a.f, b.f, b.e ?? ease);
      const out: Pose = {};
      for (const k of Object.keys(b.p)) out[k] = lerp(a.p[k] ?? b.p[k], b.p[k], t);
      return out;
    }
  }
  return keys[keys.length - 1].p;
};
