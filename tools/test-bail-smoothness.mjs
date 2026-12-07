import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A fall and a get-up are seen as movement, never as a jump. Every bail-lab incident is run a step at a time, and
// what is DRAWN is measured (the rig's joints in the world), at each step and at the poses the renderer draws
// between two steps:
//  - BETWEEN STEPS: the renderer draws a pose part way between two steps by moving every object's position and
//    turn. What it draws is on the straight line between the two steps' poses (a matrix written once a step, or a
//    parent turned under a child, draws the whole of him a step ahead of his own limbs in every frame between).
//  - THE WHOLE OF HIM is not thrown: his joints' centre does not change pace in one step by more than a blow
//    does. A landing or a wall changes the game's own point and him together; where the game only puts that point
//    somewhere in a step (clear of a stair's riser, back from a wall) he does not go with it.
//  - THE SKIN'S CLEARANCE (the whole of him raised to keep what is drawn out of the floor) is a hand's breadth at
//    the most and never arrives or leaves in a step.
//  - GETTING UP, no joint is thrown: a knee does not go from over his hip to under it, a held foot or hand does
//    not jump, and what he arrives at is what the game draws in the next step.
//  - WHAT IS DRAWN IS WHAT IS SOLVED: his pelvis, hips and shoulders are where the solver has them.
//  - HIS HANDS, HIS FEET AND HIS HEAD DO NOT FLICKER: none of them is turned most of a quarter turn in a step, and
//    none is turned one way and back the next step, again and again. (Where his joints are says nothing of this: a
//    shoe half a metre long, turning a quarter of the way round and back about its own ankle in each step, moves no
//    joint at all. One shoe did that through the whole of every fall.)
const NAMES = ['pelvis', 'head', 'right shoulder', 'right elbow', 'right hand', 'left shoulder', 'left elbow', 'left hand',
  'right hip', 'right knee', 'right foot', 'left hip', 'left knee', 'left foot'];
const LIMITS = {
  /** Between two steps: the most any joint is off the straight line (m), at the worst and on average. */
  between: 0.16, betweenMean: 0.009,
  /** The whole of him thrown in a step, the game's point's own part and the skin's taken out (m). */
  thrown: 0.26,
  /** The skin's clearance: its most, and the most it changes pace in a step (m). */
  lift: 0.075, liftStep: 0.07,
  /** Getting up: the most a joint is thrown about his centre in a step (m). */
  riseLimb: 0.26,
  /** Handed back: the most the whole of him is thrown in the steps round the end of the get-up (m). */
  handOver: 0.14,
  /** Drawn against solved: his pelvis, hips and shoulders, from a quarter of a second into a fall (m). */
  seated: 0.025,
  /** His hands, feet and head: the most one is turned in a step (degrees), and how many times in a fall and a get-up
   * one is turned a fair way (`flick` degrees or more) and more than half of that back in the next step. */
  endTurn: 90, endFlicks: 4, flick: 17,
};
/** His head, his hands and his feet, among NAMES. */
const ENDS = [1, 4, 7, 10, 13];
await withSkateRuntime(async ({ THREE, server, Player, Level, CONST }) => {
  const { BailTrial, yard, yardTrials } = await server.ssrLoadModule('/src/bailLab/trials.ts');
  const scene = new THREE.Scene(), level = new Level(scene, { id: 'bail-yard', name: yard.name, data: yard });
  const p = new Player(scene), trial = new BailTrial(p, level, 'rear');
  const input = makeInput({ inventoryHeld: true });
  p.rawInput = input;
  p.bailPhysics = 'active';
  const read = () => {
    p.group.updateMatrixWorld(true);
    const joints = p.ragdollPoseJoints();
    return NAMES.map((_, i) => joints[i].getWorldPosition(new THREE.Vector3()));
  };
  const centre = (points) => points.reduce((sum, v) => sum.add(v), new THREE.Vector3()).multiplyScalar(1 / points.length);
  // (how each of his ends is turned in the world. He is drawn in a frame that is not square, and what is read off a
  // joint in it is a little short of a turn: it is made one.)
  const facing = () => {
    const joints = p.ragdollPoseJoints();
    return ENDS.map((i) => joints[i].getWorldQuaternion(new THREE.Quaternion()).normalize());
  };
  // (the turn from one to the next, as a vector along its axis, in radians)
  const turned = (from, to) => {
    const d = to.clone().multiply(from.clone().invert());
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const sine = Math.hypot(d.x, d.y, d.z);
    return new THREE.Vector3(d.x, d.y, d.z).multiplyScalar(sine > 1e-9 ? (2 * Math.atan2(sine, d.w)) / sine : 0);
  };
  const cm = (metres) => (metres * 100).toFixed(1) + ' cm';
  for (const name of Object.keys(yardTrials).filter((key) => key !== 'free')) {
    trial.reset(name);
    input.moveY = name === 'drop' ? 1 : 0;
    p.commitRenderStep(level);
    const steps = [];
    let first = -1, previous = read(), faced = facing();
    for (let frame = 0; frame < 420; frame++) {
      trial.tick(CONST.fixedStep, input);
      p.commitRenderStep(level);
      const points = read(), faces = facing();
      const turns = faces.map((q, k) => turned(faced[k], q));
      faced = faces;
      if (p.isBailing && first < 0) first = frame;
      const rising = p.isBailing && p.bailRecoverT >= 0;
      const phase = !p.isBailing ? (first >= 0 ? 'after' : 'before') : rising ? 'rise' : 'fall';
      let between = 0, betweenJoint = '';
      if (first >= 0) {
        for (const alpha of [0.25, 0.5, 0.75]) {
          p.applyRenderInterpolation(alpha);
          const drawn = read();
          p.restoreRenderPose();
          for (let i = 0; i < drawn.length; i++) {
            const miss = drawn[i].distanceTo(previous[i].clone().lerp(points[i], alpha));
            if (miss > between) { between = miss; betweenJoint = NAMES[i]; }
          }
        }
        p.group.updateMatrixWorld(true);
      }
      let seated = 0, seatedJoint = '';
      const rig = p.articulated;
      if (rig?.active && p.ragActive && rig.posedPhysics && rig.body.age > 0.25) {
        const lift = p.bailSupportOffset ?? 0;
        for (const i of [0, 2, 5, 8, 11]) {
          const off = Math.hypot(points[i].x - rig.body.points[3 * i], points[i].y - lift - rig.body.points[3 * i + 1], points[i].z - rig.body.points[3 * i + 2]);
          if (off > seated) { seated = off; seatedJoint = NAMES[i]; }
        }
      }
      steps.push({ step: frame, phase, points, centre: centre(points), root: p.pos.clone(), lift: p.bailSupportOffset ?? 0,
        between, betweenJoint, seated, seatedJoint, turns, physical: !!(rig?.active && p.ragActive), stumble: p.bailStagger.active });
      previous = points;
    }
    assert.ok(first > 0, `${name}: fixture: he fell`);
    const last = steps.findLastIndex((s) => s.phase !== 'after' && s.phase !== 'before');
    const rows = steps.slice(Math.max(1, first), Math.min(steps.length - 1, last + 20));
    let betweenSum = 0;
    const worst = { between: 0, thrown: 0, lift: 0, liftStep: 0, riseLimb: 0, handOver: 0, seated: 0, endTurn: 0 }, where = {};
    let flicks = 0, flicked = '';
    const note = (key, value, text) => { if (value > worst[key]) { worst[key] = value; where[key] = text; } };
    for (const s of rows) {
      const i = steps.indexOf(s), a = steps[i - 1], b = steps[i + 1], at = `step ${s.step - first}, ${s.phase}`;
      betweenSum += s.between;
      note('between', s.between, `${s.betweenJoint} at ${at}`);
      note('seated', s.seated, `${s.seatedJoint} at ${at}`);
      const lifted = b.lift - 2 * s.lift + a.lift;
      const body = b.centre.clone().sub(s.centre).sub(s.centre.clone().sub(a.centre));
      // (thrown: he neither goes on as he was going, nor changes pace as the game's own point does in that step.
      // A landing changes both; a point put somewhere else by collision changes only the point.)
      const alone = body, own = body.clone().sub(b.root.clone().sub(s.root).sub(s.root.clone().sub(a.root)));
      if (s.phase !== 'after') {
        note('thrown', Math.min(alone.length(), own.length()), at);
        // (the classic seating of the stumbling steps and of the steps after a get-up is not the active rig's skin)
        const rigs = (x) => x.physical || x.phase === 'rise';
        if (rigs(s)) note('lift', Math.abs(s.lift), at);
        if (rigs(a) && rigs(s) && rigs(b)) note('liftStep', Math.abs(lifted), at);
      }
      if (s.phase === 'rise' && b.phase === 'rise' && a.phase === 'rise')
        for (let k = 0; k < NAMES.length; k++) {
          const before = s.points[k].clone().sub(s.centre).sub(a.points[k].clone().sub(a.centre));
          const after = b.points[k].clone().sub(b.centre).sub(s.points[k].clone().sub(s.centre));
          note('riseLimb', after.sub(before).length(), `${NAMES[k]} at ${at}`);
        }
      if (s.phase !== 'after' && a.phase !== 'after' && a.phase !== 'before')
        s.turns.forEach((turn, k) => {
          const angle = turn.length() * 180 / Math.PI, last = a.turns[k], lastAngle = last.length() * 180 / Math.PI;
          note('endTurn', angle / 100, `${NAMES[ENDS[k]]} at ${at}`);
          if (angle >= LIMITS.flick && lastAngle >= LIMITS.flick && turn.dot(last) < -0.5 * turn.length() * last.length()) {
            flicks++;
            flicked ||= `${NAMES[ENDS[k]]} at ${at}`;
          }
        });
      if (s.phase !== b.phase && (b.phase === 'after' || s.phase === 'after') || (s.phase === 'rise' && b.phase === 'after') || (a.phase === 'rise' && s.phase === 'after'))
        note('handOver', body.length(), at);
    }
    const mean = betweenSum / rows.length;
    // (node tools/test-bail-smoothness.mjs --where: which joint and which step each of these was at)
    const degrees = (worst.endTurn * 100).toFixed(0) + '°';
    if (process.argv.includes('--where')) console.log(`  ${name}: ` + Object.entries(where).map(([key, text]) => `${key} ${key === 'endTurn' ? degrees : cm(worst[key])} (${text})`).join('; ') + `; flicks ${flicks}${flicked ? ' (first: ' + flicked + ')' : ''}`);
    assert.ok(worst.between < LIMITS.between && mean < LIMITS.betweenMean,
      `${name}: what is drawn between two steps is on the line between them (${cm(worst.between)} off at the worst, ${where.between}; ${cm(mean)} on average)`);
    assert.ok(worst.thrown < LIMITS.thrown, `${name}: the whole of him is not thrown in a step (${cm(worst.thrown)}, ${where.thrown})`);
    assert.ok(worst.lift < LIMITS.lift && worst.liftStep < LIMITS.liftStep,
      `${name}: his skin's clearance is a hand's breadth and is eased (${cm(worst.lift)} at the most, ${where.lift}; changed pace by ${cm(worst.liftStep)} in a step, ${where.liftStep})`);
    assert.ok(worst.riseLimb < LIMITS.riseLimb, `${name}: getting up, no joint is thrown (${cm(worst.riseLimb)}, ${where.riseLimb})`);
    assert.ok(worst.handOver < LIMITS.handOver, `${name}: he is handed back where the game draws him next (${cm(worst.handOver)}, ${where.handOver})`);
    assert.ok(worst.seated < LIMITS.seated, `${name}: his trunk is drawn where it is solved (${cm(worst.seated)} off, ${where.seated})`);
    assert.ok(worst.endTurn * 100 < LIMITS.endTurn, `${name}: no hand, foot or head is turned most of a quarter turn in a step (${degrees}, ${where.endTurn})`);
    assert.ok(flicks <= LIMITS.endFlicks, `${name}: no hand, foot or head flickers (turned one way and back in the next step ${flicks} times; first: ${flicked})`);
    console.log(`bail smoothness, ${name}: between steps ${cm(worst.between)} at the worst (${cm(mean)} mean); thrown ${cm(worst.thrown)}; skin ${cm(worst.lift)}, ${cm(worst.liftStep)} a step; get-up joints ${cm(worst.riseLimb)}; handed back ${cm(worst.handOver)}; trunk ${cm(worst.seated)} off the solver; hands, feet and head ${degrees} a step at the most, ${flicks} flicker${flicks === 1 ? '' : 's'}`);
  }
}, { animationScheme: 'D' });
console.log('bail smoothness: pass');
