// Project the pilot's run through the course camera. This is a sightline
// check against static geometry. Moving actors and changing doors need
// their own play checks. Leave water out so swimming is visible.
import { MeshBVH } from 'three-mesh-bvh';

export function sightlines(THREE, rig, shots, LaunchCamera, data, level, aspect = 16 / 9) {
  const vertices = [], triangles = [], labels = [];
  for (const c of data.components) {
    if (c.t !== 'mesh' || c.invisible || c.cue || c.turning || c.swimDepth || c.opacity < .5) continue;
    const start = vertices.length / 3;
    for (let i = 0; i < c.vertices.length; i++) vertices.push(c.vertices[i] + c.p[i % 3]);
    for (let i = 0; i < c.indices.length; i++) {
      triangles.push(c.indices[i] + start);
      if (i % 3 === 0) labels.push(c.nm);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(triangles);
  const tree = new MeshBVH(geo, { indirect: true });
  const camera = new THREE.PerspectiveCamera(data.cameraRig.camFov, aspect, .1, data.atmosphere.drawDistance);
  const heading = new rig.CourseCameraHeading(), follow = new shots.CameraViewFraming();
  const fall = new rig.CameraFallHold(), jump = new rig.CameraJumpAnchor();
  const launch = new LaunchCamera();
  const vec = () => new THREE.Vector3(), cursor = { s: -1 }, smoothed = vec();
  const origin = vec(), look = vec(), direction = vec(), aim = vec(), target = vec(), focus = vec(), ray = new THREE.Ray();
  const held = data.cameraRig.holdJumpHeight;
  const { camDist, camHeight, camPitch, camFov } = data.cameraRig;
  const blocked = [], frame = [], gaps = [];
  let snap = true, degrees = 0, turn = 0, prev = null, lastPitch = 0;
  let peakYaw = 0, peakPitch = 0, anchor = 0;
  const sample = (subject, s, dt, rider) => {
    const flight = rider.launchCameraPresentation;
    if (fall.shouldHold(rider, data.killY, () => rider.cameraLandingAhead(level),
      () => rider.cameraCanRecoverFall(level))) return camera;
    launch.restore(camera);
    follow.restore(camera);
    const { x, y, z } = subject;
    if (fall.landedFromDrop) cursor.s = -1;
    const lane = level.cameraDirAt(x, y, z, cursor);
    if (!lane) throw Error('Camera left the path at ' + s);
    const a = level.cameraLanePointAhead(cursor, 0, origin);
    const b = level.cameraLanePointAhead(cursor, data.cameraLookAhead, look);
    const local = direction.set(lane.x, 0, lane.z);
    smoothed.lerp(local, snap ? 1 : Math.min(1, 3.5 * dt)).normalize();
    const forward = heading.step(a, b, smoothed, dt, snap);
    target.copy(subject).addScaledVector(forward, -camDist);
    // Match the course rig's ground anchor. A fixed distance above the
    // feet misses both the airborne framing and the view under the limbs.
    const rail = rider.state === 'grind', water = rider.waterDeathSurface;
    const swim = rider.swimming || rider.waterJumping;
    const spring = flight !== null || launch.diagnostics.weight > 0;
    const lift = swim || water !== null || spring ? 1 : Math.max(data.cameraAirLift, rider.wallPlantCameraLift ?? 0);
    const floor = rail ? y : rider.groundBelowY;
    const maxRise = THREE.MathUtils.clamp(Math.tan(camFov * Math.PI / 360) * camDist * 1.5, 1.5, 7);
    const goal = water ?? (swim || fall.followingDrop ? y : Math.max(floor ?? anchor, y - maxRise));
    anchor = THREE.MathUtils.lerp(anchor, goal, snap || rail || fall.followingDrop ? 1 : Math.min(1, 4.5 * dt));
    target.y = camHeight + (held ? jump.step(rider, lift, dt, snap) :
      THREE.MathUtils.lerp(anchor, water ?? y, lift) + (data.cameraAirLift === 1 ? rider.cameraPoseYOffset : 0));
    const eye = camera.position;
    if (snap) eye.copy(target);
    else {
      const height = target.y, delta = target.sub(eye).setY(0), along = smoothed.dot(delta);
      eye.addScaledVector(delta, 1 - Math.exp(-3.2 * dt));
      eye.addScaledVector(smoothed, along * (Math.exp(-3.2 * dt) - Math.exp(-9 * dt)));
      eye.y = held || data.cameraAirLift === 1 || spring || rail || fall.followingDrop ? height :
        THREE.MathUtils.lerp(eye.y, height, 1 - Math.exp(-(6 + 3 * lift) * dt));
    }
    rig.fitCameraRigHorizontal(eye, forward, camPitch, camFov, aspect, subject);
    camera.lookAt(rig.setCameraRigAim(aim, eye, forward, camPitch));
    const match = shots.cameraViewAt(level.cameraPresentationViews, x, y, z);
    follow.apply(camera, match, held ? focus.copy(subject).setY(jump.height) : subject, snap, undefined, { travel: lane, distance: 13.4, dt });
    const side = flight && match && match.weight > .5 && shots.cameraSideWeight(match.view, lane) > .5;
    launch.apply(camera, subject, flight, dt, snap, 0, !!side, data.trampolineCamera);
    camera.updateMatrixWorld();
    const h = camera.getWorldDirection(direction);
    const angle = Math.atan2(h.x, -h.z);
    const pitch = Math.asin(THREE.MathUtils.clamp(-h.y, -1, 1)) * 180 / Math.PI;
    if (prev !== null) {
      // Unwrap yaw, so crossing 180 degrees does not count as a cut.
      const delta = Math.atan2(Math.sin(angle - prev), Math.cos(angle - prev)) * 180 / Math.PI;
      const yaw = Math.abs(delta), tilt = Math.abs(pitch - lastPitch);
      degrees += yaw;
      turn += delta;
      if (dt > 0 && dt < .1) {
        peakYaw = Math.max(peakYaw, yaw / dt);
        peakPitch = Math.max(peakPitch, tilt / dt);
        if (yaw > 120 * dt || tilt > 180 * dt) gaps.push([s, yaw, tilt]);
      }
    }
    prev = angle;
    lastPitch = pitch;
    snap = false;
    const hit = above => {
      focus.copy(subject);
      focus.y += above;
      ray.origin.copy(eye);
      const length = ray.direction.subVectors(focus, eye).length();
      ray.direction.normalize();
      const touch = tree.raycastFirst(ray, THREE.DoubleSide, .1, length - .14);
      return touch ? labels[touch.faceIndex] : null;
    };
    const body = hit(1.1);
    if (body && hit(1.8)) blocked.push([s, body]);
    const centre = focus.copy(subject);
    centre.y += 1.4;
    centre.project(camera);
    if (Math.abs(centre.x) > .93 || Math.abs(centre.y) > .93) frame.push([s, centre.x, centre.y]);
    return camera;
  };
  return {
    sample, blocked, frame, gaps, dispose: () => geo.dispose(),
    get degrees() { return degrees; }, get turn() { return turn; },
    get peakYaw() { return peakYaw; }, get peakPitch() { return peakPitch; },
  };
}
