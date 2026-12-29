// Puts the course together. Sections are built in riding order; each one also knows how it is ridden (`ride`).
import { Coast, n2, range } from './course.mjs';
import { level, next, plan, start } from './path.mjs';
import { land, sea, stacks, trestles } from './scenery.mjs';

import * as foam from './sections/01-foam.mjs';
import * as scissor from './sections/02-scissor.mjs';
import * as lift from './sections/03-lift.mjs';
import * as surf from './sections/04-surf.mjs';
import * as winch from './sections/05-winch.mjs';
import * as beacon from './sections/06-beacon.mjs';
import * as dial from './sections/07-dial.mjs';
import * as pinwheel from './sections/08-pinwheel.mjs';
import * as dredger from './sections/09-dredger.mjs';
import * as thread from './sections/10-thread.mjs';
import * as weights from './sections/11-weights.mjs';
import * as shears from './sections/12-shears.mjs';
import * as fingers from './sections/13-fingers.mjs';
import * as turbine from './sections/14-turbine.mjs';
import * as pier from './sections/15-pier.mjs';
import * as rigging from './sections/16-rigging.mjs';
import * as crown from './sections/17-crown.mjs';
import * as home from './sections/18-home.mjs';

export const sections = [foam, scissor, lift, surf, winch, beacon, dial, pinwheel, dredger, thread, weights, shears, fingers, turbine, pier, rigging, crown, home];

/** The ordered nodes the camera and the stick follow, one every three and a half metres along the middle of the way. */
function lane(c) {
  c.folder('Camera');
  const at = [...c.lane].sort((p, q) => p[0] - q[0]), y = s => { let i = at.findIndex(q => q[0] >= s); if (i < 0) return at.at(-1)[1]; if (!i) return at[0][1]; const [a, h] = at[i - 1], [b, k] = at[i]; return b - a < .01 ? k : h + (k - h) * (s - a) / (b - a); };
  const end = Math.max(...at.map(q => q[0])) + 12;
  for (const s of range(-14, end, 3.5)) c.part('camnode', 'Coast line', s, 0, n2(y(s) + 1), { radius: 0 });
}
// (No `jungleStyle: 'greybox'` here: that would draw every net as a plain slab. This course keeps the rope ones, which give under him.)
export const HEAD = {
  v: 1, crateLayoutRevision: 1, name: 'Carlisle Coast (Grey Box)', startWarpPad: false, killY: -3, fallRecoveryDrop: 120, // (a fall ends in the sea, not in the air: at 26 nobody reached a low net under a chain that brings him back)
  sky: 'day', greyboxColours: true, jungleDepthFade: false, batchedBlocks: true, keepPlayFog: true, hugeDropBail: false,
  cameraAirLift: .4, cameraLookAhead: 10, cameraRig: { camDist: 8.5, camHeight: 7.5, camPitch: 24, camFov: 58 }, trampolineCamera: { weight: .85 },
  atmosphere: { backdrop: 'fog', fallbackRidges: false, fogEnabled: true, fogNear: 150, fogFar: 800, fogColor: '#c4e4f2', drawDistance: 820, ambientSky: '#eef6ff', ambientGround: '#8fa9bd', ambientIntensity: 1.05, sunColor: '#ffeec4', sunIntensity: 2.4, sunDirection: [-.45, .8, .4], fillColor: '#bfe0f5', fillIntensity: .5, shadowStrength: .7 },
  medalTimes: { gold: 270, silver: 330, bronze: 420 }, // (numbered boxes stop the watch: the scripted rider's plain ride takes 5:34 and shows 3:53)
};
/** `only`: ids of the sections to build, for a quick look at a few of them; the rest is left out and a gate closes them. */
export function build({ only, scenery = true } = {}) {
  const c = new Coast(plan), used = sections.filter(q => !only || only.includes(q.id));
  for (const q of used) q.build(c);
  if (!used.includes(home)) { // a part of the course: a floor to come out on, and a gate, because every level has one
    const last = used.at(-1).id, end = next(last), after = sections[sections.indexOf(used.at(-1)) + 1].id, top = level(after); c.deck('Way out of the part', end, end + 18, 14, top); c.part('gate', 'Gate of the part', end + 16, 0, top);
  }
  if (scenery) { c.folder('Sea and coast'); sea(c); land(c); stacks(c); trestles(c); c.folder('Machines and landmarks'); for (const q of used) q.scenery?.(c); }
  lane(c);
  const first = used[0], mark = c.marks[first.id], from = first.id === 'foam' ? 0 : start(first.id) + 2.5, spawn = c.p(from, 0, level(first.id));
  mark.spawn = from;
  return { data: { ...HEAD, spawn: [spawn[0], n2(spawn[1] + .12), spawn[2]], groups: [...c.groups, ...c.wires], components: c.out }, course: c };
}
