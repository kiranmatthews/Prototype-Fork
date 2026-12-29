// The board, and the tune on wheels: two columns fall across the road and become his ramps, three cracks, and the long note ends on the wire.
// He leaps at lip1 - 2.9, lip2 - 2.9 and 1.5 m before each crack: 1.6, 1.6, .8, .8 and 1.6 s apart for whoever holds Jump for speed.
export const title = 'The falling columns';
export function lay(line) {
  line.go(12).bend(47, -90).mark('corner').go(8, { rise: 1.6 }).bend(14, -8, { rise: 2.8 }).mark('foot1').go(12, { rise: 4.2 }).mark('lip1').go(9).step(-.5).mark('deck1').go(11, { rise: 2 }).mark('foot2')
    .go(12, { rise: 4.2 }).mark('lip2').go(9).step(-.5).mark('deck2').go(7.3, { rise: 1.4 }).bend(10.5, -8, { rise: 2.2 });
  for (let i = 1; i <= 3; i++) line.mark(`crack${i}`).go(5).step(1.5).mark(`far${i}`).go(i < 3 ? 9 : 21.5, { rise: i < 3 ? 1.8 : 5.1 });
}
export function draw(c) { }
export const legs = [];
