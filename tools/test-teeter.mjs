import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
import { footTeeterLevel, checkFootTeeter } from './teeter-gameplay.mjs';

await withSkateRuntime(async context => {
  const { server, THREE, Level, TUNING } = context;
  // Test both a bare player with the starter overlay and the live game rig.
  const { Player } = await server.ssrLoadModule('/src/player.ts');
  const { sampleTeeterMotion, teeterHandOpen, probeTeeterEdge, teeterFooting } = await server.ssrLoadModule('/src/teeterMotion.ts');
  const { TUNING_RANGES, TUNING_SECTIONS } = await server.ssrLoadModule('/src/tuning.ts');
  assert.ok(TUNING_SECTIONS.some(s => s.keys.includes('teeterEdgeDistance')));
  assert.ok(TUNING_RANGES.teeterEdgeDistance.min > 0);
  // Oblique lips resolve their actual outward normal, not the nearest ray.
  for (const angle of [.13, .37, 1.1, 2.6, 4.9]) {
    const nx=Math.cos(angle), nz=Math.sin(angle);
    const edge=probeTeeterEdge(.35,(x,z)=>x*nx+z*nz<=.22);
    assert.ok(edge && (edge.x*nx+edge.z*nz)/Math.hypot(edge.x,edge.z)>.9999);
  }
  // All orientations, including halfway between two rays. A narrow
  // interruption in the floor is traversable, a hole with a visible far
  // bank is a real drop. Two equally exposed sides give no useful heading.
  for (let i = 0; i < 360; i++) {
    const angle = i * Math.PI / 180, nx = Math.cos(angle), nz = Math.sin(angle);
    const check = (d, floor, expected = null) => {
      const edge = probeTeeterEdge(d, (x,z) => floor(x*nx+z*nz, z*nx-x*nz), .2);
      if (!expected) assert.equal(edge, null, `false warning at ${i}°, ${d}m`);
      else {
        const [x,z] = expected;
        assert.ok(edge && (edge.x * (x*nx-z*nz) + edge.z * (x*nz+z*nx))/Math.hypot(x,z) > .9999,
          `wrong direction at ${i}°, ${d}m`);
      }
    };
    for (const d of [.05,.2,.35,.6,1]) {
      check(d, x => x <= d + .001);
      check(d, x => x <= d - .001, [1,0]);
    }
    for (const lip of [.02,.13,.21,.26,.31,.349]) {
      check(.35, x => x <= lip || x >= lip + .20);
      check(.35, x => x <= lip || x >= lip + .21, [1,0]);
      check(.35, (x,z) => x <= lip && z <= lip, [1,1]);
      check(.35, x => Math.abs(x) <= lip);
    }
    check(.35, x => x < .12 && x > -.31, [1,0]);
    for (const d of [1,1.04]) {
      check(d, x => x <= .001 || x >= .201);
      check(d, x => x <= .001 || x >= .211, [1,0]);
    }
  }
  assert.equal(probeTeeterEdge(.35,()=>false,.2),null);
  // Sweep a corner at 1 cm intervals. Even when only the nearest lip
  // is detected, both outer shoe edges should still fit on this top.
  for (let i=0;i<=40;i++) for (let j=0;j<=40;j++) {
    const floor=(x,z)=>x<=i/100+.00001 && z<=j/100+.00001;
    const edge=probeTeeterEdge(.35,floor,.2);
    if (i>=35 && j>=35) {
      assert.equal(edge,null,'warning outside both corner thresholds');
      continue;
    }
    assert.ok(edge,`missed corner at ${i},${j} cm`);
    for (const halfWidth of [.15,.33,.52]) {
      const {ahead,side}=teeterFooting(edge,halfWidth,floor);
      for (const across of [side-halfWidth,side+halfWidth]) {
        assert.ok(floor(edge.x*ahead+edge.z*across,edge.z*ahead-edge.x*across),
          `footprint crosses adjacent edge at ${i},${j} cm`);
      }
    }
  }
  const saved = { ...TUNING };
  const scene = new THREE.Scene();
  const level = new Level(scene, { id: 'teeter-test', name: 'Teeter test', data: {
    v: 1, name: 'Teeter test', spawn: [0, .02, 0], killY: -20,
    components: [{t:'platform',p:[0,-.5,0],s:[10,1,10]},
      {t:'platform',p:[0,-3.5,0],s:[30,1,30]},
      {t:'platform',p:[30,-.5,0],s:[10,1,10],yaw:45},
      {t:'gate',p:[0,0,-3]}],
  }});
  scene.updateMatrixWorld(true);
  const p = new Player(scene);
  p.enterLevel('teeter-test'); p.respawn(level, true);
  const place = (x, z, distance) => {
    p.respawn(level, true); p.pos.set(x, 0, z); p.prevPos.copy(p.pos);
    p.grounded = true; p.state = 'ride'; p.freeSkate = false;
    p.speed = 0; p.walkVelocity.set(0,0,0); TUNING.teeterEdgeDistance = distance;
    p.step(1/60, makeInput(), level);
    return p.teetering;
  };
  try {
    assert.equal(place(4.6,0,.2), false, 'small threshold fired too early');
    assert.equal(place(4.6,0,.6), true, 'larger threshold did not warn earlier');
    for (const [x,z] of [[4.8,0],[-4.8,0],[0,4.8],[0,-4.8],[4.8,4.8]]) {
      assert.equal(place(x,z,.35), true, `missed edge ${x},${z}`);
      assert.ok(p.teeterDirection.x*x+p.teeterDirection.z*z > 0,'counterbalance points away from detected lip');
    }
    const diagonal = 4.72 / Math.sqrt(2);
    assert.equal(place(30+diagonal,-diagonal,.2),false,'diagonal trigger fired early');
    assert.equal(place(30+diagonal,-diagonal,.35),true,'diagonal probe missed rotated lip');
    // Real authored overlay must not erase the new pose, move physics or soles.
    const a = await server.ssrLoadModule('/src/animation/index.ts');
    const { createCharacterAnimationRuntime } = await server.ssrLoadModule('/src/characterAnimationRuntime.ts');
    const rig = a.RigBinding.fromSculptRuntime(p.animationRig.root);
    const runtime = createCharacterAnimationRuntime(p, a.createPlayerStarterAnimationSuite(rig.definition));
    place(4.8,0,.35);
    const start = p.pos.clone(), marks = [];
    const socket = (part,side) => p.group.getObjectByName('socket-'+part+'-'+side).getWorldPosition(new THREE.Vector3());
    for (let frame=0; frame<180; frame++) {
      p.step(1/60,makeInput(),level);
      assert.ok(p.pos.distanceTo(start)<1e-8,'animation moved physical support');
      assert.ok(Math.abs(p.spineG.rotation.z)<.5,'spine accumulated rotation');
      if (frame <= 45) continue;
      const toes = ['left', 'right'].map(side => socket('toe',side));
      const split = toes[1].clone().sub(toes[0]).dot(p.teeterDirection);
      assert.ok(split > .18 && split < .32, 'right foot should brace at the side edge');
      assert.ok(Math.abs(toes[1].y-toes[0].y)<.004,'toe heights disagree');
      assert.ok(toes[1].x > 4.94 && toes[1].x < 4.99,'front toe missed its mark inside the lip');
      for (const [i,side] of ['left','right'].entries()) {
        const heel=socket('heel',side);
        assert.ok(Math.abs(heel.y-toes[i].y)<.004,'heel lifted during the hold');
        marks[i] ??= heel;
        assert.ok(heel.distanceTo(marks[i])<.009,'shoe drifted with the hips');
      }
      assert.ok(p.headLookSocket.getWorldDirection(new THREE.Vector3()).y<-.4,'gaze is not down over the edge');
      for (const {sole} of p.proceduralFootwear) {
        sole.updateWorldMatrix(true,false);
        const points=sole.geometry.getAttribute('position'), point=new THREE.Vector3();
        let low=Infinity;
        for (let i=0;i<points.count;i++) {
          point.fromBufferAttribute(points,i).applyMatrix4(sole.matrixWorld);
          low=Math.min(low,point.y);
          assert.ok(point.x<=4.99,'shoe hangs off side edge');
        }
        assert.ok(Math.abs(low-p.pos.y-.006)<.003,'sole floats or penetrates support');
      }
    }
    assert.ok(Math.abs(p.armL.rotation.x-p.armR.rotation.x)>.05,'arms still flap in sync');
    const facingDot = () => -Math.sin(p.bodyGroup.rotation.y)*p.teeterDirection.x -
      Math.cos(p.bodyGroup.rotation.y)*p.teeterDirection.z;
    assert.ok(facingDot()>.999,'side approach did not turn the chest toward the edge');
    place(-4.8,0,.35);
    for(let f=0;f<60;f++)p.step(1/60,makeInput(),level);
    assert.ok(socket('toe','left').x < socket('toe','right').x-.18,'opposite side did not lead with the left foot');
    place(30+diagonal,-diagonal,.35);
    for(let f=0;f<60;f++)p.step(1/60,makeInput(),level);
    assert.ok(facingDot()>.999,'rotated edge did not own facing');
    p.freeSkate=true;p.sidePose=1;p.stance=1;
    for(let f=0;f<60;f++)p.syncVisual(makeInput(),1/60);
    assert.ok(facingDot()>.999,'skate stance turned the chest away from the edge');
    p.bodyGroup.rotation.x=.18;
    const deckPosition=p.boardG.getWorldPosition(new THREE.Vector3());
    const deckRotation=p.boardG.getWorldQuaternion(new THREE.Quaternion());
    p.plantTeeterToes(1);
    assert.ok(p.boardG.getWorldPosition(new THREE.Vector3()).distanceTo(deckPosition)<1e-8,'toe planting moved the deck');
    assert.ok(p.boardG.getWorldQuaternion(new THREE.Quaternion()).angleTo(deckRotation)<1e-7,'toe planting tilted the deck');

    p.freeSkate=false;
    // Recovery has an exact finite endpoint and resets the next catch clock.
    p.pos.set(0,0,0); p.prevPos.copy(p.pos);
    for(let frame=0;frame<20;frame++)p.step(1/60,makeInput(),level);
    assert.equal(p.teeterPose,0); assert.equal(p.teeterPhase,0);
    place(4.8,0,.35); p.chargedJump(1/60);p.step(1/60,makeInput(),level);
    assert.equal(p.state,'air');assert.equal(p.teeterPose,0,'jump retained teeter');
    runtime.dispose();
    const neutral=sampleTeeterMotion(1,0,1,1);
    assert.equal(neutral.weight,0);
    for(const v of Object.values(neutral.deformations))assert.equal(v,1);
    const look=sampleTeeterMotion(.15,1,1,0);
    const save=sampleTeeterMotion(.15,1,1,0,'catch');
    assert.ok(look.headPitch>look.chestPitch*2,'quiet look should start with the head');
    assert.ok(save.chestPitch>look.chestPitch+.3 && save.drop>look.drop,'save should load the legs and lean further');
    assert.ok(save.stagger>look.stagger && look.rearLift>.04,'missing bracing step');
    const check=sampleTeeterMotion(.275,1,1,0,'catch');
    const recoil=sampleTeeterMotion(.56,1,1,0,'catch');
    assert.ok(check.arms[1].swing>check.arms[0].swing+.6,'no high counterbalancing arm');
    assert.ok(recoil.arms[0].swing>recoil.arms[1].swing+.3,'arms did not trade height on recovery');
    assert.ok(teeterHandOpen(.33,1,'catch',true,0)>.95 && teeterHandOpen(2,1,'catch',true,0)<.65,
      'fingers should open on the save, then soften');
    const step=sampleTeeterMotion(.09,1,1,0,'reach').airStep;
    assert.ok(step && step.legs[1].hip<step.legs[0].hip-.45,'lost the stride on departure');
    assert.equal(sampleTeeterMotion(.24,1,1,0,'reach').airStep.weight,0,'fall never got its legs back');
    for(const variant of ['peek','catch','reach'])for(let i=0;i<600;i++){
      const m=sampleTeeterMotion(i/60,1,1,0,variant);
      const mirror=sampleTeeterMotion(i/60,1,1,0,variant,-1);
      assert.ok(m.chestRoll === -mirror.chestRoll,'lead side did not mirror chest');
      assert.ok(m.hipAside === -mirror.hipAside && m.stagger === mirror.stagger,'asymmetric stance on mirror');
      assert.ok(m.rearLift>=0 && m.rearLift<=.084 && (i<17 || m.rearLift===0),'step repeated after planting');
      assert.equal(m.arms[1].swing,mirror.arms[0].swing,'lead side did not mirror hands');
      assert.equal(m.arms[1].spread,-mirror.arms[0].spread,'lead side did not mirror spread');
      assert.equal(m.arms[1].roll,-mirror.arms[0].roll,'elbow planes failed to mirror');
      assert.equal(m.arms[1].bank,-mirror.arms[0].bank,'palms failed to mirror');
      assert.ok(m.arms.every(a=>a.elbow<-.24 && a.elbow>-1.5),'elbow locked or folded');
      for(const [key,value] of Object.entries(m.deformations)){
        assert.ok(!key.includes('.leg.'),'teeter deformed planted legs');
        assert.ok(Number.isFinite(value)&&value>.85&&value<1.15,'unsafe segment scale');
      }
    }
    console.log('PASS teeter threshold, cardinal/corner direction, authored pose, stationary support, staggered flat soles, downward gaze, finite recovery, jump cancellation and bounded segment elasticity');
  } finally { Object.assign(TUNING,saved); level.dispose(); }
  await checkFootTeeter(context);
}, { animationScheme: 'D', levelEntry: footTeeterLevel });
