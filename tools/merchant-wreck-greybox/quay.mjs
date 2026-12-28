import { breach, soundingLine } from './halyards.mjs';
import { sweep, port, portPoint } from './chart.mjs';
import { passage } from './grotto.mjs';
import { Body, C, leg, BOX, components, range } from './dockyard.mjs';
import { derrick, wreckingShot, stack, lintel, wayRail } from './works.mjs';

export function quay() {
  const d = leg('quay');
  const { point, scene, put, body, block, cue, floor, wall, lip, arrow, moving, fruit, arc, load, checkpoint, enemy, pad, shot } = d;

  // Stall, lighter, customs scales. Only ask for a change of bank on the second jump.
  scene(1, 'Customs quay');
  floor('Weigh house', -8, 21, 0, 11, 0, { base: -8 });
  for (const e of [-1, 1]) wall('Weigh house side', -14, 10, -5, 15, 2, e * 6.5);
  // When the player jumps to the lighter the camera is still inside this
  // gate. Clear its path with the bottom of the diamond and the open shutter.
  const clear = 10.6;
  lintel(d, 10, 0, 11, clear, 'Daylight');
  const shutter = new Body('Tide door · lift');
  for (let i = 0; i < 7; i++) block(shutter, 9.3, 10, 0, 11, .1 + 1.24 * i, 1.32 + 1.24 * i, i % 2 ? C.plank : C.oak);
  block(shutter, 9.22, 10.05, 0, 11, 0, .35, C.lift);
  body(shutter, { solid: true, edges: true, cue: cue(.38, { to: { move: [0, clear, 0] }, seconds: .82, ease: 'slide', dust: 0 }) });
  // Take the watch deliberately to the right of the desk. Straight ahead stays untimed.
  put('clock', 'Harbour watch', point(5, 3.1, 0));
  load('First spin · packing desk', 6, -1.15, 0, ['www', ' w']);
  stack(d, 'Bonded stores', 13, 16.2, 3.7, 3.6, 0, 3.6);
  fruit(12.5, -.45, .9);
  lip(21, 0, 8.3, -1.28);
  arc(19.5, 25.3, 0, .32, -1.2, -1.7);
  floor('First lighter', 23.4, 36.4, .32, 6.8, -1.7, { color: C.cargo, base: -7 });
  load('Turn out of the lighter', 29, -3.2, .32, ['ww', 'w']);
  lip(36.4, .32, 5.5, -1.15);
  arc(35, 41.3, .32, 1, -.7, .85);
  // Let a short release clear both market kerbs without a pull-up.
  floor('Fish market', 38.98, 63, 1, 9, 1.55);
  enemy('Stevedore · open crossing', 48, 1.6, 1, 2.85, 2.45);
  load('Bait for the flying stevedore', 53, 2.4, 1, ['www', '  w']);
  stack(d, 'Blocked cartway', 54.8, 60.8, 4.7, 2.65, 1, 3.65);
  lip(63, 1, 6.4, .48);
  arc(61.6, 68.55, 1, .55, .6, -.5);
  floor('Chain pier', 66.08, 86.5, .55, 9, -1);
  load('Dock manifest · left of the chain', 74, -3.1, .55, ['ww', 'ww']);
  derrick(d, 'Broken pin', 79, .55, 15);
  // The lift cable lets go. This whole load is now the way off the quay.
  const cargo = new Body('First dropped load · dry crossing');
  block(cargo, 86.5, 98.5, 0, 5.8, -3.25, .55, C.lift);
  body(cargo, { solid: true, edges: true,
    cue: cue(68, { from: { move: [0, 10, 0] }, delay: .36, shake: .32, seconds: .76, dust: 4 }) });
  const bridle = new Body('First dropped load · strops');
  for (const e of [-1, 1]) {
    block(bridle, 86.48, 98.52, e * 2.2, .39, 6.7, 10.58, C.oak);
    block(bridle, 92.3, 92.7, e * 2.2, .4, 10.58, 15, C.iron, 0, { roll: e * 28 });
  }
  // Straps disappear into the water beside it, leaving a clear top.
  body(bridle, { cue: cue(68, { to: { move: [6, -22, 1], turn: -64, axis: [0, 0, 1],
    pivot: point(92.5, 0, 10.55) }, delay: .36, seconds: 1.2, gone: true, dust: 0 }) });
  arrow(82, 0, .55);
  for (const s of [88, 92.5, 97]) fruit(s, 0, 1.5);

  // Counterweights. The first sling moves across the route, the next one climbs.
  scene(2, 'The two balances');
  floor('Auction platform', 98.5, 119, .55, 11.4);
  checkpoint('First balance', 104, .55);
  load('Auction lot · spin on the way in', 110, 3.1, .55, ['www', ' w']);
  lip(119, .55, 6.7, -1.5);
  arc(117.55, 124.2, .55, .9, -1.6, -1.6);
  derrick(d, 'Crosshead', 125.35, 1, 14);
  // At either extreme the load still covers the fruit trail and 1.15 m either side of it.
  moving('Cross sling', 122.1, 128.6, .9, 6.8, -1.6, { axis: 'x', amp: 2.25, speed: 1.18, phase: .32 });
  arc(127.3, 133.65, .9, 1.32, -1.1, .2);
  floor('The weighbeam', 131.65, 153.5, 1.32, 10, .45);
  // Steer outside the load for the cases or hop up on its cap. Leave
  // a full run to the left-hand rope after the load clears the camera.
  stack(d, 'Stone weight', 137.85, 142.35, -2.8, 3.5, 1.32, 1.65);
  put('platform', 'Weighbeam · cap', point(140.1,-2.8,3.08), {
    s: [3.54,.22,4.58], color: C.plank, tex: 'solid',
  });
  load('Weigh twice · under cover', 142, 2.36, 1.32, ['wmw', ' w']);
  lip(153.5, 1.32, 6.7, 1.55);
  arc(152, 158.5, 1.32, 1.62, 1.6, 1.7);
  derrick(d, 'Bucket lift', 160, 1.52, 15);
  // Keep a single continuous boarding window as the load rounds bottom.
  moving('Up sling', 155.37, 164.1, 3.9, 6.8, 1.7, { axis: 'y', amp: 2.4, speed: 1.43, phase: 2.2 });
  const returnStroke = { axis: 'y', amp: 2.4, speed: 1.43, phase: 2.2 + Math.PI };
  moving('Down weight', 157.3, 163.1, 3.9, 3.3, -5.5, returnStroke);
  soundingLine(d, returnStroke);
  arc(162.8, 169.6, 6.2, 6.05, 1.7, .8);
  floor('High walk', 167.25, 188.6, 6.05, 10.2);
  enemy('Stevedore · guard the short line', 176, -.7, 6.05, 2.9, 2.8);
  load('Hand carry', 181.2, -2.7, 6.05, ['www']);
  // The first life is on an outrigger. Jump back onto the same floor or carry the angle forward.
  floor('Customs skiff', 176.1, 185, 6.65, 6.2, 10.58, { color: C.cargo, base: -7 });
  load('Undeclared · starboard', 180.5, 11.12, 6.65, ['ww', ' l']);
  fruit(178.2, 4.35, 7.2);
  fruit(179.3, 6.55, 8.85);
  lip(188.6, 6.05, 8.8);
  arc(187, 194.7, 6.05, 5.1, -.45, -.65);
  floor('Open hatch', 192.25, 218, 5.1, 12.4);
  // A green box with room on either side comes before any squeeze.
  load('Keep clear · end of the hatch', 201, 3.7, 5.1, ['nnn']);
  load('Dry papers', 202.8, -3, 5.1, ['www', ' w']);
  lintel(d, 207, 5.1, 13, 12.5, 'Into the bonded stores');

  // A loose pair in a straight line, then three reversing the line. The rail is a bypass.
  scene(3, 'Break bulk');
  checkpoint('Packing floor', 212, 5.1);
  floor('Packing floor', 218, 229, 5.1, 8);
  lip(229, 5.1, 6.7);
  arc(227.5, 234, 5.1, 5.1);
  moving('Red boards · one', 232, 238.6, 5.1, 6.5, 0, { shake: 2.32, speed: 28 });
  moving('Red boards · two', 241.4, 247, 5.1, 6, 0, { shake: 2.18, speed: 32 });
  arc(237, 243.4, 5.1, 5.1);
  arc(245.6, 252.9, 5.1, 5.55);
  // Turning for the cable trades forward travel for sideways travel as the
  // floor rises. Give that jump room and keep the grindable right edge out
  // of reach until the board meets the cable.
  floor('Tally island', 249.21, 273, 5.55, 15.2, -.4);
  // The first red lid sticks out in front. A stomp clears both ranks behind it. A clear lane between the load and the post leads to the loose boards.
  load('Powder scales · lid', 262, -5.46, 5.55, ['t']);
  load('Powder scales · shoulders', 262 + BOX, -5.46, 5.55, ['www', ' w']);
  load('Powder scales · back', 262 + 2*BOX, -5.46, 5.55, ['www']);
  for (const [s, u, h] of [[255,-3.94,.94],[259.55,-5.46,2.57],[262,-5.46,2.3],
    [265,-4.4,3.87],[268,-3.02,1.56]]) fruit(s,u,5.55+h);
  // The cable owns the right side. Keep the left shoulder clear for a short keyboard tap.
  stack(d, 'Tie down', 261.5, 266.5, 1.18, 2.49, 5.55, 3.15);
  arrow(256.6, -1.26, 5.55, -11, 1.12);
  arrow(264.22, -1.95, 5.55, 0, 1);
  lip(273, 5.55, 7.1, -1.6);
  arc(271.4, 278.5, 5.55, 5.98, -1.25, -2.1);
  moving('Loose zig · port', 276.1, 282.6, 5.98, 5.2, -2.1, { shake: 2.1, speed: 34 });
  arc(281, 288.4, 5.98, 6.42, -1.1, .9);
  moving('Loose zag · cross', 285.6, 292.6, 6.42, 5.15, 1.7, { shake: 2, speed: 34 });
  arc(291.4, 298.5, 6.42, 6.65, 1.2, -.72);
  moving('Loose zig · back', 295.75, 301.8, 6.65, 5.35, -1.15, { shake: 1.94, speed: 34 });
  arc(300.6, 307.9, 6.65, 6.6, -.88, 0);
  // The first anchor sits over the arrows. Even a late, wide turn can
  // connect with the cable just after the board comes out.
  pad('Haul taut', 256.4, 5.55, 3.32, 17.2, 1.1, 3.3);
  wayRail(d, 'Standing hawser', [[256.2, 3.3, 6.12], [264, 3.69, 6.3], [273, 4.42, 6.55], [289, 6.45, 7.45],
    [305, 3.37, 7.25], [313, 1.36, 7.06]]);
  floor('Pilot house', 305.15, 323, 6.6, 12.4);
  load('To the left of the bell', 314, -3.45, 6.6, ['www', 'ww']);
  lintel(d, 319, 6.6, 12.5, 11.25, 'Harbour bell');

  sweep(port, components);
  // The released rope hangs between the camera and a runner on the web.
  // Track a little to starboard without turning or changing the lens.
  // Feather off across the up sling as well as along the high walk.
  const web = portPoint(167.5, -9, 6);
  put('camnode', 'Weigh net · see past the sounding line', web, {
    grp: 2, s: [24, 38, 25], yaw: -port.at(167.5).h, radius: 8.5,
    cameraView: true, cameraPresentationOnly: true, cameraTarget: web,
    cameraPosition: portPoint(157.5, -9, 6 + 10 * Math.tan(20.8 * Math.PI / 180)),
    cameraKeepDistance: true, cameraFollowDistance: 14.78,
    cameraFollowTargetHeight: 2.1, cameraFollowLead: .105,
  });
  for (const s of range(-10,323,3)) put('camnode', 'Port · through the market', portPoint(s, 0,
    s < 105 ? .55 : s < 150 ? 1.32 : s < 200 ? 6.05 : s < 247 ? 5.1 : 6.4),
    { radius: 0, grp: s<104?1:s<212?2:3 });
  passage();

  // The green launch is clear of freight. Stagger two tall blocks at a time, then a single open cut.
  scene(4, 'The gun run');
  floor('Lantern spit', 308, 332, 6.6, 14.5, 0, { base: -7 });
  for (const s of [311,315,319]) fruit(s,0,7.55);
  checkpoint('Bar entrance', 324, 6.6);
  pad('Haul out', 329, 6.6, 12.35, 20);
  floor('Inner mole', 332, 401, 6.6, 15.4, 0, { base: -6 });
  // Leave the turn clear over the top of the first load. Its trailing corner
  // used to come between the camera and the board just as the gun fired.
  stack(d, 'First mooring', 350.5, 354, 3.6, 8.2, 6.6, 2.9);
  stack(d, 'Second mooring', 377.5, 382, -3.91, 7.58, 6.6, 3.4);
  arrow(339, .15, 6.6, -22, 1.8);
  arrow(361, -2.9, 6.6, 24, 1.8);
  for (const [s, u] of [[344, -2.1], [352, -3.25], [359, -3.2], [374, 2.1], [382, 3.6], [392, 2.2]]) fruit(s, u, 7.55);
  lip(401, 6.6, 15.4, 0, { board: true });
  // Split before the first shot. Chasing the next fruit sideways in midair
  // starts a spin. A rider can set up either line while still on the ground.
  arc(398, 414.4, 6.6, 5.4, .4, -2.7, 1.97);
  arc(398, 414.4, 6.6, 5.4, 3.75, 4.35, 1.97);
  floor('First barrage', 408.4, 462, 5.4, 15.4, 0, { base: -6 });
  wreckingShot(d, 'Chain shot · split the mole', 349, 404.7, 6.6, -1, 7.4);
  // Two clean ways round the broken mast. The port lane takes the boxes but asks for a longer change back.
  stack(d, 'Fallen mast shoe', 438, 446.5, 0, 4.54, 5.4, 3.74);
  // Centre the row on the port line. Each hit slows the board. Leave three
  // ticks between hits even when the rider leans into the middle case.
  load('Mole · take port', 432, -4.95, 5.4, ['www'], { along: true });
  for (const side of [-1, 1]) {
    arrow(419, side * 2.4, 5.4, side * 23, 1.6);
    for (const s of [426, 439]) fruit(s, side * 4.94, 6.35);
  }
  lip(462, 5.4, 15.4, 0, { board: true });
  arc(458, 475, 5.4, 3.9, -3.9, .65, 2);
  arc(458, 475, 5.4, 3.9, 4.05, 3.4, 2);
  wreckingShot(d, 'Second gun · scissor away', 410, 466.4, 5.4, 1, 8.8);
  floor('Groyne', 470.8, 516, 3.9, 16, 0, { base: -6 });
  stack(d, 'Last mooring', 492, 498, -3.6, 8.8, 3.9, 3.55);
  arrow(479, 1, 3.9, 20, 1.55);
  for (const [s, u] of [[484, 3], [495, 4.5], [506, 3.3], [514, 1.25]]) fruit(s, u, 4.85);

  // The sand arrests the board before the ratlines. Walk the same width straight up the net.
  scene(5, 'Boarding the Crown');
  const brake = { color: C.sole, groundSpeedLimit: 8.6 };
  floor('Ballast · brake', 516, 521, 3.9, 15, 0, { ...brake, base: -7 });
  put('ramp', 'Haul up to the rail', point(527.5, 0, 3.9),
    { w: 15, len: 13, rise: 2.45, tex: 'solid', color: C.sole });
  floor('Net foot', 534, 540, 6.35, 15, 0, { ...brake, base: -7 });
  // The brake deck is wider than the ratlines. Carry a wide cannon landing
  // onto the outer ropes, including the rider who holds straight up the ramp.
  for (const e of [-1, 1]) {
    const pts = [[e * 8.42, 0], [e * 6.58, -13, 0, 2.45], [e * 6.58, -17.5, 0, 2.45]];
    put('wallpath', 'Boarding ramp · timber cheek', point(521, 0, -7),
      { pts, w: .72, rise: 11.49, containment: true, tex: 'solid', color: C.oak });
    put('wallpath', 'Boarding ramp · brass cap', point(521, 0, 4.29),
      { pts, w: .76, rise: .22, solid: false, tex: 'solid', color: C.brass });
  }
  breach(d);
  load('Beside the port', 546.44, -3.75, 12.5, ['www', ' w']);
  // The gunport shutter lifts as the rider reaches the foot of the net.
  const hide = new Body('Gun port · boarding cut');
  for (let i=0;i<5;i++) block(hide, 546, 546.5, 0, 14.5, 12.5+i*1.63,14.1+i*1.63,i%2 ? C.oak : C.hull);
  for (const e of [-1,1]) block(hide,545.8,546,e*6.31,.46,12.5,20.94,C.brass);
  body(hide,{cue:cue(535,{delay:.71,shake:.62,seconds:1.46,gone:true,dust:2,
    to:{move:[0,11.7,0],turn:-3,axis:[0,0,1]},ease:'slide'})});
  // Slope most of the way down. A high step here puts the landing and the
  // player's feet behind the foreground as the camera turns to the right.
  put('ramp', 'Down the companionway', point(551.25, 0, 10.05),
    { w: 13, len: 6, rise: 2.45, yaw: 180, tex: 'solid', color: C.cargo, feetOnly: true });
  floor('Port sill', 554.25, 554.95, 10.05, 13, 0, { color: C.cargo, feetOnly: true, piers: false });
  const bulkhead = new Body('Hatch coaming');
  block(bulkhead, 548, 554.85, 0, 12.45, -7, 9, C.hull);
  // Extend the port cheeks down the ramp. A rider arriving on the outermost ratline
  // must be able to turn towards the hold without stepping into the sea beside it.
  for (const side of [-1, 1]) {
    const u = 6.84 * side;
    // Keep the brass curb below the side camera’s sightline to the landing.
    wall('Hatch cheek', 546.6, 554.98, -6, 19.68, .68, u, C.hull, { invisible: true, containment: true });
    block(bulkhead, 546.6, 548.25, u, .7, 12.05, 12.7, C.brass);
    bulkhead.box(point(551.25, u, 11.16), [.7, .6, 6.57], 0, C.brass,
      { tilt: -Math.atan2(2.45, 6) * 180 / Math.PI });
    block(bulkhead, 554.25, 554.96, u, .7, 9.65, 10.25, C.brass);
  }
  body(bulkhead);
  lip(554.95, 10.05, 12, 0, { drop: true });
  floor('Forward hatch', 554.95, 565, 9, 13.9, .25, { color: C.pier, base: -7, feetOnly: true });
  wall('Bow · backstop', 565, 567, -6, 26, 15, .9);
  arrow(559.8, 1, 9, 90, 1.5, C.brass);
  for (const u of [2.6, 5.35]) fruit(560, u, 9.98);
  for (const s of range(310,560,5)) put('camnode', 'Lagoon · the breach', point(s, 0, s<408?6.6:s<470?5.4:s<528?3.9:9),{radius:0});
  put('zone', 'Bow · look into the hatch', [-12, 0, -558], { s: [32, 60, 22], dir: 'S' });
  put('zone', 'Boarding sill · hold until the drop', [0, 0, -545], { s: [54, 60, 24], dir: 'S' });
}
