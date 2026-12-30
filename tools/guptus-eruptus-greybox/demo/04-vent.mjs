// The rest of the kit: a ladder met head on, a shaft climbed by wall kicks, a spiral, a ferry, a crusher, slot steps, a pendulum, a net, a crystal.
export const title = 'The vent';
export function lay(line) {
  line.go(12).step(5).mark('ledge').go(12).mark('shaft').go(4).step(8).mark('rim').go(4);
  line.arc(13, -150, { to: 9, rise: 5 }).go(4).mark('spiralTop').go(12).mark('ferryLip').go(12).mark('ferryFar').go(14).mark('slots').go(12).mark('slotsEnd').go(16).step(5).mark('netTop').go(16);
}
export function draw(c) {
  const f = c.m('shaft'), rim = c.m('rim'), top = c.m('spiralTop'), a = c.m('ferryLip'), b = c.m('ferryFar'), n = c.m('slots'), e = c.m('slotsEnd'), net = c.m('netTop');
  c.floor('Vent floor', 0, 12, { w: 7 });
  c.block('Ladder block', 12, { w: 7, h: 5, deep: 12 });
  c.ladder('Head-on ladder', 12);
  // The kick shaft: he walks in under the near wall and goes up between left and right.
  c.floor('Shaft floor', f, rim, { w: 4.4 });
  c.shaft('Kick shaft', f + 2, { half: 2, low: 5, high: 17, door: 3.4, open: ['far'], thick: 1 });
  c.block('Shaft back', rim, { w: 7, h: 8, deep: 4, y: 5 });
  c.ledge('Spiral', rim + 4, top, { w: 5, hill: -1, rock: 5, foot: 8 });
  c.floor('Ferry stage', top, a, { w: 6 });
  c.mover('Ferry', (a + b) / 2, { way: 'along', amp: 3.4, at: 0, period: 6.4, w: 4, l: 4 });
  c.pit('Under the ferry', a, b, { w: 24 });
  c.floor('Stamp floor', b, n, { w: 6 });
  c.crusher('Stamp', b + 7, { at: 0, w: 5, h: 3, l: 2.4 });
  for (let i = 0; i < 3; i++) c.slot(`Slot ${i + 1}`, n + 2 + i * 4, { at: i * 1.6, l: 3.6, w: 4, u: 0 });
  c.wall('Slot wall', n, e, { u: -2.3, h: 2, base: -4, thick: 5 });
  c.pit('Under the slots', n, e, { w: 24 });
  c.floor('Ball floor', e, net, { w: 6 });
  c.pendulum('Ball', e + 6, { at: 0 });
  c.checkpoint(e + 2);
  c.block('Net block', net, { w: 7, h: 5, deep: 16 });
  c.ladder('Net', net, { kind: 'rigging', w: 5.6, amp: 0 });
  c.boxes(net + 6.5, ['w.w', 'wbw'], { nm: 'Summit boxes' }).boxes(net + 6.5, 'l', { lift: 3, float: true, nm: 'Prize' });
  c.boxes(net + 2.5, 'n', { u: 2.6, nm: 'Nitro' });
  c.add('crystal', 'Crystal', net + 3, -2.4);
}
export const legs = [
  { name: 'Head-on ladder', from: 0, *go(r) { yield* r.run(11); yield* r.grab('ladder'); yield* r.climb('top'); } },
  { name: 'Kick shaft', from: 13, *go(r) { yield* r.stop(27.4); yield* r.jump(undefined, { hold: 20, still: true, land: false }); yield* r.kick(3, { side: 1 }); yield* r.land(); if (r.on === 'hang') yield* r.pull(); } },
  { name: 'Spiral', from: 30, to: 74, *go(r) { yield* r.stop(75.4); } },
  { name: 'Ferry', from: 75, *go(r) { yield* r.wait(2.7, 6.4); yield* r.jump(76.6); yield* r.stand(.1); yield* r.until(() => r.since(-.6, 6.4) < .1, { by: 7, what: 'the far bank' }); yield* r.jump(); yield* r.run(91); } },
  { name: 'Stamp', from: 91, *go(r) { yield* r.stop(93); yield* r.wait(1.4); yield* r.run(101); } },
  { name: 'Slots', from: 101, *go(r) { yield* r.stop(102.2); yield* r.wait(3.1); yield* r.stop(104.2); yield* r.wait(1.35); yield* r.jump(); yield* r.stand(.1); yield* r.wait(2.95); yield* r.jump(); yield* r.run(115.6); } },
  { name: 'Ball', from: 115.6, *go(r) { yield* r.bank(117); yield* r.wait(.2); yield* r.run(129.5); } },
  { name: 'Net and boxes', from: 129, *go(r) { yield* r.grab('ladder'); yield* r.climb('top'); yield* r.run(135, { u: -2.4 });
    if (r.all) { yield* r.stop(136.4, { u: 0 }); yield* r.spin({ seconds: 1, to: 139, u: .9 }); yield* r.spin({ seconds: .8, to: 139, u: -.6 }); }
    yield* r.run(140, { u: -2.4 }); yield* r.run(142); } },
];
