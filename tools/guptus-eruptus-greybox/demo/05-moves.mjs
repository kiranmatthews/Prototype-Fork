// The moves the other sections leave out: a double jump, a slide, a slam, a lift, a ferry across, ladder to ladder on a westbound side-on line, a pop off a rail.
export const title = 'The other moves';
export function lay(line) {
  line.go(20, { turn: -30 }).mark('gap').go(8.5).mark('far').go(16.5).mark('lift').step(4).go(8).mark('side').go(12).mark('cut').go(9).step(7).mark('high').go(14).mark('sideEnd').go(8).mark('launch').go(24).mark('end').go(30);
}
export function draw(c) {
  const g = c.m('gap'), f = c.m('far'), l = c.m('lift'), a = c.m('side'), cut = c.m('cut'), high = c.m('high'), b = c.m('sideEnd'), k = c.m('launch'), e = c.m('end');
  c.floor('Bend', 0, g, { w: 7 }).pit('Long gap', g, f).floor('Slide floor', f, l, { w: 7 });
  c.roof('Low roof', f + 7.2, f + 8.8, { w: 7 });
  c.mover('Lift', l - 2, { y: 2, way: 'up', amp: 2, at: 1.6, period: 6.4, w: 4, l: 4 });
  c.floor('Upper floor', l, cut, { w: 6 }).boxes(l + 5, 'ww', { along: true, nm: 'Slam box' });
  c.side(a, b, { nm: 'Westbound, side on', w: 8 }).view('Westbound', a, b, { back: 16, turn: 90, pitch: 8, high: 60 });
  c.pit('Ladder drop', cut, high, { y: -4 });
  c.ladder('First', cut + 1.4, { foot: 3, top: 10, lens: true }).ladder('Second', high - 1.2, { foot: 6, top: 11, lens: true });
  c.floor('High floor', high, k, { w: 6 });
  c.rail('Pop rail', [[k + 4, 0, 11.9], [e + 2, 0, 11.9]]).pit('Rail drop', k, e, { y: -2 });
  c.floor('Home', e, e + 30, { w: 7 });
  c.boxes(e + 14, 'N', { u: 2.8, nm: 'Nitro switch' }); // (left to itself the game stands one in the middle, 4 m before the gate)
  c.add('gate', 'Gate', e + 24, 0, { yaw: c.yaw(e + 24) });
}
export const legs = [
  { name: 'Double jump', from: 0, *go(r) { yield* r.jump(r.m('gap') - .4, { hold: 8, double: 22, want: 'ground' }); } },
  { name: 'Slide', from: 30, *go(r) { yield* r.run(r.m('far') + 5.8); yield* r.slide(r.m('far') + 11.4); } },
  { name: 'Lift and slam', from: 40.4, *go(r) { yield* r.stop(43); yield* r.until(() => r.y > 3.7, { what: 'the top of the lift', by: 7 }); yield* r.run(46); yield* r.stop(48.6); yield* r.jump(undefined, { hold: 4, land: false }); for (let n = 0; n < 11; n++) yield* r.hold(r.forward(60)); yield* r.slam(); } },
  { name: 'Ladder to ladder', from: 53, *go(r) { yield* r.jump(64.6, { hold: 2, land: false }); yield* r.grab('ladder'); yield* r.climb(8); yield* r.leap({ hold: 8, want: 'ladder' }); yield* r.climb('top'); yield* r.run(88); } },
  { name: 'Grind and pop', from: 80, *go(r) { yield* r.mount(); yield* r.ollie(95.4, { grind: true }); yield* r.grind({ to: 117, pop: true });
    if (r.all) { yield* r.dismount(); yield* r.spin({ seconds: 1.6, to: 136, u: 2.8 }); yield* r.stand(.6); }
    yield* r.run(146); } },
];
