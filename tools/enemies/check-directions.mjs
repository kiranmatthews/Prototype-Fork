// node tools/enemies/check-directions.mjs
import assert from 'node:assert/strict';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

const kinds=['disc','seeker','intercept','clamps','cable'];
const posts=kinds.flatMap((foe,row)=>[undefined,90,180,-90].map((yaw,col)=>({
  t:'enemy',foe,p:[40*col,0,-40*row],yaw,wake:16,
  phase:(foe==='disc'||foe==='seeker') ? .05 : undefined,
})));
const data={v:1,name:'Signed attacks',spawn:[0,.1,18],killY:-12,components:[
  {t:'platform',p:[60,-.5,-80],s:[160,1,204]},...posts,{t:'gate',p:[0,0,-178]},
]};
const vitePlugins=[{name:'headless',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({level,server,THREE:T,CONST})=>{
  const {enemyQuarter,enemyFacingLabel,isDirectionalEnemy}=await server.ssrLoadModule('/src/enemies/direction.ts');
  const {reclipCableCrates}=await server.ssrLoadModule('/src/enemies/cable.ts');
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  assert.deepEqual([-450,-90,-45,44,45,134,135,224,225,314,315,540].map(enemyQuarter),[3,3,0,0,1,1,2,2,3,3,0,2]);
  assert.ok(!isDirectionalEnemy('grunt'));
  const saved=level.captureData().components.filter(c=>c.t==='enemy');
  assert.deepEqual(saved.map(c=>c.yaw),posts.map(c=>c.yaw));
  // Native captures rebuild components from live actors, without a source copy.
  const native=Object.assign(Object.create(level),{builtFromData:undefined});
  const rebuilt=native.captureData().components.filter(c=>c.t==='enemy');
  assert.deepEqual(rebuilt.map(c=>c.yaw??0),posts.map((_,i)=>90*(i%4)));
  const dt=CONST.fixedStep,player=level.playerPos;
  function tick(n=1){
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
      level.updateProjectiles(dt);
    }
  }
  for(const [i,{foe,yaw,p:[x,,z]}] of posts.entries()){
    const e=level.enemies[i],quarter=i%4,tag=foe+' yaw '+(yaw??0);
    const [dx,dz]=(foe==='cable'?[[1,0],[0,1],[-1,0],[0,-1]]:[[0,1],[1,0],[0,-1],[-1,0]])[quarter];
    const point=(side,depth,y=0)=>new T.Vector3(x+dx*depth+dz*side,y,z+dz*depth-dx*side);
    const box=(side,depth,y=1)=>new T.Box3().setFromCenterAndSize(point(side,depth,y),new T.Vector3(.2,2,.2));
    const near=(a,b)=>assert.ok(a.distanceTo(b)<1e-5,tag+' expected '+b.toArray()+' got '+a.toArray());
    const place=(side,depth)=>player.copy(point(side,depth));
    const initial=()=>{
      assert.ok(e.asleep&&e.alive&&!e.mind.locked,tag);
      near(e.group.position,point(0,0));
      const pivot=foe==='disc'||foe==='seeker'?e.body:e.group;
      near(pivot.getWorldDirection(new T.Vector3()),new T.Vector3(dx,0,dz));
      assert.equal(e.axis,quarter%2?'z':'x',tag);
      assert.equal(e.attackSign,quarter<2?1:-1,tag);
    };
    assert.ok(isDirectionalEnemy(foe));
    assert.equal(enemyFacingLabel(foe,yaw),(dx+dz>0?'+':'-')+(dx?'X':'Z'));
    initial();
    place(0,-10);tick(12);
    if(foe==='disc'||foe==='seeker'){
      assert.equal(e.state,'track',tag+' rear');
      place(0,10);level.walls.push(box(0,3));tick(8);level.walls.pop();
      assert.equal(e.state,'track',tag+' cover');
      // Cross atan2's seam during tracking, then sidestep after commitment.
      place(-.4,10);tick(12);place(.4,10);tick(23);
      assert.ok(e.signal.visible&&e.mind.locked,tag+' lock');
      near(e.mind.target,point(.4,10,.7));
      place(-2,10);
      for(let n=0;n<16&&!level.projectiles.length;n++)tick();
      const [shot]=level.projectiles;
      assert.equal(shot?.mode,foe,tag+' fire');
      near(shot.previous,e.visual.joints.Muzzle.getWorldPosition(new T.Vector3()));
      near(shot.vel.clone().normalize(),e.visual.joints.Muzzle.getWorldDirection(new T.Vector3()));
      if(foe==='seeker'){
        const v=shot.vel.clone();tick(3);
        assert.ok(shot.mode==='seeker'&&v.angleTo(shot.vel)>.01,tag+' guide');
        place(6,-1);tick();assert.equal(shot.mode,'straight',tag+' passed');
      }
    }else if(foe==='intercept'){
      assert.equal(e.state,'watch',tag+' rear');
      for(let n=0;n<50&&e.state!=='load';n++){place(.8,12-.15*n);tick();}
      assert.ok(e.state==='load'&&e.signal.visible,tag+' closing speed');
      const mark=e.mind.target.clone();
      const step=mark.clone().sub(e.mind.origin);
      assert.ok(Math.abs(e.mind.pathPhase-(dz*step.x-dx*step.z))<1e-6,tag+' stride');
      place(-1.5,3);tick(42);
      assert.ok(e.state==='plant'&&e.touchHurt,tag+' plant');
      near(e.group.position,mark);
      const front=e.visual.joints.Brace.getWorldPosition(new T.Vector3());
      assert.ok(e.mind.contactBox.containsPoint(front),tag+' front contact');
      place(0,-.1);tick();assert.ok(!e.touchHurt&&e.mind.spent,tag+' passed');
    }else if(foe==='clamps'){
      near(e.attackBox.getCenter(new T.Vector3()),point(-1.85,2.6,.45));
      near(e.mind.otherHand.getCenter(new T.Vector3()),point(1.85,2.6,.45));
      level.walls.push(box(1.65,2.6),box(-1,-2.6));tick();
      near(e.mind.otherHand.getCenter(new T.Vector3()),point(1.15,2.6,.45));
      assert.ok(enemyAttackHits(e,box(-1.85,2.6)),tag+' rear wall');
      level.crates.push({alive:true,box:box(-.5,1.2)});tick();
      assert.ok(e.attackBox.isEmpty()&&!e.mind.otherHand.isEmpty(),tag+' blocked drive');
      level.crates.pop();level.walls.pop();level.walls.pop();
    }else{
      place(0,-3);tick();assert.equal(e.state,'idle',tag+' rear');
      place(2,4);level.walls.push(box(0,4.2),box(0,-1));tick(55);
      assert.equal(e.state,'live',tag);
      near(e.mind.origin,point(0,.52,1.3));
      near(e.mind.target,point(0,4.1,1.3));
      assert.ok(enemyAttackHits(e,box(0,3))&&!enemyAttackHits(e,box(0,4.5)),tag+' clipped wire');
      level.walls.pop();level.walls.pop();
      const deck=new T.Mesh(new T.BoxGeometry(.2,2,.2),new T.MeshBasicMaterial());
      deck.position.copy(point(0,3,1));deck.updateMatrixWorld();
      level.groundMeshes.push(deck);tick();level.groundMeshes.pop();
      deck.geometry.dispose();deck.material.dispose();
      near(e.mind.target,point(0,2.9,1.3));
      assert.ok(reclipCableCrates(e,{crates:[{alive:true,box:box(0,2)}]}));
      tick();
      near(e.visual.joints.Terminal.getWorldPosition(new T.Vector3()),point(0,1.9,1.3));
      assert.ok(enemyAttackHits(e,box(0,1))&&!enemyAttackHits(e,box(0,2.3)),tag+' moving cover');
    }
    level.reset(true);
    initial();
  }
  console.log('PASS 20 attack headings, spawn, reset, capture, lock, muzzle, guidance, cover and contact');
},{levelEntry:{id:'signed-attacks',name:data.name,data},vitePlugins});
