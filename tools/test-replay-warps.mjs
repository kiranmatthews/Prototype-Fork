// REPLAYS AND THE DEBUG CHECKPOINT WARP (K, L). The warp is an input: main.ts asks for it on the Input, the next
// fixed step carries it out (Player.step, first thing), and the recorder writes it with the step's buttons as two
// channels of their own. Checked here, on Side Platform Lab with the real player:
//   · a warp asked for is carried out by the step that consumes it, and the take has it on that step alone;
//   · a take with warps in it plays back exactly: every frame where it was, warps and all;
//   · pressing the keys while a take plays changes nothing (the take's own channels are what the step reads);
//   · a take from before the warp channels (none set) is still a valid file, and plays without a warp.
import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const started = Date.now();
await withSkateRuntime(async ({ server, scene, player: p, level: stock, CONST }) => {
  const L = await server.ssrLoadModule('/src/level.ts');
  const { Recorder, Replayer, isReplayFile } = await server.ssrLoadModule('/src/replay.ts');
  stock.dispose();
  const DT = CONST.fixedStep, ID = 'side-platform-lab';
  let level = null;
  const fresh = () => {
    level?.dispose();
    level = new L.Level(scene, L.findLevel(ID));
    level.update(0); scene.updateMatrixWorld(true);
    p.competitionMode = false; p.endlessDeaths = true;
    p.respawn(level, true); // (a hard respawn: the sim's random stream starts again, as it does at a level load)
  };
  const tick = input => { p.step(DT, input, level); level.update(DT); p.flushLevelCrateRewards(level); p.commitRenderStep(level); };

  // ---- the two channels: which bits they are --------------------------------------------------
  const bitOf = field => { const r = new Recorder(); r.start(ID, true); const input = makeInput(); input[field] = true; r.record(input); return r.export().b[0]; };
  const ON = bitOf('warpForwardPressed'), BACK = bitOf('warpBackPressed');
  assert.ok(ON > 0 && BACK > 0 && ON !== BACK && (ON & BACK) === 0 && ON >= 1 << 17 && BACK >= 1 << 17,
    `the warp is two channels of its own, after every older one (bits ${Math.log2(ON)} and ${Math.log2(BACK)})`);

  // ---- a take with warps in it ---------------------------------------------------------------------
  // (east on foot, Jump tapped now and then; on twice and back once; then on again while running)
  const ASKED = { 60: 1, 140: 1, 260: -1, 380: 1 };
  const script = k => ({ moveX: 1, jump: k % 90 > 75, warp: ASKED[k] ?? 0 });
  fresh();
  const recorder = new Recorder();
  recorder.start(ID, true);
  const trace = [], warped = [];
  let jumped = false;
  for (let k = 0; k < 480; k++) {
    const want = script(k), input = makeInput({ moveX: want.moveX });
    input.jumpHeld = want.jump; input.jumpPressed = want.jump && !jumped; input.jumpReleased = !want.jump && jumped; jumped = want.jump;
    input.warpForwardPressed = want.warp > 0; input.warpBackPressed = want.warp < 0;
    const before = p.pos.clone();
    tick(input);
    if (p.warpedThisStep) warped.push({ k, dir: p.warpedThisStep, moved: +before.distanceTo(p.pos).toFixed(1) });
    recorder.record(input, p.camDir);
    trace.push([p.pos.x, p.pos.y, p.pos.z, p.state]);
    input.consumeEdges();
  }
  const take = recorder.export();
  assert.ok(isReplayFile(take), 'the take is a valid replay file');
  assert.deepEqual(warped.map(w => [w.k, w.dir]), Object.entries(ASKED).map(([k, dir]) => [+k, dir]),
    `each warp asked for is carried out by the step that consumes it (${JSON.stringify(warped)})`);
  assert.ok(warped.every(w => w.moved > 10), `...and each takes him to another checkpoint (${warped.map(w => w.moved).join(', ')} m)`);
  const flagged = take.b.flatMap((mask, k) => (mask & (ON | BACK)) ? [[k, mask & ON ? 1 : -1]] : []);
  assert.deepEqual(flagged, Object.entries(ASKED).map(([k, dir]) => [+k, dir]), 'the take has the warps on the steps they were made on, and nowhere else');

  // ---- played back -----------------------------------------------------------------------------------
  const play = (file, { press = {} } = {}) => {
    fresh();
    const replayer = new Replayer(), input = makeInput(), out = [], warps = [];
    replayer.begin(file);
    try {
      for (let k = 0; k < file.frames; k++) {
        // (a viewer at the keys while a take plays: the take's channels are put over the live ones)
        if (press[k]) { input.warpForwardPressed = press[k] > 0; input.warpBackPressed = press[k] < 0; }
        assert.ok(replayer.feed(input, p.camDir), `frame ${k} is fed`);
        tick(input);
        if (p.warpedThisStep) warps.push(k);
        out.push([p.pos.x, p.pos.y, p.pos.z, p.state]);
        input.consumeEdges();
      }
    } finally { replayer.end(); }
    return { out, warps };
  };
  const again = play(take, { press: { 30: 1, 200: -1, 300: 1 } });
  const firstOff = again.out.findIndex((row, k) => row.some((v, i) => v !== trace[k][i]));
  assert.equal(firstOff, -1, `played back, every frame is where it was, warps and all (first different at frame ${firstOff}: ${JSON.stringify(again.out[firstOff])} against ${JSON.stringify(trace[firstOff])})`);
  assert.deepEqual(again.warps, Object.keys(ASKED).map(Number), 'the take warps where it did, and the keys pressed during it change nothing');

  // ---- a take from before the warp channels --------------------------------------------------------------
  const older = { ...take, b: take.b.map(mask => mask & ~(ON | BACK)) };
  assert.ok(isReplayFile(older), 'a take with no warp channel set (as every earlier one is) is still a valid file');
  const plain = play(older);
  const jumps = plain.out.slice(1).map((row, k) => Math.hypot(row[0] - plain.out[k][0], row[1] - plain.out[k][1], row[2] - plain.out[k][2]));
  assert.ok(plain.warps.length === 0 && Math.max(...jumps) < 1, `...and it plays without a warp (largest step ${Math.max(...jumps).toFixed(2)} m)`);
  assert.equal(plain.out.findIndex((row, k) => k < 60 && row.some((v, i) => v !== trace[k][i])), -1, '...exactly as the take did up to its first warp');

  // The practice link starts at one native stop with no transient skips
  // through earlier checkpoints. Playback receives this edge just once.
  fresh();
  recorder.start(ID, true);
  const attempt=[];
  for (let n=0;n<64;n++) {
    const input=makeInput({moveX:1});
    input.warpForwardPressed=n===19;
    input.restartPressed=n===38;
    input.practiceStart=n===0||input.restartPressed?2:0;
    recorder.record(input,p.camDir);
    tick(input);
    if(n===19) assert.equal(level.activeCheckpoint,level.checkpoints[2]);
    if(!n||input.restartPressed){
      assert.equal(level.activeCheckpoint,level.checkpoints[1]);
      assert.equal(level.checkpoints[1].mesh.visible,false,'a practice start consumes its checkpoint');
      assert.equal(level.checkpoints[0].mesh.visible,true,'other checkpoints stay available');
      assert.equal(level.checkpoints[0].active,false);
      assert.equal(level.checkpoints[2].active,false);
    }
    attempt.push([p.pos.x,p.pos.y,p.pos.z,p.state]);
    input.consumeEdges();
  }
  const practice=recorder.export();
  assert.ok(isReplayFile(practice));
  assert.equal(practice.practiceStart,2);
  assert.ok(Math.hypot(...attempt[38].slice(0,3).map((n,i)=>n-attempt[37][i]))>10,'restart must leave the old stop');
  const repeat=play(practice);
  assert.deepEqual(repeat.out,attempt);
  assert.deepEqual(repeat.warps,[19]);
  for(const value of [0,-1,129,1.5,NaN,Infinity,'1',null])
    assert.ok(!isReplayFile({...practice,practiceStart:value}));
  for(const change of [{level:'enemy-lab'},{truncated:true}])
    assert.ok(!isReplayFile({...practice,...change}));
  recorder.start(ID,true);
  recorder.record(makeInput());
  assert.ok(!('practiceStart' in recorder.export()));
  assert.ok(!('practiceStart' in take));
  console.log('PASS practice checkpoint, first step, exact replay, malformed files and new take');

  level.dispose();
  console.log(`PASS replay warps: K/L are recorded on the step they are carried out (bits ${Math.log2(ON)}, ${Math.log2(BACK)}); a take of ${take.frames} frames with ` +
    `${warped.length} warps plays back exactly; keys pressed during it change nothing; a take without the channels still plays; checked in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}, { animationScheme: 'D' });
