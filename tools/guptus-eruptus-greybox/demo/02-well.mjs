// A side-on shaft: ladder, a leap to a second ladder, a rope over a drop.
export const title = 'The well';
export function lay(line) { line.go(14).mark('foot').step(9).go(5).mark('ropeLip').go(9).mark('ropeFar').go(9).mark('end'); }
export function draw(c) {
  const foot = c.m('foot'), lip = c.m('ropeLip'), far = c.m('ropeFar');
  c.floor('Well floor', 0, foot + 6, { w: 6, y: 0 });
  c.side(1, c.m('end') - 1, { w: 8, nm: 'The well, side on' });
  c.view('The well', 0, c.m('end'), { back: 17, turn: -90, pitch: 10, fov: 50, high: 60, y: 6 });
  c.block('Well wall', foot, { w: 6, h: 9, deep: 5, y: 0, color: c.C.rock });
  c.ladder('Well ladder', foot - 1, { foot: 0, top: 9, lens: true });
  c.pit('Rope drop', lip, far, { y: -3 });
  c.rope('Rope', (lip + far) / 2, { foot: 10.6, len: 8, amp: .5, at: 0 });
  c.fruits(lip, far, { n: 5, lift: 2.4 });
  c.floor('Rope landing', far, c.m('end'), { w: 6 });
  c.checkpoint(far + 5);
}
export const legs = [
  { name: 'Ladder', from: 2, *go(r) { yield* r.run(12.6); yield* r.grab('ladder'); yield* r.climb('top'); } },
  { name: 'Rope', from: 15, *go(r) { yield* r.run(16); yield* r.jump(18.8, { hold: 4 }); yield* r.swing(); yield* r.bank(33); } },
];
