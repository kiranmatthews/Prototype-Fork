// node tools/enemies/check-grindosaurus.mjs
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

// The wharf run-up, a reversed approach and an oblique editor placement.
// test-enemy-wharf covers six starting phases on the complete course.
const levelEntry={id:'test-grind',name:'Ride',data:{v:1,name:'Ride',spawn:[0,.15,-473.4],killY:-12,components:[
  {t:'platform',p:[0,-.5,-491],s:[56,1,60]},
  {t:'ramp',p:[0,0,-481],w:5.5,len:5,rise:1.1},
  {t:'platform',p:[0,.55,-484.6],s:[5.5,1.1,2.4]},
  {t:'grindosaurus',p:[0,0,-491],yaw:90,range:2.35,speed:1.5,coverage:.65},
  {t:'grindosaurus',p:[16,0,-491],yaw:-90,range:3,speed:1.5,coverage:.65},
  {t:'grindosaurus',p:[-16,0,-491],yaw:31,range:3,speed:1.5,coverage:.75},
  {t:'gate',p:[0,0,-516]},
]}};
await withSkateRuntime(async ({player:p,level,step,CONST,server})=>{
  const {SPINE_RAIL}=await server.ssrLoadModule('/src/enemies/grindosaurus.ts');
  const dt=CONST.fixedStep,[main,reverse]=level.grindosauri;
  const point=new Vector3(),player=new Vector3(),probe=new Box3(),size=new Vector3(.04,.04,.04);
  const matrix=e=>{
    e.group.updateMatrixWorld(true);
    return e.visual.skeleton.bones.flatMap(b=>b.matrixWorld.elements);
  };
  let error=0,slip=0,contacts=0,poses=0;
  for(const e of level.grindosauri){
    const {rail,visual:{joints:j,planted}}=e;
    const feet=Object.keys(planted),last={};
    assert.equal(feet.length,4);
    const rest=matrix(e);
    const hit=(x,y,z)=>e.touches(probe.setFromCenterAndSize(
      point.set(x,y,z).applyQuaternion(e.group.quaternion).add(e.position),size));
    let turns=0;
    for(let n=1;n<=450;n++){
      player.set(4*Math.cos(n*.04),1.4*Math.sin(n*.03),4*Math.sin(n*.04)).add(e.home);
      if(n%190>=80&&n%190<125)e.loadRail();
      const old=e.state;
      e.step(dt,n*dt,player,false);
      if(e.state==='turn'&&old!=='turn')turns++;
      e.group.updateMatrixWorld(true);
      assert.ok(Object.values(planted).filter(Boolean).length>=2,'unsupported pivot');
      assert.ok(e.position.distanceTo(e.home)<=e.maximum+1e-6);
      for(const ankle of feet){
        const toe=j[ankle.replace('Ankle','Toe')];
        if(planted[ankle]){
          assert.ok(Math.abs(j[ankle].getWorldPosition(point).y-e.home.y-.12)<1e-6);
          toe.getWorldPosition(point);
          if(last[ankle]){slip=Math.max(slip,last[ankle].distanceTo(point));contacts++;}
          last[ankle]=point.clone();
        }else last[ankle]=null;
      }
      for(const [i,end] of [j.RailStart,j.RailEnd].entries()){
        end.getWorldPosition(point);
        error=Math.max(error,point.distanceTo(rail.points[i]));
        assert.ok(rail.closestDistance(point)<1e-6&&rail.distanceLowerBound(point)<1e-6);
      }
      assert.ok(hit(0,.4,0)&&hit(.88,.4,0)&&hit(0,.4,1.45),'lost the lower shell');
      assert.ok(!hit(.86,.4,1.28)&&!hit(.84,1.7,0),'lethal empty shoulder or corner');
      assert.ok(hit(0,SPINE_RAIL.rim-.02,0)&&!hit(0,SPINE_RAIL.rim+.03,0));
      assert.ok(!hit(0,SPINE_RAIL.height,0),'unsafe rail');
      if(e.state==='turn'&&e.stateT>0&&e.stateT<=dt){
        const current=matrix(e);
        e.step(0,n*dt,player,false);
        assert.deepEqual(matrix(e),current,'paused sample changed the rig');
      }
      poses++;
    }
    assert.equal(turns,2);
    e.defeat();e.defeat();e.step(dt,8,player,false);
    assert.ok(e.body.isEmpty()&&!e.alive&&!e.group.visible&&!rail.grindable&&!rail.object.visible);
    e.reset();
    assert.ok(e.alive&&e.group.visible&&rail.grindable&&rail.object.visible&&!rail.walkable);
    assert.ok(e.position.equals(e.home)&&e.direction===1&&e.stateT===0);
    const reset=matrix(e);
    assert.ok(rest.every((v,i)=>Math.abs(reset[i]-v)<1e-6),'dirty reset');
  }
  assert.ok(error<1e-6&&slip<1e-6&&contacts>2000);
  const triangles=main.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  console.log('PASS '+poses+' poses, '+contacts+' planted toe checks, '+triangles+' triangles');

  // A flyover produces no compression. Loading the real rail bends each
  // leg, rebounds into a support pose and returns to the same gait.
  const landing=ride=>{
    main.reset();
    const y=[];
    for(let n=0;n<40;n++){
      if(ride&&n<=20)level.grindSurfaceEdge(main.rail,main.position,p);
      main.step(dt,n*dt,player.copy(main.position).setY(2.3),false);
      y.push(main.visual.joints.Pelvis.position.y);
      assert.ok(main.visual.joints.Back.getWorldPosition(point).distanceTo(main.rail.pointAt(2.1))<1e-6);
    }
    return {y,end:matrix(main)};
  };
  const free=landing(false),loaded=landing(true),compression=n=>free.y[n]-loaded.y[n];
  assert.ok(compression(4)>.06&&compression(12)<.015&&compression(20)>.02);
  assert.deepEqual(free.end,loaded.end,'unreleased suspension');

  p.competitionMode=false;
  function spawn(x){
    level.reset(true);
    level.time=0;
    p.respawn(level,true,false,{position:player.set(x,.15,-473.4),heading:new Vector3(0,0,-1)});
    for(let i=0;i<20;i++)step(makeInput());
    assert.ok(p.grounded&&p.state==='ride');
  }
  // Real player collisions and continuous movement. Come through a pivot
  // at the closest end, walk by on both sides, and miss the grind entirely.
  for(const [x,ride,miss] of [[-3.75,false,false],[3.75,false,false],[0,true,false],[0,false,true]]){
    spawn(x);
    for(let i=0;i<180;i++)main.step(dt,i*dt,p.pos,false);
    let jump=-1,held=false,turns=0;
    for(let i=0;i<245&&p.state!=='dead'&&p.pos.z>-499;i++){
      if(ride&&p.pos.z< -484.5&&jump<0)jump=i;
      const k=i-jump,grab=ride&&p.pos.z< -485.15&&main.alive;
      step(makeInput({moveY:1,grindHeld:grab,grindPressed:grab&&!held,
        jumpHeld:jump>=0&&k<2,jumpPressed:k===0,jumpReleased:jump>=0&&k===2}));
      held=grab;
      if(p.state==='grind'&&p.grindRail===main.rail&&main.state==='turn')turns++;
    }
    assert.equal(p.state==='dead',miss,'body contact at '+x);
    assert.equal(main.alive,!ride);
    if(!miss)assert.ok(p.pos.z<=-499,'failed to pass at '+x);
    if(ride)assert.ok(turns>=10,'missed the pivot');
  }
  // Start an exact distance from the far end. Let the normal grind carry
  // the rider off. Translation of the animal cannot count towards coverage.
  for(const e of [main,reverse])for(const extra of [-.01,0]){
    spawn(e.home.x);
    const {rail}=e,distance=e.requiredCoverage*rail.totalLength+extra;
    p.pos.copy(rail.pointAt(e===main?rail.totalLength-distance:distance));
    p.pos.y+=CONST.railRideHeight;
    p.speed=9;
    p.enterGrind(rail,rail.closest(p.pos),level);
    assert.equal(p.grindDir,e===main?1:-1);
    for(let i=0;i<50&&p.state==='grind';i++)step(makeInput({moveY:1}));
    assert.equal(p.state,'air');
    assert.equal(e.alive,extra<0,'coverage '+distance);
    assert.equal(e.alive,rail.grindable);
  }
  console.log('PASS both bypasses, lethal miss, moving catch through turn and both coverage boundaries');
},{levelEntry});
