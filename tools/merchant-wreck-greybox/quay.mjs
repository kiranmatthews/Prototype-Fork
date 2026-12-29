import { breach, soundingLine } from './halyards.mjs';
import { sweep, port, portPoint } from './chart.mjs';
import { passage } from './grotto.mjs';
import { Body, C, leg, BOX, components, range } from './dockyard.mjs';
import { reefBreak, wayRail } from './works.mjs';
import { shelf, spar, spur, chalk, sand } from './shoal.mjs';

export function quay() {
  const d = leg('quay');
  const { point, scene, put, body, block, cue, floor, wall, lip, arrow, moving, fruit, arc, load, checkpoint, enemy, pad, shot } = d;

  // The line starts on the beach. The sea gets closer on each jump.
  // A short release, a higher crossing round the turn, then two beats
  // over the blowhole. No mount gate or speed strip on the strand.
  scene(1, 'Castaway beach');
  shelf(d,'High tide',-12,21,0,13.6);
  put('clock', 'Washed ashore', point(5, 3.1, 0));
  load('First spin · flotsam',6,-1.15,0,['www',' w']);
  spar(d, 'First sign of the wreck', [12,5.76,-.34],[17,9.14,3.6],.8);
  fruit(12.5,-.45,.9);
  lip(21,0,8.3,-1.28);
  arc(20.22,25.53,0,.25,-1.2,-1.7,1.99,4);
  shelf(d,'Shell rock',25.12,37.4,.25,7.44,-1.7,chalk);
  load('Turn off the rock',30.6,-3.2,.25,['ww','w']);
  lip(37.4,.25,5.55,-1.1);
  arc(36.67,41.92,.25,.9,-.64,.85,1.94,4);
  shelf(d,'Palm spit',41.28,62.6,.9,10.45,1.34);
  enemy('Tide hunter',48,1.4,.9,2.38,2.45);
  load('Cast up in the palms',53,2.4,.9,['www','  w']);
  spur(d,'Spur at the point',54.95,60.8,5.12,2.65,.9,3.2);
  // A split trail crests twice over the deep water. The two bands
  // recur on the last long jump beyond the stern.
  lip(62.6,.9,7.2,.52,{long:true});
  for(const [s,h] of [[61.25,2],[62.8,3.3],[64.55,3.7],[65.7,3.51],
    [66.85,4.45],[68.27,4.37],[69.55,3.12],[70.65,1.6]]) fruit(s,.68-(s-61)*.115,h);
  // Across the middle, clear the full channel. The water cuts a
  // shallower diagonal on the left for the player banking into the cases.
  shelf(d,'The blowhole',69.75,86.5,.55,10.7,-.86,chalk,
    [[-.78,69.75],[-2.61,69.06],[-3.75,69.12]]);
  load('Tide line · outside',75.5,-3.1,.55,['ww','ww']);
  spar(d, 'Hanging by a thread',[90,-10.5,11.28],[95,9.5,17.72],1.28);
  // The last lashings snap above us. The section of keel that drops
  // out of the canopy makes the path to the first checkpoint.
  const cargo = new Body('Keel · dry crossing');
  block(cargo, 86.5, 98.5, 0, 5.8, -3.25, .55, C.lift);
  body(cargo, { solid: true, edges: true,
    cue: cue(63, { from: { move: [0, 10, 0] }, delay: .5, shake: .46, seconds: .8, dust: 4 }) });
  const bridle = new Body('Keel · strops');
  for (const e of [-1, 1]) {
    block(bridle, 86.48, 98.52, e * 2.2, .39, 6.7, 10.58, C.oak);
    block(bridle, 92.3, 92.7, e * 2.2, .4, 10.58, 15, C.iron, 0, { roll: e * 28 });
  }
  // Straps disappear into the water beside it, leaving a clear top.
  body(bridle, { cue: cue(63, { to: { move: [6, -22, 1], turn: -64, axis: [0, 0, 1],
    pivot: point(92.5, 0, 10.55) }, delay: .5, seconds: 1.2, gone: true, dust: 0 }) });
  arrow(82, 0, .55);
  for (const s of [88, 92.5, 97]) fruit(s, 0, 1.5);

  // Counterweights. The first sling moves across the route, the next one climbs.
  scene(2, 'Under the root arch');
  shelf(d,'First landfall',98.5,119,.55,11.4);
  checkpoint('Landfall', 104, .55);
  load('Washed up under the arch', 110, 3.1, .55, ['www', ' w']);
  lip(119, .55, 6.7, -1.5);
  arc(118.2,123.54,.55,.9,-1.6,-1.6,2.1);
  spar(d,'Cross sling · snagged foreyard',[123,-12,17],[129,10,13.92],.95);
  // Always leave a running lane through the fruit, even at full extension.
  moving('Cross sling', 122.74, 130.5, .9, 7.8, -1.2, { axis: 'x', amp: 2.25, speed: 1.18, phase: .32 });
  arc(129.65,135,.9,1.32,-1.1,.2,2);
  shelf(d,'The weighbeam',134.38,153.5,1.32,11.36,.45,chalk);
  // Steer outside the load for the cases or hop up on its cap. Leave
  // a full run to the left-hand rope after the load clears the camera.
  spur(d, 'Stone weight', 137.85, 142.35, -2.8, 3.5, 1.32, 1.65);
  put('platform', 'Weighbeam · cap', point(140.1,-2.8,3.08), {
    s: [3.54,.22,4.58], color: C.plank, tex: 'solid',
  });
  load('Fruit under the ledge', 142, 2.36, 1.32, ['wmw', ' w']);
  lip(153.5, 1.32, 6.7, 1.55);
  arc(152.57,158.94,1.32,1.62,1.6,1.7,2.25);
  spar(d,'Two halves of a yard',[157,-11,16.55],[162,12,14.77],1.2);
  // Keep a single continuous boarding window as the load rounds bottom.
  moving('Up sling', 157.25, 163.2, 3.9, 6.8, 1.7, { axis: 'y', amp: 2.4, speed: 1.43, phase: 2.2 });
  const returnStroke = { axis: 'y', amp: 2.4, speed: 1.43, phase: 2.2 + Math.PI };
  moving('Down weight', 157.3, 163.1, 3.9, 3.3, -5.5, returnStroke);
  soundingLine(d, returnStroke);
  arc(162.8, 169.6, 6.2, 6.05, 1.7, .8);
  shelf(d,'High walk',167.25,188.6,6.05,10.2);
  enemy('The ledge · guard the short line', 176, -.7, 6.05, 2.9, 2.8);
  load('Hand carry', 181.2, -2.7, 6.05, ['www']);
  // The first life is on an outrigger. Jump back onto the same floor or carry the angle forward.
  shelf(d,'Outlying stack',176.1,185,6.65,6.2,11.81,chalk);
  load('The high cache', 180.5, 11.96, 6.65, ['ww', ' l']);
  fruit(178.2, 4.35, 7.2);
  fruit(179.3, 6.55, 8.85);
  lip(188.6, 6.05, 8.8);
  arc(187.88, 193.61, 6.05, 5.1, -.45, -.65, 2.35, 4);
  shelf(d,'Sea arch',192.96,218,5.1,12.4);
  // A green box with room on either side comes before any squeeze.
  load('Keep clear · end of the hatch', 201, 3.7, 5.1, ['nnn']);
  load('Dry papers', 202.8, -3, 5.1, ['www', ' w']);
  spar(d,'The splinter',[197.4,6,4],[209,10,15],1.15);

  // A pair of breakers in line, then three alternating steps. The
  // standing hawser is high on a stump. Jump to it for a falling grind.
  scene(3, 'The undertow');
  checkpoint('Sea arch',212,5.1);
  shelf(d,'The tongue',218,229,5.1,8,0,chalk);
  lip(229,5.1,6.7);
  arc(228.15,233.7,5.1,5.1,.28,-.38,2);
  moving('Red boards · one',233.08,239.95,5.1,6.34,-.43,{ shake:2.32, speed:28 });
  arc(239.16,244.44,5.1,5.33,-.43,.52,2);
  moving('Red boards · two',244.08,250.71,5.33,6,.65,{ shake:2.18, speed:32 });
  arc(249.93,255.23,5.33,5.55,.67,.08,2);
  // Give the right diagonal the same reach as a straight running jump.
  // A player can begin turning to the hawser while finishing the leap.
  shelf(d,'The split rock',254.72,273,5.55,15.2,-.4,sand,
    [[4.08,254.04],[1.32,254.04],[0,254.72]]);
  // A stomp on the red lid clears both ranks behind it. The dry slot
  // between the powder and the spur points at the first loose board.
  load('Powder · lid',262,-5.46,5.55,['t']);
  load('Powder · shoulders',262+BOX,-5.46,5.55,['www',' w']);
  load('Powder · back',262+2*BOX,-5.46,5.55,['www']);
  for(const [s,u,h] of [[256.5,-3.94,.94],[259.55,-5.46,2.57],[262,-5.46,2.3],
    [265,-4.4,3.87],[268,-3.02,1.56]]) fruit(s,u,5.55+h);
  spur(d,'Anchor stone',262,266.5,1.18,2.49,5.55,3.15);
  arrow(257.8,-1.26,5.55,-11,1.12);
  arrow(264.22,-1.95,5.55,0,1);
  lip(273,5.55,7.1,-1.6);
  arc(272.28,277.61,5.55,5.98,-1.39,-1.84,2);
  moving('Loose zig · port',277.01,283.86,5.98,5.4,-1.97,{ shake:2.1, speed:34 });
  arc(283.1,288.5,5.98,6.42,-.95,.9,2);
  moving('Loose zag · cross',287.76,294.18,6.42,5.15,1.72,{ shake:2, speed:34 });
  arc(293.44,298.88,6.42,6.65,1.2,-.72,2);
  moving('Loose zig · back',298.21,304.6,6.65,5.35,-1.45,{ shake:1.94, speed:34 });
  arc(303.88,309.42,6.65,6.6,-.88,0,2);
  arrow(258.5,3.24,5.55,13,1.19,C.brass);
  spar(d,'Hawser cleat',[259.88,3.5,5.46],[259.84,3.5,7.71],.72);
  arc(256.71,259.83,5.55,7.85,2.12,3.5,.62);
  wayRail(d,'Standing hawser',[[259.83,3.5,7.93],[265,3.85,7.68],[273,4.42,7.52],[289,6.45,7.21],
    [305,3.37,7.06],[314,1.36,6.87]]);
  shelf(d,'The throat',308.86,323,6.6,12.4,0,chalk);
  load('Cast up in the throat',316.2,-3.75,6.6,['www','ww']);
  spar(d,'Split oar',[313,7.34,4],[322,6.08,11],.82);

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
  for (const s of range(-10,323,3)) put('camnode', 'Rounding the strand', portPoint(s, 0,
    s < 105 ? .55 : s < 150 ? 1.32 : s < 200 ? 6.05 : s < 247 ? 5.1 : 6.4),
    { radius: 0, grp: s<104?1:s<212?2:3 });
  passage();

  // The green launch is clear of freight. Stagger two tall blocks at a time, then a single open cut.
  scene(4, 'The broken reef');
  shelf(d,'The strand under stone',308,346,6.6,15.4);
  for (const s of [311,315,319]) fruit(s,0,7.55);
  checkpoint('The reef', 318, 6.6);
  pad('Haul out', 334, 6.6, 12.35, 20);
  shelf(d,'Inner reef',346,401,6.6,15.4,0,chalk);
  // Leave the turn clear over the top of the first load. Its trailing corner
  // used to come between the camera and the board as the stone fell.
  spur(d, 'First tooth', 350.5, 354, 3.6, 8.2, 6.6, 2.9);
  spur(d, 'Second tooth', 377.5, 382, -3.91, 7.58, 6.6, 3.4);
  arrow(339, .15, 6.6, -22, 1.8);
  arrow(361, -2.9, 6.6, 24, 1.8);
  for (const [s, u] of [[344, -2.1], [352, -3.25], [359, -3.2], [374, 2.1], [382, 3.6], [392, 2.2]]) fruit(s, u, 7.55);
  lip(401, 6.6, 15.4, 0, { board: true });
  // Split before the first break. Chasing the next fruit sideways in midair
  // starts a spin. A rider can set up either line while still on the ground.
  arc(398, 414.4, 6.6, 5.4, .4, -2.7, 1.97);
  arc(398, 414.4, 6.6, 5.4, 3.75, 4.35, 1.97);
  // Both stretches are for the board. A 16 m ollie from the marks
  // leaves several metres to spare, even on the diagonal freight run.
  shelf(d,'The fracture',411.6,462,5.4,15.4);
  reefBreak(d, 'Rockfall · split the reef', 349, 406.3, 6.6, 10.6);
  // Two clean ways round the broken mast. The port lane takes the boxes but asks for a longer change back.
  spur(d, 'The keel stone', 438, 446.5, 0, 4.54, 5.4, 3.74);
  // Centre the row on the port line. Each hit slows the board. Leave three
  // ticks between hits even when the rider leans into the middle case.
  load('Reef · take port', 432, -4.95, 5.4, ['www'], { along: true });
  for (const side of [-1, 1]) {
    arrow(419, side * 2.4, 5.4, side * 23, 1.6);
    for (const s of [426, 439]) fruit(s, side * 4.94, 6.35);
  }
  lip(462, 5.4, 15.4, 0, { board: true });
  arc(458, 475, 5.4, 3.9, -3.9, .65, 2);
  arc(458, 475, 5.4, 3.9, 4.05, 3.4, 2);
  reefBreak(d, 'The falling topmast', 410, 467.95, 5.4, 11.9, true);
  // A rider coming out of the three cases has to change sides in the
  // air. Let the rock reach into that diagonal. The straight line on
  // the outside still asks for the full 11.9 m.
  shelf(d,'The shallows',473.9,516,3.9,16,0,chalk,
    [[4.47,473.9],[3.12,472.56],[-.74,472.69],[-4.9,473.9]]);
  spur(d, 'Fallen roof', 492, 498, -3.6, 8.8, 3.9, 3.55);
  arrow(479, 1, 3.9, 20, 1.55);
  for (const [s, u] of [[484, 3], [495, 4.5], [506, 3.3], [514, 1.25]]) fruit(s, u, 4.85);

  // The sand arrests the board before the ratlines. Walk the same width straight up the net.
  scene(5, 'Boarding the Crown');
  const brake = { color: C.sole, groundSpeedLimit: 8.6 };
  floor('Ballast · brake', 516, 521, 3.9, 15, 0, { ...brake, base: -7 });
  put('ramp', 'Haul up to the rail', point(527.5, 0, 3.9),
    { w: 15, len: 13, rise: 2.45, tex: 'solid', color: C.sole });
  floor('Net foot', 534, 540, 6.35, 15, 0, { ...brake, base: -7 });
  // The brake deck is wider than the ratlines. Carry a wide reef landing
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
    { w: 13, len: 6, rise: 2.45, yaw: 180, tex: 'solid', color: C.cargo });
  floor('Port sill', 554.25, 554.95, 10.05, 13, 0, { color: C.cargo, piers: false });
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
  floor('Forward hatch', 554.95, 565, 9, 13.9, .25, { color: C.pier, base: -7 });
  wall('Bow · backstop', 565, 567, -6, 26, 15, .9);
  arrow(559.8, 1, 9, 90, 1.5, C.brass);
  for (const u of [2.6, 5.35]) fruit(560, u, 9.98);
  for (const s of range(310,560,5)) put('camnode', 'Lagoon · the breach', point(s, 0, s<411.6?6.6:s<473.9?5.4:s<528?3.9:9),{radius:0});
  put('zone', 'Bow · look into the hatch', [-12, 0, -558], { s: [32, 60, 22], dir: 'S' });
  put('zone', 'Boarding sill · hold until the drop', [0, 0, -545], { s: [54, 60, 24], dir: 'S' });
}
