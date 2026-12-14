import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

// A LEDGE met on the board is gone up with the board (BOARD_LEDGE in src/player.ts): he is not
// taken off it to hang there, and a top he could have run up on foot does not stop him.
//  - A top between a kerb and his chest (0.27..1.25 m over his wheels) is CLAMBERED: ridden into
//    on the ground, or met in a board air that came up short of it. A hand on the top, the deck
//    in the other, up and over, and the deck is back under his feet as he comes down on the top.
//  - A lip over that, within the reach a ledge was always caught at, is a LEDGE GRAB with the
//    board, in the air only: one hand on the lip, his feet on the face, up and over the same way.
//  - Both keep him skating: he is on the board in every sense but the picture the whole way
//    (never the on-foot hang), and he rides on along the top at about the pace he came with.
//  - What is not a ledge is not gone up, and what was asked for another way is answered that
//    way: a kerb, a top too high for the ground, a wall with no top in reach, a top too thin or
//    with something standing on it, a bar along its lip, a slow roll into it, a glancing line,
//    Grind held, a level that has no ledge grabs or keeps him on the board, and anyone on foot.
//  - Met in the middle of a trick it has all of him: a deck mid-flip is caught in his hand and
//    the spin it was begun with is over, as is one he was in on the ground; no trick of the air
//    before it is landed through it. A grab he has not finished letting go of keeps its own ending.
//  - An ollie popped right at the wall is one movement too: the deck is taken up from where the
//    ride had it, its nose in the face, and is not thrown up the face on its way to his hand.
const FACE_Z = -24, FLOOR = 0;
const LANES = [
  ['kerb', 0.2], ['shin', 0.3], ['knee', 0.6], ['waist', 1.0], ['chest', 1.2], ['head', 1.6],
  ['over', 2.0], ['high', 2.4], ['tall', 3.0], ['wall', 5.5],
  ['thin', 1.0], ['topped', 1.0], ['barred', 1.0], ['open', 0],
  ['bank', 1.5], ['bankStep', 1.8],
];
const laneX = name => -168 + LANES.findIndex(lane => lane[0] === name) * 24;
const laneTop = name => LANES.find(lane => lane[0] === name)[1];
const data = { v: 1, name: 'Board ledges', spawn: [0, .1, 12], killY: -30, components: [
  { t: 'platform', p: [0, FLOOR - .5, 0], s: [420, 1, 240] },
  // (each ledge: 10 m wide, its face at FACE_Z looking back up the lane, its top 60 m deep)
  ...LANES.filter(([name, h]) => h > 0 && name !== 'thin').map(([name, h]) => ({ t: 'platform', p: [laneX(name), FLOOR + h / 2, FACE_Z - 30], s: [10, h, 60] })),
  // The same 6 m approach as Side Platform Lab, flush or with a real 30 cm step.
  ...['bank', 'bankStep'].map(name => ({ t: 'ramp', p: [laneX(name), FLOOR, FACE_Z + 3], w: 10, len: 6, rise: 1.5 })),
  // A wall with a top too thin to ride away along.
  { t: 'platform', p: [laneX('thin'), FLOOR + .5, FACE_Z - .25], s: [10, 1, .5] },
  // Something standing on the top, just inside its lip.
  { t: 'platform', p: [laneX('topped'), FLOOR + 1 + .7, FACE_Z - .9], s: [10, 1.4, .4] },
  // A bar along the lip, over the top.
  { t: 'rail', p: [laneX('barred'), FLOOR + 1.8, FACE_Z - .3], len: 10, yaw: 90 },
  { t: 'gate', p: [0, 0, 100] },
] };
const levelEntry = { id: '__board_ledge', name: data.name, data };
const bytes = await readFile(new URL('../public/characters/three-finger-hand/three-finger-hand.glb', import.meta.url));
const hand = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');

await withSkateRuntime(async ({ THREE, server, player: p, level, CONST, TUNING }) => {
  const { setLegacyBoardRulesReplay, setLegacyBoardClimbReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  p.competitionMode = false; p.endlessDeaths = true;
  const dt = CONST.fixedStep;
  const place = (x, z, hx, hz, skate, speed) => {
    p.respawn(level, true, false, { position: new THREE.Vector3(x, FLOOR + 0.05, z), heading: new THREE.Vector3(hx, 0, hz) });
    p.pos.set(x, FLOOR, z); p.prevPos.copy(p.pos); p.state = 'ride'; p.grounded = true; p.groundHit = p.queryGround(level);
    p.invulnTimer = 0;
    const n = Math.hypot(hx, hz);
    p.axisF.set(hx / n, 0, hz / n); p.axisL.set(p.axisF.z, 0, -p.axisF.x);
    p.freeSkate = p.skateOn = skate; p.speed = speed;
    p.walkVelocity.set(skate ? 0 : hx / n * speed, 0, skate ? 0 : hz / n * speed);
  };
  // (`frames` steps; with `settle`, on past them until a move that is under way is over, and that many steps more)
  const run = (frames, input, settle = 0) => {
    const seen = { bail: -1, moves: 0, moving: false, moveFrames: 0, kinds: new Set(), carried: 0, owned: false, hints: new Set(), states: new Set(),
      offBoard: 0, minZ: Infinity, maxY: -Infinity, deaths: p.totalDeaths, frames: 0, entry: Math.abs(p.speed), slowest: Infinity,
      flipped: false, spun: false, grabbed: false, tricked: 0 };
    let after = settle;
    for (let i = 0; i < frames || (settle > 0 && i < 900 && (p.boardLedge || after-- > 0)); i++) {
      const state = makeInput(typeof input === 'function' ? input(i) : input); p.rawInput = state;
      p.step(dt, state, level); level.update(dt);
      seen.frames++;
      assert.equal(p.ledgeCameraSupported, !!p.boardLedge, 'ledge look must follow the active grab or clamber');
      if (p.isBailing && seen.bail < 0) seen.bail = i;
      if (p.boardLedge && !seen.moving) { seen.moves++; seen.entry = Math.abs(p.speed); }
      seen.moving = !!p.boardLedge;
      if (p.boardLedge) { seen.moveFrames++; seen.kinds.add(p.boardLedge.kind); seen.slowest = Math.min(seen.slowest, Math.abs(p.speed)); }
      // (the trick he was in before it, and any he is still in as he goes up it)
      if (p.boardLedge) { if (p.spinning || p.flipT > 0 || p.grabPhase !== 'none') seen.tricked++; }
      else if (seen.moves === 0) { seen.flipped ||= p.flipT > 0; seen.spun ||= p.spinning; seen.grabbed ||= p.grabPhase !== 'none'; }
      seen.carried = Math.max(seen.carried, p.boardLedgeCarry);
      seen.owned ||= p.boardLedgeOwnsRide;
      seen.hints.add(p.animationClipHint);
      seen.states.add(p.state);
      if (!p.freeSkate) seen.offBoard++;
      if (seen.bail < 0) { seen.minZ = Math.min(seen.minZ, p.pos.z); seen.maxY = Math.max(seen.maxY, p.pos.y); }
    }
    seen.died = p.totalDeaths > seen.deaths;
    return seen;
  };
  const say = r => `${r.moves} moves [${[...r.kinds]}] over ${r.moveFrames} steps, bail ${r.bail}, states ${[...r.states]}, ends ${p.state}${p.grounded ? ' grounded' : ''}${p.freeSkate ? ' on the board' : ' on foot'} at y ${p.pos.y.toFixed(2)} z ${p.pos.z.toFixed(2)}, ${p.speed.toFixed(2)} m/s`;
  // He went up it with the board, and rides on along its top.
  const wentUp = (label, r, kind, top, clip, keeps, pace) => {
    assert.equal(r.bail, -1, `${label}: bailed (${say(r)})`);
    assert.ok(r.moves === 1 && r.kinds.size === 1 && r.kinds.has(kind), `${label}: not one ${kind} (${say(r)})`);
    assert.ok(r.owned && r.carried > 0.95, `${label}: the deck was not in his hand through it (${r.carried.toFixed(2)})`);
    assert.ok(r.hints.has(clip), `${label}: ${clip} was never asked for`);
    assert.ok(r.offBoard === 0 && !r.states.has('hang') && !r.states.has('climb'), `${label}: he was taken off the board (${say(r)})`);
    assert.ok(p.freeSkate && p.state === 'ride' && p.grounded && !r.died, `${label}: not riding after it (${say(r)})`);
    assert.ok(Math.abs(p.pos.y - top) < 0.05 && p.pos.z < FACE_Z - 0.6, `${label}: not on its top (${say(r)})`);
    assert.ok(Math.abs(p.speed) >= keeps * pace, `${label}: he was slowed by it (${Math.abs(p.speed).toFixed(2)} of ${pace} m/s)`);
  };
  const notGoneUp = (label, r) => assert.ok(r.moves === 0 && !r.owned && r.carried === 0 && !r.hints.has('player.board-clamber') && !r.hints.has('player.board-ledge-grab'), `${label}: gone up with the board (${say(r)})`);
  let checks = 0;

  // ---- ridden into on the ground: clambered
  for (const speed of [6, 10, 16, 24]) {
    place(laneX('waist'), FACE_Z + 7, 0, -1, true, speed);
    const r = run(Math.ceil(9 / speed * 60), {}, 30);
    wentUp(`skating at ${speed} into a 1.0 m ledge`, r, 'clamber', 1.0, 'player.board-clamber', 0.9, Math.min(speed, 16));
    // A 1 m vault has a full load, push and flight at every approach speed.
    assert.ok(r.moveFrames >= 50 && r.moveFrames <= 52, `skating at ${speed}: the clamber takes ${r.moveFrames} steps`);
    assert.ok(r.slowest > 1.5, `skating at ${speed}: he all but stops in it (${r.slowest.toFixed(2)} m/s at its slowest)`);
    checks++;
  }
  for (const name of ['shin', 'knee', 'chest']) {
    place(laneX(name), FACE_Z + 7, 0, -1, true, 10);
    const r = run(60, {}, 30);
    wentUp(`skating at 10 into a ${laneTop(name)} m ledge`, r, 'clamber', laneTop(name), 'player.board-clamber', 0.9, 10);
    checks++;
  }
  // Coming at it on a slant he goes up it on his own line.
  place(laneX('waist') + 3, FACE_Z + 5, -0.6, -1, true, 10);
  let r = run(60, {}, 30);
  wentUp('skating at 10 into a 1.0 m ledge on a slant', r, 'clamber', 1.0, 'player.board-clamber', 0.9, 10);
  assert.ok(p.pos.x < laneX('waist') + 0.6, `on a slant: he kept his line over it (x ${p.pos.x.toFixed(2)})`);
  checks++;

  // ---- ...and what is not
  place(laneX('kerb'), FACE_Z + 7, 0, -1, true, 10);
  r = run(60, {}, 30);
  notGoneUp('a 0.2 m kerb', r);
  place(laneX('waist'), FACE_Z + 2.2, 0, -1, true, 2);
  r = run(120, {});
  notGoneUp('a roll at 2 m/s into a 1.0 m ledge', r);
  assert.ok(r.bail < 0 && p.freeSkate && p.pos.y < 0.3 && r.minZ > FACE_Z + 0.4, `a slow roll into it is stopped by it, on the board (${say(r)})`);
  for (const name of ['head', 'over', 'wall']) {
    place(laneX(name), FACE_Z + 7, 0, -1, true, 8);
    r = run(80, {});
    notGoneUp(`from the ground, a ${laneTop(name)} m ledge`, r);
    assert.ok(r.maxY < 0.5 && r.minZ > FACE_Z + 0.4, `from the ground a ${laneTop(name)} m ledge is a wall (${say(r)})`);
    checks++;
  }
  for (const name of ['thin', 'topped', 'barred']) {
    place(laneX(name), FACE_Z + 7, 0, -1, true, 8);
    r = run(80, {});
    notGoneUp(`a ${name} top`, r);
    checks++;
  }
  // A glancing line is turned along the face, as it was.
  place(laneX('waist') + 4, FACE_Z + 3, -1, -0.5, true, 10);
  r = run(50, {});
  notGoneUp('a glancing line', r);
  // Grind held asks for the face itself.
  place(laneX('waist'), FACE_Z + 7, 0, -1, true, 10);
  r = run(60, { grindHeld: true });
  notGoneUp('Grind held', r);
  // On foot it is his own two hands' business, as it was.
  place(laneX('waist'), FACE_Z + 7, 0, -1, false, 0);
  r = run(100, { moveY: 1 });
  notGoneUp('a run at it on foot', r);
  // A level that has no ledge grabs, and one that keeps him on the board.
  level.ledgeGrabs = false;
  place(laneX('waist'), FACE_Z + 7, 0, -1, true, 10);
  r = run(60, {});
  level.ledgeGrabs = true;
  notGoneUp('a level with no ledge grabs', r);
  // A skate park starts him on the board and lets him off it, like any course: he goes up its ledges
  // with the board. A take recorded before parks let him off the board still plays by the rule it was
  // made under, which kept him on it (Level.alwaysSkate).
  level.skatepark = true;
  assert.ok(level.mountedStart && !level.alwaysSkate, 'fixture: a skate park starts him mounted and does not keep him there');
  place(laneX('waist'), FACE_Z + 7, 0, -1, true, 10);
  r = run(60, {}, 30);
  wentUp('skating at 10 into a 1.0 m ledge in a skate park', r, 'clamber', 1.0, 'player.board-clamber', 0.9, 10);
  setLegacyBoardRulesReplay(true);
  assert.ok(level.alwaysSkate, 'fixture: a take from before the board rules keeps a skate park always-skate');
  place(laneX('waist'), FACE_Z + 7, 0, -1, true, 10);
  r = run(60, {});
  setLegacyBoardRulesReplay(false);
  level.skatepark = false;
  notGoneUp('an always-skate park', r);
  checks += 8;

  // ---- met in a board air
  // (X pressed `from` m out from the face and held for `hold` steps)
  const ollie = (name, speed, hold, from, extra = {}) => {
    place(laneX(name), FACE_Z + from + 0.56, 0, -1, true, speed);
    return run(100, i => ({ jumpHeld: i < hold, jumpPressed: i === 0, jumpReleased: i === hold, ...(typeof extra === 'function' ? extra(i) : extra) }), 30);
  };
  // Recordings made before the longer moves must still meet their next
  // input on the same simulation tick.
  setLegacyBoardClimbReplay(true);
  try {
    place(laneX('waist'), FACE_Z + 7, 0, -1, true, 10);
    assert.equal(run(100, {}, 30).moveFrames, 28);
    assert.equal(ollie('high', 10, 12, 4).moveFrames, 30);
    checks += 2;
  } finally { setLegacyBoardClimbReplay(false); }
  // An ollie that comes up short of a top: clambered from the air.
  r = ollie('head', 10, 8, 4);
  wentUp('an ollie short of a 1.6 m top', r, 'clamber', 1.6, 'player.board-clamber', 0.9, 10);
  r = ollie('chest', 10, 2, 2.2);
  wentUp('a tapped ollie short of a 1.2 m top', r, 'clamber', 1.2, 'player.board-clamber', 0.9, 10);
  // (...as is a top over his head on the ground that a full ollie brings down to his chest)
  r = ollie('over', 10, 10, 4);
  wentUp('a full ollie short of a 2.0 m top', r, 'clamber', 2.0, 'player.board-clamber', 0.9, 10);
  checks += 3;
  // A lip over his chest as he meets it: caught, and gone up, with the board.
  for (const [name, speed, hold, from] of [['over', 10, 2, 2.2], ['high', 10, 12, 4], ['high', 14, 12, 5], ['high', 6, 12, 3], ['tall', 10, 14, 4]]) {
    r = ollie(name, speed, hold, from);
    // (it costs him a little of his pace: he is let go at 85% of what he met it with)
    wentUp(`an ollie at ${speed} to a ${laneTop(name)} m lip`, r, 'grab', laneTop(name), 'player.board-ledge-grab', 0.75, speed);
    assert.ok(r.moveFrames >= 61 && r.moveFrames <= 75, `an ollie at ${speed} to a ${laneTop(name)} m lip: the grab takes ${r.moveFrames} steps`);
    checks++;
  }
  // One that clears the top is an ollie onto it.
  r = ollie('knee', 10, 12, 4);
  notGoneUp('an ollie that clears a 0.6 m top', r);
  assert.ok(r.bail < 0 && p.freeSkate && Math.abs(p.pos.y - 0.6) < 0.05, `an ollie that clears a 0.6 m top lands on it (${say(r)})`);
  // A wall with no top in reach is a wall.
  r = ollie('wall', 10, 12, 4);
  notGoneUp('an ollie into a 5.5 m wall', r);
  // Grind held in the air asks for the face (a wallride), and a level with no ledge grabs has none on the board either.
  r = ollie('high', 10, 12, 4, { grindHeld: true });
  notGoneUp('an ollie to a 2.4 m lip with Grind held', r);
  level.ledgeGrabs = false;
  r = ollie('high', 10, 12, 4);
  level.ledgeGrabs = true;
  notGoneUp('an ollie to a 2.4 m lip in a level with no ledge grabs', r);
  checks += 4;

  // ---- met in the middle of a trick
  // A flip begun as he comes to it (Square, `at` steps after X): the deck is caught in his hand, and neither the flip
  // nor the spin it was begun with goes on through the move.
  for (const [name, hold, from, at, kind, clip] of [['head', 8, 4, 12, 'clamber', 'player.board-clamber'], ['high', 12, 4, 14, 'grab', 'player.board-ledge-grab']]) {
    r = ollie(name, 10, hold, from, i => ({ spinPressed: i === at, spinHeld: i === at }));
    assert.ok(r.flipped && r.spun, `a flip into a ${laneTop(name)} m ledge: fixture, no flip was begun before it (${say(r)})`);
    wentUp(`a flip into a ${laneTop(name)} m ledge`, r, kind, laneTop(name), clip, 0.75, 10);
    assert.equal(r.tricked, 0, `a flip into a ${laneTop(name)} m ledge: he is still in it as he goes up (${r.tricked} steps)`);
    checks++;
  }
  // A spin he is in on the ground as he rides into one is over as he steps off for it.
  place(laneX('waist'), FACE_Z + 7, 0, -1, true, 10);
  r = run(60, i => ({ spinPressed: i === 28, spinHeld: i === 28 }), 30);
  assert.ok(r.spun, `a spin into a 1.0 m ledge: fixture, he was not spinning before it (${say(r)})`);
  wentUp('a spin into a 1.0 m ledge', r, 'clamber', 1.0, 'player.board-clamber', 0.9, 10);
  assert.equal(r.tricked, 0, `a spin into a 1.0 m ledge: he is still spinning as he goes up (${r.tricked} steps)`);
  // A grab let go in time before it is not landed through it: its burst is not paid on the top.
  r = ollie('head', 10, 8, 4, i => ({ grabHeld: i >= 9 && i < 12, grabPressed: i === 9 }));
  assert.ok(r.grabbed, `a grab let go before a 1.6 m ledge: fixture, no grab was taken (${say(r)})`);
  wentUp('a grab let go before a 1.6 m ledge', r, 'clamber', 1.6, 'player.board-clamber', 0.9, 10);
  assert.ok(Math.abs(p.speed) < 12.5, `a grab let go before a 1.6 m ledge: its burst was paid on the top (${Math.abs(p.speed).toFixed(2)} m/s)`);
  // The face is reached on tick 22. Releasing on 14 completes all nine
  // ticks of the return, while releasing on 15 leaves the grab unfinished.
  const releaseAt = tick => ollie('head', 10, 8, 4, i => ({ grabHeld: i >= 10 && i < tick, grabPressed: i === 10 }));
  wentUp('a grab released at the last moment', releaseAt(14), 'clamber', 1.6, 'player.board-clamber', .9, 10);
  notGoneUp('a grab being let go at a 1.6 m ledge', releaseAt(15));
  const { GEOMETRY_POLICY, setGeometryReplayPolicy } = await server.ssrLoadModule('/src/footMovementPolicy.ts');
  const bank = name => {
    place(laneX(name), FACE_Z + 7, 0, -1, true, 16);
    return run(50, {}, 30);
  };
  try {
    setGeometryReplayPolicy(1);
    notGoneUp('a replay predating the first release tick', releaseAt(14));
    setGeometryReplayPolicy(4);
    assert.equal(bank('bank').moves, 1, 'earlier takes retain their clamber at the ramp join');
  } finally {
    setGeometryReplayPolicy(GEOMETRY_POLICY);
  }
  const joined = bank('bank');
  notGoneUp('a ramp meeting the deck at the same height', joined);
  assert.ok(joined.bail < 0 && p.grounded && p.freeSkate && p.pos.z < FACE_Z - 1 && p.speed > 6,
    `lost the ride at a ramp join (${say(joined)})`);
  wentUp('a 30 cm step above the ramp', bank('bankStep'), 'clamber', laneTop('bankStep'), 'player.board-clamber', .75, 10);
  checks += 8;
  console.log(`board ledge: ${checks} rule checks passed (clambered from ${0.27} to ${1.25} m over his wheels; caught up to ${(TUNING.ledgeReach + 0.25).toFixed(2)} m)`);
}, { levelEntry });
// The two moves as the game's own animation draws them (the clamber from the ground, the clamber
// from a board air, the same out of a flip begun just before it, the ledge grab, and the ledge
// grab from an ollie popped right at the wall).
//  - He is on the board before and after, and the deck is in his right hand between: nothing of
//    it, nor of him, is through the ledge or the ground on the way.
//  - His left hand is on the top while it bears on it. From the ground he steps off the deck
//    onto his left foot, beside it: his feet are on the deck until he does, and that foot stays
//    where it comes down while his weight is on it.
//  - It has weight in it: from the ground he sinks as he rolls in and goes on down onto that
//    foot, where he is lowest; his pelvis goes well over the top; and the landing on the deck
//    gives and comes back up.
//  - It is one movement: nothing of him is somewhere else from one frame to the next, and his
//    pelvis is never moved further in a frame than a body moves.
//  - Its squash and stretch are its own: rolling in, his legs are no shorter than its clip keys
//    them (a board air's tuck is not his, on the ground); and the landing on the deck squashes
//    his trunk once, by the move's own give, and leaves his legs their length.
// (When his hand bears on the top, of the way through: after its clip's plant or catch and
// before he is over, BOARD_CLAMBER_MOMENTS and BOARD_LEDGE_GRAB_MOMENTS in
// src/animation/boardLedge.ts. He pushes off it as his pelvis goes over the lip.)
const BEARS = { clamber: [0.45, 0.57], grab: [0.21, 0.76] };
// (...and when the foot he stepped off onto has his weight: from a moment after it is down until his hand is on the top.)
const PLANTED = { after: 0.035, plant: 0.27, past: 0.02 };
const LENGTHS = ['deform.torso.length', 'deform.leg.upper.left.length', 'deform.leg.lower.left.length', 'deform.leg.upper.right.length', 'deform.leg.lower.right.length'];
await withSkateRuntime(async ({ THREE, server, player: p, level, CONST }) => {
  p.competitionMode = false; p.endlessDeaths = true;
  const dt = CONST.fixedStep, V3 = THREE.Vector3;
  const joints = p.animationRig.jointsById;
  const at = name => { const node = joints.get(name)?.node ?? p.group.getObjectByName(name); assert.ok(node, `rig has no ${name}`); return node.getWorldPosition(new V3()); };
  // (what of him is looked at, and how thick it is about its joint, m)
  const BODY = [['hips', .06], ['chest', .06], ['head', .06], ['kneeLeft', .06], ['kneeRight', .06], ['elbowLeft', .06], ['elbowRight', .06],
    ['socket-foot-left', 0], ['socket-foot-right', 0], ['socket-heel-left', 0], ['socket-heel-right', 0], ['toeLeft', 0], ['toeRight', 0],
    ['socket-toe-left', 0], ['socket-toe-right', 0], ['socket-grip-left', 0], ['socket-grip-right', 0]];
  // (...and of the deck, in its own frame, at the size the board is built at: its nose and tail, its wheels, and along its plank)
  const { skateboardSettings } = await server.ssrLoadModule('/src/skateboard/settings.ts');
  const { evaluateSkateboardHalfWidth, evaluateSkateboardSurfaceHeight } = await server.ssrLoadModule('/src/skateboard/model.ts');
  const { createRiggedCartoonHandPairFromScene, attachAndSyncRiggedCartoonHandPair } =
    await server.ssrLoadModule('/src/character/riggedCartoonHand.ts');
  p.riggedCartoonHands = createRiggedCartoonHandPairFromScene(hand.scene);
  attachAndSyncRiggedCartoonHandPair(p.riggedCartoonHands, p.gloveLeft, p.gloveRight);
  p.riggedCartoonHandState = 'ready';
  const board = skateboardSettings.value, size = board.overallScale;
  const DECK_HALF = Math.max(board.deckNoseLength, board.deckTailLength) * size, DECK_WIDE = board.deckHalfWidth * size, DECK_TOP = board.boardToGroundDistance * size, DECK_THICK = board.deckThickness * size;
  const TRUCK = Math.max(Math.abs(board.frontTruckLocalZ), Math.abs(board.rearTruckLocalZ)) * size, TRACK = board.wheelTrackHalfWidth * size;
  const DECK = [['nose', 0, DECK_TOP - DECK_THICK, DECK_HALF], ['tail', 0, DECK_TOP - DECK_THICK, -DECK_HALF], ['front left wheel', -TRACK, 0, TRUCK], ['front right wheel', TRACK, 0, TRUCK], ['back left wheel', -TRACK, 0, -TRUCK], ['back right wheel', TRACK, 0, -TRUCK],
    ['middle', 0, .05 * size, 0], ['front', 0, .08 * size, DECK_HALF / 2], ['back', 0, .08 * size, -DECK_HALF / 2]];
  const box = (q, x0, x1, y0, y1, z0, z1) => Math.hypot(Math.max(0, x0 - q.x, q.x - x1), Math.max(0, y0 - q.y, q.y - y1), Math.max(0, z0 - q.z, q.z - z1));
  // A socket on the rail can still bury the glove in the wood. Measure both
  // skinned gloves and the full forearms, including the approach and release.
  function checkArm(side, inverse, top, where) {
    const point = new V3();
    const elbow = at('elbow' + side), wrist = at('wrist' + side);
    let above = false, below = false, gap = Infinity, wall = Infinity;
    const toLedge = v => Math.max(v.z - FACE_Z, v.y - top);
    for (let i = 0; i <= 16; i++) {
      point.lerpVectors(elbow, wrist, i / 16);
      assert.ok(toLedge(point) > .06, `${where}: ${side} forearm in the ledge`);
      point.applyMatrix4(inverse);
      const d = box(point, -DECK_WIDE, DECK_WIDE, DECK_TOP - DECK_THICK, DECK_TOP, -DECK_HALF, DECK_HALF);
      assert.ok(d > .06, `${where}: ${side} forearm through the board`);
    }
    for (const mesh of p.riggedCartoonHands[side.toLowerCase()].meshes) {
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
        wall = Math.min(wall, toLedge(point));
        const { x, y, z } = point.applyMatrix4(inverse);
        const u = 2 * z / (size * (board.deckNoseLength + board.deckTailLength));
        if (Math.abs(u) > 1 || Math.abs(x) > size * evaluateSkateboardHalfWidth(board, u)) continue;
        const height = DECK_TOP + size * evaluateSkateboardSurfaceHeight(board, x / size, z / size);
        above ||= y >= height;
        below ||= y <= height - DECK_THICK;
        gap = Math.min(gap, Math.max(y - height, height - DECK_THICK - y));
      }
    }
    assert.ok(wall >= 0 && gap >= 0, `${where}: ${side} glove clearance at ledge ${wall}, deck ${gap}`);
    return { above, below, gap, wall };
  }
  // (`flip`: Square is pressed that many steps after X. `late`: X is let go with the deck's nose at the wall already,
  // where the ride has drawn it in the face as he rolled in: it is out of it two frames after he takes it up.)
  for (const [label, name, speed, ollie, flip, late, ridingSwitch] of [['clamber', 'waist', 10, null],
    ['clamber from a slow roll', 'waist', 6, null], ['clamber at shin height', 'shin', 10, null],
    ['clamber riding switch', 'waist', 10, null, undefined, false, true],
    ['clamber at speed riding switch', 'chest', 16, null, undefined, false, true],
    ['clamber from the air', 'head', 10, [8, 4]], ['clamber out of a flip', 'head', 10, [8, 4], 12], ['ledge grab', 'high', 10, [12, 4]],
    ['ledge grab popped at the wall', 'high', 10, [20, 4], undefined, true],
    ['ledge grab riding switch', 'high', 10, [12, 4], undefined, false, true],
    ['ledge grab popped at the wall riding switch', 'high', 10, [20, 4], undefined, true, true]]) {
    const x = laneX(name), top = FLOOR + laneTop(name);
    // (6 m of ordinary riding first: what he is drawn as when it begins is the ride's own picture)
    const z0 = FACE_Z + (ollie ? ollie[1] + 0.56 : 3.2) + 6;
    p.respawn(level, true, false, { position: new V3(x, FLOOR + 0.05, z0), heading: new V3(0, 0, -1) });
    p.pos.set(x, FLOOR, z0); p.prevPos.copy(p.pos); p.state = 'ride'; p.grounded = true; p.groundHit = p.queryGround(level);
    p.axisF.set(0, 0, -1); p.axisL.set(-1, 0, 0); p.freeSkate = p.skateOn = true; p.speed = speed;
    if (ridingSwitch) p.stance = -p.stance;
    // How far into the solid a point is (the ground in front of the face, the ledge behind it), m.
    const inSolid = (q, r) => { const inside = FACE_Z - q.z; return inside > 0 ? Math.min(top - (q.y - r), inside + r) : FLOOR - (q.y - r); };
    let f0 = -1, kind = '', seen = false, frames = 0, offBoard = 0, before = null, rode = NaN, riding = NaN;
    const worst = { body: -Infinity, bodyAt: '', deck: -Infinity, deckAt: '', hand: -Infinity, bearing: 0, plant: Infinity, held: -Infinity, holding: 0, jump: 0, jumpAt: '', sole: 0, soled: 0,
      rolled: 0, rolling: 0, slid: 0, planted: 0, tucked: Infinity, squashed: Infinity, shortened: Infinity, dipped: 0 };
    let deckWas = 0, maxTurn = 0, maxShift = 0, longest = 1, reboundLength = 1;
    const lastDeck = new V3(), lastRotation = new THREE.Quaternion();
    const turns = new Map(), positions = new Map(), deltas = new Map();
    let bootTurn = 0, wristTurn = 0, legChange = 0, boardChange = 0;
    const strides = [];
    let wheelsAt, frontAt, rearAt;
    const hips = [];
    for (let i = 0; i < 500; i++) {
      if (f0 < 0 && p.pos.z <= z0 - 6) f0 = i;
      const j = f0 < 0 ? -1 : i - f0;
      if (f0 < 0) p.speed = speed;
      const state = makeInput(ollie && j >= 0 ? { jumpHeld: j < ollie[0], jumpPressed: j === 0, jumpReleased: j === ollie[0], spinPressed: j === flip, spinHeld: j === flip } : {}); p.rawInput = state;
      if (!seen) riding = at('hips').y - p.pos.y;
      p.step(dt, state, level); level.update(dt);
      p.commitRenderStep(level);
      if (j < 0) continue;
      const b = p.boardLedge;
      if (b && !seen) { seen = true; kind = b.kind; rode = riding; }
      if (!seen) continue;
      if (b) frames++;
      if (!p.freeSkate) offBoard++;
      p.group.updateMatrixWorld(true);
      const where = b ? `${(b.t / b.seconds).toFixed(2)} of the way through` : `${p.boardLedgeAfterT >= 0 ? 'landing' : 'riding'} after it`;
      // Two good wrist poses can hide a full turn between them when the
      // upper arm and forearm interpolate their twists in opposite directions.
      if (b && frames > 1) {
        const wrist = joints.get('wristLeft').node;
        const current = wrist.getWorldQuaternion(new THREE.Quaternion()).normalize();
        p.applyRenderInterpolation(.5);
        p.group.updateMatrixWorld(true);
        const mid = wrist.getWorldQuaternion(new THREE.Quaternion()).normalize();
        const inverse = p.boardG.matrixWorld.clone().invert();
        assert.ok(mid.angleTo(current) < Math.PI / 3, `${label}: bracing wrist flipped between ticks, ${where}`);
        for (const side of ['Left', 'Right']) checkArm(side, inverse, top, `${label} between ticks, ${where}`);
        p.restoreRenderPose();
        p.group.updateMatrixWorld(true);
      }
      // Him, and the deck, against the ledge and the ground.
      const points = Object.fromEntries(BODY.map(([part]) => [part, at(part)]));
      for (const [part, r] of BODY) { const d = inSolid(points[part], r); if (d > worst.body) { worst.body = d; worst.bodyAt = `${part}, ${where}`; } }
      // A knee can move a reasonable distance and then reverse on the
      // next tick. Measure the change in motion as well as the distance.
      for (const id of ['ankleLeft', 'ankleRight', 'wristLeft', 'wristRight']) {
        const turn = joints.get(id).node.getWorldQuaternion(new THREE.Quaternion()).normalize();
        if (turns.has(id)) {
          const angle = THREE.MathUtils.radToDeg(turn.angleTo(turns.get(id)));
          if (id.startsWith('ankle')) bootTurn = Math.max(bootTurn, angle);
          else wristTurn = Math.max(wristTurn, angle);
        }
        turns.set(id, turn);
      }
      const board = p.boardG.getWorldPosition(new V3());
      for (const part of ['kneeLeft', 'kneeRight', 'socket-foot-left', 'socket-foot-right', 'deck']) {
        const now = part === 'deck' ? board : points[part];
        if (positions.has(part)) {
          const delta = now.clone().sub(positions.get(part));
          if (deltas.has(part)) {
            const change = delta.distanceTo(deltas.get(part));
            if (part === 'deck') boardChange = Math.max(boardChange, change);
            else legChange = Math.max(legChange, change);
          }
          if (part === 'deck' && !b && strides.length < 2) strides.push(-delta.z);
          deltas.set(part, delta);
        }
        positions.set(part, now);
      }
      // The endpoints alone miss a snap as the deck rolls onto its edge
      // or is laid flat. Measure the rendered orientation and centre too.
      const rotation = p.boardG.getWorldQuaternion(new THREE.Quaternion());
      const centre = p.boardG.getWorldPosition(new V3()).sub(p.pos);
      if (before) {
        maxTurn = Math.max(maxTurn, lastRotation.angleTo(rotation) / dt);
        maxShift = Math.max(maxShift, centre.distanceTo(lastDeck) / dt);
      }
      lastDeck.copy(centre); lastRotation.copy(rotation);
      const M = p.boardG.matrixWorld, inverse = new THREE.Matrix4().copy(M).invert();
      let wheelHeight = Infinity;
      for (const [part, dx, dy, dz] of DECK) { const q = new V3(dx, dy, dz).applyMatrix4(M); const d = inSolid(q, 0); if (d > worst.deck && !(late && frames <= 2)) { worst.deck = d; worst.deckAt = `${part}, ${where}`; } if (part === 'nose' || part === 'tail') points['deck ' + part] = q;
        if (part.endsWith('wheel')) wheelHeight = Math.min(wheelHeight, q.y - top);
        // (taken up from where the ride had it, its middle only goes up on its way to his hand)
        if (part === 'middle' && b && frames <= 6) { if (frames > 1) worst.dipped = Math.max(worst.dipped, deckWas - q.y); deckWas = q.y; } }
      const lengths = LENGTHS.map(control => p.playerAnimationBridge.deformationValue(control));
      if (b) longest = Math.max(longest, lengths[0]);
      else if (p.boardLedgeAfterT >= 0) reboundLength = Math.max(reboundLength, lengths[0]);
      const offDeck = side => { const q = points[`socket-foot-${side}`].clone().applyMatrix4(inverse); return Math.max(Math.abs(q.y - DECK_TOP), Math.max(0, Math.abs(q.x) - DECK_WIDE), Math.max(0, Math.abs(q.z) - DECK_HALF)); };
      // Check the rendered contacts, independently of the animation clock.
      // Both shoes should still be well above the board when a truck lands.
      if (b && b.t > b.seconds - .18 && wheelsAt === undefined) {
        for (const side of ['left', 'right']) for (const part of ['heel', 'foot', 'toe']) {
          const q = points[`socket-${part}-${side}`].clone().applyMatrix4(inverse);
          const gap = box(q, -DECK_WIDE, DECK_WIDE, DECK_TOP - DECK_THICK, DECK_TOP, -DECK_HALF, DECK_HALF);
          assert.ok(gap > .02, `${label}: deck swept into the ${side} ${part} during the throw`);
          if (part === 'foot' && wheelHeight < .006) {
            assert.ok(q.y - DECK_TOP > .15, `${label}: ${side} boot came down with the wheels`);
          }
        }
        if (wheelHeight < .006) {
          wheelsAt = i;
          assert.ok(points.hips.z - board.z > .05, `${label}: missing forward throw`);
          assert.ok(points['socket-grip-right'].distanceTo(board) > .6, `${label}: hand followed the board to the ground`);
        }
      }
      if (wheelsAt !== undefined) {
        if (offDeck(ridingSwitch ? 'right' : 'left') < .02) frontAt ??= i;
        if (offDeck(ridingSwitch ? 'left' : 'right') < .02) rearAt ??= i;
      }
      // His hands: the left on the top while it bears on it, the right on the deck while it carries it.
      if (b) {
        // Rolling in he is on the deck yet, at his legs' own lengths or near them; and the foot he steps off onto stays where it comes down.
        if (b.grounded && b.t < b.off) { worst.rolled = Math.max(worst.rolled, offDeck('left'), offDeck('right')); worst.tucked = Math.min(worst.tucked, ...lengths.slice(1)); worst.rolling++; }
        if (b.plant && b.t >= b.off + PLANTED.after && b.t <= PLANTED.plant * b.seconds + PLANTED.past) {
          const sole = points['socket-foot-left']; worst.slid = Math.max(worst.slid, Math.hypot(sole.x - b.plant.x, sole.z - b.plant.z)); worst.planted++;
        }
        const [bearsFrom, bearsTo] = BEARS[b.kind];
        const brace = checkArm('Left', inverse, top, `${label}, ${where}`);
        const grip = checkArm('Right', inverse, top, `${label}, ${where}`);
        if (b.t >= bearsFrom * b.seconds && b.t <= bearsTo * b.seconds) {
          assert.ok(brace.wall < .025, `${label}: bracing palm above the ledge, ${where}`);
          worst.hand = Math.max(worst.hand, points['socket-grip-left'].distanceTo(b.hold)); worst.bearing++;
        }
        if (b.plant) worst.plant = Math.min(worst.plant, points['socket-foot-left'].distanceTo(b.plant));
        // Once the board is on edge and until the fingers open for the cast,
        // the thumb and fingers must be on opposite faces of the plywood.
        if (b.t >= b.off + .195 && b.t <= b.seconds - .272) {
          assert.ok(grip.above && grip.below, `${label}: lost the rail, ${where}`);
          worst.held = Math.max(worst.held, grip.gap); worst.holding++;
          const knee = points.kneeRight.clone().applyMatrix4(inverse);
          assert.ok(box(knee, -DECK_WIDE, DECK_WIDE, DECK_TOP - DECK_THICK, DECK_TOP, -DECK_HALF, DECK_HALF) > .08,
            `${label}: deck into the right knee, ${where}`);
        }
      } else {
        // ...and his feet on it once it is back under them.
        for (const side of ['left', 'right']) { worst.sole = Math.max(worst.sole, offDeck(side)); worst.soled++; }
        // (the landing's lengths, while it is the move's to key)
        if (p.boardLedgeAfterT >= 0) { worst.squashed = Math.min(worst.squashed, lengths[0]); worst.shortened = Math.min(worst.shortened, ...lengths.slice(1)); }
      }
      // One movement: where each part of him is from him (the point he is moved by), frame to frame.
      const from = Object.fromEntries(Object.entries(points).map(([part, q]) => [part, q.clone().sub(p.pos)]));
      if (before) for (const part of Object.keys(from)) { const d = from[part].distanceTo(before[part]); if (d > worst.jump) { worst.jump = d; worst.jumpAt = `${part}, ${where}`; } }
      before = from;
      hips.push({ phase: b ? b.t / b.seconds : 1, t: b ? b.t : Infinity, off: b ? b.off : 0, y: points.hips.y, over: points.hips.y - p.pos.y, landed: !b && p.grounded });
      if (!b && p.grounded && p.boardLedgeAfterT < 0 && hips.filter(h => h.landed).length > 50) break;
    }
    assert.ok(seen && kind === (label.startsWith('ledge grab') ? 'grab' : 'clamber'), `${label}: it was not begun (${kind || 'nothing'})`);
    assert.ok(!p.isBailing && offBoard === 0 && p.freeSkate && p.state === 'ride' && p.grounded && Math.abs(p.pos.y - top) < 0.05, `${label}: he is not riding on its top after it (${p.state}, y ${p.pos.y.toFixed(2)})`);
    assert.ok(worst.body < 0.08, `${label}: he goes through the ledge or the ground (${worst.body.toFixed(3)} m in: ${worst.bodyAt})`);
    assert.ok(worst.deck < 0.08, `${label}: the deck goes through the ledge or the ground (${worst.deck.toFixed(3)} m in: its ${worst.deckAt})`);
    // (from the ground at the wall his hand has the whole of the face to go up to the lip, at no more than a hand's pace: it is on its hold a frame late)
    assert.ok(worst.bearing >= (kind === 'grab' ? 12 : 2) && worst.hand < .02, `${label}: his left hand is not on the top while it bears on it (${worst.hand.toFixed(3)} m off its hold, ${worst.bearing} steps)`);
    assert.ok(worst.holding >= 5 && worst.held < .015, `${label}: the deck is not in his right hand (${worst.held.toFixed(3)} m from it at the worst of ${worst.holding} steps)`);
    if (!ollie) assert.ok(worst.plant < 0.06, `${label}: his left foot does not come down beside the deck where he steps off it (${worst.plant.toFixed(3)} m off)`);
    if (!ollie) {
      assert.ok(worst.rolling >= 2 && worst.rolled < 0.06, `${label}: his feet are not on the deck as he rolls in (${worst.rolled.toFixed(3)} m off it at the worst of ${worst.rolling} steps)`);
      assert.ok(worst.tucked > 0.87, `${label}: his legs are keyed short as he rolls in (${worst.tucked.toFixed(3)} of their length)`);
      assert.ok(worst.planted >= 2 && worst.slid < 0.05, `${label}: the foot he stepped off onto does not stay where it came down (${worst.slid.toFixed(3)} m from it at the worst of ${worst.planted} steps)`);
    }
    assert.ok(worst.squashed > 0.84 && worst.squashed < 0.95 && worst.shortened > 0.97, `${label}: the landing's squash is not the move's own (his trunk ${worst.squashed.toFixed(3)} of its length, a leg ${worst.shortened.toFixed(3)} of its)`);
    assert.ok(worst.soled >= 40 && worst.sole < 0.06, `${label}: his feet are not on the deck after it (${worst.sole.toFixed(3)} m off it)`);
    assert.ok(frontAt - wheelsAt >= 3 && frontAt - wheelsAt <= 6 && rearAt > frontAt && rearAt - frontAt <= 3,
      `${label}: expected wheels, front shoe, rear shoe in sequence, got ${wheelsAt}, ${frontAt}, ${rearAt}`);
    assert.ok(bootTurn < 30 && wristTurn < 65, `${label}: boot turned ${bootTurn.toFixed(1)}°, wrist ${wristTurn.toFixed(1)}° in a frame`);
    assert.ok(legChange < .24, `${label}: leg motion changed by ${legChange.toFixed(3)} m in one frame`);
    assert.ok(boardChange < .17, `${label}: board motion changed by ${boardChange.toFixed(3)} m in one frame`);
    // A fractional final tick used to almost stop the deck on release.
    assert.ok(strides[0] > 0 && Math.abs(strides[0] - strides[1]) < .025,
      `${label}: travel on release and the following step was ${strides.map(x => x.toFixed(3))} m`);
    assert.ok(maxTurn < Math.PI * (late ? 9 : 7), `${label}: deck turns ${THREE.MathUtils.radToDeg(maxTurn * dt).toFixed(1)} degrees in one frame`);
    assert.ok(maxShift < 22, `${label}: deck scoops at ${maxShift.toFixed(1)} m/s relative to the rider`);
    assert.ok(longest > 1.12 && reboundLength > 1.08, `${label}: missing extension on the drive or rebound (${longest}, ${reboundLength})`);
    assert.ok(worst.jump < .55, `${label}: a part of him is somewhere else from one frame to the next (${worst.jump.toFixed(3)} m: ${worst.jumpAt})`);
    if (late) assert.ok(worst.dipped < 0.03, `${label}: the deck is thrown up the face as he takes it up, and comes back down (${worst.dipped.toFixed(3)} m)`);
    // Its weight.
    const during = hips.filter(h => h.t < Infinity), after = hips.filter(h => h.t === Infinity);
    const crest = Math.max(...during.map(h => h.y)) - top;
    const landed = after.filter(h => h.landed), give = Math.min(...landed.map(h => h.over)), giveAt = landed.findIndex(h => h.over === give);
    const rebound = Math.max(...landed.slice(giveAt).map(h => h.over));
    // (from the ground: down from where he rode, onto the foot he steps off the deck onto, and up off it)
    const lowest = during.reduce((low, h) => (h.y < low.y ? h : low), during[0]);
    const sink = ollie ? NaN : FLOOR + rode - lowest.y, lowAt = lowest.t / during[during.length - 1].t;
    if (!ollie) assert.ok(sink > 0.15 && lowAt > 0.15 && lowAt < 0.4, `${label}: he does not sink onto the foot he steps off onto (${sink.toFixed(2)} m under where he rode, ${lowAt.toFixed(2)} of the way through)`);
    assert.ok(crest > 0.85, `${label}: his pelvis does not go well over the top (${crest.toFixed(2)} m over it)`);
    const near = phase => during.reduce((a, b) => Math.abs(b.phase - phase) < Math.abs(a.phase - phase) ? b : a);
    if (kind === 'grab') {
      assert.ok(near(.17).y - near(.29).y > .16, `${label}: no swing down under the catching hand`);
      assert.ok(near(.62).y - near(.38).y > .4, `${label}: no drive off the wall`);
    }
    const apex = near(kind === 'grab' ? .91 : .835);
    assert.ok(apex.y - after[0].y > .075 && during.at(-1).y < during.at(-3).y,
      `${label}: his weight is not coming down as the deck returns`);
    assert.ok(giveAt >= 4 && giveAt < 12, `${label}: knees took the landing in ${giveAt} ticks`);
    assert.equal(p.boardLedgeOwnsRide, false, `${label}: recovery never returned to riding`);
    // (popped at the wall he was crouched over a held X as it began: where he rode then is not his riding height)
    assert.ok((late || rode - give > 0.1) && rebound - give > 0.1, `${label}: the landing does not give and come back up (down ${(rode - give).toFixed(2)} m under where he rode, back up ${(rebound - give).toFixed(2)} m)`);
    // No part of his pelvis's way up is a lurch: it never goes further in a frame than a body can.
    let lurch = 0;
    for (let k = 1; k < during.length; k++) lurch = Math.max(lurch, Math.abs(during[k].y - during[k - 1].y));
    assert.ok(lurch < 0.16, `${label}: his pelvis lurches (${lurch.toFixed(3)} m in a frame)`);
    console.log(`board ${label}: ${frames} steps; ${worst.body.toFixed(3)} m of him and ${worst.deck.toFixed(3)} m of the deck in the ledge or the ground at the worst; left hand ${worst.hand.toFixed(3)} m off its hold, deck ${worst.held.toFixed(3)} m from his right; ` +
      (ollie ? '' : `left foot ${worst.plant.toFixed(3)} m off its plant, pelvis ${sink.toFixed(2)} m down onto it; `) +
      `pelvis ${crest.toFixed(2)} m over the top, ${(rode - give).toFixed(2)} m down in the landing and ${(rebound - give).toFixed(2)} m back up, never more than ${lurch.toFixed(3)} m in a frame; soles ${worst.sole.toFixed(3)} m off the deck after; largest frame-to-frame move ${worst.jump.toFixed(3)} m (${worst.jumpAt})`);
  }
}, { animationScheme: 'D', levelEntry });
console.log('board ledge: pass');
