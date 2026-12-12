import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { withBlockworksRuntime } from './blockworks-runner.mjs';
import {makeInput} from './jungle-cup-harness.mjs';
import { legacyCrateDimensionsPlugin } from './legacy-crate-envelope.mjs';
const replay = JSON.parse(await readFile(new URL('./fixtures/slipstream-camera/replay.json', import.meta.url), 'utf8'));
replay.level = 'landing-camera-fixture';
await withBlockworksRuntime(async r => {
  const { Replayer } = await r.server.ssrLoadModule('/src/replay.ts');
  const { CameraFallHold } = await r.server.ssrLoadModule('/src/cameraRig.ts');
  const replayer = new Replayer(), oldHold = new CameraFallHold(), fixedHold = new CameraFallHold(), input = {};
  // Death/recovery timing evolves independently of camera holding. Check the
  // actual final 40 airborne frames before each death, not old wall-clock offsets.
  // Of those, only the frames under the height the flight left can be held: a
  // jump still above its takeoff is live, even one that will come down in a pit
  // (test-camera-rig, 'returning jump above its takeoff was held'). Half a metre
  // under the takeoff is where that contract first requires the hold. A pit
  // close under the course therefore gives a shorter window, checked from the
  // lip down, and a deep fall still gives all 40.
  const UNDER_TAKEOFF = .5;
  const fatalWindow = (airborne, takeoffY) => {
    const fall = airborne.slice(-40).filter(row => row.y < takeoffY - UNDER_TAKEOFF);
    return { frames: fall.length, missed: fall.filter(row => !row.held).length };
  };
  const fatal = [], airborne = [];
  const flights=[];let flight=null,lastGroundY=r.p.pos.y;
  let deaths = 0, takeoffY = r.p.pos.y;
  const trajectory = createHash('sha256');
  // Freeze the varied bail poses for this historical input-only take, as
  // test-grind-head-stability does. Its route now has one hard knock, and how
  // soon that body lies still sets the frame the get-up hands control back.
  const cosmeticRandom = Math.random; let cosmeticSeed = 0xC0DE;
  Math.random = () => ((cosmeticSeed = (Math.imul(cosmeticSeed, 1664525) + 1013904223) >>> 0) / 4294967296);
  replayer.begin(replay);
  try {
    for (let f = 0; f < replay.frames; f++) {
      replayer.feed(input, r.p.camDir); r.tick(input);
      const old = oldHold.shouldHold(r.p, r.l.killY);
      const state = JSON.stringify([r.p.pos.toArray(), r.p.speed, r.p.vVel, r.p.state, r.p.grounded]);
      const fixed = fixedHold.shouldHold(r.p, r.l.killY, () => r.p.cameraLandingAhead(r.l));
      assert.equal(JSON.stringify([r.p.pos.toArray(), r.p.speed, r.p.vVel, r.p.state, r.p.grounded]), state, 'camera query changed movement');
      trajectory.update(state);
      if(r.p.state==='air'){
        flight??={start:f,departureY:lastGroundY,old:0,fixed:0};
        flight.old+=+old;flight.fixed+=+fixed;
      }else if(flight){
        flights.push({...flight,end:f,landed:r.p.grounded,y:r.p.pos.y,state:r.p.state});flight=null;
      }
      if(r.p.grounded)lastGroundY=r.p.pos.y;
      if (r.p.totalDeaths > deaths) {
        fatal.push({ frame: f, ...fatalWindow(airborne, takeoffY), drop: +(takeoffY - r.p.pos.y).toFixed(2) });
        assert.ok(fatal.at(-1).frames > 0, 'fatal window did not exercise a real fall');
        deaths = r.p.totalDeaths;
      }
      // The test's own record of the flight and of the height it left, so a
      // hold that let its departure height sink with the body is still caught.
      if (r.p.state === 'air') airborne.push({ held: fixed, y: r.p.pos.y });
      else {
        airborne.length = 0;
        if (r.p.state !== 'dead' && r.p.state !== 'gameover') takeoffY = r.p.pos.y;
      }
    }
  } finally { replayer.end(); Math.random = cosmeticRandom; }
  // This historical recording no longer reaches the same shelves at the same
  // frames under the current controller. Test actual lower landings and fatal
  // flights, then reproduce the old false-freeze trigger in controlled drops.
  const recovered=flights.filter(x=>x.landed&&x.y<x.departureY-.3);
  assert.ok(recovered.length>0&&recovered.every(x=>x.fixed===0),'successful lower catches must stay live');
  assert.ok(fatal.every(x => x.missed === 0), 'real fatal falls lost their hold');
  // Since a grounded ledge catch became a bump (14392bd0, 24 November) the take
  // leaves the temple: three falls from the aqueduct to the kill plane, and one
  // jump off the Sun Gate deck into the pit 15 m under it. The controlled falls
  // below keep both shapes covered wherever the take goes next.
  assert.ok(fatal.length>=4&&fatal.filter(x=>x.frames===40).length>=3,'recording did not cover at least four fatal falls, three of them deep');
  const report = { frames: replay.frames, recovered, fatal, deaths: r.p.totalDeaths, trajectory: trajectory.digest('hex'),lowerCatches:[],fatalDrops:[] };
  for(const yaw of [0,Math.PI/2,.65]){
    const heading=new r.THREE.Vector3(0,0,-1).applyAxisAngle(new r.THREE.Vector3(0,1,0),yaw);
    const centre=heading.clone().multiplyScalar(6);centre.y=3.5;
    const l=new r.Level(r.scene,{id:'lower-catch',name:'Lower catch',data:{v:1,name:'Lower catch',spawn:[0,10,0],killY:-20,
      components:[{t:'platform',p:centre.toArray(),s:[4,1,4],yaw,edgeGrinding:false},{t:'gate',p:[50,4,50]}]}});
    try{
      l.update(0);r.scene.updateMatrixWorld(true);
      const p=r.p;p.respawn(l,true,true,{position:new r.THREE.Vector3(0,10,0),heading});
      p.state='air';p.grounded=false;p.freeSkate=p.airFromSkate=true;p.airGrav='board';p.floatAir=false;
      p.vVel=-10;p.speed=p.lastPlanar=20;p.lastVelX=heading.x*20;p.lastVelZ=heading.z*20;
      p.axisF.copy(heading);p.axisL.set(heading.z,0,-heading.x);p.commitRenderStep(l);
      const legacy=new CameraFallHold(),current=new CameraFallHold();
      legacy.shouldHold(p,l.killY);current.shouldHold(p,l.killY,()=>p.cameraLandingAhead(l));
      let oldFrames=0,heldFrames=0,frames=0;
      while(!p.grounded&&frames<120){
        p.step(r.dt,makeInput(),l);l.update(r.dt);p.commitRenderStep(l);frames++;
        const state=JSON.stringify([p.pos.toArray(),p.speed,p.vVel,p.state,p.grounded]);
        oldFrames+=+legacy.shouldHold(p,l.killY);
        heldFrames+=+current.shouldHold(p,l.killY,()=>p.cameraLandingAhead(l));
        assert.equal(JSON.stringify([p.pos.toArray(),p.speed,p.vVel,p.state,p.grounded]),state);
      }
      const result={yaw,frames,oldFrames,heldFrames,landed:p.grounded,y:p.pos.y};report.lowerCatches.push(result);
      assert.ok(oldFrames>0,`controlled drop missed the false-freeze trigger: ${JSON.stringify(result)}`);
      assert.ok(p.grounded&&Math.abs(p.pos.y-4)<.02&&heldFrames===0,`lower catch was frozen or missed: ${JSON.stringify(result)}`);
    }finally{l.dispose();}
  }
  // Both shapes of a fatal fall on the real player, whatever the recording
  // reaches: a board air into the void, deep enough to fill the window, and a
  // jump on foot that comes back past its takeoff into a pit 15 m under it,
  // as the take's first death now does. Nothing can catch either, so every
  // frame under the takeoff is held, and none above it. (The deck is behind
  // the rider: nothing lies under or ahead of either flight but the pit.)
  for (const drop of [
    { name: 'void', deep: true, board: true, vVel: -10, speed: 20 },
    { name: 'jump into a pit', deep: false, board: false, vVel: 14, speed: 0, pit: { t: 'pit', p: [0, -5, 0], s: [20, 1, 20] } },
  ]) {
    const takeoff = 10, heading = new r.THREE.Vector3(0, 0, -1);
    const l = new r.Level(r.scene, { id: 'fatal-drop', name: 'Fatal drop', data: { v: 1, name: 'Fatal drop', spawn: [0, takeoff, 0], killY: -60,
      components: [{ t: 'platform', p: [0, 3.5, 6], s: [4, 1, 4], edgeGrinding: false }, ...(drop.pit ? [drop.pit] : []), { t: 'gate', p: [50, 4, 50] }] } });
    try {
      l.update(0); r.scene.updateMatrixWorld(true);
      const p = r.p; p.respawn(l, true, true, { position: new r.THREE.Vector3(0, takeoff, 0), heading });
      p.state = 'air'; p.grounded = false; p.freeSkate = p.airFromSkate = drop.board; p.airGrav = drop.board ? 'board' : 'foot'; p.floatAir = false;
      p.vVel = drop.vVel; p.speed = p.lastPlanar = drop.speed; p.lastVelX = heading.x * drop.speed; p.lastVelZ = heading.z * drop.speed;
      p.axisF.copy(heading); p.axisL.set(heading.z, 0, -heading.x); p.commitRenderStep(l);
      const hold = new CameraFallHold(), flown = [];
      hold.shouldHold(p, l.killY, () => p.cameraLandingAhead(l));
      for (let frames = 0; frames < 400 && p.state === 'air'; frames++) {
        p.step(r.dt, makeInput(), l); l.update(r.dt); p.commitRenderStep(l);
        const state = JSON.stringify([p.pos.toArray(), p.speed, p.vVel, p.state, p.grounded]);
        const held = hold.shouldHold(p, l.killY, () => p.cameraLandingAhead(l));
        assert.equal(JSON.stringify([p.pos.toArray(), p.speed, p.vVel, p.state, p.grounded]), state);
        if (p.state === 'air') flown.push({ held, y: p.pos.y });
      }
      const under = flown.filter(row => row.y < takeoff - UNDER_TAKEOFF), above = flown.filter(row => row.y >= takeoff);
      const result = { name: drop.name, frames: flown.length, above: above.length, heldAbove: above.filter(row => row.held).length,
        under: under.length, liveUnder: under.filter(row => !row.held).length, window: fatalWindow(flown, takeoff).frames, died: p.state === 'dead', y: p.pos.y };
      report.fatalDrops.push(result);
      assert.ok(result.died && (drop.deep ? result.window === 40 : result.window > 0 && result.window < 40 && result.above > 0),
        `controlled fall is not the fatal shape it stands for: ${JSON.stringify(result)}`);
      assert.ok(result.under > 0 && result.liveUnder === 0, `controlled fatal fall lost its hold: ${JSON.stringify(result)}`);
      assert.equal(result.heldAbove, 0, `flight above its takeoff was held: ${JSON.stringify(result)}`);
    } finally { l.dispose(); }
  }
  await writeFile(`${tmpdir()}/slipstream-fall-replay.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}, { optimizeDeps: { noDiscovery: true }, vitePlugins: [legacyCrateDimensionsPlugin()],
  modulePath: '/tools/fixtures/slipstream-camera/original-course.ts', source: m => m.SLIPSTREAM_2_LEVEL,
  levelId: replay.level, endlessDeaths: true, maxFrames: 9000 });
