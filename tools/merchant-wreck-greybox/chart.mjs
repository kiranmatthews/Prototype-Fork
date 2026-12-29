// The waterway runs round the headland. Its two ends are surveyed first:
// the west end starts under the bell, the east end meets the gun road.
import { Plan, range, rad } from '../ripcord-river-greybox/kit.mjs';

function moor(plan, x, z) {
  const [u, v] = plan.world(plan.length);
  return {
    length: plan.length,
    at(s) { const p = plan.at(s); return { x: x + p.x - u, z: z + p.z - v, h: p.h }; },
    world(s, offset = 0) {
      const [i, j] = plan.world(s, offset);
      return [x + i - u, z + j - v];
    },
    station(px, pz) { return plan.station(px - x + u, pz - z + v); },
  };
}

// A bend into the mountain, the long downhill S, then a 72 m turn
// across the falls. The ball carries on while the skater arcs away.
// At 30.5 m/s the wheels turn at most 60 degrees a second (R 29.1).
// Plan.go eases over each outer quarter. The tightest of the four
// skating bends therefore has R 39.7, including the exit from the bore.
export const grotto = moor(new Plan().go(40,71).go(26,15).go(58,94)
  .go(30).go(48,17).go(64,-34).go(48,17).go(72,-78)
  .go(16,-12).go(54).go(16,-12).go(36,-78).go(16), 0, -308);

export const port = moor(new Plan().go(16).go(44,-34).go(40).go(55,66)
  .go(32).go(47,-32).go(32).go(29,18).go(28,-18), ...grotto.world(0));

// The central straight includes the two head-on spines. Their common
// copings and the launch hinges must be square to the supporting deck.
export const stern = new Plan({x:450,z:-560})
  .go(32).go(32,28.5).go(36,-48.5).go(17,20).go(201)
  .go(80,-34).go(45).go(80,56).go(52).go(42,-26).go(43,19).go(68);

// Local distances for controller tests. The nearest sample is within
// a quarter metre. Carry the last fraction along its tangent.
export function survey(plan, { x, z }) {
  const near = plan.station(x, z);
  const { x: a, z: b, h } = plan.at(near);
  const c = Math.cos(rad(h)), s = Math.sin(rad(h));
  const t = near + s * (x-a) - c * (z-b), u = c * (x-a) + s * (z-b);
  const error = Math.max(0, -t, t - plan.length);
  return { s:t, u, h, distance: Math.hypot(error, u) };
}

// A quay station denotes a perpendicular section, including the landing
// edge and its paint. The long decks are true polygons with curved sides.
// Small loads and moving decks are rigid. Falling loads turn on their own
// hinges, with the activation area swept around the same bend.
export function sweep(plan, list) {
  const at = ([u,y,z]) => {
    const [x, v] = plan.world(-z,u);
    return [x,y,v];
  };
  const pair = (a, b) => [a,b].map(n => Math.round(n*1000)/1000);
  for (const part of list) {
    const o = part.p;
    const [u, , z] = o, s = -z;
    const {h} = plan.at(s);
    const orient = ([x,y,z]) => {
      const c = Math.cos(rad(h)), w = Math.sin(rad(h));
      return [x*c - z*w, y, x*w + z*c];
    };
    const [x, , v] = part.p = at(o);
    const map = (i,j) => {
      const [px, pz] = plan.world(s-j,u+i);
      return pair(px-x, pz-v);
    };
    if (part.t === 'bonusplatform' && part.to) part.to = at(part.to);
    if (part.cameraPosition) part.cameraPosition = at(part.cameraPosition);
    if (part.cameraTarget) part.cameraTarget = at(part.cameraTarget);
    if (part.cue) {
      // The spar and its bands share a pose in the drawing. Give each
      // component its own survey so neither can rotate the other's hinge.
      part.cue = structuredClone(part.cue);
      const {zone,from,to} = part.cue;
      if (zone) part.cue.zone = [...at(zone), ...zone.slice(3,6), (zone[6] ?? 0) - plan.at(-zone[2]).h];
      for (const a of [from,to]) {
        if (a?.pivot) a.pivot = at(a.pivot);
        if (a?.axis) a.axis = orient(a.axis);
        if (a?.move) a.move = orient(a.move);
      }
    }
    if (part.turning) part.turning.axis = orient(part.turning.axis);
    if (part.t === 'mesh') {
      const vs = part.vertices;
      for (let i=0; i<vs.length; i+=3) [vs[i],vs[i+2]] = map(vs[i],vs[i+2]);
    } else if (part.t === 'rail') {
      part.pts = part.pts.map(([du,dz,...rest]) => [...map(du,dz), ...rest]);
    } else if (part.t === 'platform' && part.pts) {
      part.pts = part.pts.map(([du,dz]) => map(du,dz));
    } else if (part.t === 'platform') {
      const [w,,d] = part.s;
      const marks = range(-d/2,d/2,2.25);
      if (marks.some(t => Math.abs(plan.at(s-t).h - h) > .01)) {
        part.pts = [...marks.map(t => map(-w/2,t)), ...marks.reverse().map(t => map(w/2,t))];
      } else if (h) part.yaw = -h;
    } else if (h && ['wall','crumble','mover','speedpad','checkpoint','gate','rigging','ropeswing','rope','ropeladder','decor'].includes(part.t)) {
      part.yaw = (part.yaw ?? 0) - h;
    }
  }
}

export function portPoint(s, u, y) {
  const [x, z] = port.world(s,u);
  return [x,y,z];
}
