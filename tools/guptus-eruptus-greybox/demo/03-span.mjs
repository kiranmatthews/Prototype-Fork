// The board: mount, a grind over the drop, then timed pads on foot.
export const title = 'The span';
export function lay(line) { line.go(16).mark('launch').go(18).mark('catch').go(26).mark('pads').go(22).mark('last').go(10); }
export function draw(c) {
  const a = c.m('launch'), b = c.m('catch'), p = c.m('pads'), q = c.m('last');
  c.floor('Run-up', 0, a, { w: 7 }).lip(a, { w: 6.8 });
  c.rail('Chain', [[a + 5, 0, 1.1], [b - 1, 0, 1.1]]);
  c.pit('Under the span', a, q, { y: -14 });
  c.floor('Catch', b, p, { w: 7 });
  for (let i = 0; i < 3; i++) c.pad(`Pad ${i + 1}`, p + 4 + i * 7, { at: i * .8, period: 1.6, w: 4, l: 5 });
  c.checkpoint(b + 22);
  c.floor('Last deck', q, q + 10, { w: 7 });
}
export const legs = [
  { name: 'Mount and grind', from: 0, *go(r) { yield* r.mount(); yield* r.ollie(15.4, { grind: true }); yield* r.grind(); yield* r.dismount(); yield* r.bank(56); } },
  { name: 'Pads', from: 56, grid: .8, flow: true, *go(r) { yield* r.run(56.5); yield* r.wait(.55, 1.6); yield* r.jump(59.7); yield* r.jump(66.4); yield* r.jump(73.4); yield* r.jump(80.4); yield* r.run(90); } },
];
