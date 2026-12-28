import type { CustomComponent } from '../level';
import { AMBUSH_BEAT } from './ambush-crossing';

type Mark = [distance: number, x: number, y: number];
type Foe = NonNullable<CustomComponent['foe']>;
const r = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Two long valleys either side of the eastward crossing. Distances in
 * these notes and functions are metres from the start along -Z.
 *
 * On the way down a ridge the fast path goes OVER the ambush. On the
 * way up it's reversed. The low path can cut across a bend in the rail,
 * take a spring and get back to the front of the pack.
 */
export function buildAmbushTrail(at: (i: number) => CustomComponent) {
  const terrain: CustomComponent[] = [], extra: CustomComponent[] = [];
  function floor(id: number | string, a: number, b: number, x: number, w: number, y: number) {
    const c = typeof id === 'number' ? at(id) : rock('platform', id);
    const h = c.s?.[1] ?? 1.5;
    c.p = [x, r(y - h / 2), r(-(a + b) / 2)];
    c.s = [w, h, r(b - a)];
    return c;
  }
  function rock(t: 'platform' | 'ramp', nm: string) {
    const c: CustomComponent = { t, p: [0,0,0], tex: 'coast-bedrock', color: '#ddd3ba', nm };
    terrain.push(c);
    return c;
  }
  function grade(id: number | string, a: number, b: number, x: number, w: number, y: number, to: number) {
    const c = typeof id === 'number' ? at(id) : rock('ramp', id);
    c.p = [x, y, r(-(a + b) / 2)];
    c.len = r(b - a);
    c.w = w;
    c.rise = r(to - y);
    return c;
  }
  function board(nm: string, a: number, b: number, x: number, w: number, y: number, shake?: number) {
    const c: CustomComponent = { t: shake ? 'crumble' : 'platform', p: [x, shake ? y : r(y - .35), r(-(a + b) / 2)],
      s: [w,.7,r(b - a)], tex: 'coast-timber', color: '#cd965f', shake, nm };
    extra.push(c);
    return c;
  }
  function net(nm: string, a: number, b: number, x: number, w: number, y: number, bounce: number) {
    extra.push({ t: 'trampoline', p: [x,y,r(-(a + b) / 2)], s: [w,.3,r(b - a)],
      bounce, amp: 1.15, color: '#ed8048', nm });
  }
  function grind(id: number | string, ...path: Mark[]) {
    const [d,x,y] = path[0];
    const c: CustomComponent = typeof id === 'number' ? at(id) : { t: 'rail', p: [x,y,-d], nm: id };
    c.p = [x,y,-d];
    c.pts = path.map(([s,u,v]) => [r(u-x), r(d-s), 0, r(v-y)]);
    c.color = '#ecae55';
    if (typeof id === 'string') extra.push(c);
    return c;
  }
  function trail(...marks: Mark[]) {
    for (const [d,x,y] of marks) extra.push({ t: 'wumpa', p: [x,y,-d], nm: 'Ambush · trail' });
  }
  function pit(nm: string, a: number, b: number, y: number, x = 0) {
    extra.push({ t: 'pit', p: [x,y,-(a+b)/2], s: [23,1,b-a], invisible: true, nm });
  }
  function press(nm: string, d: number, x: number, y: number, w: number, phase: number) {
    extra.push({ t: 'crusher', p: [x,y,-d], s: [w,3,3], cycle: 8 * AMBUSH_BEAT, phase: phase * AMBUSH_BEAT, nm });
  }
  function swing(nm: string, d: number, x: number, y: number, phase: number, amp = .65) {
    extra.push({ t: 'pendulum', p: [x,y + 6,-d], len: 4.6, speed: Math.PI / (4 * AMBUSH_BEAT), amp, phase, nm });
  }
  function guard(i: number, foe: Foe, d: number, x: number, y: number, range: number, speed: number, wake = 12) {
    const c = at(i);
    c.foe = foe;
    c.p = [x,y,-d];
    c.range = range;
    c.speed = speed;
    c.wake = wake;
  }

  // Ease the presentation around the difficult sight lines. These shots
  // leave the travel axis and the player's steering frame alone.
  function shot(nm: string, from: number, to: number, y: number, x: number,
    offset: number, height: number, back: number, target: number, fov: number, feather = 16, spanY = 68) {
    const z = -(from + to) / 2;
    extra.push({ t: 'camnode', p: [x,y,z], s: [2 * (feather + 9),spanY,to - from],
      cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true,
      cameraPosition: [x + offset,y + height,z + back], cameraTarget: [x,y + target,z],
      cameraFollowDistance: r(Math.hypot(offset, height - target, back)),
      cameraFollowTargetHeight: target, cameraFov: fov, radius: feather, nm });
  }

  // See past the centre boxes to the Nitro before committing to a jump.
  shot('Channel · over the right shoulder', 808, 926, -13, 0, 1.9, 6.9, 10, 3.55, 51);
  // Look up the grade to see both the passing rail and the high landing.
  shot('Ascent · look up the hill', 1210, 1382, -16, 0, -1.85, 5.25, 10.4, 3.4, 52, 22);
  // The top of the lift is ten metres above the guard at its foot.
  shot('Lift · the two heights', 1578, 1631, -15, 0, 0, 4.6, 11.8, 3.1, 53, 12);
  // Look down as the high path steps away. Keep the feet in the same
  // part of the screen and the planks square to the controls. The shot
  // ends at y = -19 so riders in the bowl can still see the crystal above.
  shot('Court · down the steps', 1631, 1658, -4, 0, 0, 12, 4.3, 5.95, 56, 7, 30);
  // See across all three piers, including the two ways back to the arrow.
  shot('Dock · overview', 2028, 2163, -26, 152, 0, 8.1, 10, 3.3, 53, 18);

  // From the clock, the slope presents a gold rail with an S in it.
  // Jump right for the double drop, left to bounce back across the cut.
  floor(0, -14, 13, 0, 20, 0);
  grade('Depot · takeoff', 13, 21, 0, 13, 0, 1.6);
  floor('Depot · lip', 21, 25.5, 0, 12, 1.6);
  grind('Depot · snake', [23,0,2.85], [34,-2.5,3.05], [42,-2.5,3.05],
    [57,2.5,1.7], [64,2.5,.1], [76,2.5,-3.2]).wobble = .28;
  board('Depot · short way', 28.3, 37.1, 2, 8, .3);
  net('Depot · long way', 28, 35, -4.1, 4, -.4, 18);
  trail([15,0,1.6], [19,0,2.45], [23,0,3.8], [26.5,1,4.5], [29,2,2.6],
    [35.5,2,1.5], [38.5,2,3], [41,2,1.5], [48,-2.5,.1], [54,-2,-.6], [60,-1,-1.3],
    [66,0,-2], [72,1,-2.8], [78,1.8,-3.5]);
  pit('Depot · stream', 25, 41, -7);

  // The player has the whole width to see the first stamp come down.
  // Follow its outside edge onto the short right ledge. In the bowl,
  // spin the waiting guard into the rack of boxes behind him.
  floor(3, 80, 103, 0, 12, -5);
  press('Pass · first stamp', 96.8, -2.65, -5, 5.7, 0);
  floor('Pass · right lip', 105.8, 113.2, 1.85, 8.4, -5.15);
  floor('Pass · bowling green', 113.2, 132, 0, 12, -5);
  grade('Pass · rope approach', 132, 143, -1, 10, -5, -3.75);
  floor('Pass · rope launch', 143, 153, 0, 12, -3.75);
  guard(374, 'grunt', 120, 0, -5, .2, .5, 8);
  trail([99.5,2.4,-3.8], [102,2.4,-3.8], [104,2.4,-2.1], [106,2.4,-3.1],
    [111,1.5,-3.95], [115,.5,-3.8], [131,-1,-3.8], [137,-1,-3.2],
    [143,0,-2.5], [147.2,2,-2.5], [151.4,3.9,-2.5], [157,4,-.4], [163,4,-2.2]);
  // A rope to the right, a low net to the left. A player who falls
  // short of the rope can still find the forward bank.
  net('Pass · rope catcher', 156, 161, -1.45, 6.1, -5.7, 17.5);
  trail([151,-1.5,-2.5], [154,-1.5,-1.5], [157,-1.5,-3.5], [160,-1.5,-2.2], [164,-1.5,-1.5],
    [169,-1.5,-4.3], [174,-.8,-4.3], [179,0,-4.3]);
  pit('Pass · valley', 99, 166, -12);

  // Four flagstones climb out of the path of the boulder. On the last,
  // the reward is a life and the entire downhill on a single rail.
  floor(4, 162, 235, 0, 12, -5.5);
  floor(16, 191, 197.5, 3.35, 5, -3.75);
  floor(17, 200, 205.9, 3.95, 4.6, -2);
  floor(18, 208.4, 214.3, 3.15, 5, -.25);
  floor(19, 216.8, 226, 3.6, 5, 1.5);
  grind('Steps · dive', [223,3.55,2.3], [235,2,1.6], [250,-2,-2.6],
    [260,0,-5.7], [270,0,-10.95]);
  at(494).p = [-3.35,-5.5,-213];
  at(494).range = 15;
  guard(375, 'spiker', 229, -.25, -5.5, 1.8, 2);
  trail([189,2,-3.3], [194,3.4,-2.55], [198.6,3.6,-.6], [203,4,-.8],
    [207,3.5,1], [211,3.1,.95], [215.6,3.4,2.6], [225,3.4,3.7],
    [193,-1.5,-4.3], [199,-.5,-4.3], [205,0,-4.3], [211,0,-4.3],
    [217,0,-4.3], [223,0,-4.3], [236,0,-4.5], [243,1,-5.8], [250,2,-7.1],
    [257,2,-8.4], [265,.5,-9.9], [272,0,-11.2]);

  // Back to the net, now midway down a slope. The high line of the
  // trestle ahead can be picked up without a jump from the end of the lip.
  net('Steps · catch', 277.8, 287.65, -.6, 8, -13.25, 18.6);
  board('Steps · outside foothold', 277.8, 286.2, 4.6, 2.4, -12.6);
  floor(6, 288, 310, 0, 12, -13);
  grade('Trestle · bank', 310, 319, -1.3, 9, -13, -11.5);
  floor('Trestle · crest', 319, 325, -1.3, 9, -11.5);
  // Keep the end of the apron smooth for the high-speed rail catch.
  floor('Trestle · entry', 328, 350, 0, 12, -13).edgeGrinding = false;
  guard(379, 'turtle', 302, -1.9, -13, 2.3, 2.5);
  grind(116, [346,0,-11.5], [362,0,-11.9], [379,3.25,-11.15], [391,3.25,-11.15],
    [406,0,-11.25], [415,0,-12]).wobble = .34;
  // Running path and second mount. The boards change side below the
  // crest of the grind. The second spring shoots back towards the rail.
  floor('Trestle · left pier', 352.8, 365, -2.05, 7.2, -14.2);
  board('Trestle · loose tie', 367.6, 373.6, -1.4, 5.8, -14.8, 1);
  net('Trestle · rebound', 376.2, 382, -.35, 5.6, -15.4, 19);
  floor('Trestle · right pier', 383.7, 394.6, 1.2, 6, -13.1);
  grade('Trestle · return', 397.5, 406.9, .4, 6.8, -13.8, -12.2);
  trail([275,0,-11.8], [278,0,-10.3], [281,0,-11.1], [285,0,-8.4], [289,0,-9.7],
    [296,-1,-11.8], [306,-2,-11.8], [313,-2,-11.3], [321,-1.3,-10.3],
    [326,-.5,-8.6], [331,0,-11.8], [337,0,-11.8], [343,0,-11.8],
    [349,0,-10.5], [355,-1.5,-13], [361,-2,-13], [366,-2,-11.3], [371,-1.3,-13.6],
    [375,-1,-11.8], [380,0,-13.6], [384,1,-10.2], [389,1,-11.9], [396,.9,-10.4],
    [402,.6,-11.7], [408,.3,-9.8], [413,0,-11.8]);
  pit('Trestle · valley', 274, 411, -22);

  // A shover works as a brake on the broad landing. Go behind it or
  // attack to keep rolling up the short kicker into the warehouse.
  floor(7, 410, 445, 0, 12, -13);
  guard(380, 'shover', 439, .4, -13, 0, 0, 10);
  board('Warehouse · loading apron', 447.8, 455, -1.9, 8.6, -12.4);
  floor('Warehouse · runway', 457.8, 465, 0, 12, -13);
  net('Warehouse · loading sling', 478, 485.6, 0, 8.2, -12.7, 19.1);
  trail([432,-.6,-11.8], [437,-2,-11.8], [443,-2.5,-11.8], [446,-2.3,-9.8],
    [450,-2,-11.2], [455,-1,-11.2], [458,0,-9.6], [463,0,-11.8], [470,0,-10.4],
    [475,0,-9], [478,0,-7.5], [481,0,-9.2], [484,0,-10.4], [488,0,-8.5], [492,0,-11.1]);

  // The load of Nitro cuts off the right of the low road. The left
  // hoist throws the player onto the catwalk above it, up to a life.
  floor(9, 486.7, 531, 0, 12, -13);
  net('Warehouse · hoist', 505, 510, -3.4, 4.6, -12.95, 21);
  board('Warehouse · catwalk', 512.3, 525.4, -3.3, 4.5, -8.3);
  board('Warehouse · tipping load', 533.7, 539.8, 1.1, 8, -13.6, 1);
  floor('Warehouse · outrun', 542.6, 575, 0, 12, -13);
  guard(381, 'spiker', 555, 0, -13, 3, 2.6);
  trail([498,-1,-11.8], [502,-2,-11.8], [506,-3.4,-11.5], [509,-3.4,-7.4],
    [513,-3.4,-6.7], [526,-2.8,-7.2], [530,-1.8,-9.2], [535,0,-12.4],
    [541,1,-10.6], [546,1,-11.8], [562,0,-11.8], [568,0,-11.8]);
  pit('Warehouse · inlet', 444, 548, -21);

  // A much wider bend this time, with a drop through a gully below.
  // Taking the low road lets a runner cut inside the outside of the S.
  grind(117, [571,0,-11.8], [590,3.8,-11.6], [601,3.8,-11.6],
    [628,-3.6,-12.7], [638,-3.6,-13.1], [650,-1.9,-11.8], [660,-1.9,-12.6]).wobble = .34;
  grade('Gully · drop', 578, 596, -1.8, 7.5, -14.6, -18.2);
  board('Gully · raft', 599, 605, -1, 6, -18.6, 1);
  net('Gully · first throw', 607.5, 613, .3, 6, -19, 20);
  floor('Gully · island', 615.6, 625, 1.6, 6.8, -16.5);
  net('Gully · second throw', 627.8, 633, 2, 6, -16.9, 21);
  grade('Gully · climb', 636, 652, 1, 7.8, -14.4, -12.9);
  trail([575,-.7,-11.8], [581,-1.5,-14], [590,-2,-15.8], [595,-2,-16.8],
    [598,-1.5,-15.4], [602,-1,-17.4], [606,0,-15.3], [611,.4,-17.2], [615,1.3,-13.4],
    [620,1.6,-15.3], [626,1.8,-13.5], [631,2,-14.2], [635,1.9,-11],
    [640,1.2,-12.8], [647,1,-12.2], [653,.6,-9.6], [658,0,-12.3]);
  pit('Gully · deep water', 574, 657, -26);

  // The channel teaches steering on a single surface before the three
  // rails. Two stones run in their own gutters. The walls are rideable
  // all the way round them. The last stretch lines up the switch.
  floor(10, 655, 686, 0, 12, -13.5);
  grade('Channel · roll in', 686, 694, 0, 10, -13.5, -12.1);
  grade('Channel · roll out', 694, 710, 0, 10, -12.1, -13.5);
  extra.push({ t: 'stone', p: [-1.75,-13.5,-740], range: 11, radius: .92, speed: 6, nm: 'Channel · left sweep' },
    { t: 'stone', p: [1.75,-13.5,-785], range: 12, radius: .92, speed: 7, nm: 'Channel · right sweep' });
  trail([687,0,-12], [694,0,-10.9], [703,.4,-11.7], [712,.8,-12.3], [720,1.3,-12.3],
    [728,1.5,-12.3], [747,1.5,-12.3], [755,1,-12.3], [763,0,-12.3], [771,-1,-12.3],
    [778,-1.5,-12.3], [798,-1.5,-12.3], [806,-1,-12.3], [814,0,-12.3], [822,0,-12.3]);
  // The tiny distributor is one exception to edge grinding: the eroded
  // edge curls in through the approach to the right-hand bar.
  at(12).edgeGrinding = false;
  at(120).wobble = .25;
  at(119).color = '#ecae55';
  trail([830,3,-12.3], [837,3.5,-11.3], [845,3.5,-11.3], [856,3.5,-11.3],
    [867,3.5,-11.3], [878,3.5,-11.3], [889,3.5,-11.3], [900,3.5,-11.3],
    [911,3.5,-11.3], [915,2.4,-12.1], [919,1.2,-12.3],
    [858,-.7,-10.5], [863,-2,-9.7], [868,-3.5,-10.5],
    [888,-2.7,-10.5], [893,-1.5,-9.7], [898,0,-10.5]);
  pit('Channel · three ways', 837, 911, -21);

  // A shell at the lip and two offset pendulums on level steps in the
  // descent. The centre stays clear for an ordinary ride at any phase.
  guard(384, 'turtle', 937, 1.5, -13.5, 2.4, 2);
  grade(14, 945, 959, 0, 12, -13.5, -16);
  floor('Market · left pendulum', 959, 969, 0, 12, -16);
  grade('Market · traverse', 969, 980.2, 0, 11, -16, -19.2);
  floor('Market · right pendulum', 980.2, 990.2, 0, 12, -19.2);
  grade('Market · plunge', 990.2, 1000, 0, 11, -19.2, -21.8);
  swing('Market · left bell', 964, -3.75, -16, 0, .44);
  swing('Market · right bell', 985.2, 3.75, -19.2, Math.PI, .44);
  board('Market · awning', 1002.9, 1010.2, -.7, 8, -21.15, 1.15);
  floor(15, 1013, 1038, 0, 12, -22);
  floor('Market · stall', 1041, 1053, 1.8, 8.4, -20.6);
  net('Market · cart', 1056, 1062, .5, 6.5, -22.35, 19.3);
  floor('Market · stall opposite', 1063.8, 1074.5, -1.9, 8.2, -20.1);
  board('Market · last awning', 1077, 1082, -.8, 8, -21);
  trail([946,1,-12.5], [953,1.5,-13.7], [960,2,-14.8], [967,2,-14.8],
    [974,0,-16.2], [981,-2,-18], [988,-2,-18], [995,-1.5,-19.3], [999,-1,-20.3],
    [1002,-1,-18.9], [1006,-.8,-19.95], [1011,0,-18.2], [1016,0,-20.8],
    [1036,0,-20.8], [1039,.7,-18.7], [1042,1.4,-19], [1051,1.5,-19.4],
    [1055,.9,-17.8], [1059,.35,-20.3], [1063,-.4,-16.7], [1068,-1.8,-18.9],
    [1074,-1.8,-18.9], [1077,-1.2,-17.3], [1081,-1,-19.8]);
  pit('Market · ravine', 998, 1081, -29);

  // The second ! builds a breakable bridge out to the stall roof.
  // Keep Grind on the new bridge instead of pulling the player onto
  // the booth's long edge. Leave room for a second jump after landing.
  board('Market · booth', 1093.5, 1100.9, -3, 4.2, -20.55).edgeGrinding = false;
  board('Market · canopy', 1108.9, 1118.8, -3.05, 4.85, -18.7);
  swing('Market · low bell', 1106, 4.5, -22, 0, .46);
  trail([1094,-2.8,-18.7], [1098,-2.8,-19.35], [1103,-2.8,-16.8],
    [1109.4,-2.8,-17.5], [1119,-2.5,-17.5], [1123,-1.3,-19.3]);
  // Both crests sit in front of the rolling-stone run. The downhill
  // rail rider can see the right-hand refuge as soon as the road dips.
  floor(32, 1125, 1150, 0, 12, -22);
  guard(385, 'spiker', 1142, .8, -22, 2.6, 2.6);
  grade('Precipice · nose', 1150, 1159, 1.5, 8.5, -22, -20.2);
  board('Precipice · loose end', 1161.8, 1168.1, .4, 7, -21.15, 1.05);
  floor('Precipice · bowling green', 1171, 1190, -1, 10, -22);
  guard(386, 'grunt', 1177, -1.1, -22, .25, .6, 8);
  floor(33, 1190, 1231, 0, 12, -22);
  // Split after the pins. The bonus sits in its own left pocket so
  // riders turning right for the shelter can't grab the pad's lip.
  extra.push({ t: 'bonusplatform', p: [-3.95,-22,-1189.3], to: [.5,-21.9,-1192.35],
    nm: 'Precipice · Quayside landing' });
  // A restart here needs the same run-up as a rider carried by the dip.
  at(406).p = [0,-22,-1229.5];
  floor('Ascent · distributor', 1231, 1245, 0, 12, -22).edgeGrinding = false;
  extra.push({ t: 'speedpad', p: [2.3,-21.95,-1235.4], s: [2.45,.2,4.8], speed: 34,
    cycle: 1.1, boards: true, edgeGrinding: false, nm: 'Ascent · right launch' });
  at(495).p = [-2.5,-22,-1211];
  at(495).range = 16;
  grade('Precipice · shelter', 1197, 1204, 2.65, 4.8, -22, -20.4);
  floor('Precipice · overlook', 1204, 1217, 2.65, 4.8, -20.4);
  grade('Precipice · dip', 1217, 1226, 2.65, 4.8, -20.4, -22);
  trail([1130,0,-20.8], [1136,1,-20.8], [1149,1,-20.8], [1157,1,-19.4],
    [1160,1,-17.5], [1164,.3,-19.95], [1169,-.3,-18.4], [1173,-1,-20.8],
    [1185.6,-2.9,-20.8], [1187.2,-3.6,-19.7], [1193,.6,-20.8], [1200,2.3,-20.1], [1206,2.6,-19.2], [1214,2.6,-19.2],
    [1221,2.5,-20], [1228,1.4,-20.8], [1233,.6,-20.8]);

  // Up the hill the choice is inverted. Stay low and cut through the
  // bends, or take the right rail. Midway up, a short parallel rail
  // offers the same out-and-back as the three-way switch in the gorge.
  grind(132, [1240,2.3,-20.85], [1246,3.5,-20.75], [1262,3.5,-16.8], [1280,3.5,-14.8], [1300,3.5,-14.8],
    [1335,3.5,-11.6], [1365,3.5,-11.6], [1388,1.5,-10.3], [1397,.4,-11.75]);
  grind('Ascent · passing rail', [1290,0,-14.8], [1300,0,-14.8], [1335,0,-11.6], [1350,0,-11.6]);
  at(132).wobble = .65;
  floor(35, 1270, 1293, 0, 12, -19);
  guard(387, 'turtle', 1285, -1.9, -19, 1.7, 2.4);
  board('Ascent · half step', 1295.5, 1302.5, -1.5, 7.6, -18, 1.1);
  floor('Ascent · breath', 1305, 1310, -.4, 11, -19);
  floor(37, 1335, 1347, 0, 12, -16);
  net('Ascent · shortcut', 1349.6, 1355.4, -1.4, 7.2, -16.3, 19);
  floor('Ascent · high road', 1358, 1375, -.5, 11, -16);
  guard(388, 'grunt', 1368.4, -.6, -16, 2.7, 2.8);
  trail([1243,2.2,-20.8], [1249,3.5,-18.65], [1257,3.5,-16.9], [1265,3.5,-15.1],
    [1276,-.5,-17.8], [1292,-1.5,-17.8], [1295,-1.5,-15.8], [1299,-1.5,-16.8],
    [1304,-1.5,-15.1], [1308,-1.5,-17.8], [1315,-1.5,-17.2], [1323,-1.5,-16.2],
    [1331,-1.5,-15.2], [1339,-1.5,-14.8], [1346,-1.5,-14.8], [1349,-1.5,-13.1],
    [1352,-1.5,-14.9], [1356,-1.5,-10.9], [1361,-1.5,-14.8], [1374,0,-14.8],
    [1382,0,-13.8], [1390,0,-12.5], [1398,0,-11.8]);
  pit('Ascent · ravine', 1291, 1360, -25);

  // Short hop to a loose cap, rock up the right lane, two ways off
  // the spur. These are the last two falling boards before the side view.
  floor(39, 1395, 1425, 0, 11, -13);
  grade('Crest · spur', 1425, 1442, 1.15, 8.6, -13, -11.5);
  board('Crest · cap', 1444.6, 1448.3, .6, 6.6, -12.1, .85);
  floor(40, 1450, 1495, 0, 13, -13);
  at(496).p = [2.5,-13,-1472];
  at(496).range = 14;
  grind(137, [1489,-2.3,-11.6], [1502,-3.8,-11.3], [1517,-2.3,-11.8]).wobble = .42;
  at(177).p = [1.5,-12.35,-1499.4];
  at(178).p = [.5,-12.95,-1506.5];
  for (const i of [177,178]) {
    at(i).s = [5.2,.8,5.2];
    at(i).shake = .94;
  }
  floor(41, 1511, 1545, 0, 11, -13);
  guard(389, 'spiker', 1528, 0, -13, 2.5, 3);
  trail([1411,0,-11.8], [1419,.6,-11.8], [1427,1.3,-11.6], [1434,1.3,-11],
    [1441,1.1,-10.3], [1444,.85,-8.8], [1447,.4,-10.9], [1450,0,-9.6],
    [1454,-.8,-11.8], [1461,-1.3,-11.8], [1476,-1.6,-11.8], [1483,-2.4,-11.8],
    [1490,-2.4,-10.4], [1494,1.5,-11.8], [1497,1.5,-10.1], [1500,1.5,-11.15],
    [1503,1,-9.6], [1506,.5,-11.75], [1509,.4,-10.2], [1513,.2,-11.8],
    [1535,-2,-11.8], [1546,-1,-11.6], [1553,0,-10.2], [1558,0,-8.4], [1563,0,-9.1]);
  pit('Crest · valley', 1440, 1555, -20);

  // Deep drop to the lift. Keep a place to stand at the top and bottom
  // of its travel. A spring on the opposite bank makes a shorter ascent.
  grade(42, 1545, 1555, -1.15, 11.5, -13, -11);
  board('Lift · halfway down', 1558.2, 1563, -1, 8, -15.45);
  floor(43, 1565, 1586, -.75, 13.5, -19);
  floor('Lift · crossing rock', 1588.7, 1596.4, -1.6, 9.4, -17.8);
  floor('Lift · base', 1599, 1635, 0, 13, -19);
  guard(390, 'shover', 1608, .25, -19, 0, 0, 8);
  net('Lift · spring', 1612, 1617, 4, 4.5, -18.9, 22);
  at(491).amp = 4.8;
  at(491).speed = Math.PI / (6 * AMBUSH_BEAT);
  at(491).s = [4,.8,4.6];
  trail([1561,0,-14.25], [1569,0,-17.8], [1576,-.6,-17.8], [1584,-1.5,-17.8],
    [1587,-1.5,-15.7], [1591,-1.5,-16.6], [1598,-.5,-15], [1602,0,-17.8],
    [1610,3,-17.8], [1615,4,-16.6], [1618,4.5,-12.1], [1622,5,-12.6],
    [1614,-3,-17.8], [1619,-4.5,-17.8], [1626,-5,-8.2], [1630,-5,-7.8]);
  pit('Lift · drop', 1555, 1600, -26);
  // The long lift pays off in a third flight. From the high bank, step
  // down across the face of the bowl to the crystal. The short way takes
  // the bank below the trestle. A missed step rejoins the same road.
  // Three taps 8.4 m apart. Give a late first tap some rock underfoot
  // and leave the lip of the crystal perch visible below the loose step.
  floor(45, 1629, 1635.25, -5, 5, -9);
  grade('Court · hollow', 1635, 1654, 0, 18, -19, -26.4);
  floor(46, 1654, 1669, 0, 18, -26.4);
  grade('Court · home bank', 1669, 1688, 0, 17, -26.4, -19);
  floor(47, 1688, 1710, 0, 14, -19);
  board('Court · high step', 1637.3, 1643.2, -4.4, 4.3, -10.35);
  board('Court · sinking step', 1646, 1651.8, -2.9, 4.2, -12.8, 1.12);
  board('Court · crystal perch', 1655.6, 1666.7, 0, 5.4, -16.86);
  trail([1635.2,-4.6,-6.1], [1640,-4.4,-9.15], [1644.6,-3.6,-8.2],
    [1649,-2.9,-11.6], [1653.2,-1.8,-10.6], [1657.8,-.3,-15.66],
    [1666,.8,-15.66], [1670.5,1.5,-17.5], [1674,1.8,-20.5],
    [1636,1.6,-18.2], [1641,2.4,-20.1], [1646,3,-22.1], [1651,3.6,-24],
    [1656,3.8,-25.2], [1662,3.8,-25.2], [1668,3.8,-25.2], [1674,2.6,-23.25],
    [1680,1.3,-20.92], [1686,0,-18.58], [1701,0,-17.8]);
  guard(391, 'spiker', 1720, 109.5, -16, .45, 2);

  // The downhill forks. The kicked-up lip on the right flies out over
  // the chute. Roll two changes of pitch on the left. Both give time
  // to carve right before the first press comes down.
  grade(57, 1730, 1748, 152, 12, -16, -19);
  grade('Chute · left', 1748, 1763, 152, 12, -19, -22.4);
  grade('Chute · right kicker', 1748, 1759, 156, 4, -19, -16.6).edgeGrinding = false;
  grade('Chute · trough', 1763, 1777, 151.6, 11.2, -22.4, -22.8);
  grade('Chute · second drop', 1777, 1800, 152, 12, -22.8, -26);
  grind('Chute · flyover', [1757,156,-16.1], [1770,156,-16.3],
    [1787,152.5,-20.1], [1794,154.7,-22.96], [1798,154.7,-24.6]);
  trail([1736,152,-15.8], [1743,152,-17], [1749,151,-18], [1756,150.5,-19.6],
    [1763,150,-21.2], [1770,150,-21.4], [1777,151,-21.6], [1784,152,-22.6],
    [1791,153,-23.6], [1798,153.8,-24.5], [1737,155.15,-15.9], [1742,156,-16.8],
    [1747,156,-17.6], [1752,156,-16.9], [1757,156,-14.9]);
  floor(58, 1800, 1855, 152, 12, -26);
  guard(392, 'grunt', 1844.6, 152, -26, 2, 2.8);

  // Both rails now run into the receiver. Left is a continuous low
  // sweep. Right is a jump between two high runs, with a safety net.
  grind(151, [1866,149.3,-25], [1884,146.9,-25], [1897,146.9,-25],
    [1923,152,-25.6], [1936,152,-25.6], [1959,152.16,-25]);
  grind(152, [1866,155.3,-25.2], [1887,155.3,-20.6], [1909,155.3,-20.6]);
  grind(153, [1916.5,155.3,-21.55], [1935,156.5,-21.6], [1959,153.12,-25.1]);
  net('Harbour · lost transfer', 1911, 1916.1, 155.8, 5.6, -25.6, 21.4);
  // Both curving edges of this small distributor run into open water.
  // Let Grind choose the harbour bars on the approach.
  at(59).edgeGrinding = false;
  at(151).wobble = .26;
  extra.push({ t: 'speedpad', p: [154.9,-25.95,-1860.75], s: [2.6,.2,4.5], speed: 30,
    cycle: 1.1, boards: true, edgeGrinding: false, nm: 'Harbour · right launch' });
  trail([1859,150,-24.8], [1866,149.3,-24], [1874,148.2,-23.8], [1886,146.9,-23.8],
    [1898,147.1,-23.8], [1910,149.45,-24.1], [1922,151.8,-24.4], [1934,152,-24.4],
    [1946,152.1,-24.15], [1958,152.15,-23.8], [1862,155,-24.8], [1874,155.3,-22.3],
    [1901,155.3,-19.4], [1907,155.3,-18.1], [1912,155.3,-17.3], [1918,155.4,-19.9],
    [1947,154.8,-22.15], [1958,153.3,-23.75]);
  pit('Harbour · open water', 1869, 1956, -33, 152);

  // From either rail the player can line up a spin on the next guard.
  // Then cross the market diagonally between the two staggered stalls.
  guard(393, 'grunt', 1971, 152, -26, .25, .5, 9);
  guard(398, 'spiker', 2001, 155.8, -26, 1.7, 2.4);
  guard(399, 'turtle', 2019.3, 148, -26, 1.8, 2.4);
  grade('Harbour · right stall', 2004, 2011, 155.8, 6.8, -26, -23.7);
  floor('Harbour · high stall', 2011, 2017, 155.8, 6.8, -23.7);
  // An ollie from the top of the first stall flies diagonally over
  // the turtle. Shorter flights meet the apron on the way back up.
  extra.push({ t: 'ramp', p: [148.2,-26,-2023.3], w: 6.4, len: 5, rise: 1.7,
    tex: 'wood', nm: 'Harbour · stall apron' });
  extra.push({ t: 'platform', p: [148.2,-25.25,-2031.4], s: [6.4,1.9,11.2],
    tex: 'coast-timber', color: '#cd965f', nm: 'Harbour · left stall' });
  trail([1963,152,-24.8], [1991,153,-24.8], [1997,154.4,-24.8], [2006,155.8,-24.1],
    [2015,154.6,-22.5], [2019,153.3,-21.2], [2023,151.8,-20.8], [2027,150.5,-21.4],
    [2030,149.4,-23.1], [2021,148,-24.6], [2025,148,-23.35], [2037,148.6,-23.1],
    [2041,147.6,-24.8], [2045,149.6,-24.8], [2048,151.2,-24.8]);

  // Three silhouettes on the docks. The long arrow jump on the left,
  // a broken hump of sinking timbers up the middle and a short launch
  // on the right. Crossings let the count route change its mind.
  const ties: [number, number, number, number][] = [
    // distance, x, top, length
    [2058.5,152,-26,7], [2066.4,152.7,-25.3,5.4], [2074.8,153.2,-24.55,5.4],
    [2083.2,152.5,-23.8,5.4], [2091.6,151.6,-23.1,5.5], [2099.95,151.1,-23.1,6],
    [2108.4,151.3,-24.4,5.6], [2116.8,151.85,-25.6,5.6], [2122.6,152.6,-26,5.6],
    [2130.8,153.1,-25.25,5.6], [2136.8,152.6,-25.25,6.2], [2142.5,152,-26,5],
  ];
  ties.forEach(([d,x,y,len], i) => {
    const c = at(179 + i);
    c.p = [x,y,-d];
    // Catch a late change of pier straight off the diagonal landing.
    c.s = [i === 0 ? 7.2 : 4.3,.8,len];
    c.shake = r(len / 9 + .32);
    trail([d,x,y + 1.2]);
  });
  // Let the ends of the stringers lap onto the irregular stone bank.
  // A run across either seam shouldn't require a jump or a ledge grab.
  floor(62, 2052.6, 2093, 146.5, 3.8, -25.94);
  floor(63, 2103.25, 2147.4, 146.5, 3.8, -25.94);
  floor(64, 2052.6, 2083, 157.5, 3.8, -25.94);
  net('Dock · outside net', 2086, 2091.4, 157.5, 4.1, -26, 20);
  board('Dock · loft', 2094, 2107, 157.5, 4.1, -22.65);
  board('Dock · low pier', 2110, 2125, 157.5, 4.2, -26);
  board('Dock · last step', 2128, 2147.4, 157.5, 4.2, -25.45);
  board('Dock · outward crossing', 2074, 2079, 149.6, 3.1, -26);
  board('Dock · homeward crossing', 2119.8, 2125, 149.65, 3.1, -26);
  trail([2052.4,147.6,-24.8], [2052.4,156.4,-24.8], [2148,149,-24.8],
    [2060,146.5,-24.8], [2069,146.5,-24.8], [2078,146.5,-24.8],
    [2087,146.5,-24.8], [2092,146.5,-22.8], [2095,146.5,-20.6], [2099,146.5,-20],
    [2103,146.5,-21.2], [2107,146.5,-24.8], [2122,146.5,-24.8], [2132,146.5,-24.8],
    [2142,146.5,-24.8], [2060,157.5,-24.8], [2070,157.5,-24.8], [2080,157.5,-24.8],
    [2085,157.5,-22.9], [2089,157.5,-24.6], [2093,157.5,-20.4], [2097,157.5,-21.45],
    [2114,157.5,-24.8], [2124,157.5,-24.8], [2127,157.5,-22.8], [2130,157.5,-24.25],
    [2140,157.5,-24.25], [2148,155,-24.8], [2154,153,-24.8], [2160,152,-24.8]);
  pit('Dock · deep water', 2055, 2145, -33, 152);

  // Reprise the depot. This time launch left, clear both bells and
  // dive to the right. The far right lane stays safe the whole cycle.
  floor(66, 2170, 2228, 152, 12, -26);
  at(497).p = [153.8,-26,-2185];
  at(497).range = 8;
  grade('Sanctuary · rise', 2175, 2185, 149.5, 5, -26, -23.4);
  floor('Sanctuary · takeoff', 2185, 2192, 149.5, 5, -23.4).edgeGrinding = false;
  grind('Sanctuary · last dive', [2190,149.5,-22.1], [2202,148.5,-21.85], [2217,148.5,-21.85],
    [2230,154.7,-23.6], [2239,153.15,-25]).wobble = .55;
  for (const i of [503,504]) {
    const c = at(i);
    c.p = [152.5,-20,i === 503 ? -2204 : -2215.2];
    c.speed = Math.PI / (4 * AMBUSH_BEAT);
    c.amp = .48;
    c.phase = i === 503 ? 0 : Math.PI / 2;
  }
  net('Sanctuary · last throw', 2228.4, 2232.8, 152, 9.8, -26.2, 16);
  floor(67, 2234, 2256, 152, 12, -26);
  guard(400, 'grunt', 2247, 152, -26, .2, .5, 8);
  grade('Sanctuary · dip', 2256, 2267, 151, 10, -26, -27.55);
  grade('Sanctuary · home', 2267, 2280, 152, 11, -27.55, -26);
  // Leave room to ride past the pad for the gem and turn back. At the
  // speed out of the dip a late brake can carry the board to 2309.
  floor(68, 2280, 2314, 152, 14, -26);
  trail([2172,151,-24.8], [2179,149.5,-23.8], [2186,149.5,-22.2], [2192,149.2,-21.2],
    [2177,155.7,-24.8], [2184,156.4,-24.8], [2191,156.4,-24.8],
    [2198,156.4,-24.8], [2204,156.4,-24.8], [2210,156.4,-24.8], [2216,156.4,-24.8],
    [2222,155,-24.8], [2227,153,-24.8], [2230,152,-22.9], [2234,152,-23.6],
    [2240,152,-24.8], [2258,152,-25.1], [2265,152,-26], [2272,152,-25.8],
    [2279,152.5,-24.9], [2285,154,-24.8]);
  pit('Sanctuary · hollow', 2227, 2235, -33, 152);
  return { terrain, extra };
}
