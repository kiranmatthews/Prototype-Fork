// He knocks, it answers. Five thin flagstones lead off the drum. Each landing breaks the crust round the stone, so that the lake lights up, and a tenth of a second
// later knocks a drawer out of the far wall. The tune is written there before he starts: long, long, short, short, long. Then it leads him over the drawers.
import { hash, range } from '../kit.mjs';
import { PAINT, cracks, painted } from '../look.mjs';
import { AGAIN, ANSWER, CRUST, DRAWER, KNOCK, LAKE, LEDGE, RING, STONE, columns, crust, farShore, glow, heap, hold, middle, plates, wallOfAnswers, wallOfRound } from './crater.mjs';
export const title = 'He knocks, it answers';
export function lay(line) {
  line.mark('lip').bend(30.9, -69.54, { rise: .6 }).bend(30.9, -72.51, { rise: .6 }).mark('wall').bend(57.6, -61.12, { rise: 2.2 }).mark('ledge').bend(6, -6.37);
}

const HOLDS = { long: 1.7, short: .8 };       // seconds a flagstone carries him: its own note, and a breath
const KNOCKS_AFTER = .2;                      // the trigger hears him while he is still in the air; so many seconds later his feet are on the stone
const OUT = 4.6, WALL = 3.4, ROOT = 1.7;      // how far a drawer stands out for him; the wall's face to the right of the line; how much of the drawer stays behind it
export function draw(c) {
  // Where he comes down on a stone, as a trigger: from .6 m past its near edge to its end, and as high as he can jump, so that it hears him however he comes.
  const lands = (i, from, y) => { const [a, b] = (from ? ANSWER : KNOCK)[i], mid = from + (a + .6 + b) / 2; return { by: 'runner', zone: c.zone(mid, { w: 9, l: b - a - .6, h: 5, lift: y + 2.3 - c.h(mid) }) }; };
  KNOCK.forEach(([a, b, note], i) => {
    const mid = (a + b) / 2, l = b - a, [e, f] = ANSWER[i], long = f - e, s = AGAIN + (e + f) / 2, wide = OUT / 2 + WALL + ROOT, u = (WALL + ROOT) - wide / 2, y = DRAWER[i] - .6;
    c.crumble(`Knock ${i + 1}, ${note}`, mid, { w: 4.4, l, thick: .8, y: STONE[i], shake: HOLDS[note], ...painted([4.4, .8, l], { side: PAINT.crumble, lip: PAINT.edge, marks: cracks(4.4, l) }) });
    const { s: size, ...body } = painted([wide, 1.2, long], { side: PAINT.step2, top: PAINT.step, lip: PAINT.edge }), p = c.p(s, u, { y }), q = c.p(s, u + WALL + OUT / 2 - .06, { y });
    const drawer = { t: 'mesh', p, yaw: c.yaw(s), ...body, solidSides: true, edgeGrinding: false }, comes = { from: { move: q.map((v, k) => Math.round((v - p[k]) * 100) / 100) }, seconds: .3, ease: 'launch' };
    c.put({ ...drawer, nm: `Answer ${i + 1}, ${note}`, cue: { ...lands(i, 0, STONE[i]), delay: KNOCKS_AFTER + .1, ...comes } });
    if (i) c.put({ ...drawer, nm: `Answer ${i + 1}, for a skip`, cue: { ...lands(0, AGAIN, DRAWER[0]), delay: .1, ...comes } }); // (whoever is set down on the first by the L key has knocked at none of them: they come as he stands there, and for everybody else inside the ones that are out)
  });
  const [e0, f0] = ANSWER[0], at0 = AGAIN + (e0 + f0) / 2; c.checkpoint(at0, { u: 1.5, y: DRAWER[0], nm: 'Checkpoint · on the first answer' });
  c.add('platform', 'Unseen ground under the checkpoint', at0, 0, { y: DRAWER[0] - .2, s: [3.6, .4, 6], yaw: c.yaw(at0), invisible: true, edgeGrinding: false }); // (its floor may not be there yet for whoever is set down here by a skip)
  c.floor('Ledge before the round', AGAIN + 60.8, 132.4, { w: 8, y: LEDGE, thick: 3, edgeGrinding: false }).checkpoint(123.2, { u: -1.4, y: LEDGE });
  // Boxes hang in the air over the lake where there is no floor yet: the answers slide in under them.
  for (const i of [0, 1, 4]) for (const d of i ? [-1, 1.7] : [-2.2, 2.2]) c.boxes(AGAIN + (ANSWER[i][0] + ANSWER[i][1]) / 2 + d, 'w', { u: 1.5, y: DRAWER[i], float: true, nm: 'They wait for a floor' });
  c.boxes(121.7, 'www', { u: 2.6, y: LEDGE, along: true, nm: 'Before the round' });
  hold(c, 'Wall of the answers, for his body', wallOfAnswers(c)); hold(c, 'Far wall of the crater, for his body', farShore(c));
  columns(c, 'Wall of the answers', wallOfAnswers(c), t => 7 + 5 * t, { holes: DRAWER.map((y, i) => [2 * i + 2, y - 1.5, y + .3, .14]) });
  // The crust breaks with his steps: round the stone he lands on at once, and a moment later on as far as the lake's middle. What is left goes when he comes to the last drawer. One plate in five stays and floats.
  const [mx, mz] = middle(c), turn = (x, z) => Math.atan2(x - mx, mz - z), stones = KNOCK.map(([a, b]) => range(a, b, 1.8).map(s => c.p(s))), wedge = KNOCK.map(([a, b]) => [b + 1.8, a - 1.8].map(s => { const [x, , z] = c.p(AGAIN + s); return turn(x, z); }));
  const groups = new Map(), floes = [], put = (key, plate) => groups.set(key, [...groups.get(key) ?? [], plate]);
  for (const plate of plates(c)) {
    const [x, z] = plate.at, near = stones.map(list => Math.min(...list.map(([a, , b]) => Math.hypot(x - a, z - b)))), d = Math.min(...near), i = near.indexOf(d), k = wedge.findIndex(([from, to]) => turn(x, z) > from && turn(x, z) <= to), wall = RING - Math.hypot(x - mx, z - mz);
    if (d > 9 && hash('floe', Math.round(x), Math.round(z)) < .2) floes.push(plate); else put(d < 25 ? `knock ${i + 1}${d < 8 ? '' : ', farther out'}` : k >= 0 && wall < 34 ? `answer ${k + 1}${wall < 9 ? '' : ', farther out'}` : `answer 5, ${turn(x, z) < -.3 && wall < 40 ? 'the west' : 'the rest'}`, plate);
  }
  for (const [key, list] of groups) { const i = key.match(/\d/)[0] - 1, first = /^knock/.test(key), at = /,/.test(key), last = / the /.test(key);
    const [a, b] = KNOCK[i], mid = (a + b) / 2, more = first && !at ? heap(c, mid, c.yaw(mid), [3.6, b - a - .5], STONE[i] - .83) : []; // (what the stone lay on goes with it)
    c.put(crust(c, `Crust, breaks at ${key}`, list, { more, cue: { ...(first ? lands(i, 0, STONE[i]) : lands(i, AGAIN, DRAWER[i])), delay: (last ? /west/.test(key) ? .35 : .75 : at ? .3 : 0) + KNOCKS_AFTER, ...(at ? {} : { quake: .15 }), to: { move: [0, more.length ? -3.6 : -2, 0] }, seconds: at ? .9 : .6, gone: true } })); }
  c.put(crust(c, 'Floes that stay', floes, { up: CRUST - .35 }));
  // and its light climbs the wall
  const far = farShore(c), north = wallOfAnswers(c), light = (nm, run, i, from) => glow(c, `Light on the wall, ${nm}`, run, LAKE, { ...(from ? lands(i, AGAIN, DRAWER[i]) : lands(i, 0, STONE[i])), delay: .55 });
  light('east', far.slice(14, 23), 1); light('north-east', [...far.slice(22), ...north.slice(0, 3)], 3); light('north', north.slice(2, 8), 0, true); light('north-west', [...north.slice(7), ...wallOfRound(c).slice(0, 10)], 3, true); light('west', [...wallOfRound(c).slice(9), ...far.slice(0, 15)], 4, true);
}
export const legs = [
  { name: 'He knocks', from: 0, flow: true, *go(r) { yield* over(r, [0, 14.4, 28.8, 36, 43.2, 57.6]); yield* r.bank(AGAIN + 10.4, { u: 1.5 }); } },
  { name: 'It answers', from: AGAIN + 10.4, flow: true, *go(r) { if (r.all) yield* r.spin({ seconds: .3, to: AGAIN + 13.4, u: 1.5 }); yield* over(r, [72, 86.4, 93.6, 100.8, 115.2]); if (r.all) yield* r.spin({ boxes: 3, to: 123, u: 1.6 }); yield* r.bank(123.2); } },
];
/** From stone to stone, leaving at these places: over the wide gaps with two presses. */
function* over(r, places) {
  for (const d of places) {
    const wide = [57.6, 72, 100.8].includes(d); yield* r.jump(d - .4, wide ? { hold: 8, double: 22 } : {}); if (r.on === 'hang') yield* r.pull();
    if (r.all && wide) yield* r.spin({ boxes: 2, to: d + 14, u: .5 });
  }
}
