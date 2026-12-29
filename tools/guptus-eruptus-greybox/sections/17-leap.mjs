// The breach the river came out of, dammed now. One long note over it; as he leaves the lip the dam breaks under him, and the river runs again over everything he has climbed.
// Then deep ash that takes his speed, a prow of rock, the tallest lamp and first light. The slow way is the crest of the dam: it costs him some six seconds and nothing else.
import { clamp, hash, n2, rad, range } from '../kit.mjs';
import { PAINT, facets, shine } from '../look.mjs';
import { LAVA, SAND, between, faces, flat, hop, jet, lumps, ripples, tooth } from './brim.mjs';
export const title = 'The leap and the last lamp';

const GAP = 21, ROAD = -3.6, LAND = -5.2, TURN = 46; // the breach; the road, and the deck where he comes down, under the lip of the kicker (from which the heights of this scene count); where the last bend begins
export function lay(line) { line.go(GAP).step(LAND).mark('landing').go(TURN - GAP, { rise: .7 }).bend(18.8, -90, { rise: .6 }).mark('prow').go(14, { rise: .3 }); }

const TIP = 78.8, RIGHT = [[GAP, 8.6], [40, 8.6], [50, 7.4], [64.8, 5], [70, 4.6], [TIP, 1.3]], LEFT = [[GAP, -8.6], [40, -8.6], [46, -6.5], [64.8, -5.5], [70, -4.6], [TIP, -1.3]]; // the deck and its two edges, out to the tip of the prow
const PALE = '#9593b3'; // the ash on the prow: lighter, so that he stands out on it in the last picture
/** Set off as he leaves the lip, or as he steps onto the far side by the slow way: the dam breaks, and whatever is to happen with it. */
export const breaks = (c, extra = {}) => { const S = c.line.marks['17-leap/landing'] - GAP + 20, [x, , z] = c.line.world(S, -1), y = c.line.h(S) + LAND + 7; return { by: 'runner', zone: [n2(x), n2(y), n2(z), 10, 15, 38, 90], ...extra }; };

export function draw(c) {
  const deck = (nm, a, b, color = c.C.floor, extra = {}) => { c.course.group = c.id; c.course.ground(nm, c.from + a, c.from + b, { edge: s => [between(LEFT, s - c.from), between(RIGHT, s - c.from)], depth: 1, color, ds: 1.5, y: s => c.line.h(clamp(s, c.from + a, c.from + b - .01)), extra }); };
  deck('Where he lands', GAP, 27); for (const [a, b, brakes] of ripples(27, 46)) deck(brakes ? 'Ripple of ash' : 'Ash, blown thin', a, b, SAND, brakes ? { groundSpeedLimit: 9 } : {});
  deck('Deep ash', 46, 60, SAND, { groundSpeedLimit: 9 }); deck('Ash on the prow', 60, TIP, PALE, { groundSpeedLimit: 4 }); // (at a walk: the river needs time to reach the sea, and he to see it)
  for (const [s, u] of [[36, 0], [43, -.8], [50, -1.2], [57, -.6]]) c.boxes(s, 'w', { u, y: c.h(s), nm: 'He brakes through them' });
  c.add('gate', 'The gate', 76.6, 0, { yaw: c.yaw(76.6) });
  c.pit('Floor of the breach', .5, GAP - .5, { w: 30, y: LAND - 9, seen: false }).pit('Lava behind the deck', GAP, 44, { u: 12.4, w: 7, y: LAND - 2, seen: false });
  const [px, , pz] = c.p(60); c.put({ t: 'pit', nm: 'Night round the prow', p: [n2(px + 8), n2(c.y0 + LAND - 12), n2(pz + 24)], s: [70, 1, 50], invisible: true }); // (all the way round the tip: beside the gate he fell on to the terrace of scene 8, and lived)
  for (const e of [-1, 1]) { const P = [[69, 4.7], [75.4, 1.75], [79.4, 1.75]].map(([s, u]) => c.p(s, e * u)), o = P[0]; c.put({ t: 'wallpath', nm: 'To the gate, unseen', p: o, pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .6, rise: 9, invisible: true, containment: true }); }
  dam(c); teeth(c); lamp(c); light(c); picture(c);
  // every jet of the lake at once, higher than before
  [[9, 24, 34], [17, 36, 40], [24, 20, 36], [31, 33, 44], [38, 50, 40], [44, 24, 32], [3, 44, 36]].forEach(([s, u, high], i) => jet(c, `All of the lake at once, ${i + 1}`, flat(c, s, u), extra => breaks(c, { delay: .05 + .07 * i, ...extra }), { high, wide: 5.5, blobs: 26 }));
}

/** Boulders that hold the lake back, and a path over them. When the dam breaks every one of them is thrown out to the south, under him. */
function dam(c) {
  const at = (s, u, y) => c.p(s, u, { y }), lake = ROAD + LAVA, h = (...key) => hash('dam', ...key);
  c.draw('The dam', b => {
    for (const [row, y, size] of [[0, -14.5, 6], [1, -10.4, 5.4], [2, -6.6, 4.6]]) for (let i = 0; i < 5; i++) for (const deep of [0, 1]) {
      const s = 1.6 + 4.7 * i + (row % 2 ? 1.6 : 0) + (h(row, i, deep) - .5) * 1.2, w = size * (.86 + .3 * h('w', row, i, deep)); if (s > GAP) continue;
      b.blob(at(s, 5.6 + 4.2 * deep - row * .35, y + (h('y', row, i, deep) - .5) * .8), [w * .56, size * .5, w * .5], [PAINT.crust, PAINT.rockLow, PAINT.glow][Math.floor(3 * h('c', row, i, deep))], row * 40 + i * 7 + deep, .22);
    }
    b.add([at(11, 48, -26), at(11.1, 48, -26), at(11, 48, -26.1)], [0, 1, 2], PAINT.crust); // (a splinter in the lake behind them: a part that bursts throws its blocks away from its own middle)
  }, { castShadow: false, cue: breaks(c, { burst: 25, quake: 1, dust: 8 }) });
  [[0, 5.6], [8.6, 13.6], [16.6, GAP + .4]].forEach(([a, b], i) => c.plank(`Crest of the dam, ${i + 1}`, a, b, { w: 2.6, u: 7.2, y: ROAD, thick: 1.1, color: c.C.step2, edgeGrinding: false, cue: breaks(c, { burst: 14 }) }));
  // the lava that stands behind it, seen from outside between the boulders; then its first wave, down to where the river begins again
  const [l, r] = [-.3, GAP + .3], wave = [[13, lake], [6, lake - .5], [0, lake - 1.6], [-3, lake - 5], [-4.5, lake - 11]];
  c.put(faces('The lake behind the dam', [[PAINT.lava, at(r, 12.4, lake - 13), at(l, 12.4, lake - 13), at(l, 12.4, lake), at(r, 12.4, lake)]], shine(PAINT.lava)));
  c.put(faces('The lake breaks out', wave.slice(1).map(([u, y], i) => { const [v, w] = wave[i]; return [PAINT.lava, at(l, u, y), at(l, v, w), at(r, v, w), at(r, u, y)]; }), { ...shine(PAINT.lava), cue: breaks(c, { delay: .12, hidden: true, from: { move: [0, -3, -9] }, seconds: .55, ease: 'launch' }) }));
  [4, 11, 18].forEach((s, i) => c.put(lumps(`The lake breaks out, spray ${i + 1}`, at(s, 6, lake - 4), 30, 4, [.5, 2], breaks(c, { delay: .1 + .12 * i, burst: 27 }))));
}

/** Broken teeth along the outside of the last bend: they hold whoever comes round too fast, and part this deck from the one over the flue. High enough that whoever climbs out there sees the lamp over them, but not the gate, for which he would only leap to his death; low again where the last picture looks over them. */
function teeth(c) {
  c.draw('Broken teeth', b => range(41, 67, 2.6).forEach((s, i) => tooth(b, c.p(s, between(RIGHT, s) + 1.4 + .8 * hash('t', i)), 3.4 + 1.4 * hash('w', i), (s < 48 ? 7.4 : 6.2) * (.9 + .25 * hash('h', i)) * (1 - clamp((s - 58) / 10, 0, .72)), (hash('l', i) - .5) * 2.2, c.yaw(s), PAINT.rock, i)), { solid: true });
  const wall = (nm, a, b, out) => { const P = range(a, b, 2).map(s => c.p(s, between(RIGHT, s) + out)), o = P[0]; c.put({ t: 'wallpath', nm, p: [o[0], n2(o[1] - 6), o[2]], pts: P.map(q => [n2(q[0] - o[0]), n2(q[2] - o[2])]), w: .6, rise: 15, invisible: true, containment: true }); };
  wall('Before the teeth, unseen', 38, 72, -.1); wall('Behind the teeth, unseen', 40, 78, 4.4); // (the one behind them is for whoever tries to hop across from the deck over the flue: from tooth to tooth he would get to the gate and miss the whole brim)
}

/**
 * The last lamp: a ring in the prow, and a lantern of stone with a cold light in it, dark in the first picture of the course. Both light up as he comes down, and its beam is the tallest. It stands on a
 * shoulder of rock to the left of the tip: further to the right the stone hand of the last flight covers it in that first picture.
 */
function lamp(c) {
  const cue = extra => breaks(c, { delay: 1.1, ...extra }), [x, y, z] = c.square(TIP, -6, -1.4, c.h(TIP)), up = 5.6; // (no higher, or the game's own look at the gate cuts it off)
  const flame = (nm, r, h, hex, extra) => { const v = [], i = []; [[0, -h], [.62, -h * .35], [.62, h * .35], [0, h]].forEach(([q, t], k) => { for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283, m = (k - 1) * 6 + j, w = (k - 1) * 6 + (j + 1) % 6; v.push(n2(Math.sin(a) * q * r), n2(t), n2(Math.cos(a) * q * r)); if (k) i.push(m, w, m + 6, m + 6, w, w + 6); } }); return { t: 'mesh', nm, p: [x, n2(y + up), z], vertices: v, indices: i, tex: 'solid', ...shine(hex), ...extra }; };
  c.lamp(68, { r: 2.6, wide: .8, beam: 0, passing: true, nm: 'The last lamp' });
  c.draw('Lantern of the last lamp', b => b.blob(c.square(TIP, -3.9, -2, c.h(TIP) - 4.1), [4.2, 3.8, 3.2], PAINT.rock, 5, .16).drum([x, y - 3, z], 1.4, .5, up + 1, 6, PAINT.rock).drum([x, y + up - 2.4, z], .5, 1.7, .9, 6, PAINT.rockHigh), { solid: true });
  c.put(flame('The last lamp, dark', 2.2, 2.5, '#24506e'), flame('The last lamp, lit', 2.35, 2.65, PAINT.safe, { cue: cue({ hidden: true, from: { move: [0, -.4, 0] }, seconds: .15, ease: 'launch' }) }));
  for (const yaw of [0, 60, 120]) c.put({ t: 'mesh', nm: 'The last lamp, its beam', p: [x, n2(y + up), z], yaw, vertices: [-1, 0, 0, 1, 0, 0, .3, 100, 0, -.3, 100, 0], indices: [0, 1, 2, 0, 2, 3], tex: 'solid', ...shine(PAINT.mark), opacity: .3, fog: false, doubleSided: true, cue: cue({ hidden: true, from: { move: [0, -100, 0] }, seconds: .9, ease: 'launch' }) });
}

/** First light: a pale band that comes up out of the sea along the horizon in front of him, brighter and higher on the left, where the sun will be. Five sheets, one before the other, each of one colour. */
function light(c) {
  const [x, z] = flat(c, 70, 0), R = 1080, east = a => clamp(1.15 - Math.abs(a - 116) / 95, 0, 1), at = (a, el, r) => [x + Math.sin(rad(a)) * r, r * Math.tan(rad(el)), z - Math.cos(rad(a)) * r];
  [['#3b2f6c', 14], ['#5a5a9c', 9.4], ['#8a9dcb', 6], ['#bcd9ec', 3.4], ['#eef7fa', 1.5]].forEach(([hex, high], k) => { // (degrees over the horizon where it is highest)
    const r = R - 8 * k, S = range(20, 236, 6), up = a => high * Math.max(0, (east(a) - .13 * k) / (1 - .13 * k)) ** .8; // (the paler, the nearer to the east)
    const t = S.slice(1).flatMap((b, i) => { const a = S[i]; return up(a) + up(b) < .02 ? [] : [[at(a, -2.5, r), at(b, up(b), r), at(b, -2.5, r)], [at(a, -2.5, r), at(a, up(a), r), at(b, up(b), r)]]; });
    c.put({ nm: `First light, ${k + 1} of 5`, ...facets(t, { ...shine(hex), fog: false, doubleSided: true, cue: breaks(c, { delay: .2 + .3 * k, hidden: true, from: { move: [0, -Math.round(R * Math.tan(rad(high)) + 8), 0] }, seconds: 12, ease: 'launch' }) }) });
  });
}

/**
 * The last picture: once he has come round onto the prow, and the ordinary lens with him, the eye goes on turning till it looks over him to the east. In it lie the lake, the breach, the river of fire
 * on its way down to the sea, the lamp, and first light. (Its box begins behind the bend. Any sooner, and the eye would pass right over his head on its way, and lose him.)
 */
function picture(c) {
  const from = 260, tilt = 27, back = 32, soft = 10, [q, a] = [rad(tilt), rad(from)], [x, , z] = c.p(TIP), [, , near] = c.p(62), o = [x, 149.8, n2((near + z + soft) / 2)];
  c.put({ t: 'camnode', nm: 'The last picture', p: o, s: [2 * soft + 4, 55.6, n2(z + soft - near)], yaw: 0, radius: soft, cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
    cameraTarget: o, cameraPosition: [n2(o[0] + back * Math.cos(q) * Math.sin(a)), n2(o[1] + back * Math.sin(q)), n2(o[2] - back * Math.cos(q) * Math.cos(a))], cameraFollowDistance: back, cameraFollowTargetHeight: 1.2, cameraFov: 60 });
  c.steer('Onto the prow', c.around(50, TIP, { side: 6 }), 'E', 'lane'); // (up the screen, or to where the gate stands in the picture: both take him there)
}

export const legs = [
  { name: 'The leap', from: -65.7, *go(r) { if (!r.board) yield* r.mount(); yield* hop(r, -2.2); yield* r.run(80, { by: 14, u: s => s < 40 ? 0 : s < 53 ? -1 : s < 60 ? -.6 : 0 }); } },
];
