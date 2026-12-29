export const title = 'First flight: the tune at half speed';
export function lay(line) {
  line.profile([[6, 0], [18, .9], [222, 14.7]], k => k.go(45).bend(132, -90).bend(24.2, 14).bend(24.2, -14).bend(5, -2.77));
}
export function draw(c) { }
export const legs = [];
