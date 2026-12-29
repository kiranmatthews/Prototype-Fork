export const title = 'The wires, or the road';
export function lay(line) {
  line.bend(115.2, -74, { rise: 4.5 }).go(2.8, { rise: -.3 }).mark('forecourt').go(26);
}
export function draw(c) { }
export const legs = [];
