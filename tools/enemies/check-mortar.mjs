// node tools/enemies/check-mortar.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Indirect fire',spawn:[0,.1,10],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[56,1,58]},
  {t:'platform',p:[0,.4,-10],s:[3,.8,3]},
  {t:'enemy',foe:'mortar',p:[0,0,0]},
  {t:'gate',p:[0,0,-26]},
]};

await withSkateRuntime(async({level,player:p,step,CONST,THREE:T,server})=>{
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {MORTAR,lobDuration}=await server.ssrLoadModule('/src/enemies/mortar.ts');
  const [gun]=level.enemies,dt=CONST.fixedStep,j=gun.visual.joints;
  const proxy=gun.group.getObjectByName('Proxy'),triangles=proxy.geometry.index.count/3;
  const point=new T.Vector3(),direction=new T.Vector3(),bounds=new T.Box3();
  const near=(a,b,key)=>assert.ok(Math.abs(a-b)<1e-6,key+' '+a+' vs '+b);
  const wall=(z,h=8,x=-1)=>new T.Box3(new T.Vector3(x,0,z),new T.Vector3(1,h,z+.01));
  const reset=(x=0,y=0,z=10)=>{
    p.respawn(level,true);
    level.enemyTargetLive=true;
    level.playerPos.set(x,y,z);
    const m=gun.mind;
    assert.ok(gun.alive&&gun.state==='track'&&!m.locked&&!m.warning&&!m.radius&&!m.volley);
    assert.ok(!level.projectiles.length&&!gun.signal.visible&&(!gun.attackBox||gun.attackBox.isEmpty()));
    near(j.Barrel.scale.z,1,'reset');
  };
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){
      level.time+=dt;
      level.updateEnemies(dt);
      level.updateProjectiles(dt);
    }
  };
  assert.ok(triangles<=30000);

  // Real foot acceleration. At ten metres, a single simulation tick
  // separates a clean exit from catching the edge of the expanding mark.
  for(const route of ['idle','spin','left','right','late','jump','lead','rush','close']){
    reset();
    const input=makeInput();
    if(route==='close')p.pos.z=3.4;
    let mark,death=0,launched=false;
    for(let n=1;n<=200;n++){
      input.moveX=route==='lead'&&n>=74?1:route==='late'&&n>=151?-1:
        n>=150?(route==='left'?-1:route==='right'?1:0):0;
      input.moveY=(route==='rush'||route==='close')&&n>=97?1:0;
      input.spinPressed=input.spinHeld=route==='spin'&&n===173||route==='rush'&&n===165||route==='close'&&n===120;
      input.jumpPressed=input.jumpHeld=route==='jump'&&n===168;
      input.jumpReleased=route==='jump'&&n===169;
      step(input);
      if(n===96){
        assert.ok(gun.mind.locked);
        mark=gun.mind.target.clone();
        if(route==='lead')assert.ok(mark.x>p.pos.x+.5,'no lead');
      }
      if(mark&&gun.mind.locked)assert.ok(gun.mind.target.equals(mark),'chased a dodge');
      if(gun.state==='fire')launched=true;
      if(p.state==='dead'){death=n;break;}
      if(!gun.alive)break;
    }
    assert.equal(death,route==='idle'||route==='spin'?183:route==='late'?189:0,route);
    assert.equal(launched,route!=='close',route);
    assert.equal(gun.alive,route!=='rush'&&route!=='close',route);
    assert.ok(!level.projectiles.length&&!gun.signal.visible,route+' stale shell');
  }

  // Test the near limit, a raised rear deck, an oblique crossing and
  // maximum range. No Player pass here, so each round lands unimpeded.
  for(const [x,y,z] of [[0,0,3],[0,.8,-10],[-6,0,12],[22,0,0]]){
    reset(x,y,z);
    const duration=lobDuration(Math.hypot(x,z)),impact=124+Math.ceil(duration/dt-1e-6);
    let shot,mark,peak=0;
    for(let n=1;n<=impact+14;n++){
      tick();
      const m=gun.mind;
      assert.ok(gun.spinKill&&gun.stompKill&&gun.meleeKill&&gun.slamKill&&gun.touchHurt);
      gun.group.updateMatrixWorld(true);
      bounds.setFromObject(proxy,true);
      near(bounds.min.y,0,'ground');
      near(bounds.max.y,gun.box.max.y,'stomp surface');
      near(j.Pad.getWorldPosition(point).y,gun.box.max.y,'pad');
      if(n>=75&&n<125){
        assert.ok(gun.state==='charge'&&gun.signal.visible);
        assert.equal(m.locked,n>=96);
      }
      if(n===96){
        mark=m.target.clone();
        near(mark.distanceTo(level.playerPos),0,'deck');
        level.playerPos.set(6,0,4);
        assert.ok(j.Barrel.scale.z<.7&&j.LeftWeight.position.y>.8);
      }
      if(mark)assert.ok(m.target.equals(mark));
      if(n===124||n===126||n===impact+6){
        const at=j.Muzzle.getWorldPosition(point).clone(),r=m.radius,u=m.warning;
        level.updateEnemies(0);
        near(at.distanceTo(j.Muzzle.getWorldPosition(point)),0,'pause');
        near(m.radius,r,'blast paused');
        near(m.warning,u,'charge paused');
      }
      if(n===125){
        [shot]=level.projectiles;
        assert.ok(gun.state==='fire'&&m.volley===1&&shot.owner===gun&&shot.lob);
        near(shot.previous.distanceTo(j.Muzzle.getWorldPosition(point)),0,'socket');
        near(shot.previous.distanceTo(m.origin),0,'origin');
        near(j.Muzzle.getWorldDirection(point).distanceTo(direction.copy(m.velocity).normalize()),0,'bore');
        near(shot.life+dt,duration,'duration');
      }
      if(n===127)assert.ok(j.Barrel.scale.z<1);
      if(n===130)assert.ok(j.Barrel.scale.z>1);
      if(n===134)near(j.Barrel.scale.z,1,'settled');
      if(n>=125&&n<=impact){
        const s=duration-shot.life;
        point.copy(m.origin).addScaledVector(m.velocity,s).y-=15*s*s;
        near(shot.mesh.position.distanceTo(point),0,'parabola');
        near(m.pathPhase,s/duration,'countdown');
        peak=Math.max(peak,point.y);
      }
      if(n===impact){
        assert.ok(peak>3&&gun.state==='burst'&&!shot.mesh.parent);
        near(shot.mesh.position.distanceTo(point.copy(mark).setY(y+.45)),0,'arrival');
      }
    }
    assert.ok(gun.state==='cooldown'&&!gun.mind.radius&&!gun.mind.locked&&gun.attackBox.isEmpty());
  }

  // Clear a low wall. The same wall now protects a nearby player from
  // the actual ground impact. Test both the round rim and the vertical lip.
  reset();
  level.walls.push(wall(5,1.5));
  tick(190);level.walls.pop();
  assert.equal(gun.state,'burst');
  const hit=(x,z,y=0)=>enemyAttackHits(gun,new T.Box3(new T.Vector3(x-.4,y,10+z-.4),
    new T.Vector3(x+.4,y+.8,10+z+.4)),0,point,level);
  assert.ok(hit(0,-1.4)&&hit(0,0,MORTAR.height-.01)&&!hit(0,0,MORTAR.height+.01));
  assert.ok(hit(1.949,0)&&!hit(1.951,0)&&!hit(1.4,1.4));
  level.walls.push(wall(9.3,1));
  assert.ok(!hit(0,-1.4)&&hit(0,1.4));level.walls.pop();

  // A shot cannot start or finish through a wall, an occupied barrel,
  // a glancing obstruction, a crate or a real piece of the level mesh.
  const terrain=new T.Mesh(new T.BoxGeometry(3,8,.01));
  terrain.position.set(0,4,5);terrain.updateMatrixWorld();
  for(const [list,cover] of [[level.walls,wall(5)],[level.walls,wall(.2)],
    [level.walls,wall(5,8,.30)],[level.crates,{alive:true,box:wall(5)}],[level.groundMeshes,terrain]]){
    reset();list.push(cover);tick(145);list.pop();
    assert.ok(gun.state==='track'&&!gun.mind.volley&&!gun.signal.visible);
    reset();tick(124);list.push(cover);tick();list.pop();
    assert.ok(gun.state==='cooldown'&&!gun.mind.locked&&!gun.mind.volley&&!gun.signal.visible&&!level.projectiles.length);
    tick(16);near(j.Barrel.scale.z,1,'cancel');
  }
  reset();tick(130);
  const [blocked]=level.projectiles;
  level.groundMeshes.push(terrain);tick(40);level.groundMeshes.pop();
  assert.ok(gun.state==='cooldown'&&!blocked.mesh.parent&&blocked.mesh.position.z<5&&!gun.signal.visible);
  terrain.geometry.dispose();terrain.material.dispose();

  for(const n of [0,95,124,140]){
    reset();tick(n);
    const deck=level.groundMeshes.splice(0);
    tick(190-n);level.groundMeshes.push(...deck);
    assert.ok(!level.projectiles.length&&!gun.mind.locked&&!gun.mind.radius&&!gun.signal.visible,'lost deck '+n);
    reset();tick(n);level.enemyTargetLive=false;tick(190-n);
    assert.ok(!level.projectiles.length&&!gun.mind.locked&&!gun.mind.radius&&!gun.signal.visible,'lost player '+n);
  }
  for(const z of [2.99,22.01]){
    reset(0,0,z);tick(190);
    assert.equal(gun.state,'track');
  }
  reset();tick(140);const [old]=level.projectiles;
  reset();assert.ok(!old.mesh.parent);
  tick(124);assert.ok(!level.projectiles.length&&gun.mind.locked);
  console.log('PASS mortar, '+triangles+' triangles, lock 96, fire 125, sidestep 150 vs 151, '+
    'jump, spin, two rushes, four arcs, low cover, interrupted flight and resets');
},{levelEntry:{id:'check-mortar',name:data.name,data}});
