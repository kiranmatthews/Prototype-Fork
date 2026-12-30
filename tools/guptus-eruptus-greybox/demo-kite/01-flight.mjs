// On foot to a moored kite, off the lip, five leaning swings round pillars, a landing, the release and a walk to the gate.
export const title = 'The flight';
export function lay(line) { line.go(20).mark('take').go(26).mark('lip').go(60).go(60, { turn: 50, rise: 5 }).go(60, { rise: 3 }).mark('land').go(50).mark('letgo').go(30); }
const swings = c => [0, 1, 2, 3, 4].map(i => [c.m('lip') + 26 + i * 28, i % 2 ? -5 : 5]);
export function draw(c) {
  const lip = c.m('lip'), land = c.m('land'), end = land + 80;
  c.floor('Pier', 0, lip, { w: 10 }).lip(lip, { w: 9.8 });
  c.floor('Landing', land - 6, end, { w: 12 });
  c.pit('Under the flight', lip, land - 6, { w: 70, y: -16 });
  for (const [s, u] of swings(c)) { c.draw(`Pillar ${s}`, b => b.drum(c.p(s, -u * .7, { lift: -14 }), 2, 1.6, 24, 7, c.C.hurt), { solid: true }); c.fruit([[s, u, 1.6]]); }
  c.kite(0, end, { pickup: c.m('take'), release: c.m('letgo'), flights: [{ at: [lip - 1, land] }], speeds: [[0, 15], [lip, 16]], fall: 10 });
  c.checkpoint(10).checkpoint(land + 12, { u: 0 });
  c.add('gate', 'Gate', end - 5, 0, { yaw: c.yaw(end - 5) });
}
export const legs = [
  { name: 'Pier', from: 3, *go(r) { yield* r.bank(10); } },
  { name: 'Take the kite', from: 10, *go(r) { yield* r.run(19); yield* r.until(() => r.p.kiteTowing, { what: 'the kite', by: 3 }); } },
  { name: 'Flight', from: 20, *go(r) { yield* r.fly(195, [[44, 0], [72, 5], [100, -5], [128, 5], [156, -5], [184, 5], [204, 0]]); } },
  { name: 'Touch down', from: 195, *go(r) { yield* r.fly(236); yield* r.bank(238); } },
  { name: 'Let go', from: 238, *go(r) { yield* r.fly(256); yield* r.until(() => r.p.kiteReleased && r.on === 'ground', { what: 'the release', by: 6 }); yield* r.run(303); } },
];
