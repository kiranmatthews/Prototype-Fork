export const title = 'The crown and the horn';
export function lay(line) {
  line.go(.8).bend(15.7, -90).go(5).mark('crown').go(61.8, { rise: 10.6 }).mark('horn').go(4).bend(25.9, -135).go(3).mark('gate');
}
export function draw(c) { }
export const legs = [];
