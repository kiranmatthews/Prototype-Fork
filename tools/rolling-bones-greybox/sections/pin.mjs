// 1. The tenth pin (0 to 128; he starts at 60). Verb: look.
// Nine standing stones wait on the lane, each on its round flat stone. Two fingers have just put him down on the tenth, and the roof over his head is the hand.
// Then the hand goes, and he stands in the open under somebody's eyes: the arm goes back, the stone comes through the air, and it goes through the nine behind him.
import { PAL, loc } from '../bones.mjs';
import { Body, shade, hash } from '../kit.mjs';
import { P, Q } from '../poses.mjs';
import { cast, strike, across } from '../storm.mjs';
import { headAt } from '../giant.mjs';
import { BONE, PALE, BAND, WINE, STONE, way, lathe, ball, finger, pinShape, withoutHand, boards, oldStone, kerbLamps } from './lane-parts.mjs';

export const LANE = { flat: 8, gutter: 4.5, deep: 1.1, kerb: 12.5 };
/** Where his first stone leaves the hand, and where it comes down: just before the nine. */
export const THROW = { hand: [7, -15, 21], from: 41, at: 83.5, seconds: 1.15 };
const HERE = 60, Y = 206, PIN = 4.1;
/** The first stone, from its middle to its rim. */
export const BALL = 8.5;
// The nine. Six fly where the blow sends them; three have a way of their own: over his head and past the lens.
const REST = [[50.7, -1.8], [53.8, -3.6], [56.9, -1.8], [56.9, 1.8], [60, -7.2], [60, -3.6]], AIM = [[53.8, 0, [3.5, 19, 118], -860, .02, 1.5], [56.9, -5.4, [-15, 10, 112], -700, .1, 1.45], [60, 3.6, [14, 8, 106], -620, .14, 1.4]];
const FIRST = { by: 'runner', visit: 'first' };
export const pin = {
  key: 'pin', name: 'The tenth pin',
  layout({ plan, relief }) { plan.go(128); relief.to(60, 0); relief.to(128, -1.6); },
  build(ctx) {
    const { c, shots, light, guide } = ctx, G = { edge: () => [-LANE.kerb, LANE.kerb], cols: 5, ds: 4, color: PAL.bone, depth: 12, rims: [0, 0] }, start = across(c, HERE, { w: 14, d: 8 }), at = (s, u, h) => loc(c, s, u, Y + h);
    c.ground('Lane behind him', 0, 60, { ...G }); c.ground('Lane', 60, 128, { ...G, front: false });
    for (const e of [-1, 1]) c.wall('Kerb', 0, 128, { u: e * LANE.kerb, side: e, h: 1.3, thick: 1.4, ds: 32, color: PAL.slate }); c.bound(0, 128, {}); c.put({ t: 'wall', p: c.p(1.5, 0, -2), s: [27, 14, 1], yaw: 0, invisible: true, containment: true, nm: 'End of the lane' });
    boards(c, 'Boards', 64, 128, LANE.kerb); for (const s of [72, 96, 120]) kerbLamps(c, s, 13.2);

    // The nine, and the ten places. The tenth is under his feet.
    { const b = new Body('Nine pins', { color: PAL.ivory }); for (const [i, [s, u]] of REST.entries()) { pinShape(b, at(s, u, -.02), PIN, { colour: shade(PAL.ivory, (hash('nine', i) - .5) * .08), turn: i }); c.note('block', `Pin ${i}`, s - .7, s + .7, u - .7, u + .7, { h: PIN }); } c.put(b.emit({ solid: true, cue: { by: 'boulder', burst: 50, quake: .8, dust: 5 } })); }
    for (const [i, [s, u, to, turn, delay, seconds]] of AIM.entries()) { const b = new Body(`Flying pin ${i + 1}`, { color: PAL.ivory }), z = loc(c, 45.6, 0, Y + 8); pinShape(b, at(s, u, -.02), PIN, { turn: i }); c.put(b.emit({ solid: true, cue: { by: 'boulder', zone: [...z, 30, 30, 1, 0], delay, seconds, ease: 'linear', quake: 0, dust: 0, to: { move: way(c, s, to), turn, axis: [1, 0, i ? .3 * (i - 1.5) : 0], pivot: at(s, u, PIN * .45) }, gone: true } })); }
    { const b = new Body('Places of the pins', { color: PAL.boneDark }); for (const [s, u] of [...REST, ...AIM]) b.drum(at(s, u, -.3), 1.1, 1, .37, 8, PAL.boneDark); b.drum(at(HERE, 0, -.3), 1.35, 1.24, .37, 14, PAL.boneDark); b.drum(at(HERE, 0, -.2), .92, .9, .3, 14, WINE); c.put(b.emit({ solid: false })); }

    // His hand. Thumb and forefinger still have him by the shoulders, the back of the hand keeps the rain off. It trembles, lets go, and is away over his head.
    const W = [48.8, 5.6, 10.8], leave = (extra, o = {}) => ({ ...FIRST, zone: start, delay: 2.9, seconds: .95, ease: 'slide', quake: 0, dust: 0, to: { move: [10, 62, 84], turn: -16, pivot: at(52, 2, 7), ...extra }, gone: true, ...o }), J = (...l) => l.map(k => at(...k));
    { const b = new Body('The hand that puts him down', { color: BONE }), tone = k => shade(BONE, (hash('hand', k) - .5) * .12);
      const ray = (k, q, r) => lathe(b, at(...W), at(...q), [[0, r * .7], [.12, r], [.4, r * .8], [.7, r * .84], [.93, r * 1.2], [1.03, r * .9]], tone(k), 8); // the bones of the palm: a ribbed roof
      ray('i', [56.4, 3.2, 7.3], .84); ray('m', [57.2, 1.8, 8], .84); ray('r', [57.3, .35, 8.2], .8); ray('l', [56.8, -1.05, 7.9], .74); lathe(b, at(...W), at(53.8, -.1, 8.3), [[0, .7], [.3, .8], [1, 1]], tone('t'), 8); ball(b, at(...W), 1.75, tone('w'), 9, 4, .8);
      finger(b, J([57.2, 1.8, 8], [62.4, 2, 8.6], [66.8, 1.9, 6], [67.4, 1.5, 2.8]), .8, BONE, 'middle', { sides: 6 }); finger(b, J([57.3, .35, 8.2], [62.4, -.5, 8.5], [66.6, -1.1, 5.8], [67, -1.2, 2.8]), .76, BONE, 'ring', { sides: 6 }); finger(b, J([56.8, -1.05, 7.9], [61.4, -3.2, 7.8], [65.4, -4.2, 5.4], [66, -4, 3]), .66, BONE, 'little', { sides: 6 });
      for (const [e, r] of [[-.75, .95], [.8, .72]]) lathe(b, at(W[0] - .6, W[1] + e, W[2] + .2), at(30, 15 + e * 1.5, 17), [[0, r * 1.15], [.08, r * 1.2], [.3, r * .85], [.75, r * .9], [1, r * 1.3]], tone(`f${e}`), 8);
      c.put(b.emit({ solid: false, castShadow: true, cue: leave({}, { holds: true, shake: .5, quake: .35, dust: 3 }) })); }
    { const b = new Body('His forefinger', { color: BONE }), g = new Body('His ring', { color: BAND }), k = [56.4, 3.2, 7.3], m = [59.3, 3.5, 4], q = t => at(...k.map((v, i) => v + (m[i] - v) * t)); finger(b, J(k, m, [60.2, 2.95, 2.2], [60.1, 1.42, 1.2]), .82, BONE, 'index', { sides: 9 }); lathe(g, q(.55), q(.86), [[0, .82], [.1, .98], [.9, .98], [1, .82]], BAND, 10);
      const open = leave({ turn: -30, axis: [0, 0, -1], pivot: at(...k) }, { delay: 2.72, seconds: 1.05 }); c.put(b.emit({ solid: false, castShadow: true, cue: open }), g.emit({ solid: false, castShadow: false, emissive: '#5a26a8', cue: open })); }
    { const b = new Body('His thumb', { color: BONE }); finger(b, J([53.8, -.1, 8.3], [57.4, -3.3, 6.3], [59.7, -3.6, 3.6], [60.05, -1.45, 1.25]), .9, BONE, 'thumb', { sides: 9 }); c.put(b.emit({ solid: false, castShadow: true, cue: leave({ turn: 28, axis: [0, 0, -1], pivot: at(57.4, -3.3, 6.3) }, { delay: 2.66, seconds: 1.1 }) })); }
    { const b = new Body('Grit from the hand', { color: PAL.ash }); for (let i = 0; i < 14; i++) { const r = .1 + .16 * hash('grit', i); b.box(at(57.5 + 4 * hash('grit', i, 's'), -2.6 + 5.2 * hash('grit', i, 'u'), 5.2 + 1.8 * hash('grit', i, 'y')), [r, r, r * 1.3], i * 40, shade(PAL.ash, (hash('grit', i, 'c') - .5) * .3)); } c.put(b.emit({ solid: false, castShadow: false, cue: { ...FIRST, zone: start, delay: 2.5, burst: 2, hidden: true, quake: 0, dust: 0 } })); }
    c.put({ t: 'torch', p: c.p(60.7, -2.5), rise: .42, w: .29, yaw: c.yaw(60), nm: 'Lantern of the tenth place', cue: { by: 'runner', zone: start, delay: 1.2 } });
    { const b = new Body('Lantern', { color: PAL.dark }), [x, , z] = loc(c, 60.7, -2.5, 0), k = '#2a2433'; b.drum([x, Y - .05, z], .5, .44, .3, 6, k); b.drum([x, Y + 1.12, z], .52, .1, .42, 6, k); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.box([x + Math.cos(a) * .4, Y + .68, z + Math.sin(a) * .4], [.07, .94, .07], 0, k); } c.put(b.emit({ solid: false, castShadow: false })); }

    // Flash one: the roof has knuckles, and the skull at the other end of the arm lies on the lane behind him, looking over his shoulder.
    withoutHand(ctx, 'setter', { ...P.Setter, pelvis: [-74, 2, -8], chest: [-60, 0, 0], neck: [-50, -3, 7], head: [-37.5, -3.4, 18.2], shoulderR: [-51, 18, 8], elbowR: [-30, 15, 17], wristR: [-11.2, 5.6, 10.8], shoulderL: [-51, -21, 6], elbowL: [-43, -34, 12], wristL: [-29, -26, 2], face: [14, 4, 9], jaw: 9 }, [0, 0, Y, 0], [at(...W), 9.5], { rack: 4, color: PAL.ivory });
    strike(ctx, HERE, [58, Y - 10, 150], { delay: 1.6, shows: 'setter', seconds: 1.2, quake: .25, visit: 'first', zone: start, high: 240, nm: 'Shows the bowler: he sets a pin' });
    // Flash two: he stands there, his arm out to the side with a stone in it. Flash three: the arm is through, and the stone hangs over the lane.
    const windup = (name, place) => { const J = cast(ctx, name, P.Windup, place, { rack: 3, color: PALE }), b = new Body('His stone', { color: STONE }), d = new Body('His stone: marks', { color: STONE }), p = J.wristR.p; oldStone(b, d, [p[0], p[1] + BALL + 2.9, p[2]], BALL, { band: false, look: [.35, -.25, -.9], seg: 14, rows: 8, marks: true }); c.put([b, d].map(k => k.emit({ solid: false, castShadow: false, fog: false, seen: name, flatShading: k === d }))); };
    windup('arm back', [-34, 96, Y - 2, 14]); strike(ctx, 62.6, [-120, Y - 20, 190], { shows: 'arm back', seconds: .85, quake: .2, high: 260, nm: 'Shows the bowler: his arm goes back' });
    // Whoever stays where he was put down is waited for: he stands farther back, with his stone, and looks; and at last he comes to see what is wrong with this pin.
    windup('waits', [-46, 176, Y - 2, 14]); c.put(headAt('He bends down to him', { at: loc(c, 13, -2.5, Y + 25), yaw: 178, pitch: 22, roll: -9, jaw: 7, glow: null, color: PALE }).emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: 'bends down' }));
    for (const [shows, delay] of [['waits', 6.5], ['waits', 13], ['bends down', 21]]) strike(ctx, HERE, [-120, Y - 20, 190], { zone: start, delay, still: true, shows, seconds: 1.3, quake: .2, high: 260, thunder: 1, nm: `Shows the bowler to whoever does not move: after ${delay} s` });
    cast(ctx, 'let go', Q.Lunge, [-28, 100, Y - 3, 12], { rack: 3, color: PALE }); strike(ctx, 83.5, [60, Y - 20, 170], { shows: 'let go', seconds: 2, quake: .2, high: 260, thunder: 1, nm: 'Shows the bowler: he lets go' });

    // Flash four, when the stone is in the nine: he holds his finish, the arm still up. (The same picture comes back at the first ring: he has not moved.)
    { const z = loc(c, 45.6, 0, Y + 8); c.put({ t: 'bolt', p: c.p(50.7, -1.8), cue: { by: 'boulder', zone: [...z.map(v => Math.round(v * 100) / 100), 30, 30, 1, 0], delay: .3, quake: .5, dust: 2 }, bolt: { high: 220, shows: 'finish', seconds: 1.15 }, nm: 'Shows the bowler: strike one' }); }
    cast(ctx, 'finish', P.Release, [-37, 80, 160, 12], { rack: 3, color: PALE, scale: 1.35 }); // (the lane is at his hips: he stands in the gorge)

    c.put({ t: 'clock', p: c.p(105, -9.6), nm: 'Trial clock' });
    // One lantern is all the light there is, and no rain falls under the hand.
    const night = { fogColor: '#10111f', fogNear: 60, fogFar: 340, distant: 0 };
    light.push({ s: 0, ...night, sky: .8 }, { s: 60.4, ...night, sky: .5, rain: .04, ambientIntensity: .5, sunIntensity: .3, fillIntensity: .25 }, { s: 67, ...night, sky: .8 }, { s: 110, fogColor: '#1d2040', fogNear: 110, fogFar: 440, distant: 0 });
    shots.push({ s: 60, distance: 4.6, height: 1.1, fov: 62, lead: 0, lift: 2.05 }, { s: 60.8, distance: 5.2, height: 1.3, fov: 63, lead: 0, lift: 2.7 }, { s: 62.6, distance: 7.6, height: 1.7, fov: 64, lead: 0, lift: 4.5 }, { s: 66, distance: 10, height: 2, fov: 64, lead: 0, lift: 5.4 }, { s: 74, distance: 15, height: 2.6, fov: 63, lead: 0, lift: 7 }, { s: 90, distance: 23, height: 4, fov: 60, lead: 0, lift: 8 }, { s: 108, distance: 32, height: 5.4, fov: 56, lead: 1, lift: 7 });
    guide([[60, 0], [128, 0]], { fruit: false });
  },
};
