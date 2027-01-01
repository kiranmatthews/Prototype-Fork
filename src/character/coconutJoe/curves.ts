import { clamp, type Control, type Weights } from './controls';

type Key = readonly [time: number, value: number];
type Point = { t:number; y:number; tangent:number };

/** Monotone cubic. No drift past a hold, no overshoot at the extremes,
 * and one continuous velocity through each in-between. Sample by absolute
 * take time so that replays, scrubs and single frames are identical. */
export function track(keys: readonly Key[]) {
  const points: Point[] = keys.map(([t,y]) => ({t,y,tangent:0}));
  for (let i=1; i<points.length-1; i++) {
    const a = points[i-1], b = points[i], c = points[i+1];
    const l = b.t-a.t, r = c.t-b.t;
    const before = (b.y-a.y)/l, after = (c.y-b.y)/r;
    if (before*after>0) {
      b.tangent = 3*(l+r)/((2*r+l)/before + (r+2*l)/after);
    }
  }
  return (time:number) => {
    let lo = 0, hi = points.length-1;
    if (time<=points[0].t) return points[0].y;
    if (time>=points[hi].t) return points[hi].y;
    while (lo+1<hi) {
      const i = (lo+hi)>>>1;
      if (time<points[i].t) hi = i;
      else lo = i;
    }
    const a = points[lo], b = points[hi], h = b.t-a.t;
    const t = (time-a.t)/h, u = 1-t;
    return a.y + (b.y-a.y)*t*t*(1+2*u) + t*u*h*(a.tangent*u-b.tangent*t);
  };
}

export type PoseKey = readonly [time:number, pose:Weights];
export function layer(keys: readonly PoseKey[]) {
  const controls = new Set<Control>();
  for (const [,pose] of keys) for (const name of Object.keys(pose)) controls.add(name as Control);
  const channels = Array.from(controls, name => ({
    name, sample: track(keys.map(([time,pose]) => [time,pose[name]??0])),
  }));
  return (time:number, weights:Weights) => {
    for (const {name,sample} of channels) {
      const value = sample(time);
      if (value) weights[name] = clamp((weights[name]??0)+value);
    }
  };
}

export type Gesture = readonly [
  time:number, yaw:number, nod:number, roll:number, height:number, compression:number,
];

export function gestures(keys: readonly Gesture[]) {
  const column = (i:number) => track(keys.map(k => [k[0],k[i]]));
  const yaw = column(1), nod = column(2), roll = column(3), height = column(4), squash = column(5);
  // A short, finite drag and return at the ends of each lock. The root,
  // pin and knot stay registered even at the sharpest change of direction.
  function drag(f:(t:number)=>number, t:number) {
    return (f(t)-f(t-.088))-.42*(f(t-.095)-f(t-.20));
  }
  return (t:number) => ({
    yaw:yaw(t), pitch:nod(t), roll:roll(t), y:height(t),
    flex:{
      compression:squash(t),
      sway:clamp(.056*drag(roll,t)-.019*drag(yaw,t),-1,1),
      bend:clamp(-.052*drag(nod,t),-1,1),
      recoil:clamp(.81*drag(squash,t)-3.1*drag(height,t),-1,1),
    },
  });
}

type Blink = readonly [close:number, hold:number, open:number, delay?:number, duration?:number, depth?:number];
export function blinks(keys:readonly Blink[]) {
  function eye(side:number) {
    const frames:Key[] = [];
    for (const [start,shut,end,offset=.012,hold=.031,depth=1] of keys) {
      const lag = side*offset;
      frames.push([start+lag,0],[shut+lag,depth],[shut+lag+hold,depth],[end+lag*.56,0]);
    }
    return track(frames);
  }
  const left = eye(1), right = eye(0);
  return (t:number,w:Weights) => {
    w.eyeBlinkLeft = Math.max(w.eyeBlinkLeft??0,left(t));
    w.eyeBlinkRight = Math.max(w.eyeBlinkRight??0,right(t));
  };
}

/** Joe aims the whole aperture and then catches up with his head. */
export function gaze(keys: readonly (readonly [time:number, x:number, y:number])[]) {
  const x = track(keys.map(([t,u]) => [t,u])), y = track(keys.map(([t,,v]) => [t,v]));
  return (time:number,w:Weights) => {
    const horizontal = x(time), vertical = y(time);
    w.eyeLookOutLeft = w.eyeLookInRight = Math.max(0,horizontal);
    w.eyeLookInLeft = w.eyeLookOutRight = Math.max(0,-horizontal);
    w.eyeLookUpLeft = w.eyeLookUpRight = Math.max(0,vertical);
    w.eyeLookDownLeft = w.eyeLookDownRight = Math.max(0,-vertical);
  };
}
