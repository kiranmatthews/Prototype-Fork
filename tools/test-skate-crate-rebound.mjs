import assert from 'node:assert/strict';
import {readBank, GAMEPLAY_BANK} from './skate-gameplay-motion.mjs';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

const skate = await readBank(GAMEPLAY_BANK);
const data = {v:1, name:'Skate rebound', spawn:[0,.02,0], killY:-80, components:[
  {t:'crate',kind:'wood',p:[0,0,0]}, {t:'crate',kind:'bouncy',p:[9,0,0]},
  {t:'crate',kind:'bouncy',p:[18,0,0]}, {t:'crate',kind:'bouncy',p:[18,0,1.15]},
  {t:'crate',kind:'bouncy',p:[27,0,0]}, {t:'crate',kind:'metalbounce',p:[28.15,0,0]},
  {t:'platform',p:[0,-.5,0],s:[300,1,500],edgeGrinding:false}, {t:'gate',p:[0,0,-230]}]};

await withSkateRuntime(async ({server, player:p, level, CONST, TUNING, THREE}) => {
  const {PlayableSkateMotion} = await server.ssrLoadModule('/src/skateReferenceLab/playableMotion.ts');
  const {skateboardSettings} = await server.ssrLoadModule('/src/skateboard/settings.ts');
  const {evaluateSkateboardSurfaceHeight} = await server.ssrLoadModule('/src/skateboard/model.ts');
  const {createCharacterAnimationRuntime} = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
  const {RigBinding, createPlayerStarterAnimationSuite} = await server.ssrLoadModule('/src/animation/index.ts');
  const rig = RigBinding.fromSculptRuntime(p.animationRig.root).definition;
  const runtime = createCharacterAnimationRuntime(p,createPlayerStarterAnimationSuite(rig));
  const motion = new PlayableSkateMotion(p,skate,{continuousTransitions:true});
  const dt = CONST.fixedStep, s = skateboardSettings.value;
  const v = (...xyz) => new THREE.Vector3(...xyz);

  function shoeGap({sole}) {
    const toDeck = p.boardG.matrixWorld.clone().invert().multiply(sole.matrixWorld);
    const vertices = sole.geometry.attributes.position, point = v(), scale = s.overallScale;
    let gap = Infinity;
    for (let i=0; i<vertices.count; i++) {
      point.fromBufferAttribute(vertices,i).applyMatrix4(toDeck);
      if (Math.abs(point.x)>s.deckHalfWidth*scale) continue;
      const top = s.boardToGroundDistance + evaluateSkateboardSurfaceHeight(s,point.x/scale,point.z/scale);
      gap = Math.min(gap,point.y-top*scale);
    }
    return gap;
  }

  // Read the finished wheel cylinders, after the gameplay blend, the crate
  // art's recoil and the player's interpolated rendering offset.
  function measure(lid, stance) {
    p.group.updateMatrixWorld(true);
    const board = p.boardG.matrixWorld;
    const bank = v(1,0,0).transformDirection(board).y;
    const reach = s.overallScale * (s.wheelRadius * Math.sqrt(1-bank*bank) + s.wheelWidth * .5 * Math.abs(bank));
    const wheels = [];
    for (const z of [s.frontTruckLocalZ, s.rearTruckLocalZ]) for (const sign of [-1,1])
      wheels.push(v(sign*s.wheelTrackHalfWidth, s.wheelRadius, z).multiplyScalar(s.overallScale).applyMatrix4(board));
    function gap({alive,art,box}) {
      const top = alive && art ? art.root.getWorldPosition(v()).y + .5*art.root.getWorldScale(v()).y : box.max.y;
      return Math.min(...wheels.filter(w => w.x>=box.min.x && w.x<=box.max.x &&
        w.z>=box.min.z && w.z<=box.max.z).map(w => w.y-reach-top));
    }
    const at = id => p.animationRig.jointsById.get(id).node.getWorldPosition(v()).sub(v().setFromMatrixPosition(board));
    return {
      action:p.crateMotion?.kind, owner:motion.diagnostics.nativeOwner, t:p.crateMotion?.t,
      shoes:p.crateMotion?.kind==='jump' ? p.proceduralFootwear.map(shoeGap) : [],
      gap:gap(lid), neighbor:Math.min(...level.crates.filter(c=>c!==lid&&c.alive).map(gap)),
      bank, nose:v(0,0,1).transformDirection(board).y*Math.sign(Math.cos(p.deckYawOffset)),
      height:at('hips').y, head:at('head'), lead:at(stance>0?'wristRight':'wristLeft'),
      follow:at(stance>0?'wristLeft':'wristRight'), torso:p.playerAnimationBridge.deformationValue('deform.torso.length'),
      vy:p.vVel, y:p.pos.y, boardY:board.elements[13], used:p.airJumpUsed,
    };
  }

  function take({stance=-1, x=9, offset=0, speed=6, distance=1.74, reverse=false,
      action, delay=10, frames=56, coast=true}={}) {
    motion.setActive(false);
    p.restoreRenderPose();
    level.reset(true);
    level.update(dt);
    const lid = level.crates.find(c => Math.abs(c.mesh.position.x-x)<.5 && Math.abs(c.mesh.position.z)<.5);
    const position = v(x+offset,4.6,distance);
    p.competitionMode = false;
    p.enterLevel('skate-rebound');
    p.respawn(level,true,false,{position,heading:v(0,0,-1)});
    p.pos.copy(position);
    p.prevPos.copy(position);
    p.axisF.set(0,0,-1);
    p.axisL.set(-1,0,0);
    p.freeSkate = p.airFromSkate = p.boardOllieAir = true;
    p.skateMountT = -1;
    p.sidePose = p.deckPose = p.skatePose = 1;
    p.grounded = false;
    p.state = 'air';
    p.stance = stance;
    p.speed = speed;
    p.visualYaw = p.invulnTimer = 0;
    p.airGrav = 'board';
    p.airMomentum = coast;
    p.airborneT = .4;
    p.vVel = -8;
    p.launchVy = 12;
    p.deckYawOffset = reverse ? Math.PI : 0;
    runtime.restart();
    motion.setActive(true);
    const rows = [];
    let hit = -1;
    for (let f=0; f<frames; f++) {
      const age = hit<0 ? -1 : f-hit-delay-1;
      const tap = action==='jump' && age===0;
      p.rawInput = makeInput({jumpPressed:tap,jumpHeld:tap||action==='boost',
        jumpReleased:action==='jump'&&age===1, spinPressed:action==='spin'&&age===0,
        grabPressed:action==='grab'&&age===0, grabHeld:action==='grab'&&age>=0&&age<15});
      p.restoreRenderPose();
      p.beginFixedStep();
      p.step(dt,p.rawInput,level);
      level.update(dt);
      p.commitRenderStep(level);
      p.applyRenderInterpolation(1);
      const row = measure(lid,stance);
      if (hit<0 && row.action==='bounce') hit = f;
      rows.push(row);
    }
    p.restoreRenderPose();
    return {hit, rows, after:rows.slice(hit)};
  }

  try {
    for (const stance of [-1,1]) {
      const {hit,rows,after} = take({stance,action:'jump',reverse:stance>0});
      assert.ok(hit>4 && rows[hit-4].owner==='crate bounce' && !rows[hit-4].action,
        'the rider must spot the lid before the physical bounce');
      assert.ok(after[0].vy===TUNING.arrowBounce && after[0].nose<-.06, 'load the nearer truck at the real impulse');
      assert.ok(after.slice(0,3).every(r=>Math.abs(r.gap)<.008), 'wheels missed the moving lid');
      const low = after[2], drive = after[10];
      assert.ok(low.boardY<after[0].boardY && low.y>after[0].y && low.height<after[0].height-.05,
        'the lid and hips did not continue down through the upward impulse');
      assert.ok(low.torso<.92 && drive.torso>1.08 && drive.height>low.height+.28,
        'missing leg and torso drive');
      assert.ok(low.follow.y>low.lead.y+.4 && drive.lead.y>drive.follow.y+.4, 'arms did not counterbalance');
      const spring = after.filter(r=>r.action==='jump');
      assert.ok(spring.length>=20 && spring[0].used && spring.every(r=>r.owner==='crate jump'));
      assert.ok(spring.some(r=>r.nose>drive.nose+.1 && r.lead.y>r.follow.y+.6), 'missing second kick');
      assert.ok(Math.abs(spring.at(-1).nose)<.08 && !after.at(-1).owner);
      for (let i=1;i<after.length;i++) for (const k of ['lead','follow','head'])
        assert.ok(after[i][k].distanceTo(after[i-1][k])<.36, k+' snapped at tick '+i);
    }

    for (const offset of [-.88,.88]) {
      const {after} = take({offset,distance:1.3,frames:18});
      assert.ok(after[0].bank*offset<-.05 && Math.abs(after[0].gap)<.008,
        'a forgiving edge stomp must still land a wheel on the lid');
    }
    const miss = take({offset:1.12,distance:1.3,frames:18});
    assert.ok(miss.hit<0 && !miss.rows.some(r=>r.owner==='crate bounce'), 'a near miss took the pose');
    const early = take({stance:1,speed:12,offset:.44,distance:2.6,action:'jump',delay:1,reverse:true,frames:24}).after;
    assert.ok(early.slice(0,5).every(r=>r.gap>-.002) && early.some(r=>r.action==='jump'),
      'an early tap drove the departing wheel through the lid');
    const edgePop = take({offset:.88,distance:1.3,action:'jump',delay:1,frames:26}).after;
    const shoes = edgePop.flatMap(r=>r.shoes);
    assert.ok(shoes.length && shoes.every(gap=>gap>-.002 && gap<.014),
      'a toe overhanging the banked deck lifted the rest of the sole off the grip');
    const fast = take({speed:22,distance:4.4,action:'boost',frames:23}).after;
    assert.ok(fast[0].vy>TUNING.arrowBounce && Math.abs(fast[0].gap)<.008 && fast[9].gap>.5, 'fast launch stuck to the edge');
    const wood = take({x:0,frames:20}).after;
    assert.ok(wood[0].vy===TUNING.crateBounce && Math.abs(wood[0].gap)<.008, 'wood lost its one-tick contact');
    const pair = take({x:18,frames:23}).after;
    assert.ok(pair[0].nose<-.05 && pair[0].neighbor<.1 && pair.slice(0,5).every(r=>r.neighbor>-.008),
      'the other truck entered an adjacent lid');
    const seam = take({x:27,offset:.565,distance:1.3,frames:19}).after;
    assert.ok(seam.slice(0,2).every(r=>Math.abs(r.gap)<.018 && Math.abs(r.neighbor)<.01),
      'the deck did not bank between the two lids');
    const chain = take({distance:1.3,coast:false,frames:90}).rows.filter(r=>r.action==='bounce'&&r.t===0);
    assert.ok(chain.length>=2 && chain.every(r=>Math.abs(r.gap)<.008), 'repeat landings lost their contacts');
    for (const action of ['grab','spin']) {
      const {after} = take({action,delay:3,frames:51});
      assert.ok(after.some(r=>r.owner?.startsWith(action)) && after.slice(5).every(r=>!r.owner?.startsWith('crate')),
        action+' released into a stale crate pose');
    }
  } finally { motion.dispose(); runtime.dispose(); }
}, {levelEntry:{id:'skate-rebound',name:'Skate rebound',data}});
console.log('Passed moving lid, truck, balance, spring, second pop and trick handovers in both stances.');
