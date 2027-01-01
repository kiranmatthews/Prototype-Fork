// node tools/enemies/check-body-fit.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import { withEnemyModules } from './role-harness.mjs';

await withEnemyModules(async server=>{
  const {PosedBody}=await server.ssrLoadModule('/src/enemies/body.ts');
  const {enemyBodyHits,enemyHurtBox,firstEnemyLanding}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const v=(...xyz)=>new T.Vector3(...xyz);
  const root=new T.Bone(),limb=new T.Bone(),actor=new T.Group();
  actor.add(root);root.add(limb);
  const small=v(.04,.04,.04),box=new T.Box3();
  const near=(x,y,z)=>box.setFromCenterAndSize(v(x,y,z),small);
  const pose=(form,size=[2,2,2],offset=[0,0,0],pitch=0)=>{
    const shape=new PosedBody();
    shape.add(limb,form,size,offset,pitch);
    return area=>shape.overlaps(root,area);
  };
  const sphere=pose('round');
  assert.ok(sphere(near(.99,0,0)));
  assert.ok(!sphere(near(.82,0,.82)),'empty corner of round joint');
  const block=pose('box');
  assert.ok(block(near(.82,.82,.82)));
  const plate=pose('box',[2,.3,.20]);
  limb.rotation.y=Math.PI/4;
  assert.ok(plate(near(.56,0,-.56)));
  assert.ok(!plate(near(.58,0,-.25)),'beside a turned plate inside its axis-aligned bounds');
  limb.rotation.y=0;
  const cylinder=pose('pin');
  assert.ok(cylinder(near(.98,.98,0)));
  assert.ok(!cylinder(near(.8,.9,.8)));
  const spike=pose('tip');
  assert.ok(spike(near(.89,-.9,0)));
  assert.ok(!spike(near(.89,.9,0)),'the tip and base have different support');
  const bar=pose('pin',[.25,1.75,.25],[.5,0,0],Math.PI/2);
  assert.ok(bar(near(.5,0,.79)));
  assert.ok(!bar(near(.5,.79,0)));
  // A pose can change before a render. Never rely on a renderer having
  // refreshed the joint matrices or the scale of an ancestor.
  actor.position.set(8,3,-12);root.rotation.y=Math.PI/2;
  limb.scale.set(.6,1.5,1.8);
  assert.ok(bar(near(9.48,3,-12.3)));
  assert.ok(!bar(near(8,3,-13.1)));
  limb.position.x=1;
  assert.ok(!bar(near(9.48,3,-12.3)));
  assert.ok(bar(near(9.48,3,-13.3)));
  let inside=0,outside=0;
  const pt=new T.Vector3();
  // Sample the surface itself, on a moving chain with rotations and
  // non-uniform stretch. A correct support cannot reject any of it.
  for(let i=0;i<160;i++){
    actor.rotation.y=i*.15;
    root.rotation.set(.23*Math.sin(i),-.48*Math.cos(i),i*.07);
    root.scale.set(.42+Math.abs(Math.sin(i)),1.21,.73);
    limb.rotation.z=.44*Math.cos(i);
    const world=limb.localToWorld(pt.set(Math.sin(i),Math.cos(i),Math.cos(i*1.3)).normalize());
    assert.ok(sphere(box.setFromCenterAndSize(world,small)));inside++;
    world.x+=6;
    assert.ok(!sphere(box.setFromCenterAndSize(world,small)));outside++;
  }

  // A cutout between two feet must not shrink a complementary stomp
  // window, or broaden damage on a non-attacking beat.
  const body=new T.Box3(v(-.7,0,-.7),v(.7,1,.7));
  const hurt=new T.Box3(),before=v(.95,1.04,0),after=v(.95,.9,0);
  const e={kind:'turtle',alive:true,touchHurt:true,stompKill:true,box:body,
    mind:{contactBox:body,previousBox:new T.Box3()},
    visual:{overlapsBody:()=>false}};
  enemyHurtBox(hurt,box.setFromCenterAndSize(v(.95,.5,0),v(1,.94,1)));
  assert.ok(body.intersectsBox(hurt));
  assert.equal(enemyBodyHits(e,hurt),false);
  assert.equal(firstEnemyLanding([e],before,after,false),0);
  e.visual.overlapsBody=()=>true;
  assert.ok(enemyBodyHits(e,hurt));
  e.touchHurt=false;
  assert.ok(!enemyBodyHits(e,hurt));
  console.log('PASS',inside+outside,'moving shape samples, primitive supports, corner clearance and independent spring landing.');
});
