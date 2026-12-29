export const title = 'The stair that comes out';
export function lay(line) {
  line.bend(36.4, -74).go(11).mark('stair').go(60.8, { rise: 10.8 }).mark('ledge').go(14);
}
export function draw(c) { }
export const legs = [];
