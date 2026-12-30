import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createServer } from 'vite';

const near = (a, b, why, tolerance = 1e-9) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${why}: ${a} != ${b}`);
const server = await createServer({
  appType: 'custom', logLevel: 'silent', server: { middlewareMode: true },
});

try {
  const { CameraFallHold, CameraJumpAnchor, cameraRigFraming, setCameraRigAim, legacyCameraRigTuning, migrateLegacySavedCameraRig } =
    await server.ssrLoadModule('/src/cameraRig.ts');
  const { TUNING, TUNING_VERSION } = await server.ssrLoadModule('/src/tuning.ts');
  const { Replayer } = await server.ssrLoadModule('/src/replay.ts');
  assert.ok(TUNING_VERSION >= 18);
  const saved = { ...TUNING };
  // A missing landing only holds the shot below the last course surface.
  // Ordinary descents, rescue jumps and traversal attachments stay live.
  const fall = new CameraFallHold();
  const rider = { renderPosition: { y: 12 }, renderSnapVersion: 0,
    groundBelowY: 12, grounded: true, state: 'ride', vVel: 0 };
  // A jump over a river must frame identically to one over flat clay,
  // even if the shadow briefly picks up a higher branch or a lower bed.
  const hop = new CameraJumpAnchor(), flat = new CameraJumpAnchor();
  for (const anchor of [hop, flat]) near(anchor.step(rider, .35, 1/60, true), 12, 'takeoff');
  for (let frame=1;frame<40;frame++) {
    const flight={...rider, grounded:false, state:'air',renderPosition:{y:12+2.2*Math.sin(Math.PI*frame/40)}};
    const y=hop.step({...flight,groundBelowY:[-8,14,null][frame%3]},.35,1/60,false);
    near(y,flat.step(flight,.35,1/60,false),'receiver changed the jump camera');
    assert(y>=12 && y<12.8);
  }
  const catchUp = { ...rider, renderPosition: {y:13.5} };
  const beforeLanding=hop.height;
  assert(Math.abs(hop.step(catchUp,.35,1/60,false)-beforeLanding)<.1, 'touchdown snapped the camera');
  for(let i=0;i<60;i++) hop.step(catchUp,.35,1/60,false);
  near(hop.height,13.5,'missed the new landing',.0001);
  near(hop.step(rider,.35,1/60,true),12,'retry retained the previous height');
  assert.equal(fall.shouldHold(rider, -30), false);
  Object.assign(rider, { grounded: false, state: 'air', groundBelowY: null, vVel: 8 });
  rider.renderPosition.y = 16;
  assert.equal(fall.shouldHold(rider, -30), false, 'jump over a gap was held');
  rider.vVel = -8;
  assert.equal(fall.shouldHold(rider, -30), false, 'returning jump above its takeoff was held');
  rider.renderPosition.y = 11.9;
  assert.equal(fall.shouldHold(rider, -30), false, 'sole-height noise held the shot');
  for (const y of [11.5, 5, -20]) {
    rider.renderPosition.y = y;
    assert.equal(fall.shouldHold(rider, -30), true, 'void fall followed beneath the ledge');
  }
  rider.vVel = 8;
  assert.equal(fall.shouldHold(rider, -30), true, 'rescue below the course pulled the camera underground');
  rider.renderPosition.y = 12;
  assert.equal(fall.shouldHold(rider, -30), false, 'rescue back to course height did not release the hold');
  rider.renderPosition.y = -20;
  rider.vVel = -8;
  rider.groundBelowY = -25;
  rider.groundBelowIsFatal = true;
  assert.equal(fall.shouldHold(rider, -30), true, 'pit scenery was mistaken for a safe landing');
  rider.grounded = true;
  assert.equal(fall.shouldHold(rider, -30), true, 'temporary protection on a pit floor released the hold');
  rider.grounded = false;
  rider.groundBelowIsFatal = false;
  assert.equal(fall.shouldHold(rider, -30), false, 'reachable lower landing was held');
  rider.groundBelowY = -30;
  assert.equal(fall.shouldHold(rider, -30), true, 'a projected lower floor cannot replace the departure height');
  rider.renderPosition.y = -26;
  assert.equal(fall.shouldHold(rider, -30), true, 'floor at the death plane counted as a landing');
  rider.groundBelowY = -40;
  assert.equal(fall.shouldHold(rider, -30), true, 'floor below the death plane counted as a landing');
  for (const state of ['rope', 'hang', 'grind', 'swim', 'finished']) {
    rider.state = state; rider.renderPosition.y -= 2;
    assert.equal(fall.shouldHold(rider, -30), false, `${state} traversal was held`);
  }
  rider.state = 'dead'; rider.renderSnapVersion++;
  assert.equal(fall.shouldHold(rider, -30), true, 'death blackout must hold even after a render reset');
  rider.state = 'ride'; rider.grounded = true; rider.renderPosition.y = 40; rider.groundBelowY = 40;
  assert.equal(fall.shouldHold(rider, -30), false, 'respawn did not release the hold');
  Object.assign(rider, { grounded: false, state: 'air', groundBelowY: null, vVel: -8 });
  rider.renderPosition.y = 39;
  assert.equal(fall.shouldHold(rider, -30), true, 'respawn retained the previous level height');
  assert.equal(fall.shouldHold(rider, -30, () => 35), false, 'lower landing ahead froze a viable jump');
  assert.equal(fall.shouldHold(rider, -30, () => null), true, 'steering away from the predicted catch kept camera live');
  assert.equal(fall.shouldHold(rider, -30, () => -31), true, 'forecast below kill plane released hold');
  assert.equal(fall.shouldHold(rider, -30, () => NaN), true, 'invalid forecast released hold');
  // Looking down onto lower scenery is not standing on it. Leaving that
  // footprint must hold at the original lip, not at the lower shadow plane.
  const projected = new CameraFallHold();
  Object.assign(rider, { state: 'ride', grounded: true, groundBelowY: 12 });
  rider.renderPosition.y = 12;
  projected.shouldHold(rider, -30);
  Object.assign(rider, { state: 'air', grounded: false, groundBelowY: 0 });
  rider.renderPosition.y = 11;
  assert.equal(projected.shouldHold(rider, -30, () => 0), false, 'viable lower landing must remain live');
  rider.groundBelowY = null; rider.renderPosition.y = 10;
  assert.equal(projected.shouldHold(rider, -30, () => null), true, 'lower shadow reset the original ledge');
  rider.groundBelowY = 11;
  assert.equal(projected.shouldHold(rider, -30, () => null), true, 'overhead ledge released the shot');
  rider.groundBelowY = 0;
  assert.equal(projected.shouldHold(rider, -30, () => null), true, 'uncatchable floor flicker released the shot');
  assert.equal(projected.shouldHold(rider, -30, () => 0), false, 'real recovery did not release the shot');
  rider.grounded = true; rider.state = 'ride'; rider.renderPosition.y = 0;
  assert.equal(projected.shouldHold(rider, -30), false, 'lower touchdown did not establish new support');
  rider.grounded = false; rider.state = 'air'; rider.groundBelowY = null; rider.renderPosition.y = -.3;
  assert.equal(projected.shouldHold(rider, -30, () => null), true, 'next fall reused the previous upper ledge');
  // Deliberate deep drops can be steered onto a lower road beyond the short
  // ballistic horizon. Follow that playable descent, then reacquire at contact.
  assert.equal(projected.shouldHold(rider, -30, () => null, () => true), false);
  assert.equal(projected.followingDrop, true);
  assert.equal(projected.landedFromDrop, false);
  rider.renderPosition.y = -12;
  assert.equal(projected.shouldHold(rider, -30, () => null, () => true), false);
  rider.grounded = true; rider.groundBelowY = -12;
  assert.equal(projected.shouldHold(rider, -30), false);
  assert.equal(projected.followingDrop, false);
  assert.equal(projected.landedFromDrop, true);
  projected.shouldHold(rider, -30);
  assert.equal(projected.landedFromDrop, false, 'touchdown reacquisition must happen once');
  rider.grounded = false; rider.groundBelowY = null; rider.renderPosition.y = -13;
  assert.equal(projected.shouldHold(rider, -30, () => null, () => false), true, 'unreachable miss must still hold');
  // A periodic fall rebases both the rider and the remembered departure.
  const periodic = new CameraFallHold();
  const looper = {renderPosition:{y:20},renderSnapVersion:0,groundBelowY:20,grounded:true,state:'ride',verticalLoopOffset:0};
  periodic.shouldHold(looper,-500);
  Object.assign(looper,{grounded:false,state:'air',groundBelowY:null});
  for(const [y,offset] of [[-140,0],[143,288],[20,288],[-140,288],[143,576]]){
    looper.renderPosition.y=y;looper.verticalLoopOffset=offset;
    assert.equal(periodic.shouldHold(looper,-500,()=>null,()=>true),false);
    assert.equal(periodic.followingDrop,true,'the seam must not turn a falling camera into a grounded camera');
  }
  Object.assign(looper,{grounded:true,state:'ride',groundBelowY:22});looper.renderPosition.y=22;
  periodic.shouldHold(looper,-500);assert.equal(periodic.landedFromDrop,true);
  const camera = new THREE.PerspectiveCamera(49, 16 / 9, 0.1, 400);
  const aim = new THREE.Vector3();
  const forward = new THREE.Vector3(0.6, 0, -0.8);
  const dir = new THREE.Vector3();
  const shot = (tuning, profile) => {
    const framing = cameraRigFraming(tuning, ...profile);
    camera.position.set(-forward.x * framing.distance, framing.height, -forward.z * framing.distance);
    setCameraRigAim(aim, camera.position, forward, framing.pitch);
    camera.lookAt(aim);
    return { ...framing, position: camera.position.clone(), quaternion: camera.quaternion.clone() };
  };

  // Exercise all authored modes, including a transition. Each control changes
  // exactly its own degree of freedom, with the lane already turned in XZ.
  for (const profile of [[], [1], [0, 1], [0, 0, 1], [0.3, 0.4, 0.2], [0, 0, 0, true]]) {
    const base = shot(saved, profile);
    const raised = shot({ ...saved, camHeight: saved.camHeight + 2 }, profile);
    near(raised.position.y - base.position.y, 2, 'height is not a pure vertical move');
    near(raised.position.x, base.position.x, 'height changed X');
    near(raised.position.z, base.position.z, 'height changed Z');
    near(raised.quaternion.angleTo(base.quaternion), 0, 'height changed orientation', 1e-7);
    const farther = shot({ ...saved, camDist: saved.camDist + 3 }, profile);
    near(farther.position.y, base.position.y, 'distance changed height');
    near(farther.position.distanceTo(base.position), 3, 'distance is not a 3m translation');
    near(farther.quaternion.angleTo(base.quaternion), 0, 'distance changed orientation', 1e-7);
    const tilted = shot({ ...saved, camPitch: saved.camPitch + 10 }, profile);
    near(tilted.position.distanceTo(base.position), 0, 'tilt moved camera');
    near(THREE.MathUtils.radToDeg(tilted.quaternion.angleTo(base.quaternion)), 10, 'tilt is not degrees');
  }

  for (const side of [0, .2, .5, .8, 1])
    assert.deepEqual(cameraRigFraming(saved, side), cameraRigFraming(saved), 'side-scroll changed the gameplay scale or pitch');

  // A moving/damped eye must not tilt toward an independently lagging target.
  // Include negative distance, horizon, upward tilt, and near-vertical limits.
  for (const pitch of [-85, 0, 25.35, 85]) {
    for (let frame = 0; frame <= 60; frame++) {
      camera.position.set(-2 + frame * 0.2, 0.5 + frame * 0.15, 24 - frame * 0.4);
      setCameraRigAim(aim, camera.position, forward, pitch);
      camera.lookAt(aim);
      camera.getWorldDirection(dir);
      near(THREE.MathUtils.radToDeg(-Math.asin(dir.y)), pitch, 'translation changed effective pitch');
      near(Math.atan2(dir.x, dir.z), Math.atan2(forward.x, forward.z), 'translation changed yaw');
    }
  }

  // Authored compositions share the heading volume's feather and leave the
  // underlying live camera intact, including its independent pitch and lens.
  const { CameraViewFraming, cameraViewAt, cameraViewDirection } = await server.ssrLoadModule('/src/cameraViews.ts');
  const view={p:[0,0,0],s:[40,60,30],yaw:0,feather:10,
    cameraPosition:[0,9,39],cameraTarget:[0,6,-7],cameraFov:43};
  const bend=new THREE.PerspectiveCamera(), tilt=new CameraViewFraming();
  const pool={...view,cameraFollowCourse:true,cameraFollowTargetHeight:2,cameraFollowDistance:15};
  for(const angle of [-3.1,-1,.5,3.1]){
    bend.rotation.set(0,angle,0);
    const forward=bend.getWorldDirection(new THREE.Vector3());
    tilt.apply(bend,{view:pool,weight:1},new THREE.Vector3(0,-2,0));
    near(bend.position.length(),15,'pool follow distance');
    near(bend.position.y,15*3/Math.hypot(3,46),'pool pitch');
    near(bend.position.setY(0).normalize().dot(forward),-1,'pool stopped turning');
    tilt.restore(bend);
  }
  const layer=new CameraViewFraming();
  const baseline=shot(saved,[]),baseFov=camera.fov;
  near(cameraViewAt([view],0,0,0).weight,1,'interior shot did not fully settle');
  near(cameraViewAt([view],15,0,0).weight,.5,'shot feather disagrees with its boundary');
  assert.equal(cameraViewAt([view],20,0,0),null,'shot leaks outside its bounds');
  const fixedHeading=cameraViewDirection([view],0,0,0,{x:1,z:0});near(fixedHeading.x,0,"fixed heading X");near(fixedHeading.z,-1,"fixed heading Z");
  const expected=new THREE.PerspectiveCamera();expected.position.fromArray(view.cameraPosition).sub(new THREE.Vector3(...view.cameraTarget)).setLength(18).add(new THREE.Vector3(...view.cameraTarget));expected.lookAt(...view.cameraTarget);
  layer.apply(camera,cameraViewAt([view],0,0,0));
  near(camera.position.distanceTo(expected.position),0,'fixed view eye');
  near(camera.quaternion.angleTo(expected.quaternion),0,'fixed view target',1e-7);
  near(camera.fov,43,'fixed view lens');
  layer.restore(camera);
  near(camera.position.distanceTo(baseline.position),0,'shot polluted follow position');
  near(camera.quaternion.angleTo(baseline.quaternion),0,'shot polluted follow orientation',1e-7);
  near(camera.fov,baseFov,'shot polluted follow lens');
  for(let frame=0;frame<60;frame++){
    camera.position.x=frame*.1;
    const normal=camera.position.clone();
    layer.apply(camera,cameraViewAt([view],15,0,0));
    near(camera.position.distanceTo(normal.clone().lerp(expected.position,.5)),0,'partial shot accumulated feedback');
    near(camera.fov,(baseFov+43)/2,'partial lens accumulated feedback');
    layer.restore(camera);
    near(camera.position.distanceTo(normal),0,'moving follow position was not restored');
  }
  layer.apply(camera,null);near(camera.fov,baseFov,'exiting a volume kept its lens');
  const headingOnly={...view};delete headingOnly.cameraPosition;delete headingOnly.cameraTarget;delete headingOnly.cameraFov;
  const beforeLegacy=camera.position.clone();layer.apply(camera,cameraViewAt([headingOnly],0,0,0));
  near(camera.position.distanceTo(beforeLegacy),0,'legacy heading-only view changed framing');

  // Old authored panoramas stay close and cannot widen the portrait lens.
  const wideShot={...view,cameraPosition:[-1,8.5,36],cameraTarget:[-1,5.5,-5],cameraFov:46,cameraAspect:16/9};
  for(const aspect of [16/9,4/3,1,390/844]){
    const panelCamera=new THREE.PerspectiveCamera(49,aspect,.1,400),panelLayer=new CameraViewFraming();
    panelLayer.apply(panelCamera,{view:wideShot,weight:1});
    near(panelCamera.position.distanceTo(new THREE.Vector3(...wideShot.cameraTarget)),18,'old panorama escaped close distance');
    near(panelCamera.fov,46,'portrait view widened its lens');
  }
  // The first frame already follows the subject. Walking backwards cannot
  // restore an old establishing shot.
  const tracking={...wideShot,cameraFollowDistance:14.5,cameraIntroDistance:4};
  const follower=new CameraViewFraming(),subject=new THREE.Vector3(-17,8.4,0);
  const heading=new THREE.Vector3().fromArray(tracking.cameraTarget).sub(new THREE.Vector3().fromArray(tracking.cameraPosition)).normalize();
  follower.apply(camera,{view:tracking,weight:1},subject,true);
  near(camera.position.distanceTo(subject.clone().add(new THREE.Vector3(0,1.3,0))),14.5,'opening did not start close');
  follower.restore(camera);
  for(let i=1;i<=80;i++){
    subject.set(-17+i*.1,8.4-i*.07,i*.04);
    follower.apply(camera,{view:tracking,weight:1},subject);
    near(camera.getWorldDirection(dir).distanceTo(heading),0,'dolly rotated the authored view',1e-7);
    if(i>=40)near(camera.position.distanceTo(subject.clone().add(new THREE.Vector3(0,1.3,0))),14.5,'close camera lost player');
    follower.restore(camera);
  }
  follower.apply(camera,null,subject);
  subject.set(-17,8.4,0);
  follower.apply(camera,{view:tracking,weight:1},subject);
  near(camera.position.distanceTo(subject.clone().add(new THREE.Vector3(0,1.3,0))),14.5,'return to balcony zoomed out');
  follower.restore(camera);
  follower.apply(camera,{view:tracking,weight:1},subject,true);
  near(camera.position.distanceTo(subject.clone().add(new THREE.Vector3(0,1.3,0))),14.5,'restart restored a distant establishing shot');
  follower.restore(camera);

  // The broadside cargo course needs the next landing visible at its authored
  // scale. The opt-in must not change legacy side views or the underlying rig.
  const broadside={...tracking,cameraPosition:[0,8,25],cameraTarget:[0,3,0],cameraFollowDistance:18,cameraKeepDistance:true};
  const sideSubject=new THREE.Vector3(0,0,0),sideTarget=new THREE.Vector3(0,1.3,0);
  follower.apply(camera,{view:broadside,weight:1},sideSubject,true,undefined,{travel:{x:1,z:0},distance:6});
  near(camera.position.distanceTo(sideTarget),18,'authored broadside scale was lost');
  follower.restore(camera);
  follower.apply(camera,{view:{...broadside,cameraKeepDistance:false},weight:1},sideSubject,true,undefined,{travel:{x:1,z:0},distance:6});
  near(camera.position.distanceTo(sideTarget),6,'legacy side view changed scale');
  follower.restore(camera);
  // Hands that close on a rope or a bar set him over by up to a metre in one step. A view that asks for it takes that in over a
  // quarter of a second, follows whoever runs or rides to the step, and comes to rest where the plain view stands.
  for(const eased of [true,false]){
    const stepper=new CameraViewFraming(),shotView=eased?{...broadside,cameraEaseSteps:true}:broadside,pace=12/60;let x=0,last=0,most=0;
    for(let i=0;i<90;i++){
      x+=pace+(i===30?.98:0);
      stepper.apply(camera,{view:shotView,weight:1},sideSubject.set(x,0,0),i===0,undefined,{travel:{x:1,z:0},distance:18,dt:1/60});
      if(i>0&&i<30)near(camera.position.x-last,pace,'the picture lags behind a rider');
      if(i>0)most=Math.max(most,camera.position.x-last);
      if(i===45)near(camera.position.x,x,'the picture is still on its way after a quarter of a second',.13);
      last=camera.position.x;stepper.restore(camera);
    }
    near(last,x,'the picture never caught up',.001);
    assert.ok(eased?most<pace+.14:most>pace+.97,`a catch moves the picture by ${most.toFixed(2)} m in one step`);
  }

  const legacy = { camDist: 3.8, camHeight: 5.1, camTilt: 3.3, camOffset: -1.25 };
  near(legacyCameraRigTuning(legacy).camDist, 5.05, 'legacy offset was not folded into distance');
  near(legacyCameraRigTuning(legacy).camPitch, saved.camPitch, 'default shot changed', 0.005);
  assert.equal(migrateLegacySavedCameraRig(legacy, legacy), null, 'untouched save masked new defaults');
  assert.equal(migrateLegacySavedCameraRig(saved, saved), null, 'modern save was migrated twice');
  assert.equal(legacyCameraRigTuning({ camTilt: NaN }), null);
  for (const patch of [{ camHeight: 7 }, { camDist: 9 }, { camOffset: 2 }, { camTilt: 8 }]) {
    const old = { ...legacy, ...patch };
    const migrated = migrateLegacySavedCameraRig(old, legacy);
    assert.ok(migrated, 'deliberate old camera edit was lost');
    const eye = new THREE.Vector3(0, old.camHeight, old.camDist - old.camOffset);
    const oldAim = new THREE.Vector3(0, old.camTilt, -old.camOffset);
    const oldDir = oldAim.sub(eye).normalize();
    setCameraRigAim(aim, eye, { x: 0, z: -1 }, migrated.camPitch);
    near(aim.sub(eye).normalize().distanceTo(oldDir), 0, 'saved shot orientation changed');
    near(migrated.camDist, eye.z, 'saved eye position changed');
  }

  // Complete pre-v18 replays and their live tuning edits must be translated
  // together; old camHeight/camDist changes intentionally changed their pitch.
  const replay = new Replayer();
  const file = {
    v: 2, level: 'test', date: '', tuning: legacy,
    tuningChanges: [[0, 'camHeight', 7], [1, 'camDist', 8], [1, 'camOffset', 2], [2, 'camTilt', 4]],
    mx: [0, 0, 0], my: [0, 0, 0], b: [0, 0, 0], frames: 3, truncated: false,
  };
  const input = {};
  replay.begin(file);
  near(TUNING.camDist, 5.05, 'old replay initial distance');
  const currentLegacy = { ...legacy };
  for (let frame = 0; frame < 3; frame++) {
    assert.equal(replay.feed(input), true);
    for (const [f, key, value] of file.tuningChanges) if (f === frame) currentLegacy[key] = value;
    const expected = legacyCameraRigTuning(currentLegacy);
    near(TUNING.camDist, expected.camDist, 'old replay distance edit');
    near(TUNING.camPitch, expected.camPitch, 'old replay pitch edit');
    assert.equal('camTilt' in TUNING, false);
    assert.equal('camOffset' in TUNING, false);
  }
  assert.equal(replay.feed(input), false);
  assert.deepEqual(TUNING, saved, 'replay end did not restore live tuning');
  replay.begin({ ...file, tuning: saved, tuningChanges: [[0, 'camHeight', 8], [1, 'camDist', 12]] });
  replay.feed(input); replay.feed(input);
  near(TUNING.camPitch, saved.camPitch, 'modern replay recoupled height/distance to pitch');
  replay.end();
  assert.deepEqual(TUNING, saved);
  console.log('PASS independent camera controls, moving-eye pitch stability, authored view blending, saved-shot migration and replay compatibility');
} finally {
  await server.close();
}
