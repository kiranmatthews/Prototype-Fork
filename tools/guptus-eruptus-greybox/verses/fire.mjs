// What stands in the way of a flight: slabs of fire that come up out of the lava far below, each with one open side, and the hands that fly round
// them. Not a verse itself; the three flights share it.
//
// He hangs like a pendulum. The stick goes over: half a second later he is at the bottom of the swing, at .55 s two metres out on the other side, at
// .83 s all the way out (7.5 m, and 4 m up). So a swing is two beats of 28 steps, and what is left between two slabs is how long he may hold it there.
//
// Only one slab at a time asks something of him. The next one shows itself when he is through the one before, and stands a quarter of a second later:
// earlier, the two would stand side by side in the picture and look like a slit to fly through. When he has come through the open part a slab falls
// away, so that it never hides the next one. For whoever hits it, it stays: he is to see what it was.
import { BEAT, COLOUR, GR, r } from '../parts.mjs';
import { facets, shine } from '../night.mjs';

export { BEAT };
/** The three stripes of a slab, from its open side: a bright line, the fire, and its far part. A bright line lies between a floor of fire and the slab at its end, so that the two do not run together. */
const EDGE = COLOUR.hot, NEAR = COLOUR.lava, FAR = '#8f2b0c', FLOOR = COLOUR.lava;
/** Half a metre at every edge is only looked at: what kills is that much smaller. `OUT`: how far it goes on to the side: out of the picture, so that there is one way round it and not two; `UP`: how high it stands over him. */
const GRACE = .5, OUT = 140, UP = 42, RISE = .5;
/** Seconds from when a slab begins to rise till its head comes into the picture: it comes from 100 m further down, quickest at first. */
export const HEAD = .23;
export const LOW = 2.2; // how high over his line a floor of fire reaches: over it Jump has to be held

/** A slab of the flight `k` at its metre `s`. `way`: where it is open, -1 left, 1 right, 0 over it. `edge`: how far past the middle it reaches.
 * `up`: the metre at which it begins to rise. `sill`: how high the fire is on the open side (none: open all the way down). `roof`: fire comes down on the
 * open side as well, to that height over the line: only without Jump he passes under it. `high`: how high one is that he goes over. `gate`: tall fire on
 * both sides of that, from so many metres off the middle outward. `floor`: the metre from which fire lies all over the way, low, up to the slab, and
 * `floorUp` the one at which that rises. */
export function slab(k, nm, s, way, { edge = 1, up, sill, roof, gate, high = LOW, floor, floorUp = up, deep = 1 } = {}) {
  const Y = v => k.world(v, 0, 0)[1], y = Y(s), sea = k.path.pts[0][1] - 70, foot = sea - 6, shut = -way || 1, low = way === 0, top = low && !gate ? y + high : y + UP, drop = r(-(top - sea + 5)), past = s + deep;
  // It rises when he passes `up`: a set piece of the kite's line. It falls when he has come through where it is open: a cue of the mesh.
  const rises = (what, at) => { const id = k.group(`Fire: ${what}`); (k.path.setPieces ??= []).push({ id: `${k.id} ${what}`, grp: id, pivot: [0, 0, 0], trigger: r(k.s0 + at), keys: [{ t: 0, p: [0, drop, 0] }, { t: RISE, p: [0, 0, 0], ease: 'out' }] }); return id; }; let grp = rises(nm, up);
  const over = low ? high - .3 : sill ? sill - .3 : -3, [zx, , zz] = k.world(past + 2, way * (edge + 15), 0);
  const cue = { by: 'runner', zone: [zx, r(y + over + 15), zz, low ? 60 : 30, 30, 4], to: { move: [0, drop, 0] }, seconds: .16, ease: 'linear', gone: true, dust: 0 };
  const P = (v, u, h) => { const [x, , z] = k.world(v, u, 0); return [x, h, z]; }, draw = (tris, hex, what) => k.add({ ...facets(tris, shine(hex)), doubleSided: true, grp, cue, nm: `Fire: ${nm}, ${what}` });
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]], face = (u0, u1, y0, y1, v = s) => { const [a, b] = u0 < u1 ? [u0, u1] : [u1, u0]; return quad(P(v, a, y0), P(v, b, y0), P(v, b, y1), P(v, a, y1)); };
  const lid = (v0, v1, h, lift = 0, u0 = -OUT, u1 = OUT) => quad(P(v0, u0, h(v0) + lift), P(v0, u1, h(v0) + lift), P(v1, u1, h(v1) + lift), P(v1, u0, h(v1) + lift));
  // (what kills has a group of its own beside that of the slab, whose parts the set piece moves: whoever takes a slab away in the editor finds it next to it)
  const burns = k.group(`Fire: ${nm}: what kills`), kill = (u0, u1, y0, y1, v0, v1, what) => { const [a, b] = u0 < u1 ? [u0, u1] : [u1, u0], [x, , z] = k.world((v0 + v1) / 2, (a + b) / 2, 0); for (let h = y1 - 1, n = 1; ; h -= 2.6, n++) { k.add({ t: 'pit', p: [x, r(h + .75), z], s: [r(b - a), 1, r(v1 - v0)], invisible: true, grp: burns, nm: `Fire: ${nm}, what kills${what} ${n}` }); if (h - 1 <= y0 + .01) break; } }; // (a kill box is 2 m high whatever it says; he is taller than what lies between two of them)
  const U = v => shut * (v - edge); // metres into the shut side, from its open edge
  if (!low) {
    const lip = sill ? y + sill - .6 : foot;
    draw(face(U(.6), U(7), sill ? y + sill - .6 : foot, y + UP), NEAR, 'the fire'); draw(face(U(7), U(OUT), foot, y + UP), FAR, 'its far part');
    draw([...face(U(0), U(.6), lip, y + UP), ...quad(P(s, U(0), lip), P(s + deep, U(0), lip), P(s + deep, U(0), y + UP), P(s, U(0), y + UP))], EDGE, 'its edge'); kill(U(GRACE), U(13), y - 1, y + 12, s, s + deep, '');
    if (sill) { draw(face(U(-OUT), U(7), y + sill - 5, y + sill - .6), NEAR, 'the sill'); draw(face(U(-OUT), U(7), foot, y + sill - 5), FAR, 'under the sill'); draw([...face(U(-OUT), U(0), y + sill - .6, y + sill), ...lid(s, s + deep, () => y + sill, 0, Math.min(U(0), U(-OUT)), Math.max(U(0), U(-OUT)))], EDGE, 'the edge of the sill'); kill(U(GRACE), U(-14), y - 1, y + sill - GRACE, s, s + deep, ', the sill'); }
    // (the roof is drawn a metre over what kills: that goes by his feet, and the bar is in his hands over his head)
    if (roof) { const R = y + roof + 1; draw(face(U(-OUT), U(0), R + .6, R + 7), NEAR, 'the roof'); draw(face(U(-OUT), U(0), R + 7, y + UP), FAR, 'over the roof'); draw([...face(U(-OUT), U(0), R, R + .6), ...lid(s, s + deep, () => R, 0, Math.min(U(0), U(-OUT)), Math.max(U(0), U(-OUT)))], EDGE, 'the edge of the roof'); kill(U(GRACE), U(-14), y + roof, y + roof + 9.8, s, s + deep, ', the roof'); }
  }
  if (gate) for (const q of [-1, 1]) {
    draw(face(q * (gate + .6), q * (gate + 7), foot, y + UP), NEAR, 'a post of the gate'); draw(face(q * (gate + 7), q * OUT, foot, y + UP), FAR, 'beside the gate');
    draw([...face(q * gate, q * (gate + .6), foot, y + UP), ...quad(P(s, q * gate, y + high), P(s + deep, q * gate, y + high), P(s + deep, q * gate, y + UP), P(s, q * gate, y + UP))], EDGE, 'the inner edge of the gate'); kill(q * (gate + GRACE), q * (gate + 13), y - 1, y + 12, s, s + deep, `, the ${q < 0 ? 'left' : 'right'} post`);
  }
  if (low || floor !== undefined) {
    if (!low) grp = rises(`${nm}: the floor`, floorUp);
    const v0 = low ? s : floor, v1 = low ? s + deep : s, h = v => Y(v) + (low ? high : LOW), H = h(v0), W = gate ?? OUT;
    draw(face(-W, W, H - 5, H - .6, v0), NEAR, 'its front'); draw(face(-W, W, foot, H - 5, v0), FAR, 'its foot'); draw(face(-W, W, H - .6, H, v0), EDGE, 'its upper edge');
    const n = Math.max(1, Math.round((v1 - v0) / 4)), at = i => v0 + (v1 - v0) * i / n; draw(Array.from({ length: n }, (_, i) => lid(at(i), at(i + 1), h, 0, -W, W)).flat(), low ? EDGE : FLOOR, 'its top');
    if (!low) draw(lid(v1 - .7, v1, h, .04), EDGE, 'the edge at its far end');
    for (let i = 0; i < n; i++) kill(-13, 13, h(at(i)) - 3, h(at(i)) - GRACE, at(i), at(i + 1), low ? '' : `, the floor ${i + 1}`);
  }
  return k;
}

/**
 * The ledge from metre `a` to `b` of the flight `k`, and how fast he goes on from it. Jump held on the ground is this game's accelerator, and the speed it gives
 * him stays for the whole flight: so the kite pulls more slowly while he stands on a ledge, and who charges there comes off it at the pace of everybody else.
 */
export function pace(k, a, b, on) { const list = k.path.speeds ??= [[0, 18]], was = list.at(-1)[1]; list.push([r(k.s0 + a), was], [r(k.s0 + a + 1), 14], [r(k.s0 + b), 14], [r(k.s0 + b + 1), on]); }

/** A checkpoint that hangs in the air on his way (at most 2.9 m over the line and 7 m aside, or a restart puts him on foot). Before his first press the kite
 * does not hold him yet: the flat ramp nobody sees is what he waits on, and he flies through it. */
export function post(k, s, u, v, where) {
  const p = k.world(s, u, v); k.cp++; k.add({ t: 'checkpoint', p, grp: GR.floor, nm: `Checkpoint: ${where}` });
  return k.add({ t: 'ramp', p: [p[0], r(p[1] - .02), p[2]], len: 2.4, w: 2.4, rise: .02, invisible: true, edgeGrinding: false, grp: GR.floor, nm: 'What he waits on there' });
}

/** The hands of a flight. `x` and `up` are lists of [metre, value]: from there on the stick is over that way, or Jump is held. Every one of them may come late or early by itself. */
export function* fly(b, { path, scene }, { x, up = [[0, false]] }, to = scene.s1) {
  const { p } = b, slips = new Map([...x, ...up].map(q => [q, b.slip()])), now = (list, s, v) => { let q = list[0]; for (const e of list) if (s - slips.get(e) * v / 60 >= scene.s0 + e[0]) q = e; return q[1]; };
  for (let n = 0; ; n++) {
    const { s, u } = path.locate(p.pos), v = Math.max(8, p.speed); if (s >= to) return; if (n > 60 * 40) b.fail(`only at ${(s - scene.s0).toFixed(0)} m of the flight`);
    // (a restart hangs and waits for a press; on a ledge he only keeps to the middle)
    const waits = p.kiteTowing && p.kiteMotion && !p.kiteMotion.started, rolls = p.kiteTowing && !p.kiteFlying; let lean = now(x, s, v); if (rolls && !lean) lean = Math.max(-1, Math.min(1, -u * .3)); if (Math.abs(lean) < .1) lean = 0;
    yield { x: lean, jump: waits ? n % 20 < 4 : now(up, s, v) };
  }
}
