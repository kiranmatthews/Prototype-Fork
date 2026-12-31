import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
import {runSkystreamBonus} from './skystream-bonus-pilot.mjs';
const out=process.env.SKYSTREAM_BONUS_OUTPUT??'/tmp/skystream-bonus-review';
await mkdir(out,{recursive:true});
await withBlockworksRuntime(async r=>{
  const {p,l,source,sourceModule:m}=r;
  const {normalizeCustomLevelData}=await r.server.ssrLoadModule('/src/level.ts');
  const {resolveBonusLevel,bonusCrateCount}=await r.server.ssrLoadModule('/src/levels/themed-bonuses.ts');
  const normalized=normalizeCustomLevelData(source),captured=normalizeCustomLevelData(l.captureData());
  const wiring=data=>data.components.filter(c=>c.t==='crate').map(c=>[c.kind,c.grp,!!c.outline]);
  assert.deepEqual(wiring(captured),wiring(normalized),'Capturing must preserve the switch and its flight path');
  assert.equal(resolveBonusLevel('skystream').name,source.name);
  assert.equal(resolveBonusLevel('secret-5').name,source.name);
  assert.equal(bonusCrateCount('skystream'),l.totalCrates);
  assert.equal(l.skyPreset,'clouds');assert.equal(l.totalCrates,25);
  const shells=[];l.root.traverse(o=>{if(o.userData.cloudPlatformVisual)shells.push(o);});
  assert.equal(shells.length,12);assert.ok(shells.every(o=>!l.groundMeshes.includes(o)));
  const contacts=l.groundMeshes.filter(o=>o.userData.cloudRoad);
  assert.equal(contacts.length,6);assert.ok(contacts.every(o=>!o.visible));
  const samples = checkSurfaces(r, m.SKYSTREAM_BONUS_ISLANDS, shells, contacts);
  const report={stage:'start',actions:[],evidence:[]};
  const ctx={...r,report,islands:m.SKYSTREAM_BONUS_ISLANDS,get frame(){return r.frame;}};
  const pilot=runSkystreamBonus(ctx);
  let next=pilot.next(),error;
  try{while(!next.done){r.tick(next.value);next=pilot.next();}}catch(e){error=String(e);}
  const result={error,result:next.value,report,end:r.snapshot(),densityBytes:shells.reduce((n,m)=>n+m.userData.densityBytes,0)};
  await writeFile(out+'/native.json',JSON.stringify({...result,trace:r.trace}));
  console.log(JSON.stringify(result));assert.equal(error,undefined);assert.equal(p.state,'finished');
  assert.equal(p.cratesBroken,25);assert.equal(p.totalDeaths,0);
  assert.ok(l.crates.filter(b=>b.bang).every(b=>b.bangUsed));
  assert.ok(p.gemEarned);
  console.log({ samples, ...checkCloudContacts(r, m.SKYSTREAM_BONUS_ISLANDS) });
},{modulePath:'/src/levels/skystream-bonus.ts',source:m=>m.SKYSTREAM_BONUS_LEVEL,levelId:'bonus-skystream',maxFrames:8000,endlessDeaths:true});

function checkSurfaces(r, islands, clouds, contacts) {
  const { l, THREE } = r;
  l.root.updateMatrixWorld(true);
  // The cloud shader writes depth inside its box. Neighbouring volumes
  // may touch at their empty outer limit but must not overlap.
  const disjoint = boxes => {
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
      const size = a.clone().intersect(b).getSize(new THREE.Vector3());
      assert.ok(Math.min(size.x, size.y, size.z) < .001, 'Overlapping volumes ' + i);
    }
  };
  disjoint(clouds.map(mesh => new THREE.Box3().setFromObject(mesh)));
  disjoint(l.crates.map(crate => crate.box));
  l.root.traverseVisible(o => {
    const component = r.source.components[o.userData.editorIdx];
    assert.ok(!contacts.includes(o) && !(component?.t === 'wall' && component.invisible), 'Visible collision proxy');
  });

  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  let samples = 0;
  for (const { name, left, right, top, depth } of islands) {
    const across = Math.ceil((right - left) / .25), rows = Math.ceil(depth / .25);
    for (let i = 0; i <= across; i++) for (let row = 0; row <= rows; row++) {
      const x = left + .01 + (right - left - .02) * i / across;
      const z = (depth - .02) * (row / rows - .5);
      ray.set(new THREE.Vector3(x, top + 2, z), down);
      ray.far = 4;
      const hits = ray.intersectObjects(l.groundMeshes, false);
      const floors = hits.filter(h => contacts.includes(h.object));
      assert.equal(new Set(floors.map(h => h.object)).size, 1, name + ' contact');
      assert.ok(Math.abs(floors[0].point.y - top) < .001 && floors[0].face.normal.y > .99, name);
      const visible = hits.filter(h => h.object.visible && h.face.normal.y > .99);
      for (let n = 1; n < visible.length; n++) if (visible[n].object !== visible[n - 1].object) {
        assert.ok(visible[n].distance - visible[n - 1].distance > .001, name + ' coplanar surfaces');
      }
      samples++;
    }
  }
  for (const [i, a] of islands.slice(0, -1).entries()) {
    const b = islands[i + 1];
    ray.set(new THREE.Vector3((a.right + b.left) / 2, a.top + 1, 0), down);
    ray.far = Infinity;
    assert.equal(ray.intersectObjects(contacts, false).length, 0, 'Cloud art must not bridge the gap');
  }
  return samples;
}

function checkCloudContacts(r, islands) {
  const { l, p, THREE } = r;
  const start = (x, y) => p.respawn(l, true, false, {
    position: new THREE.Vector3(x, y, 0), heading: new THREE.Vector3(1, 0, 0),
  });
  let drops = 0, sideApproaches = 0, fastLandings = 0, climbs = 0;
  for (const { name, left, right, top } of islands) {
    // Start fresh each time. Fall just inside the lip or steer inward
    // from the gap below it. Only ordinary movement runs after placement.
    for (const dir of [1, -1]) {
      const lip = dir === 1 ? left : right;
      const x = lip + dir * .07;
      const obstructed = l.crates.some(b => Math.abs(b.mesh.position.x - x) < 1.17);
      start(x, top + (obstructed ? 2 : 16));
      let fastest = 0;
      for (let i = 0; i < 50; i++) {
        const state = r.tick();
        fastest = Math.max(fastest, -state.verticalSpeed);
        assert.ok(p.pos.y >= top - .001, name + ' fell through the top');
      }
      assert.ok(p.grounded && Math.abs(p.pos.y - top) < .001, name + ' missed the lip');
      drops++;
      if (fastest > 45) fastLandings++;

      for (const below of [.25, .5, 1.25, 3.5]) {
        start(lip - dir * .55, top - below);
        for (let i = 0; i < 20 && p.pos.y > top - 5.5; i++) {
          r.tick({ moveX: dir });
          if (p.state === 'hang') {
            // A near miss can engage the normal step-up animation. It
            // must finish on top of the deck.
            for (let j = 0; j < 60 && p.state === 'hang'; j++) r.tick({ moveX: dir });
            assert.ok(p.grounded && Math.abs(p.pos.y - top) < .001, name + ' climb failed');
            climbs++;
            break;
          }
          assert.ok((p.pos.x - lip) * dir <= 0, name + ' entered the side of the cloud');
        }
        sideApproaches++;
      }
    }
  }
  assert.ok(fastLandings >= islands.length);
  return { drops, fastLandings, sideApproaches, climbs };
}
