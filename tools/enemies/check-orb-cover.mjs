// node tools/enemies/check-orb-cover.mjs
import assert from 'node:assert/strict';
import { withSkateRuntime } from '../jungle-cup-harness.mjs';

const id='orb-cover';
const levelEntry={id,name:id,data:{v:1,name:id,spawn:[0,.03,10],killY:-10,components:[
  {t:'platform',p:[0,-.5,0],s:[30,1,48]},
  {t:'enemy',foe:'sentry',p:[0,0,0]},
  {t:'crate',kind:'wood',p:[8,0,4]},
  {t:'gate',p:[0,0,-19]},
]}};
const vitePlugins=[{name:'cover',config:()=>({server:{hmr:false,ws:false},json:{stringify:true},optimizeDeps:{noDiscovery:true}})}];

await withSkateRuntime(async({THREE:T,level,server,CONST})=>{
  const {orbPathBlocked,sweptSphereHitsBox,ORB_RADIUS:r}=await server.ssrLoadModule('/src/enemies/orbPath.ts');
  const {enemyProjectileHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const a=new T.Vector3(0,1,-6), b=new T.Vector3(0,1,7), edge=new T.Box3(),offset=new T.Vector3();
  const eps=.001;
  let cases=0;
  // The thin strip is strictly between samples, never on either endpoint.
  // Square expansion of a box would also block misses outside the arc.
  for(const x of [-1,1])for(const y of [-1,1]){
    for(let i=0;i<=90;i+=3)for(const gap of [r-eps,r,r+eps]){
      const theta=i*Math.PI/180;
      const corner=new T.Vector3(x*gap*Math.cos(theta),1+y*gap*Math.sin(theta),.183);
      edge.setFromPoints([corner,offset.copy(corner).add(new T.Vector3(x,y,.002))]);
      for(const [from,to] of [[a,b],[b,a]]){
        assert.equal(sweptSphereHitsBox(from,to,edge,r),gap<=r,'radius at '+i+' degrees');
        cases++;
      }
    }
  }
  edge.set(new T.Vector3(-1,0,1),new T.Vector3(1,2,2));
  assert.ok(sweptSphereHitsBox(new T.Vector3(0,1,1.5),new T.Vector3(0,1,1.5),edge,r));
  assert.ok(!sweptSphereHitsBox(a,a,edge,r));
  assert.ok(!sweptSphereHitsBox(new T.Vector3(-1.29,1,.83),new T.Vector3(-1.17,1,.71),edge,r),
    'outside a rounded corner');
  assert.ok(sweptSphereHitsBox(new T.Vector3(-1.32,1,.91),new T.Vector3(-1.09,1,.68),edge,r),
    'chord through a rounded corner');

  const [gun]=level.enemies,[crate]=level.crates;
  const start=new T.Vector3(0,1,1),end=new T.Vector3(0,1,10),home=crate.box.clone();
  level.playerPos.copy(end).y=0;
  level.enemyTargetLive=true;
  for(const obstacle of ['wall','crate','pending','gone']){
    for(const dist of [r-eps,r+eps]){
      crate.alive=true;crate.pending=false;crate.box.copy(home);
      level.spawnProjectile(gun,start,end);
      const [pr]=level.projectiles;
      assert.ok(pr);
      level.updateProjectiles(CONST.fixedStep);
      assert.equal(level.projectiles.length,1);
      // New cover has arrived after the shot left the muzzle.
      edge.min.set(dist,0,4);edge.max.set(dist+1,1.5,4.1);
      if(obstacle==='wall')level.walls.push(edge);
      else{
        crate.alive=obstacle!=='gone';crate.pending=obstacle==='pending';
        crate.box.copy(edge);
      }
      const blocked=(obstacle==='wall'||obstacle==='crate')&&dist<r;
      assert.equal(orbPathBlocked(level,start,end),blocked,obstacle+' preflight');
      let struck=false;
      const body=new T.Box3(new T.Vector3(-.4,0,9.6),new T.Vector3(.4,1.3,10.4));
      for(let i=0;i<65&&level.projectiles.length;i++){
        level.updateProjectiles(CONST.fixedStep);
        if(level.projectiles.length)struck||=enemyProjectileHits(body,pr);
      }
      assert.equal(struck,!blocked,obstacle+' dynamic cover at '+dist);
      if(blocked)assert.ok(!pr.mesh.parent,'shot persisted behind cover');
      level.clearProjectiles();
      if(obstacle==='wall')level.walls.pop();
      cases++;
    }
  }
  crate.alive=true;crate.pending=false;crate.box.copy(home);
  console.log('PASS',cases,'swept orb and cover cases, including late cover and diagonal misses.');
},{levelEntry,vitePlugins});
