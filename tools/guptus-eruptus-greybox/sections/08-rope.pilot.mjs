import { LIFT, NEAR, TOP } from './08-rope.mjs';

/** From wall to wall until he has the lip: Jump each time he meets the rock. */
function* roll(r) {
  for (let k = 0; r.on === 'air'; k++) {
    const aim = [k % 2 ? -1 : 1, 0], { p } = r, chain = p.wallPlantChain, late = Math.max(0, r.run_.slip()); r.say(`kick ${k + 1}`);
    for (let n = 0; r.on === 'air' && p.wallPlantContactT <= 0; n++) { if (n > 90) r.fail('met no wall'); yield* r.hold({ aim }); }
    if (r.on !== 'air') break; for (let n = 0; n < late; n++) yield* r.hold({ aim });
    for (let n = 0; p.wallPlantChain === chain || p.wallPlantStickT > 0; n++) { if (n > 20) r.fail('the wall did not take the kick'); yield* r.hold({ aim, jump: n < 3 }); } r.run_.mark('kick');
  }
  for (let n = 0; r.on === 'hang'; n++) { if (n > 150) r.fail('does not get up from the edge'); yield* r.hold({ jump: n % 20 > 7 && n % 20 < 11 }); }
}
/** Straight to a point beside the line. */
export function* aside(r, s, u) { for (let n = 0; Math.hypot(s - r.s, u - r.u) > .3; n++) { if (n > 300) r.fail(`never came to ${s}, ${u}`); const [x, , z] = r.run_.line.world(r.leg.section.from + s, u), { pos } = r.p, d = Math.hypot(x - pos.x, z - pos.z); yield* r.hold({ aim: [(x - pos.x) / d, (z - pos.z) / d] }); } }
/** Spins at one spot after another along a row of boxes, `u` beside the line, till `n` are broken. */
export function* sweep(r, n, spots, u) { const all = r.boxes + n; for (const s of spots) if (r.boxes < all) { yield* aside(r, s, u); yield* r.spin({ seconds: .5 }); } if (r.boxes < all) r.fail(`${all - r.boxes} of ${n} boxes left`); }
/** The slow way: into the basket as it comes down, up with it, and round by the gallery. */
function* byBasket(r) {
  yield* aside(r, LIFT, 0); yield* aside(r, LIFT, -2.4); yield* r.wait(4.5, 6.4); yield* aside(r, LIFT, -5.4); yield* r.until(() => r.y > TOP - .4, { what: 'the gallery' }); yield* aside(r, -3, -5.6); yield* aside(r, 16, -5.4); yield* aside(r, 18, 0);
}
export const legs = [
  // With --slow he takes the basket. On the rope he leaps on the run if it is on its way toward him, and waits for it if it is not.
  { name: 'Rope and roll', from: -5.5, grid: .4, *go(r) {
    if (r.run_.options.slow) yield* byBasket(r);
    else for (let go = 0; r.s < 12; go++) { // (a kick too late throws him back at the rope, or to the edge of the ledge, and he may try again)
      if (go > 4) r.fail('does not get up the shaft');
      if (r.on !== 'rope') { yield* r.run(-3.2); if (r.since(NEAR - 1.35) > 1) { yield* r.stop(-1.4); yield* r.wait(NEAR - .5); } yield* r.jump(-.4, { hold: 3, land: false }); yield* r.grab('rope'); }
      yield* r.swing({ far: .95, hold: 3, land: false }); yield* roll(r);
    }
    yield* r.bank(18.1, { u: 1.4 });
  } },
  { name: 'Out to the bar', from: 18.1, to: 26, *go(r) {
    if (r.all) { yield* sweep(r, 4, [18.6, 20.2, 21.2, 19.6], -6.2); yield* aside(r, 22, 0); }
    yield* r.run(26);
  } },
];
