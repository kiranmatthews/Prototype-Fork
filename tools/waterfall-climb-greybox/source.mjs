import { reach } from './kit.mjs';
import { UPPER, CROWN } from './course.mjs';

const HEAD = CROWN - UPPER;

export function source(level) {
  const { scene, point, rock, post, moss, lily, pool, wake, eddy, falls, bank, arch, chevron, fruit, cp, boxes, fish, sluice } = reach(level, UPPER);
  scene(11, 'The comb');
  pool('Under the channels', 7, 145, 66, 44);
  falls('Comb · east chute', 10, 18, 66, 94, 49);
  falls('Comb · west chute', -19, -10, 66, 88, 93);
  rock('Above the window', 7, 27, 77, 13, 0, 64);
  cp(14, 77);
  boxes('The teeth · first opening', 22, 77, -3.1, ['w', 'ww', 'w']);
  // One long carve on the board or three shorter slides on foot. Each dry joint points
  // across the next downhill. Following the side edges takes a different line past the teeth.
  moss('Left channel', [[27, 77, 13], [42, 75.6, 15, -1, .95], [54, 74.1, 15, -2, .45], [61, 73.6, 15, -2]], .44, .23);
  post('First tooth · keep left', 46, 50, 65, 6.7, 2.85, 14);
  rock('Turn right here', 61, 72, 73.6, 16, -1, 64);
  chevron(63.5, 73.6, -2.5, 32);
  moss('Right channel', [[72, 73.6, 14, -.4], [87, 72.75, 15, 1.65, -1.2], [93, 71.75, 15, 3, -.85], [99, 71.35, 14, 2]], .48, .22);
  post('Second tooth · keep right', 86, 90, 65, 6.55, -3.5, 14);
  boxes('Blue water on the right', 102, 71.35, 4.65, ['w', 'w', 'w']);
  rock('The split', 99, 124, 71.35, 19, .5, 64);
  // Keep the water between the lanes. Flare the outside edges after the boxes
  // so a board cutting across from the right can finish its turn on dry ground.
  for (const sign of [-1, 1]) {
    moss(sign < 0 ? 'Cargo tongue' : 'Fast tongue', [[124, 71.35, 7.7, sign * 4.05], [135, 70.35, 7.5, sign * 5.65], [145, 69.5, 10.1, sign * 5.5]], .38, .26);
    chevron(119, 71.35, sign * 3.6, 10 * sign);
  }
  boxes('Long way round', 135, 70.35, -5.25, ['ww', 'wL', 'w']);
  rock('The landing stage', 145, 169, 69.5, 22, 0, 64);
  fruit([26, 77.9, -2.7], [33, 77.25, -3], [40, 76.53, -3.3], [47, 75.6, -3.7], [54, 74.85, -3.7],
    [61, 74.45, -3.5], [69, 74.45, -.25], [76, 74.25, 1.3], [84, 73.6, 3.1], [91, 72.9, 4],
    [98, 72.2, 3.8], [104, 72.2, 3.1], [113, 72.2, 4], [119, 72.35, 4.6], [126, 72, 4.6], [132, 71.55, 5.2], [113, 72.2, -1.5], [120, 72.2, -4.3], [128, 71.8, -4.65],
    [140, 70.75, 5.1], [147, 70.35, 3.6], [152, 70.35, 1.6]);
  // Falling water under each bank, flowing back in the direction the player came from.
  falls('The lip of the comb', -21, -11, 66, 69.3, 145);
  falls('The lip of the comb', 11, 21, 66, 69.3, 145);

  scene(12, 'Two boats');
  cp(157, 69.5);
  pool('Boat pond', 145, 227, 68.22);
  // Both ends are flat. One leaf is always coming back. The fish guards the cargo lane.
  for (const sign of [-1, 1]) {
    wake(180, 68.22, 7.4, 0, 4.25 * sign);
    lily(sign < 0 ? 'Port' : 'Starboard', 180, 68.74, 4.25 * sign, 7.6, 7.1, { along: 5.45, period: 5, phase: sign * .25 });
    chevron(165, 69.5, 4 * sign);
  }
  fish('Silver fin · port bow', 189.3, 68.22, -4.3, 2.75, 2.8, .4, 22);
  rock('Twin landing', 191, 206, 69.6, 17);
  boxes('Port holds the freight', 197, 69.6, -4.25, ['w', 'ww', 'w']);
  lily('On the bias', 211.7, 68.74, 0, 8.1, 9.3, { across: 2, period: 4.7 });
  lily('Second wind', 220.45, 68.74, .9, 7.8, 9.2, { across: 1.5, period: 4.7, bounce: 27 });
  rock('Watching the current', 225.5, 247, 76.8, 13, 1, 67);
  falls('The inner spill', -20, -5.7, 68.22, 76.5, 228);
  falls('The outer spill', 7.7, 20, 68.22, 76.5, 228);
  for (const sign of [-1, 1])
    fruit([161, 70.35, 2.8 * sign], [171.1, 71.8, 4.25 * sign], [189.5, 71.45, 4.25 * sign]);
  fruit([204, 70.45], [207.8, 72], [215.9, 71.1, .5], [221.6, 72.45, .9], [223.35, 76.4, 1],
    [225.5, 79.5, 1], [228, 80.2, 1], [231, 77.65, 1]);

  scene(13, 'Figure eight');
  cp(236, 76.8, 1);
  pool('Figure eight', 227, 318, 75.42, 53);
  // The eddies counter-rotate. The two near sides of the circles come together in the middle.
  // A rider can transfer between moving leaves or stop on the waist to line up the second trip.
  for (const sign of [-1, 1]) {
    const s = sign < 0 ? 260 : 290;
    eddy(s, 75.42, 8.1, -sign);
    for (let i = 0; i < 4; i++) lily((sign < 0 ? 'Downstream ' : 'Upstream ') + (i + 1), s, 75.94, 0, 7.25, 7.25,
      { along: 7.6, across: 8.1, period: -sign * 9.6, phase: i / 4, spin: sign * 12 });
  }
  rock('Lower heart', 257.4, 262.6, 76.9, 5.2);
  rock('Upper heart', 287.4, 292.6, 76.9, 5.2);
  rock('The waist', 272.4, 277.6, 76.55, 10);
  level.groups.push({ id: 113, nm: 'Figure eight · switch and prize' });
  boxes('Open the upper heart', 260, 76.9, 0, ['!'], { grp: 113 });
  boxes('What the lower heart opens', 290, 76.9, 0, ['w', 'wL', 'ww'], { grp: 113, outline: true });
  boxes('Do not sail past', 275, 76.55, -3.45, ['ww', 'w']);
  rock('Last landing', 303, 326, 77, 14, 0, 74);
  fruit([243, 77.65], [249.1, 79], [254.7, 77, -5.7], [260, 77, -8.1], [265.4, 77, -5.7],
    [260, 78.2, -4.3], [270.4, 78.4], [275, 77.4], [279.7, 78.7], [284.7, 77, 5.7],
    [290, 77, 8.1], [295.4, 77, 5.7], [290, 78.2, 4.3], [301.3, 78.4], [306, 77.85]);

  scene(14, 'Underflow');
  cp(311, 77);
  pool('Underflow', 318, 394.5, 72.9);
  sluice('Last lock · slide out', 325.7, 77, 0, 10.2, 5, 4);
  moss('The sluice throws left', [[338.3, 76.8, 9], [347, 75.75, 10, -2.1, 1], [357, 74.15, 9, -4.1]], .52, .21);
  lily('Soft touch', 363, 73.42, -4.1, 8.5, 9.5, { across: 1.65, period: 4 });
  moss('Kick back right', [[369, 74.3, 9, -2.1], [375, 74.2, 9, .3, -.55], [381, 73.92, 8, 2.1]], .55, .23);
  lily('Break daylight', 386.5, 73.42, 3.2, 7.2, 7.6, { across: 1.55, period: 4.8, bounce: 29 });
  rock('Falling sky', 392.5, 411, 82.4, 13, 2.6, 72);
  falls('Falling sky', -18, -4, 72.9, 82, 394);
  falls('Falling sky', 9.2, 18, 72.9, 82, 394);
  fruit([319, 77.85], [327.6, 77.85], [333.2, 77.85], [337.4, 79.3], [341, 77.4, -.6], [347, 76.5, -2.5],
    [354, 75.5, -3.8], [359.6, 76.6, -3.7], [367.7, 75.9, -2.3], [373, 75.1], [379, 74.85, 2],
    [383.1, 76.4, 2.9], [387.8, 77.1, 3], [389.8, 81.1, 3], [392, 84.6, 3], [394, 86.2, 3], [397, 83.25, 3]);
  pool('The skylight', 394.5, HEAD - 16, 81.18, 47);
  pool('Skylight arc', HEAD - 16, HEAD + 24.5, 81.18, 28);
  boxes('The last gatehouse', 401, 82.4, 2.7, ['ww', 'w', 'ww']);
  lily('Through the skylight', 416.4, 81.7, 1.2, 7.8, 8.3, { across: 2, period: 4.6 });
  rock('Headwater crescent', 422, HEAD + 15, 82.4, 12, 0, 79);
  arch('Skylight', 423.5, 82.4, 14, 9);
  chevron(HEAD - 7, 82.4, 0, 0, true);
  chevron(HEAD + 6, 82.4, 0, 0, true);
  fruit([408, 83.25, 1.5], [413.1, 84.65, 1.1], [420.6, 84.1, .5], [425.2, 83.25], [432, 83.25],
    [438, 83.25], [444, 83.25], [450, 83.25], [456, 83.25]);
  scene(103, 'Banks · upper river');
  for (const [a, b, y, h, w] of [[15, 51, 65, 22, 13], [70, 110, 65, 19, 16], [126, 163, 65, 17, 14],
    [189, 222, 66, 32, 14], [235, 249, 73, 21, 13], [252, 297, 74, 35, 18], [307, 347, 70, 32, 12],
    [351, 380, 70, 24, 14], [392, 423, 71, 32, 14]]) {
    for (const sign of [1, -1]) post('Headwater gorge', a, b, y, 7, sign * (w + 3.5), a === 392 && sign > 0 ? 13 : h + 5 * sign);
  }
  for (const sign of [-1, 1]) {
    bank(14, 145, 66, 87, 19 * sign);
    bank(145, 227, 68.22, 91, 19 * sign);
    bank(227, 318, 75.42, 104, 23 * sign);
    bank(318, 391, 72.9, 98, 19 * sign);
    bank(391, sign > 0 ? 397 : 424, 81.18, 108, 20 * sign);
    const zone = [...point(415, 84), 24, 15, 16];
    falls('The high veil', sign < 0 ? -11 : 0, sign < 0 ? 0 : 11, 81, 142, 426,
      { by: 'runner', zone, to: { move: [sign * 12.5, 0, 0] }, seconds: 1.05, ease: 'slide', dust: 0, gone: true });
  }
  post('Behind the skylight', HEAD - 10, HEAD + 16, 78, 4, -12, 73);
}
