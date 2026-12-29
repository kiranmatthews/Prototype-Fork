export const title = 'The round';
export function lay(line) {
  line.bend(7, -7.43).mark('dry').bend(3.6, -3.82).mark('kerb').bend(14.4, -15.28, { rise: 2.6 }).bend(3.6, -3.82).mark('stair').bend(39.2, -41.59, { rise: 7 }).mark('hammers').bend(28.8, 7.42).mark('rope').go(11.5, { rise: 2 }).mark('flue').go(8, { rise: 10.2 });
}
export function draw(c) { }
export const legs = [];
