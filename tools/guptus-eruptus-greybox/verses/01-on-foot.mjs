// ON FOOT: the figure of the whole course, taught with corners and without a board. Down a step, hop the fire, up to the brink and off it, and
// something catches him: the first time a floor, the second time a net, which is the first thing on the mountain that takes him up.
//
// The very first picture has to say everything: he stands at x = 0 and sees 19 m ahead. So the first fire begins 12.4 m from him, and between him
// and it there is one step down and one pile of boxes. Whoever dies in it stands at the start again, two seconds from it.
export const name = 'On foot';
export const lava = -4.6;

/** How deep a hollow lies under the floor before it. Out of it he jumps; he cannot run out. */
const DOWN = 1.2;
/** The length of a fire. A tap carries him 5.1 m, so there are 2.5 m, or 17 steps, in which the hop may begin. */
const FIRE = 2.6;
/** From the hop over the fire to the hop off the brink are two beats, 8.4 m, the distance of every running hop: that is how far the brink is. */
const BRINK = 8.2;

export function build(v) {
  /** A hollow from x0 on, its fire `at` metres into it. Tells where the fire begins and where the hollow ends. */
  const hollow = (nm, x0, at) => { const fire = x0 + at, brink = fire + BRINK; v.floor(x0, brink, -DOWN, nm, { thick: 1.4 }); v.pool(fire, fire + FIRE, -DOWN, `${nm}: the fire`); return [fire, brink]; };

  v.floor(-14, 4, 0, 'The start'); v.add({ t: 'clock', p: [-8.6, 0], nm: 'Stopwatch, behind the start' });
  // (the boxes lie in the hollow, before the fire: they stop whoever runs into them, and there he stands and looks at it)
  const [fire1, brink1] = hollow('First hollow', 4, 8.4); v.drum(8.1, -DOWN, 'The first boxes');
  v.lava(brink1, brink1 + 2.8);
  const between = brink1 + 2.8, step = between + 6.8; v.floor(between, step, 0, 'Between the hollows'); v.drum(between + 3.6, 0, 'Boxes between the hollows');
  const [fire2, brink2] = hollow('Second hollow', step, 8.4);
  // The net lies as far behind the brink as a hop comes down, and it throws him 5.6 m high; the floor it throws him to is 5 m up.
  v.net(brink2 + 1.2, brink2 + 6.8, -1.6, 'The first net'); v.lava(brink2, brink2 + 8.8); v.floor(brink2 + 8.8, brink2 + 14, 5, 'Over the net');
  v.mark({ step1: 4, fire1, brink1, step2: step, fire2, brink2 }); return v.end(brink2 + 14, 5);
}

export function* ride(b, m, { trial }) {
  if (trial) yield* b.until(() => b.level.timeTrial, { x: -1 }, 300, 'the stopwatch');
  for (const i of [1, 2]) {
    yield* b.to(m[`step${i}`] + .3); yield* b.land();
    yield* b.jump(m[`fire${i}`], { short: 1.8 }); yield* b.land();
    yield* b.jump(m[`brink${i}`], { short: 1.5 }); if (i === 2) yield* b.bounce(); yield* b.land();
  }
}
