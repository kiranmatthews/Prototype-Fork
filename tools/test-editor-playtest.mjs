// Exercise the small playtest inspector against the actual game, including its
// collision caches, player contacts, edge rails and browser library.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { withBlockworksRuntime } from './blockworks-runner.mjs';

const box = new THREE.BoxGeometry(4, 2, 5);
const pts = [[-3, 3], [3, 3], [2, -3], [-3, -2]];
const source = { v: 1, name: 'Live edit fixture', spawn: [0, .05, 7], killY: -40, components: [
  { t: 'platform', nm: 'Start', p: [0, -.5, 7], s: [10, 1, 10] },
  { t: 'platform', nm: 'Ledge', p: [0, 1, -4], s: [6, 2, 8] },
  { t: 'wall', nm: 'Angled wall', p: [12, -2, -8], s: [10, 4, 2], yaw: 29 },
  { t: 'platform', p: [24, 0, -8], s: [5, .25, 7], yaw: 90 },
  { t: 'platform', p: [36, -3, -8] },
  { t: 'platform', p: [48, 2, -8], s: [6, 4, 6], pts },
  { t: 'wall', p: [60, -2, -8], pts },
  { t: 'ramp', p: [72, 1, -8], rise: 3, len: 9, w: 8, yaw: 35 },
  { t: 'mesh', p: [84, 2, -8], vertices: Array.from(box.attributes.position.array),
    indices: Array.from(box.index.array), solidSides: true, s: [1, 2, 1] },
  { t: 'platform', p: [96, 3, -8], s: [6, .3, 6], crawlUnder: true },
  { t: 'platform', p: [12, 0, 8], s: [8, 1, 8], lk: true },
  { t: 'wall', p: [22, 0, 8], invisible: true },
  { t: 'mover', p: [34, 0, 8], s: [8, 1, 8], axis: 'x', amp: 2, speed: 1 },
  { t: 'crate', p: [2, 0, 9] },
  { t: 'checkpoint', p: [0, 2, -6] },
  { t: 'platform', p: [-30, -.5, -10], s: [25, 1, 20] },
  { t: 'platform', p: [-33, 2, -10], s: [6, 4, 10] },
  { t: 'gate', p: [0, 2, -7] },
] };
const entry = { id: 'editor-playtest-fixture', name: source.name, data: source };
const close = (value, wanted, label) => assert.ok(Math.abs(value - wanted) < .00001, label + ': ' + value + ' vs ' + wanted);
const down = (x, z) => new THREE.Raycaster(new THREE.Vector3(x, 25, z), new THREE.Vector3(0, -1, 0), 0, 60);

await withBlockworksRuntime(async ({ server, Level, p, l, tick, worldDirectionInput }) => {
  const { PlaytestTargets, editorNumber } = await server.ssrLoadModule('/src/editorPlaytest.ts');
  const { normalizeCustomLevelData } = await server.ssrLoadModule('/src/level.ts');
  for (const [text, expected] of [[2,2],['-3.75',-3.75],['+.25',.25],['+15%',2.3],['-25%',1.5],
    ['125%',2.5],['+= 3.2',5.2],['-=.1',1.9],['*=-.5',-1],['/=4',.5],['+=12%',2.24]]) {
    close(editorNumber(text,2),expected,String(text));
  }
  for(const input of ['higher', '', '10abc', '/=0', 'Infinity', '1e900', '+=', '6 + 7', 'alert(1)', null, []])
    assert.ok(!Number.isFinite(editorNumber(input,2)),String(input));

  for (let i = 0; i < 20; i++) tick({});
  const data = l.captureData(), snapshot = structuredClone(data), original = structuredClone(source);
  const session = new PlaytestTargets(l,p);
  const get = index => session.targets.get(index);
  const boxes = index => l.walls.filter(b => l.wallSupport(b) === l.playtestComponent(get(index).mesh));
  const rails = index => l.surfaceEdgeRails.filter(r => l.edgeSupport(r) === get(index).mesh);
  const ground = (level, x, z) => level.raycastGround(down(x, z))[0]?.point.y;
  const change = (i, props) => {
    data.components[i] = { ...data.components[i], ...props };
    assert.ok(session.apply(data,i));
  };
  const restore = i => {
    data.components[i] = structuredClone(snapshot.components[i]);
    assert.ok(session.apply(data,i));
  };
  assert.deepEqual([...session.targets.keys()], [0,1,2,3,4,5,6,7,8,9,12,15,16]);
  assert.equal(session.here,0);
  assert.equal(session.ahead,1);
  assert.deepEqual(session.support(data), { index:0, name:'Start', type:'platform', editable:true, reason:undefined });
  assert.equal(session.nearby(data,3,'ledge')[0].index,1);
  assert.equal(session.apply(data, 10), null, 'Locked pieces are never live targets');
  assert.equal(session.apply(data, 11), null, 'Invisible artwork proxies stay with their owners');
  assert.equal(session.apply(data, 0), '[]', 'An unchanged field has no history cost');
  data.components[0].s[1] = Infinity;
  assert.equal(session.apply(data, 0), null);
  session.resetField(data, 0);
  assert.deepEqual(data, snapshot);
  const root = l.pickRoot, checkpoint = l.checkpoints[0], crate = l.crates[0], mover = l.movers[0];
  const position = p.pos.clone(), edges = rails(1);
  assert.ok(edges.length && boxes(1).length && checkpoint && crate && mover);
  const started = performance.now();
  change(1, {p:[0,1.1,-4],s:[6,2.2,8]});
  const latency = performance.now() - started;
  assert.deepEqual(p.pos.toArray(), position.toArray());
  assert.deepEqual(source, original);
  assert.equal(l.pickRoot, root);
  assert.equal(l.checkpoints[0], checkpoint);
  assert.equal(l.crates[0], crate);
  assert.equal(l.movers[0], mover);
  close(boxes(1)[0].min.y, 0, 'base');
  close(boxes(1)[0].max.y, 1.95, 'wall');
  close(ground(l, 0, -4), 2.2, 'ground');
  for (const edge of edges) {
    assert.ok(rails(1).includes(edge));
    for (const point of edge.points) close(point.y, 2.25, 'grind');
  }
  restore(1);
  assert.deepEqual(l.captureData(), snapshot);
  // Restoring a history state must also remove fields that were originally absent.
  data.components[4].s = [15, 1.75, 10];
  const first = session.apply(data, 4);
  data.components[1].yaw = 45;
  const second = session.apply(data, 1);
  assert.equal(session.restore(data, first), 1);
  assert.equal('yaw' in data.components[1], false);
  assert.equal(session.restore(data, '[]'), 4);
  assert.deepEqual(l.captureData(), snapshot);
  session.restore(data, first);
  session.restore(data, second);
  assert.equal(l.captureData().components[1].yaw, 45);
  assert.deepEqual(l.captureData().components[4].s, [15, 1.75, 10]);
  session.restore(data, '[]');
  assert.deepEqual(data, snapshot);
  change(0, {p:[1,.75,7]});
  close(p.pos.y - position.y, 1.25, 'vertical displacement');
  close(p.pos.x - position.x, 1, 'lateral displacement');
  for (let i = 0; i < 12; i++) tick({});
  assert.ok(p.grounded);
  close(p.pos.y, 1.25, 'settled rider');
  restore(0);
  close(p.pos.y, 0, 'rider returned');
  change(3, {s:[5,.35,7]});
  assert.equal(boxes(3).length,1);
  restore(3);
  assert.equal(boxes(3).length,0);
  change(2, {p:[11,-1,-7],s:[9,3.5,2],yaw:52,collisionHeight:2.7});
  change(3, {s:[6,.35,5],yaw:-23});
  change(4, {p:[36,-2,-8],s:[7,1.25,10],yaw:90});
  change(5, {p:[48,1.5,-8],s:[6,3,6]});
  change(6, {s:[8,3,1]});
  change(7, {rise:3.5,len:7,w:7,yaw:53});
  change(8, {s:[1.5,2.2,.9],yaw:25});
  change(9, {s:[6,1,5]});
  change(12, {p:[34,2,9],speed:2.5,amp:3,phase:1,s:[6,.75,5]});
  assert.equal(mover.speed,2.5);
  assert.equal(mover.amp,3);
  close(mover.mesh.position.y,2-.75/2,'mover top');
  assert.equal(mover.lastDelta.length(),0);
  assert.ok(normalizeCustomLevelData(l.captureData()));
  assert.equal(l.crawlRoofs.length,1);
  assert.equal(l.crawlRoofs[0],boxes(9)[0]);
  assert.deepEqual(l.captureData(), data);

  // A save and a clean load should play exactly like the live preview.
  const changed = l.captureData();
  const rebuilt = new Level(new THREE.Scene(), { ...entry, data: changed });
  try {
    rebuilt.update(0);
    rebuilt.pickRoot.updateMatrixWorld(true);
    const other = new PlaytestTargets(rebuilt,p);
    for (const i of [2,3,4,5,6,7,8,9]) {
      const t = get(i), loaded = other.targets.get(i);
      for (const key of ['min','max']) close(t.bounds[key].distanceTo(loaded.bounds[key]), 0, 'bounds ' + i);
      const [x,,z] = changed.components[i].p;
      if (changed.components[i].t !== 'wall') close(ground(l, x, z), ground(rebuilt, x, z), 'ray ' + i);
      const next = rebuilt.walls.filter(b => rebuilt.wallSupport(b) === rebuilt.playtestComponent(loaded.mesh));
      assert.equal(boxes(i).length, next.length);
      boxes(i).forEach((b, j) => {
        close(b.min.distanceTo(next[j].min), 0, 'wall min ' + i);
        close(b.max.distanceTo(next[j].max), 0, 'wall max ' + i);
      });
      for (const s of l.worldSolids.surfaces) if (s.mesh === t.mesh) {
        close(s.bounds.max.distanceTo(t.bounds.max), 0, 'solid ' + i);
        assert.ok(s.previous.equals(s.matrix));
      }
    }
  } finally { rebuilt.dispose(); }
  for (const i of [2,3,4,5,6,7,8,9,12]) restore(i);
  assert.deepEqual(l.captureData(),snapshot);
  // Catch the actual grind edge, then edit its owner during traversal.
  const rail = rails(1)[0], mid = rail.totalLength / 2;
  p.respawn(l, true, true, { position: rail.pointAt(mid).add(new THREE.Vector3(0,.15,0)), heading: rail.tangentAt(mid) });
  p.freeSkate = p.airFromSkate = true;
  p.state = 'air'; p.grounded = false; p.speed = 8; p.vVel = 0;
  tick({grindHeld:true,grindPressed:true});
  assert.equal(p.state, 'grind');
  assert.equal(session.here, 1);
  const grindY = p.pos.y;
  change(1, {p:[0,1.4,-4]});
  close(p.pos.y - grindY, .4, 'grind height');
  tick({grindHeld:true});
  assert.ok(p.grindRail === rail && p.state === 'grind');
  restore(1);
  p.freeSkate = false;
  // Climb using real input and move the ledge while holding on.
  p.respawn(l, true, false, { position: new THREE.Vector3(-27, .05, -10), heading: new THREE.Vector3(0, 0, -1) });
  for (let i = 0; i < 20; i++) tick({});
  const left = () => worldDirectionInput({x:-1,z:0}, 1);
  for (let i = 0; i < 16; i++) tick(left());
  for (let i = 0; i < 2; i++) tick({...left(), jumpHeld: true});
  tick(left());
  for (let i = 0; i < 60 && p.pos.x >= -29.4; i++) tick(left());
  tick({...left(), jumpHeld: true});
  tick(left());
  for (let i = 0; i < 120 && p.state !== 'hang' && !p.grounded; i++) tick(left());
  assert.equal(p.state, 'hang');
  assert.equal(session.here, 16);
  const lip = p.ledgeLip, hands = p.ledgeAnchor.clone();
  change(16, {p:[-33,2.4,-10]});
  close(p.ledgeLip - lip, .4, 'handhold moved');
  close(p.ledgeAnchor.y - hands.y, .4, 'hands moved');
  for (let i = 0; i < 12; i++) tick({});
  assert.equal(p.state, 'hang');
  assert.equal(session.here, 16);
  restore(16);
  close(p.ledgeLip, lip, 'handhold restored');
  console.log('Playtest field arithmetic, moving supports, clamber and collision parity passed. First adjustment ' + latency.toFixed(2) + ' ms.');
}, {source: () => source, levelId: entry.id});
