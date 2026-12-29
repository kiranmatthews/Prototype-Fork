// Boxes, a gap, risers, a road cut in the cone on an arc, a checkpoint.
export const title = 'Steps and a ledge road';
export function lay(line) {
  line.go(14).mark('lip').go(4).mark('far').go(8).step(1.3).go(5).step(1.3).go(8).mark('top');
  line.arc(16, 90, { rise: 4 }).go(3);
}
export function draw(c) {
  c.floor('Yard', 0, 14, { w: 9 }).lip(14);
  c.add('clock', 'Stopwatch', 5.4, -3);
  c.boxes(8, ['w.w', 'www'], { nm: 'Yard boxes' });
  c.pit('Vent', 13, 19, { y: -7 });
  c.fruits(13, 19, { n: 5, rise: 1.6 });
  c.floor('Treads', c.m('far'), c.m('top'), { w: 8 });
  c.checkpoint(36);
  // The road round the cone: the middle of the arc lies 16 m to the right of where it begins.
  c.ledge('Ledge road', c.m('top'), c.m('top') + 28, { w: 6, hill: 1, rock: 6, foot: 11 });
  c.cone('Cone', c.m('top'), 16, [[-14, 17.4], [0, 12.9], [14, 9.6], [26, 5]]);
  c.fruits(c.m('top') + 3, c.m('top') + 22, { n: 6 });
  c.pit('Below the road', c.m('top') - 14, c.m('top') + 28, { w: 60, u: -4, y: -13, seen: false });
}
export const legs = [
  { name: 'Yard and gap', from: 3, to: 23, *go(r) { yield* r.watch(5.4, -3); yield* r.run(6.4); yield* r.spin({ boxes: 5, to: 14 }); yield* r.jump(13.8, { hold: 4 }); yield* r.run(23); } },
  { name: 'Risers', from: 23, to: 34, *go(r) { yield* r.jump(24, { hold: 2 }); yield* r.jump(29, { hold: 2 }); yield* r.bank(36); } },
  { name: 'Ledge road', from: 36, *go(r) { yield* r.run(66); } },
];
