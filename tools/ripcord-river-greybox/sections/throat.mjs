// 1. The throat: a tight adit, then the mouth of the river god. The god wakes, and the boulder comes out through his face.
import { Body, PAL, loc, lbox, passage, propFrame, riverGod, cliff, gateZone, axisForward, axisRight, cascade, cord } from '../parts.mjs';
import { shade, hash, range, lerp, smooth, clamp, n2, rad } from '../kit.mjs';

export const SPAWN = 62, MOUTH = 134, CAVE = 92;
/** The stone meets the face here: everything the blast throws starts on this gate. */
export const blast = c => { const [x, y, z] = loc(c, MOUTH, 0, c.y(MOUTH) + 8, 3).map(n2); return [x, y, z, 26, 18, 8, c.yaw(MOUTH)]; };
export const throat = {
  key: 'throat', name: 'The throat',
  layout({ plan, relief }) {
    plan.go(64); plan.go(30, 16); plan.go(30, -16); plan.go(10); // to the mouth
    relief.to(78, -.4); relief.to(104, -1.2, (s) => -.75 * Math.sin((s - 78) / 26 * Math.PI) ** 2); relief.to(118, -.8); relief.drop(1.1); relief.to(MOUTH, -1);
  },
  build({ c, shots, shelters, releases, paces, guide }) {
    const floor = { w: 7.4, color: '#a3937a', depth: 2.4, cols: 2, rims: [0, 0] };
    c.ground('Adit floor', 50, 78, floor); c.ground('Adit floor, the hollow', 78, 104, { ...floor, front: false }); c.ground('Adit floor, the rise', 104, 118, { ...floor, front: false }); c.ground('Adit floor, lower', 118, MOUTH, { ...floor, edge: s => { const g = 3.7; return [-g, g]; } });
    // The rock behind the lining goes up to 9.5 m: from any lower ledge a double jump gets him over the wall and out of the mountain.
    passage(c, 'Adit', 52, CAVE, { half: 3.7, wall: 3, height: 5.3, color: '#7f725f', segment: 40, guard: 9.5 });
    passage(c, 'Adit, the thin part', CAVE, MOUTH - 1.5, { half: 3.7, wall: 3, height: 5.3, color: '#7f725f', seed: 'Adit', segment: 10.5, cue: () => ({ by: 'boulder', burst: 11, dust: 0 }), guard: 9.5, guardEnd: MOUTH - 3.2, guardCue: () => ({ by: 'boulder', seconds: .05, ease: 'linear', to: { move: [0, -24, 0] }, gone: true }) });
    const back = new Body('Fallen end of the adit', { color: PAL.stoneDark });
    for (let i = 0; i < 12; i++) lbox(back, c, 53.4 + hash('b', i) * .8, [-3.4 + (i % 4) * 2.3, c.y(54) + Math.floor(i / 4) * 1.75 + .7, 0], [2.7, 2.1, 2.6], shade('#7f725f', (hash('bc', i) - .5) * .24), { yaw: hash('by', i) * 36 - 18 });
    c.put(back.emit({ solid: true }));
    // Props give way behind the runner, one after another.
    const dir = [1, -1, 1, 1, -1, 1, -1];
    range(69, 125, 9.3).forEach((s, i) => { const b = propFrame(c, s, { half: 3.25 }), by = c.y(s), z = gateZone(c, s + 4.5, 9, 8, 2, by + 3);
      c.put(b.emit({ cue: { by: 'runner', zone: z, delay: .08, seconds: .62, to: { turn: dir[i % 7] * 64, axis: axisForward(c, s), pivot: loc(c, s, -dir[i % 7] * 3.2, by, 0).map(n2), move: [0, -.5, 0] }, quake: .2, dust: 1.3 } })); });
    for (const [s, e] of [[63.5, 1], [82, -1], [100.5, 1], [119, -1]]) { const l = new Body('Adit lamp', { color: PAL.lamp }); lbox(l, c, s, [e * 3.35, c.y(s) + 2.5, 0], [.34, .5, .34], PAL.lamp); c.put(l.emit({ emissive: '#ff9a3c' })); }
    c.put({ t: 'clock', p: c.p(56.5, 2.5) }); // behind him: it is for who comes back to race, and has no place in the first picture ahead
    guide([[62, 0], [76, 0], [90, 1.3], [104, -1.3], [118, 0], [150, 0]], { from: 76, to: 128 });
    // Whoever stands still at the start is told all the same: the fruit lies towards the lens, and behind him the mountain begins to crumble.
    c.fruit([c.p(64.7, .85, .85), c.p(69, .5, .9)]);
    for (const [s, u, r, delay] of [[57.6, -1.6, .5, 1.3], [59.2, 1.9, .34, 4.4], [56.2, .7, .62, 8]]) { const p = c.p(s, u, r * .7).map(n2), b = new Body('Loose stone', { color: '#7f725f' }); b.blob(p, [r, r * .85, r], shade('#7f725f', (hash('ls', s) - .5) * .2), `ls${s}`, .2); c.put(b.emit({ cue: { by: 'runner', zone: gateZone(c, SPAWN, 9, 8, 5, c.y(SPAWN) + 2.5), delay, seconds: .42, ease: 'fall', hidden: true, from: { move: [0, 5, 0], turn: 170, axis: axisForward(c, s), pivot: p }, quake: .16, dust: 2 } })); }
    // The hollow the boulder comes down: only seen once the face has gone.
    const hollow = new Body('Hollow in the mountain', { color: '#4b443b' }), y0 = c.y(MOUTH), H = (r, y, f) => loc(c, MOUTH, r, y0 + y, f), A = -CAVE;
    const cave = (a, b, tint) => { const f0 = a - MOUTH, f1 = b - MOUTH; const ring = [[-10.4, -1.2], [-10.4, 9], [-7, 16.5], [7, 16.5], [10.4, 9], [10.4, -1.2]]; for (let k = 0; k < 5; k++) hollow.quad(H(...ring[k], f0), H(...ring[k + 1], f0), H(...ring[k + 1], f1), H(...ring[k], f1), shade('#4b443b', tint + (hash(a, k) - .5) * .12)); };
    cave(CAVE + 1, 108, -.35); cave(108, 121, -.15); cave(121, MOUTH - 3, 0);
    // Rock round the hollow, so the hole he leaves in the mountain is dark all the way out.
    { const f = -3.2, P = (a, b, y1, y2) => hollow.quad(H(a, y1, f), H(b, y1, f), H(b, y2, f), H(a, y2, f), shade('#4b443b', -.25 + (hash(a, y1) - .5) * .1)); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) P(e * 10.4, e * 26, -2 + i * 7.4, 5.4 + i * 7.4); P(-10.4, 10.4, 16.5, 25.7); P(-10.4, 10.4, 25.7, 35); }
    c.put(hollow.emit({ doubleSided: true }));
    // The hollow's far end stands round the adit all the time. The adit itself is shut by the roof, which comes down behind him: there is no way back.
    // The adit comes into it round a bend, so the hole in it is measured where the adit really is.
    { const [ax, az] = c.plan.world(CAVE + 1, 0), o = loc(c, MOUTH, 0, 0), R = axisRight(c, MOUTH), F = axisForward(c, MOUTH), r0 = (ax - o[0]) * R[0] + (az - o[2]) * R[2], f = (ax - o[0]) * F[0] + (az - o[2]) * F[2];
      const end = new Body('End of the hollow', { color: '#2a241e' }), Q = (a, b, y1, y2) => end.quad(H(a, y1, f), H(b, y1, f), H(b, y2, f), H(a, y2, f), shade('#2a241e', (hash(a, y1) - .5) * .2)); Q(-10.4, r0 - 4.6, -1.2, 16.5); Q(r0 + 4.6, 10.4, -1.2, 16.5); Q(r0 - 4.6, r0 + 4.6, c.y(CAVE + 1) - y0 + 5.5, 16.5); c.put(end.emit({ doubleSided: true, castShadow: false }));
      for (const [s, at] of [[CAVE + 2, CAVE + 6.5], [CAVE + 20.5, CAVE + 24.5]]) { const fall = new Body('Roof fall', { color: '#7f725f' }), by = c.y(s); for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { const w = 2.5 - .3 * hash('rf', s, row, i), x = (i - 1.5) * 1.95 + (row % 2 ? .35 : -.2); lbox(fall, c, s, [clamp(x, -2.9, 2.9), by - .5 + row * 1.95 + 1.05, .8 * (hash('rg', s, row, i) - .5) - row * .45], [w, 2.35, 2.6], shade('#8a7c67', (hash('rh', s, row, i) - .5) * .3), { yaw: hash('ri', s, row, i) * 34 - 17, roll: hash('rj', s, row, i) * 16 - 8 }); }
        c.put(fall.emit({ solid: true, cue: { by: 'runner', zone: gateZone(c, at, 9, 9, 3, c.y(at) + 2.5), delay: .02, seconds: .4, ease: 'fall', hidden: true, from: { move: [0, 9, 0] }, burst: 9, quake: .5, dust: 7 } })); } }
    for (const e of [-1, 1]) c.ground('Hollow floor', CAVE + 1, MOUTH - 3, { edge: () => e < 0 ? [-10.4, -3.8] : [3.8, 10.4], y: s => c.y(s) - .4, color: '#5a5145', depth: 2, caps: false, extra: { edgeGrinding: false } });
    // --- the god ---
    const god = riverGod(c, MOUTH, y0, { k: 1.18, doorway: 3.9, doorTop: 5.5, core: 8.6 }), wake = gateZone(c, MOUTH + 7, 30, 30, 2), blow = blast(c);
    // What stands in the stone's way is punched clean out; the rest of the face only comes down, so the stone is never hidden by its own blast.
    c.put(god.heart.emit({ solid: true, cue: { by: 'boulder', burst: 32, quake: 1, dust: 8 } }), god.face.emit({ solid: true, cue: { by: 'boulder', zone: blow, burst: 17, dust: 5 } }));
    c.put(god.lids.emit({ cue: { by: 'runner', zone: wake, delay: .1, seconds: .42, ease: 'slide', to: { move: [0, 3.6, 0] }, quake: .3 } }));
    c.put(god.eyes.emit({ emissive: '#34d6ea', cue: { by: 'boulder', zone: blow, delay: .1, seconds: 1.5, to: { move: [0, -26, 0] }, gone: true } }));
    c.put(god.brow.emit({ cue: { by: 'boulder', zone: blow, delay: .2, shake: .2, burst: 16, quake: .7, dust: 6 } }));
    // The ripcord: a red line down the roof of the adit, across the mouth and up to his eyelids. Run through it and he wakes.
    cord(c, 'Ripcord', MOUTH - .6, 3.6, {});
    { const roof = new Body('Ripcord, along the roof', { color: PAL.cord }); for (const s of range(60, MOUTH - 6, 6).slice(0, -1)) { const a = c.p(s, .9), b = c.p(s + 6, .9), l = Math.hypot(b[0] - a[0], b[2] - a[2]); roof.box([(a[0] + b[0]) / 2, (c.y(s, .9) + c.y(s + 6, .9)) / 2 + 4.86, (a[2] + b[2]) / 2], [.14, .14, l + .1], Math.atan2(b[0] - a[0], b[2] - a[2]) * 180 / Math.PI); } c.put(roof.emit({ castShadow: false }));
      const up = new Body('Ripcord, up to his eyelids', { color: PAL.cord }); for (const e of [-1, 1]) { lbox(up, c, MOUTH, [e * 5.2, y0 + 7.2, 5.7], [.2, 12.4, .2]); lbox(up, c, MOUTH, [e * 4.6, y0 + 1.1, 5.2], [1.6, .2, .2], PAL.cord, { yaw: e * 38 }); } c.put(up.emit({ castShadow: false, cue: { by: 'runner', zone: gateZone(c, MOUTH - 1.4, 8.2, 7, 1.6, y0 + 2.6), delay: .06, seconds: .4, ease: 'fall', gone: true, to: { move: [0, -14, 0] } } })); }
    // --- the mountain he is carved from ---
    const wall = (e, name) => cliff(c, name, MOUTH - 40, MOUTH + 3, e, { u: s => 18 + (MOUTH + 3 - s) * .1, y0: () => y0 - 34, h: s => 96 + 14 * Math.sin(s * .3), lean: .03, rows: 7, step: 9, color: '#a59b88', rough: 1.4 });
    wall(-1, 'Headwall, left'); wall(1, 'Headwall, right');
    const front = new Body('Headwall', { color: '#a59b88' });
    const slab = (r, y, w, h, f, d, tone = 0) => lbox(front, c, MOUTH, [r, y0 + y + h / 2, f - d / 2], [w, h, d], shade('#a59b88', tone + (hash('hw', r, y) - .5) * .1));
    for (const e of [-1, 1]) for (let j = 0; j < 6; j++) { const r = 22.5 + j * 10.5, h = 78 - j * 7 + 14 * hash('hh', e, j); slab(e * r, -36, 10.4, 36 + h * .45, 1.5 - j * 1.4 + 3 * hash('hf', e, j), 24, -.05); slab(e * (r + .8), -36 + 36 + h * .45, 9.8, h * .33, -2 - j * 1.6 + 2 * hash('hg', e, j), 22, .02); slab(e * (r + 1.8), h * .78, 8.6, h * .22, -5 - j * 2, 20, .1); }
    for (let j = 0; j < 5; j++) { const r = (j - 2) * 9.2; slab(r, 28 + 3 * (j % 2), 9.1, 26 + 9 * hash('ht', j), 1 - 2.5 * hash('hd', j), 26, .03); slab(r, 54 + 3 * (j % 2), 8.4, 14 + 10 * hash('hu', j), -4, 24, .1); }
    c.put(front.emit({}));
    // Two falls pour out of the rock beside him.
    for (const e of [-1, 1]) { const f = new Body('Headwater fall', { color: PAL.foam }); cascade(f, c, MOUTH, e > 0 ? 17.4 : -24.4, e > 0 ? 24.4 : -17.4, y0 + 40, y0 - 38, { f: 4.4, out: 5, step: 1.8, seed: `hw${e}` }); c.put(f.emit({ doubleSided: true, castShadow: false })); }
    // Light on the ledge: it opens out of the mouth.
    shelters.push({ entry: 56, exit: MOUTH - 6 });
    releases[1] = { from: 97, at: MOUTH + 9, drop: 0, rolling: true, quake: .2 };
    shots.push({ s: SPAWN - 2, distance: 6.2, height: 2.1, fov: 50, lead: .4, lift: 1.55 }, { s: 84, distance: 7, height: 2.5, fov: 50, lead: .4, lift: 1.5 }, { s: 118, distance: 7.6, height: 2.4, fov: 52, lead: 0, lift: 1.8 },
      { s: MOUTH - 4, distance: 10, height: 2.2, fov: 56, lead: -2, lift: 3.2 }, { s: MOUTH + 11, distance: 18, height: 4, fov: 64, lead: -4, lift: 8.5 }, { s: MOUTH + 23, distance: 21, height: 5, fov: 64, lead: -3, lift: 7.6 },
      // As the face bursts the lens backs away and closes in at once: he stays the same size and the stone swells behind him.
      { s: MOUTH + 37, distance: 32, height: 6.6, fov: 34, lead: -2, lift: 6.6 }, { s: MOUTH + 58, distance: 42, height: 9.4, fov: 32, lead: 0, lift: 5.6 }, { s: MOUTH + 82, distance: 52, height: 11, fov: 31, lead: 3, lift: 4.4 }, { s: MOUTH + 110, distance: 52, height: 11.6, fov: 33, lead: 3.4, lift: 5 }, { s: MOUTH + 138, distance: 50, height: 11.2, fov: 36, lead: 4.2, lift: 3.7 });
  },
};
