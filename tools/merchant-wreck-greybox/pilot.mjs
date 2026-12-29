import { port, survey, grotto, stern } from './chart.mjs';
// Repeatable routes through the published greybox using only control inputs.
// The line is a list of targets on each axis, not a list of positions to set.
const quay = [
  [0, 0], [8, -.28], [20, -1.35], [26, -1.7], [32, -.65], [35, .03], [42, .38],
  [50, 1.34], [56, .4], [62, .26], [70, -.8], [78, -.5], [84, 0],
  [106, 0], [118, -1.55], [126, -1.53], [134, .63], [141, 1.05], [154, 1.7],
  [164, 1.7], [170, .52], [181, -.34], [188, -.35], [195, -.65], [211, 0], [255, 0],
  [264, -2], [272, -1.7], [278, -1.75], [282, -.91], [287, 1.05], [292, 1], [297, -.88],
  [304, -.92], [310, -.26], [322, 0], [332, 0], [352, -4.7], [363, -4.24],
  [376, 3.65], [383, 3.55], [401, 1.45], [416, 1.45], [437, 5], [448, 5],
  [461, 2.55], [475, 2.1], [493, 4.38], [498, 4.22], [519, 0], [560, 0],
];
const freight = [
  [0, -1.15], [8, -1.15], [20, -1.35], [27, -3.25], [31, -3.25], [35.8, -.15],
  [41, .49], [50, 2.4], [55, 2.4], [62, .26], [70, -3.1], [77, -3.1], [84, 0],
  [102, 0], [108, 3.3], [111.5, 3.3], [118, -1.55], [126, -1.53], [134, .63],
  [139, 2.38], [145, 2.38], [154, 1.7], [164, 1.7], [170, .52], [178, -2.7], [182, -2.7],
  [190, .6], [198, -3], [205, -3], [210, 0], [250, -2.11], [255.4, -2.2], [259, -5.36], [264.5, -5.45], [270.5, -1.7],
  ...quay.filter(([s]) => s >= 272 && s <= 308), [312, -3.6], [317, -3.45], [323, 0],
  ...quay.filter(([s]) => s >= 332 && s <= 401),
  [413, -.5], [428, -5.3], [434, -5.2], [448, -4.6], [461, -.6], [475, 1.8],
  [493, 4.4], [498, 4.22], [519, 0], [535, 0], [545, -3.87], [548, -3.87], [557, 0],
];
const hawser = [[246,0],[251,1.17],[258.4,3.4],[267,3.76],[270,4.42],[313,1.36],[322,0],[331,0]];
const jumps = [21, 37.4, [62.6, true], 119, 130.5, 153.5, 163.2, 188.6, 229, 239.95, 250.71, 273, 283.86, 294.18, 304.6];
const spins = [6, 30.6, 48, 53, 75.5, 104, 142, 176, 181, 212];
const clamp = (n, lim) => Math.max(-lim, Math.min(lim, n));
export function line(path, s) {
  const i = path.findIndex(p => p[0] > s);
  if (i < 0) return path.at(-1)[1];
  if (!i) return path[0][1];
  const [a, x] = path[i - 1], [b, y] = path[i];
  return x + (y - x) * (s - a) / (b - a);
}

// Project onto the same curved survey that carries the hulls and the two banks.
export function slipwayPosition(l, p) {
  return survey(stern,p);
}

export function pilot({ early = 1.1, hold = 5, double = 22, ollie = 0, boxes = false, crystal = false, rails = false, rigging = false, crossover = false, cut = 137.55, trial = false, rideOut = false, crest = 10, catchTick = 25, launch = rideOut ? 228.5 : 219.68 } = {}) {
  let edgeRelease, step = 0, pop = -1, twice = -1, release = -1, lastSpin = -55;
  const done = new Set();
  function tap(s, at, key, when, fn) {
    if (s >= at && s < at + 2 && !done.has(key) && when) {
      done.add(key);
      fn();
    }
  }
  function walk(p, s, edges, loads, side) {
    for (const item of edges) {
      const [edge, two, before = early] = Array.isArray(item) ? item : [item];
      // On the strand the straight, single jumps use a later release
      // than on the ship. Leave explicit takeoffs (e.g. the powder) alone.
      let distance = side === 'q' && (!Array.isArray(item) || item[2] == null) ? before * .7 : before;
      // We start from rest on the vertical sling. Load the jump on the
      // moving deck and release near the red band after gaining speed.
      if (side === 'q' && edge === 163.2) distance = Math.min(distance, .64);
      // A flick is enough at the stripe. To leave a metre back on the
      // moving loads, start charging a quarter second out and release by
      // position. The cross sling can drift either way during that hold.
      const earlyStep = side === 'q' && edge >= 119 && !Array.isArray(item) && distance > .9;
      const load = earlyStep ? Math.max(hold,15) : hold;
      tap(s, edge - distance - load * .15, 'jump' + side + edge, p.grounded && step > pop, () => {
        edgeRelease = earlyStep ? edge - distance : undefined;
        pop = step + load;
        twice = two ? pop + double : -1;
      });
    }
    if (edgeRelease !== undefined && (s >= edgeRelease || !p.grounded || step > pop + 5)) {
      pop = step;
      edgeRelease = undefined;
    }
    for (const at of loads) tap(s, at - 2.25, 'spin' + side + at, step > lastSpin + 17, () => { lastSpin = step; });
    return { jump: edgeRelease !== undefined || step < pop || step >= twice && step < twice + 3 && twice >= 0, spin: step < lastSpin + 6 };
  }
  function ride(s, u, path, edges) {
    for (const at of edges) tap(s, at + ollie, 'ollie' + at, true, () => { release = step + 6; });
    const x = clamp((line(path, s + 16) - u) * .105, .83);
    return { x, y: Math.sqrt(1 - x*x), jump: step >= release && !done.has('ollie' + edges.at(-1)) };
  }
  // Turn across the pier and back again. On the dispatch boat, catch the switch on
  // the approach, pass on its forward side and spin the stack beyond it.
  function detour(p, s, u, port) {
    const name = port ? 'papers' : 'skiff';
    const cross = port ? -u : u;
    const across = name + 'landed';
    if (done.has(name) || (!done.has(name + 'out') && (s < (port ? 18.5 : 181.5) || s > (port ? 30 : 186)))) return;
    done.add(name + 'out');
    if (p.grounded && cross >= (port ? 11.3 : 10.1) && !done.has(across)) {
      if (port && s < 26) {
        if (step > lastSpin + 36) lastSpin = step;
        return { x: clamp((cross - 12.7) / 1.5, .55), y: 1, spin: step < lastSpin + 6 };
      }
      done.add(across);
    }
    const returning = done.has(across);
    if (returning && p.grounded && cross < (port ? 6.8 : 4.9)) {
      done.add(name);
      return;
    }
    const dir = returning ? -1 : 1;
    const goal = port ? (returning ? 26.92 : 23.03) : (returning ? 182.23 : 180.6);
    const ahead = clamp((goal - s) / 2.3, .58);
    const before = returning ? (port ? 11.28 : 9.68) : (port ? 5.5 : 3.66);
    if (dir * (cross - before) >= 0 && p.grounded && !done.has(name + dir)) {
      done.add(name + dir);
      pop = step + 5;
      twice = -1;
    }
    const spin = !returning && cross > (port ? 11.18 : 9.19);
    if (spin && step > lastSpin + 36) lastSpin = step;
    return { x: (port ? -1 : 1) * dir * Math.sqrt(1 - ahead*ahead), y: ahead, jump: step < pop, spin: step < lastSpin + 6 };
  }
  // Sail right over the lift on the way out. Both ropes require a fresh
  // press. Wait for the bell rope to come back over the centre line, climb
  // towards the last fruit, then jump right. On the pennant just load and go.
  let perch = 0, landed = 0, holding = 0;
  function climb(p, l, x) {
    const lift = l.movers[3];
    if (!perch && x >= 315.8 && p.pos.y >= 10 && !done.has('off')) {
      if (lift.mesh.position.y < 13.25) return {};
      perch = 1;
    }
    if (!perch) return null;
    if (p.state === 'rope') {
      const bell = p.ropeObj.anchor.x < 300;
      perch = bell ? 4 : 6;
      holding++;
      const up = bell && p.pos.y < 30.05;
      const waiting = x < (bell ? 291.7 : 314.08 + Math.min(1.26, p.ropeD * .255));
      return { x: 1, y: up ? 1 : 0, jump: holding > 3 && (holding < 22 || up || waiting) };
    }
    holding = 0;
    if (perch === 4 && p.grounded && p.pos.y > 28.6) perch = 5;
    // Double towards the shackle when the lower half is moving away.
    if (perch === 5) return { x: 1, jump: (x > 302 && x < 306.94) || (x > 310.24 && x < 310.84) };
    if (perch >= 4) return { x: 1 };
    if (step < landed + 10) return {};
    // Follow through the knot if it is swinging away. A short first
    // jump can also land on the bell platform just under the rope.
    if (perch === 3 && x < 293.2 && p.pos.y < 23) {
      if (p.grounded && step > pop + 12) pop = step + 12;
      return { x: clamp((291.7 - x) * .8, 1), jump: step < pop };
    }
    const [edge,goal,top] = [[], [314.9,308.25,21.2], [306.1,300,23.2], [297.8,289.5,25]][perch];
    const yard = 'yard' + perch;
    if (done.has(yard) && p.grounded && step > pop + 9 && x - goal < 2.65 && p.pos.y > top - .1) {
      perch++;
      landed = step;
      return {};
    }
    if (p.grounded && !done.has(yard) && x - edge < 1.55) {
      done.add(yard);
      pop = step + 5;
      twice = pop + 22;
    }
    return { x: p.grounded ? -1 : clamp((goal - x) * .89, 1),
      jump: step < pop || (step >= twice && step < twice + 3 && twice >= 0) };
  }

  let perchAge = 0, flightAge = 0, catchAge = 0, thirdAir = 0;
  function purchase(p,x) {
    if (p.ladderGrip) return { x:1, y:1 };
    if (p.state === 'rope') {
      const at = p.ropeObj.anchor.x;
      catchAge++;
      const key = 'swing' + at;
      // Load the jump and wait for the two ropes to come together.
      if (catchAge >= 19 && x > at + (at < 70 ? 1.18 : Math.min(1.32,p.ropeD*.29)) && p.pos.y > (at < 70 ? 9.2 : 10.76)) done.add(key);
      return { x:1, y: p.pos.y < (at < 70 ? 9.76 : 11.12) ? 1 : 0, jump: catchAge > 2 && !done.has(key) };
    }
    catchAge = 0;
    if (p.grounded && p.pos.y < 6.5 && x>75.3) return { x:1, y:1 };
    return { x:1 };
  }
  function broadside(p, l, x) {
    if (x>62.2 && x<80) return purchase(p,x);
    // One extra catch at the apex of the third air. Release Grind on the
    // red band, jump off the backstay, then press it afresh for the jib.
    // The mounted finish takes the other entry, from the sand below.
    if (rails && !rideOut && x > 205.9 && x < 242) {
      if (p.vertAir) thirdAir++;
      if (p.state === 'grind' && x < 223) done.add('backstay');
      if (done.has('backstay')) {
        const jumpAt = launch + ollie;
        if (x > 226 && p.state === 'grind') return grind(p);
        const steer = p.state === 'grind' ? grind(p) : { x: 1 };
        return { ...steer, grind: x < jumpAt - .32 || x > jumpAt + 3,
          jump: x > 213 && x < jumpAt };
      }
      if (thirdAir >= catchTick) return { x: 1, grind: true };
    }
    // Press and release again in each eastward hang. Do not generate a
    // sequence of world positions. A missed request takes another swing.
    if (x > 165.5 && x < 216.9) {
      perchAge = p.dropInPerch ? perchAge + 1 : 0;
      flightAge = p.vertAir ? flightAge + 1 : 0;
      return { x: 1, jump: (perchAge >= 8 && perchAge < 12) || (flightAge >= crest && flightAge < crest+4) };
    }
    if (rails && x >= 216.9 && x < 270 && p.freeSkate) {
      if (p.state === 'grind') return grind(p);
      const jump = x < (rideOut ? launch : 228.5);
      return { x: 1, jump, grind: x > 230 && x < 268.9 };
    }
    if (crystal && x > 280 && x < 324) {
      const up = climb(p, l, x);
      if (up) return up;
    }
    const lift = l.movers[3];
    // Start the run-up on the downstroke so the jump meets the load at its bottom.
    if (x >= 306 && x < 309 && !done.has('up')) {
      if (lift.mesh.position.y > 15.65 || lift.mesh.position.y < 9.65 || lift.lastDelta.y > 0) return {};
      done.add('up');
    }
    if (x >= 315.8 && x < 319.2 && !done.has('off')) {
      if (lift.mesh.position.y < 14.65) return {};
      done.add('off');
    }
    // Aim at the centre of the first stack. A spin at the leading corner
    // breaks the cases but can finish before it reaches the hinge.
    if (p.freeSkate) {
      if (rails && x > 269 && x < 277.13) return { x: 1 };
      return p.grounded ? { grab: true } : { x: 1 };
    }
    const go = { x: 1, ...walk(p, x, [
      ...(boxes ? [[41.72, true, .82]] : []), 62, 237, 245.9, 255, 263.75, 311, 321.3, 369.45,
      [407, true], 421.3,
    ], [14.8, 29.75, 52.1, 87.5, 99.5, 162.9, 276.69, 281.6, 298.5, 331.4, 340.35, 396.55], 'b') };
    // A slow landing on the sand can leave the last case between the board
    // and the leaf. Step off before swinging and take the remaining freight.
    if (x >= 275.3 && x < 279.5 && p.grounded && Math.abs(p.speed) < 1 && step > lastSpin + 35) {
      lastSpin = step;
      go.spin = true;
    }
    for (const guard of l.enemies) {
      if (!guard.alive || guard.flungVel || guard.kind !== 'grunt') continue;
      const at = guard.group.position;
      // On the loft, save the spin for the boxes. The patrol is on the deck below.
      if (Math.abs(at.y - p.pos.y) > 1.8) continue;
      if (Math.abs(at.z - p.pos.z) < 1.5 && at.x > x && at.x - x < 2.9 && step > lastSpin + 28) {
        lastSpin = step;
        go.spin = true;
      }
    }
    // Hit a raised bridge with a spin on contact. The gate holds the runner at the bank.
    for (const leaf of l.spinBridges) {
      const delta = leaf.pivot.position.x - x;
      if (delta > 0 && delta < 1.7 && !leaf.activated && step > lastSpin + 21) {
        lastSpin = step;
        go.spin = true;
      }
    }
    // Make one decision at the winch, then hold Right through all three weights.
    const c = l.crushers[0];
    if (x >= c.x - 6.9 && x < c.x && !done.has(c)) {
      const phase = ((l.time + c.phase) % c.cycle) / c.cycle;
      const running = p.speed > 8.5 && x < c.x - 6.5;
      if (running ? phase >= .70 || phase < .065 : phase >= .788 && phase < .90) done.add(c);
      else return {};
    }
    return go;
  }
  const high = [
    [0,0], [14,0], [23,1.9], [30,4.48], [44,4.48], [53,2.7], [63,4.5], [72,1.1],
    [80,-2.38], [84,-2.38], [95,0], [105,0], [113,-.91], [125,-.94], [134,-.2], [145,-.9],
    [152,-1.58], [175,-1.7], [193,0], [201,0],
  ];
  const cache = [[0,0],[14,0],[20,-3.7],[30,-4.3],[38,-4.75],[44,-5.35],
    [48,-5.35],[58,-3.6],[67,-2.4],[71,-1.8],[80,-2.3],[86,4.8],[94,4.65],[96,3.1],
    [102,0],[113,-.91],[125,-.94],[133,-2.65],[140,-2.6], ...high.filter(([s]) => s >= 145 && s <= 180),
    [186,-4.1],[189,-4.1],[195,0],[201,0]];
  const slip = [[200,0],[228,4.12],[236,3.9],[253,0],[295,0],[318,-4.7],[326,-4.7],
    [361,4.33],[370,4.33],[392,boxes ? 3.58 : 0],[405,boxes ? 3.58 : 0],[450,0],[468,-2],[487,-4.3],[497,-3.9],[534,-3.45],[543,-3],[557,0],[593,0]];
  const last = [[590,0],[614,0],[628,1.85],[634,2],[638,1],[644,-1.46],[651,-1.3],[665,-1.38],
    [670,-2.49],[676,-1.9],[686,0],[702,0]];
  const settle = [[590,0],[610,0],[616,-3.8],[619,-3.75],[627.7,1.8],
    ...last.filter(([s]) => s > 629 && s <= 665), [668,-1.6],[674,5.1],[677,4.6],[684,-1.5],[694,0]];
  function grind(p) {
    return { grind: true, x: clamp(-p.balance * 3.2 - p.balanceVel * .18, .9), y: 1 };
  }
  const stay = [[113,-1.6],[125,8.1],[128,7.52],[132,4.35],[135.5,2.67],[144,3.8],[156,7.84],[175,7.84],[189.3,2.19],[194,0],[200,0]];
  const tow = [[350,4.7],[368,5.55],[387,6.82],[472,-4.4],[485,-4.66],[510,-3.6]];
  const bank = [[616,0],[626,-1.49],[672,-1.49],[688,0]];
  let upGaff=0, upLadder=0, cutLeft=0;
  function escape(p, l) {
    const { s, u } = slipwayPosition(l, p.pos);
    // Catch the rising stay. Lean left through the release, then push
    // forward to meet the inside curve of the powder barge on the board.
    if (crossover && s >= cut && s < 143) {
      if (!cutLeft && p.state === 'grind') cutLeft = step;
      if (cutLeft) return step <= cutLeft+4 ? { x:-1, jump:step < cutLeft+4 } : { y:1 };
    }
    if ((!rails || cutLeft) && s >= 142.8 && s < 181.5) {
      perchAge = p.dropInPerch ? perchAge+1 : 0;
      flightAge = p.vertAir ? flightAge+1 : 0;
      return { x: boxes ? clamp((-3.57-u)*.58,.48) : 0, y:1,
        jump: (perchAge >= 8 && perchAge < 12) || (flightAge >= crest && flightAge < crest+4) };
    }
    if (boxes && s>=181.5 && s<186.6 && p.freeSkate) return {y:1};
    if ((!rails || cutLeft) && s >= 181.5 && s < 202 && p.freeSkate)
      return { x:clamp((.2-u)*.21, .62), y:1 };
    // Release Grind for the hop. The second catch needs a new press.
    if (rails && s>=157.8 && s<172.7) return { grind: s < 159.6 || s > 165.7, y: 1, jump: s < 160.4 + ollie };
    // Keep the mount press through either catch. An early grind finds
    // the rim before 135, so letting go here fires the ollie at the pad.
    if (rails && p.state === 'grind') return { ...grind(p), jump: s>310 || (s>=129 && s<157.8) };
    if (rails && s > 346 && s < 472 && p.freeSkate)
      return { ...ride(s, u, tow, []), grind: s >= 370.8 && s < 469 };
    if (s > 198 && s < 588 && p.freeSkate) return ride(s, u, slip, [418, 560.45]);
    if (rideOut && s >= 588 && p.freeSkate) {
      // Stay near the middle for the last checkpoint. Charge as it breaks.
      // Tap again alongside the loose load, then ollie off the lighter.
      const x = clamp((line(bank, s + 16) - u) * .105, .83);
      const jump = (s >= 610 && s < 627.45) || (s >= 634.4 && s < 637.4) || (s >= 648.8 && s < 651.8);
      return { x, y: Math.sqrt(1 - x*x), jump };
    }
    if (s >= 588 && p.freeSkate && p.grounded) return { grab: true };
    if (s >= 114 && s < 131 && p.ladderGrip) {
      if (rails && s<120 && u<2.5)
        return { x:1, jump:++upGaff>2 && upGaff<21 };
      if (rails && s<120 && u<6)
        return { x:1, jump:++upLadder>2 && upLadder<21 };
      return { y:1 };
    }
    if (rails && s >=114 && s <120 && upGaff>0 && u<7.09) return {x:1};
    if (rails && s >=114 && s <127 && u>=6) return {y:1};
    if (boxes) {
      const across = detour(p, s, u, true);
      if (across) return across;
    }
    // Aim just beyond the row. Swing through the edge of the switch and
    // carry the turn round its far side instead of running into its face.
    if (boxes && s >= 673 && !done.has('tally')) {
      if (u > -2.74) {
        if (step > lastSpin + 22) lastSpin = step;
        return { x: -1, y: clamp((675.4 - s) / 2.4, .63), spin: step < lastSpin + 6 };
      }
      done.add('tally');
    }
    if (s >= 196.2 && s < 214) return { y:1, jump:true };
    if (rails && s > 189 && s < 198 && p.freeSkate) return { y: 1 };
    if (rails && s >= 127 && s < 198) {
      const lateral = clamp((line(stay,s+2.2)-u)/2.43,.76);
      return { x: lateral, y: Math.sqrt(1-lateral*lateral), jump:s>=129 && s<137.6, grind: s >= 136 && s < 190.5, spin: s>193 && p.grounded && !p.freeSkate };
    }
    const path = s > 500 ? boxes ? settle : last : boxes ? cache : high;
    const xStick = clamp((line(path, s + 2.2) - u) / 3, .72);
    // Only the collection line turns left into the five boxes. A spin from
    // the direct line could just graze the last pair as the rider passed.
    return { x: xStick, y: Math.sqrt(1 - xStick*xStick), ...walk(p, s, [
      36.2, ...boxes ? [52.4, [91.6, false, 4.12]] : [47.4, 57], 66.7, 114, 125.4,
      628.55, 638.5, [652.9,true],
    ], [12.4, 30.6, 45.9, 104, 136, ...(boxes ? [187] : []), 195.5, 610, 618.25, 675], 'e') };
  }

  const sounding = [[141,1.38],[147,-.6],[152,-2.76],[164,-2.77],[172,-2.56]];
  let gripping = 0, launched = 0;
  function counterweight(p, s, u) {
    // Take the lid and still collect the four cases. Turn just before the far
    // edge so the spin starts on the deck, then cut back across to the rope.
    if (boxes && !done.has('past weight')) {
      if (p.grounded && p.pos.y > 3.14 && s < 144) done.add('on weight');
      if (s < 141.48) {
        const x = clamp((-2.43 - u) / 2.41, .8);
        return { x, y: Math.sqrt(1 - x*x), jump: s > 135.26 && s < 136.11 };
      }
      if (!done.has('on weight')) throw Error('Missed the timber cap');
      const y = clamp((143.22 - s) / 2.08, .65);
      tap(u, .86, 'spin weight', p.grounded, () => { lastSpin = step; });
      if (u > 2.17) done.add('past weight');
      return { x: Math.sqrt(1 - y*y), y, spin: step < lastSpin + 6 };
    }
    if (p.ladderGrip) return { y: 1 };
    if (p.state === 'rope') {
      const low = p.pos.y < 5.02;
      return { y: low ? 1 : 0, jump: ++gripping > 3 && (gripping < 22 || low) };
    }
    const x = clamp((line(sounding, s + 2.1) - u) / 2.23, .72);
    // The first catch is lower on the downstroke. If the knot lifts
    // above the jumper, double into it. Aim at the web on release.
    const jump = gripping ? ++launched >= 19 && launched < 23
      : (s > 151.21 && s < 152.73) || (s > 155.66 && s < 156.18);
    return { x, y: Math.sqrt(1 - x*x), jump };
  }

  // North stays up on screen throughout the folded part of the course.
  const boreLine = [[0,0],[154,0],[171,-.4],[192,-2.73],[201,-2.83],
    [247,2.76],[254,2.86],[297,-2.94],[314,-2.79],[337,-1.3],[365,0],[390,0],
    [401,0],[419,0],[427,0],[436,.35],[450,0],[524,0]];
  let shrouds=0;
  function cove(p,l,s) {
    if (p.ladderGrip) {
      if (rigging) {
        const ready = p.pos.y > 4.93 || shrouds;
        // Continue holding screen Right through the charge and release
        // on the high line. The freight run still takes the diagonal.
        const jump = !!ready && ++shrouds < 14;
        return rails && ready ? { x:1, jump } : { x:.71, y:.71, jump };
      }
      return { y:1 };
    }
    if (rails && p.state==='grind') return grind(p);
    if (p.freeSkate && !p.grounded && (s>442 || s>394 && p.pos.y > 5.6)) return {};
    if (p.freeSkate && p.grounded && (s<91 || s>=392))
      return {grab:true};
    if (s>=394.6 && s<397.3 && p.grounded) return {x:1};
    const aiming=s>110 && s<365 && p.freeSkate;
    const look=aiming ? Math.max(9,p.speed*.67) : 4.12;
    const u=rails && s>398 && s<446 ? line([[398,0],[410,4.73],[418,5],[437,5.78],[446,4.62]],s+look) : line(boreLine,s+look);
    const [x,z] = grotto.world(s+look,u);
    const dx=x-p.pos.x,dz=z-p.pos.z,r=Math.hypot(dx,dz);
    const go={x:dx/r,y:-dz/r};
    if (s>=117.75 && s<372) return {...go,jump:true};
    if (s>=372 && s<396.1 && p.freeSkate) return {...go,jump:s<390.1};
    if (rails && s>406 && s<445) return {...go,grind:true};
    return {...go,...walk(p,s,[[391,false,.72],[421,false,.61],[434.5,false,.7]],[114,379,508],'t')};
  }
  return function press(p, l) {
    step++;
    let { x, z } = p.pos, s = -z;
    if (x < -24 || s < 308) {
      const q = survey(port,p.pos), t = survey(grotto,p.pos);
      if (t.distance < q.distance && t.s>=0) return cove(p,l,t.s);
      x = q.u; s = q.s;
    } else if (s <= 327 || (s < 350 && !p.freeSkate)) {
      // Only a player on the reef can be this far east at this station.
      return { y: 1, spin: s > 315 && s < 319 && !p.freeSkate, jump:s>=319 };
    }
    if (trial && s < 14) {
      const aim = line([[0,0],[4,3.14],[6.3,3.14],[11,.1],[14,-1.12]],s+2.2);
      const steer = clamp((aim-x)/2.57,.68);
      return { x: steer, y: Math.sqrt(1-steer*steer), spin: s>5 && s<8.6 };
    }
    if (x > 449 || x > 320 && s > 565) return escape(p, l);
    if (x > 4 && s > 559.4) return broadside(p, l, x);
    if (s > 559.6 && x <= 4) return { x: 1 };
    if (rails && p.state === 'grind') return grind(p);
    if (rails && s > 254.85 && s < 325) {
      const lateral = clamp((line(hawser,s+2.5)-x)/1.87,.82);
      return { x: lateral, y: Math.sqrt(1-lateral*lateral), jump:s>=255.85 && s<256.6, grind:s>=258.6 && s<313, spin: s>321 && p.grounded && !p.freeSkate };
    }
    if (s > 327 && s < 527 && p.freeSkate) return ride(s, x, boxes ? freight : quay, [398.8, 459.6]);
    if (s >= 527) {
      if (p.freeSkate && p.grounded && s < 539) return { grab: true };
      if (s >= 540.5 && p.grounded && p.freeSkate) return { grab: true };
      if (boxes && s >= 540) {
        const steer = clamp((line(freight, s + 3.25) - x) / 2.6, .77);
        return { x: steer, y: Math.sqrt(1-steer*steer), ...walk(p, s, [], [546.86], 'q') };
      }
      return { y: 1, ...walk(p, s, [], x < -1.8 ? [546.86] : [], 'q') };
    }
    if (rigging && (boxes ? s > 130.71 : s >= 140) && s < 171) return counterweight(p, s, x);
    // Wait on fixed ground for the descending sling. Jump off it on the way up.
    const lift = l.movers[1];
    if (s >= 148.7 && s < 151 && (lift.mesh.position.y > 3.36 || lift.lastDelta.y > 0) && !done.has('board')) return {};
    if (s >= 148.7) done.add('board');
    if (s > 158.3 && s < 161 && lift.mesh.position.y < 4.75 && !done.has('leave')) return {};
    if (s >= 158.3) done.add('leave');
    if (boxes) {
      const across = detour(p, s, x, false);
      if (across) return across;
    }
    // Set up the weight on the cross sling. Waiting to turn entirely
    // in midair leaves us hanging on the near edge of the weighbeam.
    const target = rigging && boxes && s > 123 && s <= 130.71 ? -2.25 : line(boxes ? freight : quay, s + 2.2);
    const steer = clamp((target - x) / 3, .68);
    return { x: steer, y: Math.sqrt(1 - steer*steer), ...walk(p, s, boxes ? [...jumps, [262, false, 4.45]] : jumps, boxes ? [...spins, 110, 202.8, 316.2] : spins, 'q') };
  };
}

// Hold Down. Add Left, let go, add Right, let go, then hold Right
// around the pool and release Down at the waterline. These use only
// the visible marks on the three bends. No heading feedback.
export function downhillKeys(s, delay = 0, change = -1) {
  // The carve probe can move all six inputs, or just one press or release.
  const before = (mark, i) => s < mark + (change === -1 || change === i ? delay : 0);
  if (before(185.7, 0)) return [0,-1];
  if (before(202.58, 1)) return [-1,-1];
  if (before(252.56, 2)) return [0,-1];
  if (before(272.12, 3)) return [1,-1];
  if (before(332.5, 4)) return [0,-1];
  if (before(365.6, 5)) return [1,-1];
  return [1,0];
}

// Check direct and high routes with keyboard directions. Reconsider the
// bearing every tenth of a second. The two turns on the reef are simple holds.
export function keyboardPilot(options = {}) {
  const guide = pilot(options);
  let next = 0, x = 0, y = 0, onRail = false;
  const forward = side => side ? [side * Math.SQRT1_2, Math.SQRT1_2] : [0, 1];
  return (p, l) => {
    const q = guide(p, l);
    // Release the approach direction on a fresh catch before balancing.
    if (!onRail && p.state === 'grind') {
      x = 0;
      y = next = 1;
    }
    onRail = p.state === 'grind';
    const s = p.pos.x < -26 ? 0 : -p.pos.z;
    const chute = p.freeSkate && p.pos.x > -179 && p.pos.x < -95 && p.pos.z > -478 && p.pos.z < -248
      ? survey(grotto,p.pos).s : 0;
    if (chute > 158 && chute < 395) {
      // The last band points along the pool. Keep Right from the sand
      // through the takeoff instead of weaving into a diagonal ollie.
      [x,y] = downhillKeys(chute);
      next=0;
    } else if (options.crossover && p.state === 'grind' && q.x === -1 && !q.y) {
      // Keep the ollie pointed left through release. Resume W in the air.
      x = -1;
      y = next = 0;
    } else if (p.state === 'grind') {
      // Use taps for balance even on the two wires above the side-on hulls.
      if (next-- <= 0) {
        next = 5;
        [x, y] = forward(Math.abs(q.x ?? 0) < .16 ? 0 : Math.sign(q.x));
      }
    } else if (p.freeSkate && !p.grounded && p.pos.x > -106 && p.pos.x < -89) {
      // Stop carving down-screen once airborne. Down declines the net.
      x = 1; y = next = 0;
    } else if (p.freeSkate && p.pos.x < -81 && p.pos.x > -190 && (q.y < 0 || (q.x > .64 && p.pos.z > -337))) {
      if(next-- <= 0){
        next=5;
        const step=Math.PI/4, h=Math.atan2(p.axisF.x,-p.axisF.z);
        const a=Math.atan2(q.x ?? 0,q.y ?? 0);
        const delta=Math.atan2(Math.sin(a-h),Math.cos(a-h));
        const d=Math.abs(delta)<.104 ? Math.round(a/step) : delta>0 ? Math.ceil(a/step) : Math.floor(a/step);
        x=Math.round(Math.sin(d*step)); y=Math.round(Math.cos(d*step));
      }
    } else if (p.freeSkate && p.pos.x > 4 && p.pos.x < 445 && s > 551 && s < 569) {
      // In the cutaway D aims over a coping. W would put a spin on the hang.
      x = Math.sign(q.x ?? 0);
      y = next = 0;
    } else if (!q.x && !q.y) {
      x = y = next = 0;
    } else if (p.freeSkate && !p.grounded) {
      [x, y] = forward(0);
      next = 0;
    } else if (next-- <= 0) {
      next = 5;
      if (p.freeSkate) {
        // Take account of the board's current heading as the slipway bends.
        const up = p.boardInputBasis(l);
        const heading = -up.z * p.axisF.x + up.x * p.axisF.z;
        const error = (q.x ?? 0) - heading * .81;
        [x, y] = forward(Math.abs(error) < .124 ? 0 : Math.sign(error));
      } else {
        const u = q.x ?? 0, v = q.y ?? 0;
        const threshold = Math.max(Math.abs(u), Math.abs(v)) * Math.tan(Math.PI / 8);
        x = Math.abs(u) >= threshold ? Math.sign(u) : 0;
        y = Math.abs(v) >= threshold ? Math.sign(v) : 0;
        if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      }
    }
    return { ...q, x, y };
  };
}
