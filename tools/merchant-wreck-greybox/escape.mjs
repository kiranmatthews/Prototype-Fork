import { Body, C, BOX, group, leg, range, components, slim, n2, STERN, BOW, liftSpeed, winchMotion } from './dockyard.mjs';
import { slipway, countingHouse } from './harbour.mjs';
import { Course, Plan, Relief, smooth } from '../ripcord-river-greybox/kit.mjs';
import { derrick, lintel, stack, wayRail, launch, battery, crownDoor } from './works.mjs';

export function escape() {
  const d = leg('escape');
  const { scene, put, point, checkpoint, floor, arc, lip, fruit, load, enemy, arrow, moving, shot } = d;
  scene(11, 'Captain’s business');
  put('zone', 'Turn north at the transom', point(89, 0), { s: [60, 1, 212], dir: 'S' });
  floor('Chart room', 5.8, 36.2, 16, 14, 0, { color: C.pier, base: -8 });
  shot('The manifest or the ledger', -10, 53, { height: 2.35, distance: 16.7, above: 11.7, radius: 10 });
  checkpoint('Logbook', 12.4, 16);
  // The two dead ends are in sight at once. One buys time in the Ledger, the other buys a return trip.
  floor('Captain’s landing', 14.3, 31, 16, 7.6, 10.8, { color: C.sole });
  put('bonusplatform', 'The Captain’s Last Ledger', point(22, 10.6, 16), { to: point(25.8, 9.7, 16.12) });
  for (const u of [3.35, 5.5, 7.65]) fruit(22, u, 17);
  floor('Dispatch boat', 17.4, 30, 16.75, 6.6, -13.1, { color: C.cargo, base: -7 });
  const papers = group(101, 'Dispatches', 11);
  load('Stamp the manifest', 21.8, -13.15, 16.75, ['b'], { grp: papers });
  load('Parcel on the way back', 30.6, -4.2, 16, ['www', ' wl'], { grp: papers, outline: true });
  load('Stowaways', 26.25, -13, 16.75, ['ww', 'ww']);
  for (const [s, u, y] of [[18,-4,17], [19,-6,17], [20,-8.7,19.2], [21,-11,18]]) fruit(s, u, y);
  // A high shelf that holds still versus a faster, dropping starboard line.
  stack(d, 'Companionway', 28.8, 35, 0, 3.3, 16, 3.7);
  for (const sign of [-1, 1]) lip(36.2, 16, 5, sign * 4.4);
  arc(34.8, 41.2, 16, 17.2, -4.1, -4.75);
  floor('Gunwale · above', 39.35, 52.4, 17.2, 5.7, -4.8);
  load('Gunwale cache', 45.9, -5.3, 17.2, ['www', 'w w']);
  lip(52.4, 17.2, 5.7, -4.8);
  arc(51, 58, 17.2, 18.05, -4.6, -3.6);
  // Leave room to take off early after spinning through the five crates.
  // The old lip caught a short tap by the hands and cost a second before the guard.
  floor('Gunwale · home', 55.48, 66.7, 18.05, 5.55, -3.6);
  lip(66.7, 18.05, 5.55, -3.6);
  arc(65.2, 73, 18.05, 16.4, -3.6, -2);
  arc(34.85, 42.2, 16, 15.28, 4.5, 4.5);
  moving('Hammock rail', 39.64, 47.4, 15.28, 6, 4.5, { shake: 2.13, speed: 36 });
  arc(46.25, 53.1, 15.28, 15.41, 4.55, 2.76);
  moving('Hammock rail · in', 50.8, 57, 15.41, 5.65, 2.5, { shake: 1.96, speed: 36 });
  arc(55.5, 62.7, 15.41, 15.87, 2.8, 4.2);
  moving('Hammock rail · out', 60.3, 66.7, 15.87, 5.6, 4.52, { shake: 1.9, speed: 36 });
  arc(65.4, 71.4, 15.87, 16.4, 4.03, 2.37);
  // Leave room to land at a diagonal from the sinking third board. A grab here
  // used to eat the beat the player needs to see the guard on the rejoin.
  // Let the guard close the direct route to the TNT. The left lane cuts
  // behind the shield. Give a bad spin a landing on either side of the post,
  // then ask the player to turn right for the boxes before the powder.
  floor('Capstan court', 69.32, 98, 16.4, 14.6, .6);
  enemy('Deck guard · face or flank', 79.8, 1.32, 16.4, .88, 3.2, 'guard');
  load('Keep out of the powder', 86.95, -5.2, 16.4, ['nnn'], { along: true });
  load('Mess tins · second powder lot', 91.6, 4.55, 16.4, ['wtw']);
  load('Mess tins · stacked', 91.6 + BOX, 4.55, 16.4, ['ww', 'ww']);
  lintel(d, 94, 16.4, 16.2, 10, 'Open sky');

  scene(12, 'Running rigging');
  floor('Last capstan', 98, 114, 16.4, 10);
  checkpoint('High water', 104, 16.4);
  lip(114, 16.4, 8.7);
  arc(112.45, 119.3, 16.4, 16.65, -1.34, -1.6);
  derrick(d, 'The last balance', 121, 16.4, 14);
  // Match the hoist. Arriving one beat earlier earns the earlier ride.
  moving('Yard lift', 116.42, 125.4, 19.34, 6.3, -1.6, { axis: 'y', amp: 2.91, ...winchMotion(liftSpeed, 5.3408) });
  arc(124, 130.88, 22.25, 22, -1.4, -.6);
  floor('Ratline', 128.55, 146, 22, 10);
  load('Port rations', 136, -2.57, 22, ['wmw', ' w']);
  lip(146, 22, 6.6, -.85);
  // At height the loose cargo is replaced with a live cross sling between two loose loads.
  // Its whole stroke fits a jump made along the seam. The rail takes a quicker line outside it.
  arc(144.6, 151.5, 22, 21.5, -.8, -2);
  moving('The loose end', 149.65, 156.25, 21.5, 5.7, -2.2, { shake: 1.96, speed: 36 });
  arc(154.9, 162.2, 21.5, 21.65, -1.22, .68);
  moving('Lead the sling', 159.32, 166, 21.65, 6, .68, { axis: 'x', amp: 1.68, ...winchMotion(1.54, 3.87) });
  arc(164.25, 171.23, 21.65, 21.2, .6, -.4);
  moving('The frayed end', 169.35, 175.62, 21.2, 5.28, -1.33, { shake: 1.94, speed: 36 });
  arc(174.2, 181.9, 21.2, 21, -.6, 0);
  d.pad('Fill the sail', 135.5, 22, 2.65, 20.45, 1.1, 2.74);
  // On the second cable the middle is long and straight. Clear the two
  // green boxes on the collar and catch the same cable before it turns in.
  wayRail(d, 'Windward stay', [[137, 2.44, 22.57], [142, 3.54, 22.86], [148, 5.65, 23.41],
    [156.4, 7.84, 24.62], [175.2, 7.84, 24.62], [183, 4.81, 22.66], [189.3, 2.19, 21.38]]);
  floor('Windward stay · collar', 164.78, 166.42, 24.44, 2.88, 7.84,
    { h: .47, piers: false, color: C.iron, edgeGrinding: false });
  const band = new Body('Windward stay · fouled');
  for (const s of [164.81, 166.39])
    d.block(band, s - .065, s + .065, 7.84, 2.96, 24.02, 24.45, C.cue);
  d.body(band, { castShadow: false });
  load('Fouled cable', 165.6, 7.84, 24.44, ['nn']);
  arc(160.6, 170.6, 24.62, 24.62, 7.84, 7.84, 2.17, 5);
  floor('Poop deck', 179.02, 206, 21, 14);
  // The rider comes off the cross sling with lateral drift. Centre the
  // two high boxes on that arrival, clear of the cable's right-hand exit.
  load('Keep the launch clear', 187, -3.5, 21, ['www', 'w w']);

  scene(13, 'Abandon ship');
  checkpoint('Abandon ship', 195.5, 21);
  shot('Brace for the spar', 166, 299, { height: 3.12, distance: 14.35, above: 6.6, radius: 24, fov: 60 });
  d.pad('Cut the cradle', 202, 21, 13.95, 21.5);
  launch(d);
  runout();
}

// The slipway bends round the headland. Its lane, surfaces, rail, fruit and scenery
// all use the same survey. Only this one stretch changes heading continuously.
function runout() {
  const plan = new Plan({ x: STERN, z: -BOW })
    .go(318).go(80, -34).go(45).go(80, 34).go(204);
  const grade = new Relief(21).start(206).to(324).to(397, -7, null, true).to(407)
    .to(420, 1.7).drop(3.8).to(443).to(523, -6.7, null, true).to(563).drop(1.3).to(720);
  const c = new Course(plan, grade);
  const bank = (s, u) => grade.at(s) + Math.sin(Math.PI * (s - 324) / 73) ** 2 * u * .165;
  const reverse = (s, u) => grade.at(s) - Math.sin(Math.PI * (s - 443) / 80) ** 2 * u * .15;
  const width = (a, b, from, to) => s => {
    const half = (from + (to - from) * smooth((s - a) / (b - a))) / 2;
    return [-half, half];
  };
  const wood = { color: C.pier, sideColor: C.oak, depth: 2, caps: false };
  const way = (a, b, u, dy = () => 0) => c.fruit(range(a, b, 7.2).map(s => c.p(s, u(s), .95 + dy(s))));
  const sill = (s, w, y) => {
    // Start the charge as the sixth crate breaks. Tighten the spacing
    // up the ramp. A rider who coasted into the stack can release
    // as soon as the last thin bar reaches the board.
    for (const back of [.4, 3.76, 9.2, 15.61]) {
      const p = s - back;
      c.paint('Jump the wash', [[p, -w/2], [p, w/2]], back < 1 ? .68 : .28, C.cue, { y });
    }
  };
  const stump = (name, s, u, w, h, deep, y = grade.at(s)) => {
    const b = new Body(name);
    b.box(c.p(s, u, 0, y + h/2 - 1), [w, h + 2, deep], c.yaw(s), C.hull);
    c.put(b.emit({ solid: true, edges: true }));
    const ties = new Body(name + ' · lashings');
    for (const k of [h - .42, h - 1.1]) ties.box(c.p(s, u, 0, y + k), [w + .06, .3, deep + .06], c.yaw(s), C.brass);
    c.put(ties.emit());
  };
  c.group = 13;
  // The missing 45 metres are a spar brought down from the ship itself.
  c.ground('Launch ways', 206, 251, { ...wood, edge: width(232, 251, 14, 9) });
  stump('Windlass', 230, -2.96, 8.08, 4, 5.6);
  way(210, 245, s => 3.9 * Math.sin((s - 206) / 41 * Math.PI));
  way(251, 296, () => 0);
  c.ground('Foot of the spar', 296, 324, { ...wood, edge: width(296, 310, 9, 18) });
  stump('Broken bowsprit', 319, 4.3, 9.4, 4.2, 6.8);
  way(301, 322, s => -4.6 * smooth((s - 295) / 24));
  c.ground('Heave to port', 324, 397, { ...wood, w: 18, y: bank, cols: 4, extra: { sweptLanding: true } });
  // On the inside of a bend the chase camera looks over the load. Keep the
  // broken foot low. It can also be cleared with a well-timed ollie.
  stump('Capstan half', 365, -4.76, 8.45, 2.06, 4.5, bank(365, -4.76));
  way(330, 393, s => -3.9 + 8 * smooth((s - 327) / 35) - 4 * smooth((s - 370) / 23));
  c.ground('Run in', 397, 407, { ...wood, w: 18 });
  // Take six down the high side with the board or stay on the cable above them.
  for (let i = 0; i < 6; i++) c.crate(397.79 + i*BOX, 3.48, { yaw: c.yaw(400), nm: 'Kicker · six in a row' });
  c.ground('Kicker', 407, 420, { ...wood, w: 18, color: '#f5994e', caps: true, front: false, extra: { sweptLanding: true } });
  sill(420, 18, s => grade.at(s));
  c.fruit(range(416, 440, 4).map(s => c.p(s, .6, 0, 16 + 3.3*Math.sin(Math.PI*(s-416)/24) - .054*(s-416))));
  c.ground('Away from the reef', 433, 443, { ...wood, w: 18, caps: true });
  c.ground('Starboard reach', 443, 523, { ...wood, w: 18, y: reverse, cols: 4, extra: { sweptLanding: true } });
  way(446, 522, s => 3.5 - 7.7 * smooth((s - 450) / 35) + 4 * smooth((s - 492) / 30));
  stump('Off the rocks', 489, 4.65, 8.7, 2.15, 4.65, reverse(489, 4.65));
  // High bypass. A rider who sees the rail at the outside of the first bend can keep it over the leap.
  const cable = s => {
    const u = 5.23 + 2.05 * smooth((s - 372) / 30) - 11.58 * smooth((s - 425) / 47);
    const deck = s < 397 ? bank(s, u) : s > 443 ? reverse(s, u) : 14 - 2.1 * smooth((s - 417) / 26);
    return c.p(s, u, 0, deck + .63 + 6.8 * Math.sin(Math.PI * (s - 372) / 100) ** 2);
  };
  c.rail('Tow line', range(372, 472, 5).map(cable), { wobble: .26, color: C.rail });
  c.fruit(range(373,467,8.6).map(s => { const [x,y,z]=cable(s); return [x,y+1,z]; }));
  battery(c);
  slipway(c, bank, reverse, cable);
  const [x, z] = plan.world(523);
  const end = leg('escape', [n2(x), n2(z + 523)]);
  const { scene, put, point, checkpoint, floor, arc, lip, fruit, load, enemy, moving, arrow } = end;
  end.join(13);
  floor('Surf walk', 523, 563, 5.2, 17.6, 0, { base: -7 });
  load('Fast cargo · follow the inside line', 535.15, -3.4, 5.2, ['wwww'], { along: true });
  stack(end, 'Wreckage on the right', 531, 538, 4.55, 8.45, 5.2, 3.58);
  arrow(525, -1.6, 5.2, -23, 1.7);
  lip(563, 5.2, 17.6, 0, { board: true });
  arc(559.6, 577.2, 5.2, 3.9, -.8, 0, 2.27, 5);
  floor('Sea stairs', 572.65, 588, 3.9, 16.8);
  floor('Last sand', 588, 615, 3.9, 14, 0, { color: C.sole, groundSpeedLimit: 8.8 });
  lintel(end, 604, 3.9, 14.2, 9, 'Landfall');
  scene(14, 'The counting house');
  checkpoint('Last consignment', 610, 3.9);
  floor('Last crane', 615, 628.55, 3.9, 11.6);
  load('Banked before the jump', 618.25, -3.62, 3.9, ['ww', 'ww']);
  // A last short echo of the lighter, then one long reach for the bank.
  lip(628.55, 3.9, 9);
  arc(627.15, 633.6, 3.9, 4.47, 1.25, 2.25);
  moving('Last load · give way', 631.58, 638.5, 4.47, 6.1, 2.12, { shake: 2.12, speed: 34 });
  arc(637.3, 644.4, 4.47, 4.8, 1.3, -1);
  // Turning diagonally in three short taps costs nearly half a metre of
  // forward travel. Bring this face 72 cm closer. Keep the final lip fixed.
  floor('Last lighter', 640.9, 652.9, 4.8, 7.3, -1.82, { color: C.cargo, base: -8 });
  lip(652.9, 4.8, 7.3, -1.82, { long: true });
  arc(651.6, 662.5, 4.8, 5.2, -1.25, -.45, 3.42, 6);
  // This guard can cover a wider strip, faster. Give him the right side
  // between the jump and the payout. Keep room to recover on the outside.
  floor('Treasury', 659.65, 683, 5.2, 16.4, .8, { base: -8 });
  enemy('Treasury guard', 667.9, 2.16, 5.2, 1.1, 4.5, 'guard');
  // One line across the deck. Spin right through the five, then left to
  // the switch. A runner going straight can clip it without taking the detour.
  load('King’s share', 675, 3.9, 5.2, ['www', 'ww']);
  load('Settle the powder account', 675, -3.8, 5.2, ['g']);
  floor('Vault threshold', 683, 710, 5.2, 11.8, 0, { base: -8 });
  crownDoor(end);
  countingHouse(end);
  end.join(14);
  for (const s of [683, 686, 689, 692]) fruit(s, 0, 6.12);
  put('gate', 'The Crown', point(697, 0, 4.72));
  // The two straight legs use travel zones. Continue straight out of that last zone before starting the bend.
  for (const s of range(0, 720, 6)) put('camnode', 'Slipway axis', c.p(s, 0, 0, s < 195 ? 16 : grade.at(s)), { radius: 0, grp: 13 });
  components.push(...c.out.map(slim));
}
