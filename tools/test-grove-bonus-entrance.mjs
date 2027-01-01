import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {withBlockworksRuntime} from './blockworks-runner.mjs';
const out=process.env.GROVE_CRATE_OUTPUT??'/tmp/grove-crates';await mkdir(out,{recursive:true});
let enabled=false,entries=0;
await withBlockworksRuntime(async r=>{
 const {p,l,THREE}=r,{bendAt}=await r.server.ssrLoadModule('/src/levels/nightmare-grove/fields.ts'),d=l.bonusPlatformDiagnostics;assert.ok(d);
 // The campaign, standalone picker entry and the old playtest links must
 // agree even when a local library still contains the retired grey boxes.
 const { findLevel, levelList, normalizeCustomLevelData } = await r.server.ssrLoadModule('/src/level.ts');
 const { authoredBonusLevel, bonusCrateCount } = await r.server.ssrLoadModule('/src/levels/themed-bonuses.ts');
 const { greyboxMenuEntry } = await r.server.ssrLoadModule('/src/greyboxLevels.ts');
 const room = authoredBonusLevel('jungle-minefield');
 assert.ok(room && room.alwaysSkate && normalizeCustomLevelData(room));
 assert.equal(findLevel('bonus-jungle-minefield')?.data, room);
 assert.equal(l.bonusCrateTotal, bonusCrateCount('jungle-minefield'));
 assert.ok(!greyboxMenuEntry('jungle-minefield'));
 for (const prefix of ['', 'bonus-']) {
   const old = prefix + 'nightmare-grove-greybox';
   assert.equal(findLevel(old)?.id, prefix + 'jungle-minefield');
   assert.ok(!levelList().some(level => level.id === old));
 }
 // Two distant crosscuts must read their own cells in the baked light map.
 const { GroveLight } = await r.server.ssrLoadModule('/src/nightmareGrove/lamplight.ts');
 const light = new GroveLight();
 light.add(new THREE.Vector3(-50, 1, 0), '#ff0000', 8);
 light.add(new THREE.Vector3(120, 1, 0), '#0000ff', 8);
 light.bake();
 const { uGrovePlan, uGroveLight } = light.uniforms;
 const [left, start, width] = uGrovePlan.value.toArray(), image = uGroveLight.value.image;
 const cell = x => 4 * (x - left - start * image.width);
 assert.ok(left <= -50 && left + width > 120);
 assert.ok(image.data[cell(-50)] > 0 && image.data[cell(-50) + 2] === 0);
 assert.ok(image.data[cell(120)] === 0 && image.data[cell(120) + 2] > 0);
 light.dispose();
 // (from the middle of the road, which winds)
 const entry=new THREE.Vector3(d.x,d.topY,d.z),ray=new THREE.Raycaster(new THREE.Vector3(bendAt(-d.z),d.y+3,d.z),new THREE.Vector3(0,-1,0),0,6),floor=l.raycastGround(ray)[0];assert.ok(floor);
 p.respawn(l,true,false,{position:floor.point.clone().add(new THREE.Vector3(0,.12,0)),heading:new THREE.Vector3(0,0,-1)});r.stepFor(25);assert.ok(p.grounded);enabled=true;r.charge(26);r.releaseJump();
 r.until(()=>entries>0,()=>r.steerToward(entry,{pace:Math.min(.7,r.distanceTo(entry)/.8)}),{maxFrames:300,label:'jump onto the refuge bonus platform'});r.stepFor(25);assert.equal(entries,1);assert.equal(p.totalDeaths,0);
 const landed = p.pos.toArray(), back = l.bonusReturnPoint();
 p.resumeSuspendedLevel(l, back, p.captureRunState());
 r.stepFor(40);
 assert.ok(p.grounded && p.pos.distanceTo(back) < .3);
 assert.ok(Math.hypot(p.pos.x - back.x, p.pos.z - back.z) < .02, 'the entrance must not push the returning player sideways');
 assert.equal(p.totalDeaths, 0);
 assert.ok(l.minefields.buried.list.every(c => c.state === 'set'));
 await writeFile(out+'/entrance.json',JSON.stringify({entries,platform:d,landed,returnPosition:p.pos.toArray(),grounded:p.grounded,deaths:p.totalDeaths,fieldsArmed:true},null,2));console.log('PASS actual refuge bonus entrance once, supported parent return and armed fields');
},{modulePath:'/src/levels/jungle-minefield.ts',source:m=>m.JUNGLE_MINEFIELD_LEVEL,levelId:'jungle-minefield',maxFrames:600,onTick:(row,r)=>{if(enabled&&r.l.consumeBonusLanding(r.p.pos,{enabled:true,grounded:r.p.grounded,jump:row.input.jumpPressed||row.input.jumpReleased,rising:r.p.vVel>.2}))entries++;}});
