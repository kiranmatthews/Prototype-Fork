// Fast staging check for the independent greybox. Move the camera subject
// along the course, including a sustained downhill-speed lead and a long stop
// inside each refuge. play.mjs separately verifies the actual input routes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Mesh, Vector3 } from 'three';
import { createServer } from 'vite';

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
  const mid = chase.project(new Vector3(...pit.p)), half = pit.s[0] / 2;
  assert(validBoulderChase(spec));
  for (const drawDistance of [-1, Infinity, '370']) assert(!validBoulderChase({ ...spec, drawDistance }));
  assert(Math.abs(mid - half - (chase.finish - 30)) < .05 && half === 49);

  for (const speed of [22.5, TUNING.downhillMax]) {
    chase.reset(spawn, true);
    const paused = new Set(), landed = new Set();
    const pose = new Vector3();
    let lead = 0, fall = Infinity, s = chase.project(spawn);
    while (s < chase.length) {
      chase.sampleCamera(s, pose);
      // Ride out on the outside of the fork.
      if (s > chase.finish && s < mid + half) pose.z += 7.6;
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
