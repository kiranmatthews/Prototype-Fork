// On foot: floors over the lava, and at the end of each a rock that comes down. Each comes down two beats after the one before it, and a hop from floor to
// floor is two beats: so whoever sets off when the first rock lifts runs under all of them without stopping.
export const name = 'The stamp mill'; export const lava = -4.6;
const beat = 28 / 60;
// CYCLE: six beats from one blow to the next: 1.3 s down (and solid, a wall), then up and out of his way for 1.5 s. So nobody waits longer than 1.6 s, and whoever
// goes as a rock lifts has 1.1 s to lose on the way to the last. PITCH: two beats at a run. GAP: a tapped jump carries 4.8 m on to a floor .8 m higher.
const CYCLE = 6 * beat, PITCH = 8.4, GAP = 2.8, FIRST = 15, ROCK = 2.2, STEP = .5, N = 5;
export function build(v) {
  v.checkpoint(3, 0, 'before the stamp mill'); let x = 0;
  for (let i = 0; i < N; i++) {
    const e = FIRST + i * PITCH, y = i * STEP, s = e - 1.9; // the rock stands .8 m from the brink, so that there are 2.6 m to stand on before it
    v.floor(x, e, y, `Mill floor ${i + 1}`); v.crusher(s, y, { wide: ROCK, tall: 3, cycle: CYCLE, phase: 3 * CYCLE - 2 * i * beat, nm: `Falling rock ${i + 1}` }); v.lava(e, e + GAP); v.mark({ [`e${i}`]: e, [`s${i}`]: s }); x = e + GAP;
  }
  // Boxes: two before the first rock, three after the last, and on the second and the fourth floor one behind his line, where he lands, for a Spin on the run.
  v.row(5.4, 0, 2, 'Before the mill'); for (const i of [1, 3]) v.crate(FIRST + i * PITCH - 5, i * STEP, 'wood', 'Behind the line, a Spin on the run', { z: -1.15 }); v.row(x + 3.4, N * STEP, 3, 'After the mill');
  v.floor(x, x + 8.5, N * STEP, 'After the mill'); return v.end(x + 8.5, N * STEP);
}
/** He runs up to a rock and sees whether it will be up while he is under it; if not he stops before it (a rider pulls back; but a rock that lies there already he may as well run into: it is a wall, no more) and goes when it has lifted. After the first he only hops. */
export function* ride(b, m, { all }) {
  const { p, level: l } = b, N = 5;
  for (let i = 0; i < N; i++) {
    const q = l.crushers.find(q => Math.abs(q.x - m[`s${i}`]) < .1), front = m[`s${i}`] - q.w / 2, part = t => (l.time + t + q.phase) % q.cycle / q.cycle, up = t => part(t) > .82 || part(t) < .37;
    const clear = () => { const v = Math.max(4, p.speed), t = (front - .4 - p.pos.x) / v; return up(Math.max(0, t)) && up(t + (q.w + .8) / v) && up(t + (q.w + .4) / v / 2); }, brake = () => Math.max(1.7, p.speed ** 2 / 42) + .95;
    yield* b.until(() => p.pos.x > front - brake(), { x: 1 }, 400, 'the rock');
    if (!clear() && !(p.freeSkate && i && part(0) > .46)) { b.mark('waits'); yield* b.until(() => p.speed < .5, () => ({ x: p.freeSkate ? -1 : 0 }), 200, 'a stand'); yield* b.until(() => part(0) > .78 || part(0) < .08, {}, 200, 'the rock to lift'); }
    // (a board that has run into a rock and rolled back stands still until the stick is let go and pushed again)
    else if (p.freeSkate && !clear()) yield* b.until(() => p.pos.x > front + .3, k => p.speed < .3 && k % 30 < 6 ? {} : { x: 1 }, 400, 'the rock to lift');
    yield* b.jump(m[`e${i}`], { short: 1.1 }); yield* b.land(); if (all && i % 2 === 0 && i < 4) yield* b.spin();
  }
}
