// node tools/enemies/check-sweeper.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Alternating sweep',spawn:[0,.1,12],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[24,1,48]},
  {t:'platform',p:[0,2.5,-48],s:[12,1,7]},
  {t:'enemy',foe:'sweeper',p:[0,0,0],range:2.8},
  {t:'enemy',foe:'sweeper',p:[0,3,-48],yaw:90,range:5,cycle:4,phase:.4,wake:12,terrainSupports:true},
  {t:'gate',p:[0,0,-18]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({level,player:p,CONST,THREE:T,step,server})=>{
  const {enemyAttackHits,enemyBodyHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const dt=CONST.fixedStep,[e,side]=level.enemies,point=new T.Vector3(),probe=new T.Box3();
  const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<1e-5,why+' '+a+' vs '+b);
  const tick=(n=1)=>{for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}};
  function reset(){
    p.respawn(level,true);
    p.invulnTimer=0;
    assert.ok(e.alive&&!e.flungVel&&e.mind.previousBox.isEmpty());
  }
  function contact(foe,x,y,z,torso=0){
    const at=foe.group.position;
    probe.min.set(at.x+x-.4,foe.baseY+y+.06,at.z+z-.4);
    probe.max.set(at.x+x+.4,foe.baseY+y+.86,at.z+z+.4);
    return enemyBodyHits(foe,probe)||enemyAttackHits(foe,probe,torso);
  }
  let error=0,poses=0;
  function pose(foe){
    const mesh=foe.group.getObjectByName('Proxy'),indices=mesh.geometry.attributes.skinIndex;
    const m=foe.mind,p=foe.group.position,j=foe.visual.joints;
    let top=-Infinity,bottom=Infinity,r=0,lo=Infinity,hi=-Infinity,corners=0;
    foe.group.updateMatrixWorld(true);
    for(let i=0;i<indices.count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
      top=Math.max(top,point.y);bottom=Math.min(bottom,point.y);
      if(mesh.skeleton.bones[indices.getX(i)]===j.Pad&&Math.abs(point.y-foe.box.max.y)<1e-5){
        near(Math.abs(point.x-p.x),.46);near(Math.abs(point.z-p.z),.46);
        corners++;
      }
      if(mesh.skeleton.bones[indices.getX(i)]!==j.Rim)continue;
      const distance=Math.hypot(point.x-p.x,point.z-p.z);
      // Measure the outside cutting edge, excluding the raised shoulder
      // inside the lip and the two centre vertices on the cylinder caps.
      if(distance<j.Rim.scale.x*.95)continue;
      r=Math.max(r,distance);
      lo=Math.min(lo,point.y);hi=Math.max(hi,point.y);
    }
    error=Math.max(error,Math.abs(top-foe.box.max.y),Math.abs(bottom-foe.box.min.y));
    assert.equal(foe.touchHurt,m.locked);
    assert.equal(foe.spinKill,!m.locked);assert.equal(foe.stompKill,!m.locked);
    assert.equal(foe.meleeKill,!m.locked);assert.equal(foe.slamKill,!m.locked);
    near(foe.group.scale.distanceTo(point.setScalar(1)),0);
    if(foe.touchHurt){
      const high=foe.state==='high',b=foe.attackBox;
      error=Math.max(error,Math.abs(r*Math.cos(Math.PI/12)-m.radius),Math.abs(b.min.y-lo),Math.abs(b.max.y-hi));
      near(b.max.x-p.x,m.radius);near(b.min.z-p.z,-m.radius);
      near(j.FrontArrow.rotation.z,high?Math.PI:0);
      assert.ok(j.Lock.position.y===0&&j.Pad.position.y<0);
      assert.equal(contact(foe,0,0,0),!high,'duck under hub');
      assert.equal(contact(foe,m.radius+.398,0,0),!high,'duck under rim');
      assert.ok(contact(foe,m.radius+.398,0,0,2.25),'standing rim');
      assert.ok(!contact(foe,m.radius+.402,0,0,2.25),'inset graze');
      assert.ok(!contact(foe,m.radius+.35,0,m.radius+.35,2.25),'empty corner');
    }else{
      assert.ok(!foe.attackBox||foe.attackBox.isEmpty());
      assert.ok(m.contactBox.isEmpty()&&!m.targetBox.isEmpty()&&r<.46&&m.radius===0);
      assert.ok(j.Pad.position.y===0&&j.Lock.position.y<0&&corners>=4);
    }
    assert.ok(error<1e-5,'rim, sole or cap mismatch '+error);
    poses++;
  }

  reset();
  assert.equal(dt,1/60);
  const triangles=e.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  assert.ok(side.asleep&&!side.attackBox&&side.axis==='z');
  const saved=side.group.position.clone(),angle=side.visual.joints.Rim.rotation.y;
  tick(27);assert.ok(side.group.position.equals(saved));
  reset();
  assert.ok(side.group.position.equals(saved));
  near(side.visual.joints.Rim.rotation.y,angle);
  level.playerPos.copy(side.homePosition);
  level.updateEnemies(0);
  let hot=0;
  const startX=e.group.position.clone(),startZ=side.group.position.clone();
  for(let n=0;n<=624;n++){
    if(n)tick();
    const age=n%312;
    assert.equal(e.state,age<100?'low':age<156?'rise':age<256?'high':'lower');
    if(n<312&&e.touchHurt)hot++;
    if(n===312)near(e.stateT,0,'cycle drift');
    if(age===150||age===306)assert.ok(e.mind.warning>.75&&!e.touchHurt);
    for(const [foe,last] of [[e,startX],[side,startZ]]){
      const k=foe.axis,v=foe.group.position;
      assert.ok(Math.abs(v[k]-last[k])<=foe.speed*dt+1e-6);
      assert.ok(v[k]>=foe.x0-1e-6&&v[k]<=foe.x1+1e-6);
      if(foe.state==='rise'||foe.state==='lower')near(v[k],last[k],'transfer drift');
      if(foe===side){
        near(foe.baseY,3);
        assert.ok(Math.abs(v.z+48)<=3.04,'stopped before lip');
        if(n===216)near(foe.stateT,0,'authored phase or cycle');
      }
      last.copy(v);
      if(n<=312)pose(foe);
    }
    if(n===204){
      const before=e.group.position.clone(),rotation=e.visual.joints.Rim.rotation.y,box=e.attackBox.clone();
      level.updateEnemies(0);
      assert.ok(e.group.position.equals(before)&&e.attackBox.equals(box));
      near(e.visual.joints.Rim.rotation.y,rotation);
    }
  }
  assert.equal(hot,186);
  reset();
  const wall=new T.Box3(new T.Vector3(1.78,0,-.12),new T.Vector3(1.8,2,.12));
  level.walls.push(wall);
  let turned=false;
  for(let n=0;n<90;n++){
    tick();
    assert.ok(e.box.max.x<=1.78+1e-6);
    assert.ok(e.group.position.x+e.visual.joints.Rim.scale.x<=1.78+1e-6);
    turned||=e.dir<0;
  }
  assert.ok(turned);
  level.walls.pop();

  // The crate settles after the enemy step. Its removal must not flash
  // a longer live edge back through a runner who just broke it.
  e.x0=e.x1=0;
  reset();tick(32);
  const crate={alive:true,box:new T.Box3(),mesh:new T.Group(),fallVel:6};
  crate.mesh.userData.groundBaseY=0;
  crate.mesh.position.set(1.18,.9,0);
  crate.box.setFromCenterAndSize(crate.mesh.position,point.setScalar(.96));
  level.crates.push(crate);
  level.update(dt);
  near(e.visual.joints.Rim.scale.x,.7);
  pose(e);
  level.crates.pop();
  tick(12);near(e.visual.joints.Rim.scale.x,.7);
  assert.ok(!contact(e,1.1,0,0,2.25));

  // A narrow patrol keeps the runner on the fattest chord through both
  // turns. Sweep real input edges one tick at a time after a full run-up.
  e.x0=-.35;e.x1=.35;
  function cross(mode,press,phase){
    reset();tick(phase);
    const input=makeInput();
    for(let n=0;n<160;n++){
      input.moveY=n>8?1:0;
      input.jumpPressed=mode==='jump'&&n===press;
      input.jumpHeld=mode==='jump'&&n>=press&&n<press+2;
      input.jumpReleased=mode==='jump'&&n===press+2;
      input.grabPressed=mode==='slide'&&n===press;
      input.grabHeld=mode==='slide'&&n>=press;
      input.spinPressed=mode==='spin'&&n===press;
      input.spinHeld=mode==='spin'&&n>=press;
      step(input);
      if(!e.alive)return 'defeat';
      if(p.state==='dead')return 'hit';
      if(p.pos.z<-1.9)return 'clear';
    }
    return 'short';
  }
  function window(mode,start,end,phase){
    let ticks=0,longest=0;
    for(let n=start;n<=end;n++){
      const safe=cross(mode,n,phase)==='clear';
      ticks=safe?ticks+1:0;
      longest=Math.max(ticks,longest);
    }
    assert.ok(longest>=12,mode+' window '+longest);
    return longest;
  }
  const jump=window('jump',89,105,250),slide=window('slide',89,107,94);
  for(const [mode,n,phase] of [['run',0,250],['run',0,94],['jump',96,94],['slide',101,250],['spin',100,250]])
    assert.equal(cross(mode,n,phase),'hit',mode+' '+phase);
  for(const phase of [12,180]){
    assert.equal(cross('spin',103,phase),'defeat','folded spin');
    assert.ok(e.flungVel&&e.attackBox.isEmpty()&&e.mind.targetBox.isEmpty()&&e.visual.joints.Rim.scale.x<.46);
  }
  for(const n of [117,285]){
    reset();tick(n);
    p.pos.set(e.group.position.x+.55,e.box.max.y-.09,0);p.prevPos.copy(p.pos).y+=.18;
    p.state='air';p.grounded=false;p.vVel=-10;
    p.collide(level);
    assert.ok(!e.alive&&p.vVel>0&&p.state==='air','folded stomp');
  }
  console.log('PASS Sweeper, '+poses+' poses, '+error.toExponential(2)+' m max error, '+triangles+
    ' triangles, both axes, cover, reset, transfer counters, '+jump+' jump and '+slide+' slide ticks');
},{levelEntry:{id:'sweeper-test',name:data.name,data},vitePlugins});
