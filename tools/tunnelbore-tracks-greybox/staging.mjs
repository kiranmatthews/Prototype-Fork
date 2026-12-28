// Fast staging check for the independent greybox. Move the camera subject
// along the course, including a sustained downhill-speed lead and a long stop
// inside each refuge. play.mjs separately verifies the actual input routes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { createServer } from 'vite';
import { BEND, bends } from './route.mjs';

const data = JSON.parse(readFileSync(new URL('../../src/levels/tunnelbore-tracks-greybox.json', import.meta.url)));
const spec = data.boulderChase;
const server = await createServer({ appType: 'custom', logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
try {
  const { BoulderChase, validBoulderChase } = await server.ssrLoadModule('/src/boulderChase.ts');
  const { TUNING, CONST } = await server.ssrLoadModule('/src/tuning.ts');
  const dt = CONST.fixedStep;
  const spawn = new Vector3(...data.spawn);
  const stones = spec.releases.map(() => ({ mesh: new Mesh(), box: new Box3(), r: spec.radius, speed: 0 }));
  const chase = new BoulderChase(spec, stones, spawn);
  const pit = data.components.find(p => p.t === 'pit' && p.nm === 'Ore sink');
  const mid = chase.project(new Vector3(...pit.p)), half = pit.s[2] / 2;
  assert(validBoulderChase(spec));
  for (const drawDistance of [-1, Infinity, '370']) assert(!validBoulderChase({ ...spec, drawDistance }));
  assert(Math.abs(mid - half - (chase.finish - 30)) < .05 && half === 49);

  // Keep the camera looking north, including the playable shoulders of
  // the curve. The rider should turn a full quarter circle underneath it.
  const { cameraViewAt, CameraViewFraming } = await server.ssrLoadModule('/src/cameraViews.ts');
  const views = data.components.filter(v => v.t === 'camnode' && v.cameraPresentationOnly)
    .map(v => ({ ...v, yaw: v.yaw ?? 0, feather: v.radius }));
  const framing = new CameraViewFraming(), camera = new PerspectiveCamera(55, 16/9);
  camera.position.set(20, 5, 0);
  camera.lookAt(0, 1, 0);
  const east = new Vector3(1,0,0), south = new Vector3(0,0,1);
  for (const { at, entering } of bends) {
    assert(chase.tangent(at).dot(entering ? south : east) > .9999);
    assert(chase.tangent(at + BEND).dot(entering ? east : south) > .9999);
    for (let s = at; s <= at + BEND; s++) {
      assert(chase.courseFilms(s), 'Camera change on a curve at ' + s);
      const f = chase.tangent(s);
      assert(f.angleTo(chase.tangent(s + 1)) < .07, 'Sharp corner at ' + s);
      for (const u of [-8, 0, 8]) {
        const p = chase.sample(s).addScaledVector(new Vector3(-f.z, 0, f.x), u);
        const match = cameraViewAt(views, p.x, p.y, p.z);
        assert.equal(match?.weight, 1, 'Uncovered edge at ' + s);
        framing.apply(camera, match, p, true);
        assert(camera.getWorldDirection(new Vector3()).setY(0).normalize().dot(south) < -.9999,
          'Camera turned with the track at ' + s);
        framing.restore(camera);
      }
    }
  }
  console.log('Five continuous quarter turns under a fixed heading');

  for (const speed of [22.5, TUNING.downhillMax]) {
    chase.reset(spawn, true);
    const paused = new Set(), landed = new Set();
    const pose = new Vector3();
    let lead = 0, fall = Infinity, s = chase.project(spawn);
    while (s < chase.length) {
      chase.sampleCamera(s, pose);
      // Ride out on the outside of the fork.
      if (s > chase.finish && s < mid + half) pose.x += 7.6;
      chase.update(dt, pose);
      const active = chase.actors[chase.stage];
      if (s >= active.cue - 12 && ['waiting', 'dropping', 'chasing'].includes(active.phase)) {
        assert(active.stone.mesh.visible, 'Stone vanished at ' + s);
        lead = Math.max(lead, s - active.progress);
      }
      for (const event of chase.events) if (event.kind === 'land') landed.add(event.actor.index);
      const i = chase.shelters.findIndex(room => s >= room.entry && s < room.exit);
      if (i >= 0 && !paused.has(i)) {
        const a = chase.actors[i], room = chase.shelters[i];
        for (let t = 0; t < 20; t += dt) {
          chase.update(dt, pose);
          assert(a.stone.box.isEmpty(), 'Damaging stone after the threshold');
          assert(chase.project(a.stone.mesh.position) + spec.radius < room.entry - .6, 'Stone crosses the sill');
          assert.equal(chase.actors[i+1].phase, 'waiting');
        }
        assert.equal(a.phase, 'jammed');
        assert(Math.abs(a.progress + spec.radius + .75 - room.entry) < .01);
        paused.add(i);
      }
      if (active.phase === 'falling') {
        const centre = active.stone.mesh.position;
        assert(centre.y < fall && centre.distanceTo(pose) > spec.radius + .4);
        assert(Math.abs(chase.project(centre) - mid) + spec.radius < half, 'Stone fell outside the open shaft');
        fall = centre.y;
      }
      s += dt * (chase.sheltered || s > mid + half + 22 ? 9 : speed);
    }
    assert(landed.has(1) && landed.has(2) && paused.size === 2);
    assert(fall < data.killY && chase.finished);
    console.log('Speed', speed, 'm/s, peak lead', lead.toFixed(1), 'm, both refuges clear, final fall inside shaft');
  }
} finally {
  await server.close();
}
