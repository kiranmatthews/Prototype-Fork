import { tackles } from './halyards.mjs';
import { ribs } from './ribs.mjs';
import { leg, Body, C, liftSpeed, weights, winchCycle, winchLead, winchMotion } from './dockyard.mjs';
import { holdFracture, mastFall, crownHoist } from './works.mjs';

export function hold() {
  const d = leg('hold');
  const { point, put, scene, body, block, cue, floor, wall, lip, arrow, moving, fruit, arc, load, checkpoint, enemy, bridge, shot } = d;
  // A view through the sliced-away near side. Keep the play line away from both edges of the floor.
  scene(6, 'The orlop');
  put('zone', 'Through the cutaway', point(224.5), { s: [441, 1, 17], dir: 'E', sideOn: true });
  for (const sign of [-1, 1]) {
    const hidden = { invisible: true, containment: true };
    put('wallpath', 'Hatch taper', point(0, 0, -14), {
      pts: [[7.2, sign * 5.52], [13.6, sign * 1.18], [436, sign * 1.18], [445, sign * 5.4]],
      w: .6, rise: 68, ...hidden,
    });
    wall('Width of the gun deck', 14, 435, -13, 66, .6, sign * 1.18, C.oak, hidden);
  }
  // Use the same angle for the entire cutaway. Look far enough down
  // to see the quarterdeck 12 m below the pennant before letting go.
  shot('Gun ports · through the cutaway', -.5, 450, { height: 1.3, above: 9.2, distance: 30.8,
    lead: .046, fov: 56, width: 32, radius: 14.4 });
  const deck = (nm, a, b, y, options = {}) => floor(nm, a, b, y, 5.4, 0,
    { color: C.pier, piers: false, ...options });

  // Carry the full hatch width under the taper. A runner taking the corner
  // tight needs support until the two sides have brought him onto the line.
  floor('Hatch throat', 7.2, 14, 9, 10.1, -.025, { color: C.pier, piers: false });
  deck('Powder walk', 14, 31.2, 9);
  checkpoint('Boarded', 14.8, 9);
  // Spin the last pair into the upright gangplank. The second one later has no crates to remind him.
  load('Spin to cut the stay', 29.75, 0, 9, ['ww', 'w']);
  bridge('Hinged gangplank', 31.2, 9, 12, 5.3);
  for (const s of [34, 38, 42]) fruit(s, 0, 9.94);
  deck('Cargo runners', 43.2, 62, 9);
  // The second exit from the bridge is above the patrol. Miss it and there is firm
  // ground on both sides of the sling to jump back up from, even with no boxes left.
  deck('Sail locker · upper line', 47.7, 54.75, 12.31, { color: C.sole, h: .59 });
  const sling = new Body('Sail locker · two ropes');
  for (const s of [48.12, 54.33]) {
    block(sling, s - .09, s + .09, -2.46, .18, 11.68, 22.5, C.iron);
    block(sling, s - .17, s + .17, -2.46, .34, 14.8, 15.6, C.brass);
    block(sling, s - .23, s + .23, 0, 5.65, 11.56, 11.98, C.brass);
  }
  body(sling);
  // A spin started on the way down must reach the last box before the white
  // lip. Keep the four in two columns so the landing and spin are one move.
  load('Canvas on the loft', 52.1, 0, 12.31, ['ww', 'ww']);
  for (const [s, y] of [[44.25,11.95], [45.8,13.4], [47.5,13.76], [49.2,13.26], [56.3,11.95]])
    fruit(s, 0, y);
  lip(54.75, 12.31, 5.4, 0, { drop: true });
  enemy('Stevedore · work the plank', 51.7, 0, 9, 2.25, 2.2);
  lip(62, 9, 5.4);
  tackles(d);
  deck('Loose stores', 79.98, 105, 10.4);
  load('High and dry', 88, 0, 10.4, ['wmw', 'w w']);

  // Read the first weight, then run on its upstroke. At 9 m/s the two intervals take
  // 137 and 102 ticks. The same part of the stroke meets the runner at each post.
  // Slower players have room for a fresh start on either length of clear deck.
  scene(7, 'The chain locker');
  checkpoint('At the winch', 99.5, 10.4);
  deck('Cable bed', 105, 154, 10.4, { color: C.cargo });
  // The winch posts stand on the block's centre line. Put that line
  // behind the runner and carry the weight out to the near edge of the deck.
  for (const [index, s] of weights.entries()) {
    const phase = winchLead + (winchCycle + (weights[1] - s) / 9) % winchCycle;
    put('crusher', 'Chain weight ' + (index + 1), point(s, -2, 10.4),
      { s: [3.25, 4, 9.4], cycle: winchCycle, phase, tex: 'solid', color: C.cue, supports: true });
    const teeth = new Body('Weight ' + (index + 1) + ' · foot');
    for (const e of [-1, 1]) {
      block(teeth, s + e * 1.9 - .16, s + e * 1.9 + .16, 0, 5.4, 10.35, 10.42, C.cue);
      block(teeth, s - 2.1, s + 2.1, e * 2.71, .18, 9.46, 10.42, C.iron);
    }
    body(teeth, { castShadow: false });
    arrow(s - 5.3, 0, 10.4, 0, 1.22, C.oak);
    fruit(s + 4.1, 0, 11.35);
  }
  // A chain pulls the hatch out. Both running off the lip and riding it down reach one fixed floor.
  lip(154, 10.4, 5.4, 0, { drop: true });
  // Leave the bell visible even if a checkpoint skip puts us on the
  // lower landing before this hatch opens. A runner is at 156 when it lets go.
  const trap = new Body('Floor tears out');
  const hinge = 160.8;
  block(trap, 154, hinge, 0, 5.4, 9.6, 10.4, C.loose);
  // Tip the near side down as the chain pulls the hatch away from the
  // camera. Clear the back of the landing before dipping below its top.
  const release = cue(149.8, {
    delay: .73, seconds: .5, ease: 'slide', gone: true, dust: 3,
    to: { turn: 38, pivot: point(hinge, -2.7, 10.4), axis: [1, 0, 0], move: [0, -7.5, -15] },
  }, 19);
  body(trap, { solid: true, cue: release });
  // Rattle the ironwork while the player is running on it. Shaking the solid
  // mesh itself changed the contact height with the rendering frame rate.
  const bolts = new Body('Hatch catches · shake loose');
  for (const s of [154.85, 156.55, 158.25, 159.95]) {
    block(bolts, s - .19, s + .19, 0, 5.72, 9.55, 10.43, C.iron);
    block(bolts, s - .11, s + .11, 2.9, .22, 9.75, 10.18, C.brass);
  }
  body(bolts, { cue: { ...release, dust: 0, shake: .66 } });
  deck('Bilge · catch', 154, 165.6, 7.5, { color: C.sole });
  scene(8, 'The ships inside the ship');
  checkpoint('Bilge · the four hulls', 162.9, 7.5);
  arrow(165, 0, 7.5, 0, 1.02, C.brass);
  for (const s of [166.2,168.4]) fruit(s, 0, 8.5);
  ribs(d);
  holdFracture(d);
  for (const [i, s] of [240.25, 249.35, 258.1].entries()) {
    const y = 5.3 + i * .36;
    moving('Keel splinter ' + (i + 1), s, s + 5.65, y, 5, 0, { shake: 2.01 - i * .06, speed: 34 });
    arc(s - 4.5, s + 2, i ? y - .36 : y, y);
  }
  lip(237, 5.3, 5.4);
  arc(262.55, 269.5, 6.02, 6.45);
  // A pile under the wire bounced a fast rider into the upright bridge.
  // Lay the cases end to end at the landing. Let the wet deck bleed the
  // last of the speed before the player steps off and spins the latch.
  deck('Chain release', 267.15, 281.6, 6.45, { color: C.cargo, groundSpeedLimit:8.65 });
  load('Below the crown', 277.64, 0, 6.45, ['www']);
  bridge('Recoil bridge', 281.6, 6.45, 12.8, 5.3, 0, { hold: 3.25 });
  for (const s of [284, 288, 292]) fruit(s, 0, 7.4);
  deck('Mast foot', 294.4, 311, 6.45);

  scene(9, 'The royal hoist');
  checkpoint('Hoist landing', 298.5, 6.45);
  crownHoist(d);
  lip(311, 6.45, 5.4);
  arc(309.55, 315.7, 6.45, 6.7);
  // Clean runs reach this point one stroke apart after the chain locker. A slower
  // hoist eats the entire lead from the hawser. Carry the 3.4 second beat through.
  moving('Royal hoist · full stroke', 313.12, 321.3, 12.98, 5.65, 0,
    { axis: 'y', amp: 6.6, ...winchMotion(liftSpeed, 3.6208) },
    [[315.42, 315.77], [316.15, 316.39], [319.99, 320.34]]);
  arc(320.15, 326.35, 19.58, 18.4);
  // The near end of the landing catches a long swing from overhead.
  // Leave a break between the lift and the deck for a clear jump.
  deck('Quarterdeck', 322.32, 358, 18.4);
  // From the rising hoist look back across the two yards. Catch the bell
  // rope, climb, then reverse direction up over the yards. The storm
  // pennant takes the runner right over the hoist onto the quarterdeck.
  deck('Lower yard', 306.1, 310.55, 21.2, { color: C.sole, h: .7 });
  deck('Upper yard', 297.8, 302, 23.2, { color: C.sole, h: .7 });
  deck('Bell platform', 286.5, 293.1, 21.1, { color: C.sole, h: .75 });
  put('ropeswing', 'Bell rope · climb', point(291.7, 0, 33.8),
    { yaw: 0, len: 10.64, amp: .24, speed: 1.77, phase: .76 });
  deck('Crow’s nest', 296.85, 308.11, 28.74, { color: C.lift, h: .66 });
  lip(308.11, 28.74, 5.4);
  put('crystal', 'The crown', point(302.24, 0, 28.74));
  put('ropeswing', 'Storm pennant · leap', point(314.08, 0, 35.3),
    { yaw: 0, len: 7.65, amp: .43, speed: 1.7, phase: 2.43 });
  for (const [s, y] of [[312.05, 23.28], [308.25, 22.14], [304, 25.1], [299.9, 24.14], [295.4, 25.85],
    [291.7, 26.1], [291.7, 28.04], [291.7, 29.98], [295.1, 31.35],
    [305.5, 29.67], [309.35, 32.02], [312.26, 34.13], [318.38, 29.8], [322.16, 25.5]]) fruit(s, 0, y);
  load('Cabin account', 331.9, 0, 18.4, ['ww', 'ww']);

  // The mainmast falls out of the painting and across the split in the deck.
  scene(10, 'The mainmast');
  checkpoint('The split', 340.35, 18.4);
  mastFall(d);
  for (const s of [359.5, 363.5, 367, 376, 381.5]) fruit(s, 0, 19.34);
  arc(368, 375, 18.4, 18.4);
  deck('Aftercastle', 384, 407, 18.4);
  enemy('Last stevedore · chase the boxes', 392.4, 0, 18.4, 2.1, 2.7);
  load('Shot locker', 397, 0, 18.4, ['ww', ' w']);
  lip(407, 18.4, 5.4, 0, { long: true });
  arc(405.6, 415.7, 18.4, 19, 0, 0, 3.32, 6);
  moving('Last dangling yard', 413.25, 421.3, 19.05, 5.3, 0,
    { axis: 'y', amp: 1.05, ...winchMotion(1.43, 4.79) });
  arc(419.8, 426.5, 19.45, 19.35);
  // At the bottom of the stroke the yard sits 1.35 m below the transom.
  // Carry the shelf 42 cm farther out so an early tap still lands at a run.
  deck('Through the transom', 424.13, 430.5, 19.35, { color: C.cargo });
  // Bring the feet down before the view turns out of the ship. A free
  // fall at the turn put the landing at the bottom of the screen.
  put('ramp', 'Down to the logbook', point(437, 0, 16), {
    w: 5.4, len: 13, rise: 3.35, yaw: 90, color: C.cargo, tex: 'solid',
  });
  floor('Turn aft', 443.5, 456.5, 16, 11.6, 0, { color: C.sole, base: -7 });
  wall('Transom · end stop', 456.5, 458.5, -7, 36, 12.8, 0);
  arrow(450.5, -.3, 16, -90, 1.6, C.brass);
  fruit(450, -3.65, 17);
}
