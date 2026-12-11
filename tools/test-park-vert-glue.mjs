import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

// Park hang time stays on curved vert. Swept copings lock the hang (closed
// loops included, across their seam); authored park pools, which have no
// coping polyline, re-seat the hang on their wall each step; a park coping
// that runs out ends the glue, not the air. Abandon Ship (a rapid double tap
// of X in an ollie's air) is a course move: parks and competitions keep the
// rider on the board. One tap is the board's double jump everywhere.
await withSkateRuntime(async({THREE,server,Level,Player,CONST})=>{
 const {findLevel}=await server.ssrLoadModule('/src/level.ts');
 const {copingPlane}=await server.ssrLoadModule('/src/vertHangPlane.ts');
 const V=(x,z)=>new THREE.Vector3(x,0,z);

 // A closed coping's seam is an ordinary vertex; an open one still ends.
 const loop=[V(0,0),V(10,0),V(10,10),V(0,10),V(0,0)];
 assert.equal(copingPlane(loop,V(-1,-1),V(0,-1)).ended,false,'a closed coping must not end at its seam');
 assert.equal(copingPlane(loop.slice(0,4),V(-1,-.2),V(0,-1)).ended,true,'an open coping must still end');

 const build=id=>{const l=new Level(new THREE.Scene(),findLevel(id));l.update(0);l.scene.updateMatrixWorld(true);return l;};
 const rider=(l,id)=>{const p=new Player(l.scene);p.enterLevel(id);p.competitionMode=l.skatepark;p.endlessDeaths=true;p.rawInput=makeInput();return p;};
 const step=(p,l,input=makeInput())=>{p.step(CONST.fixedStep,input,l);l.update(CONST.fixedStep);};
 const place=(p,l,position,heading,speed)=>{
  p.respawn(l,true,true,{position,heading});p.pos.copy(position);p.prevPos.copy(position);
  p.axisF.copy(heading).setY(0).normalize();p.axisL.set(p.axisF.z,0,-p.axisF.x);
  p.speed=speed;p.freeSkate=true;p.state='ride';p.grounded=true;
  p.groundHit=p.queryGround(l);if(p.groundHit){p.pos.y=p.groundHit.y;p.rideNormal.copy(p.groundHit.normal);}
  return p.groundHit?.normal.y>.95;
 };
 const copingDistance=(copings,pos)=>{let best=Infinity;
  for(const cp of copings)for(let k=1;k<cp.length;k++){const a=cp[k-1],b=cp[k],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;if(l2<1e-9)continue;
   const t=Math.max(0,Math.min(1,((pos.x-a.x)*dx+(pos.z-a.z)*dz)/l2));best=Math.min(best,Math.hypot(pos.x-a.x-dx*t,pos.z-a.z-dz*t));}
  return best;};

 // Angled launches round a swept vert: ride from the floor at a coping point.
 function sweptHangs(id,name,indices,angles,speed){
  const l=build(id),p=rider(l,id),mesh=l.groundMeshes.find(m=>m.userData.vertRampMesh&&m.userData.vertComp?.nm===name);
  assert.ok(mesh?.userData.copingHang,`${name} must keep park hang time on its coping`);
  const R=mesh.userData.vertComp.rise??6,rows=[],sky=new THREE.Raycaster(),UP=new THREE.Vector3(0,1,0);
  for(const coping of mesh.userData.vertCopings)for(const i of indices){
   const c=coping[i],t=V(coping[i+1].x-coping[i-1].x,coping[i+1].z-coping[i-1].z).normalize();
   let n=null,floor=0;
   for(const s of [1,-1]){const h=V(-t.z*s,t.x*s),at=c.clone().addScaledVector(h,R+.6);at.y=c.y+.5;p.pos.copy(at);
    const g=p.queryGround(l,0,0,c.y+.5);if(g&&g.y<c.y-R*.6&&g.normal.y>.95){n=h;floor=g.y;break;}}
   assert.ok(n,`${name}: no pool floor in front of coping point ${i}`);
   for(const deg of angles){
    const a=THREE.MathUtils.degToRad(deg),heading=n.clone().negate().multiplyScalar(Math.cos(a)).addScaledVector(t,Math.sin(a)).normalize();
    const start=c.clone().addScaledVector(n,R+1.2).addScaledVector(t,-Math.sin(a)*2.5);start.y=floor;
    if(!place(p,l,start,heading,speed))continue;
    let hang=null,landed=null;
    for(let f=0;f<300&&!landed;f++){
     step(p,l);
     if(p.vertAir&&!hang)hang={locked:!!p.lockedCoping,stray:0,ceiling:false};
     // A hang that drifts under a bridge meets its deck: a ceiling, not a glue test.
     if(hang&&p.vertAir){sky.set(p.pos.clone().setY(p.pos.y+.2),UP);sky.far=2.6;if(sky.intersectObjects(l.groundMeshes,false).length)hang.ceiling=true;}
     if(hang&&p.vertAir&&!hang.ceiling&&p.pos.y>c.y+.2)hang.stray=Math.max(hang.stray,copingDistance(mesh.userData.vertCopings,p.pos));
     if(hang&&(p.isBailing||(!p.vertAir&&p.grounded)))landed={y:p.pos.y,same:p.groundHit?.mesh===mesh,bail:p.isBailing};
    }
    if(hang)rows.push({i,deg,...hang,...landed,lip:c.y});
   }
  }
  l.dispose();
  return rows;
 }
 const judge=(label,rows,minimum)=>{
  assert.ok(rows.length>=minimum,`${label}: only ${rows.length} angled hangs launched`);
  for(const r of rows){
   assert.ok(r.locked,`${label}: hang at ${r.i}/${r.deg} did not lock to its coping`);
   assert.ok(r.stray<.2,`${label}: hang at ${r.i}/${r.deg} left its coping by ${r.stray.toFixed(2)} m`);
   assert.ok(!r.bail&&r.same&&r.y<r.lip-.3,`${label}: hang at ${r.i}/${r.deg} did not drop back into the vert ${JSON.stringify(r)}`);
  }
  console.log(`PASS ${label}: ${rows.length} angled hangs locked to the coping and returned (max stray ${Math.max(...rows.map(r=>r.stray)).toFixed(2)} m; ${rows.filter(r=>r.ceiling).length} met a bridge deck overhead).`);
 };
 // Deadwater's closed lazy river, including both copings' seams (index 1).
 judge('Deadwater lazy river',sweptHangs('waterpark-cup','Drained lazy river around fountain island',[1,27,105,183,235],[-35,35],32),10);
 // Jungle Cup's closed bowls.
 judge('Jade perimeter bowl',sweptHangs('jungle-cup','Jade perimeter bowl',[1,10,28,46,64],[-45,-25,25,45],28),12);
 judge('Motu kidney bowl',sweptHangs('jungle-cup','Motu / lagoon kidney bowl',[1,19,37,55,73],[-45,-25,25,45],28),12);

 // Kona's pools are authored meshes: the hang re-seats on the wall.
 {
  const l=build('kona'),p=rider(l,'kona');
  const meshes=l.groundMeshes.filter(m=>m.userData.authoredVertMesh&&m.userData.vert===true);
  assert.ok(meshes.length>0,'Kona transitions must stay authored vert meshes');
  const A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),N=new THREE.Vector3(),E=new THREE.Vector3(),F=new THREE.Vector3();
  let faces=0,hangs=0,returns=0;
  for(const mesh of meshes){
   mesh.updateMatrixWorld(true);const pos=mesh.geometry.getAttribute('position'),idx=mesh.geometry.index;
   for(let k=0,tris=(idx?idx.count:pos.count)/3;k<tris;k++){
    const v=j=>idx?idx.getX(k*3+j):k*3+j;
    A.fromBufferAttribute(pos,v(0)).applyMatrix4(mesh.matrixWorld);B.fromBufferAttribute(pos,v(1)).applyMatrix4(mesh.matrixWorld);C.fromBufferAttribute(pos,v(2)).applyMatrix4(mesh.matrixWorld);
    N.crossVectors(E.subVectors(B,A),F.subVectors(C,A));if(N.lengthSq()<1e-6)continue;N.normalize();
    if(Math.abs(N.y)>.3||Math.abs(N.y)<.02||faces++%60)continue;
    const c=A.clone().add(B).add(C).divideScalar(3);let n=null,floor=0,reach=0;
    for(const s of [1,-1]){const h=V(N.x*s,N.z*s).normalize();for(const d of [2.5,3.5,4.5,6]){p.pos.copy(c).addScaledVector(h,d);p.pos.y=c.y+.3;
     const g=p.queryGround(l,0,0,c.y+.3);if(g&&g.y<c.y-1.5&&g.normal.y>.95){n=h;floor=g.y;reach=d;break;}}if(n)break;}
    if(!n)continue;
    const t=V(-n.z,n.x);
    for(const deg of [-40,-20,20,40]){
     const a=THREE.MathUtils.degToRad(deg),heading=n.clone().negate().multiplyScalar(Math.cos(a)).addScaledVector(t,Math.sin(a)).normalize();
     const start=c.clone().addScaledVector(n,reach).addScaledVector(t,-Math.sin(a)*2);start.y=floor;
     if(!place(p,l,start,heading,24))continue;
     let hang=null,done=false;
     for(let f=0;f<300&&!done;f++){
      step(p,l);
      if(p.vertAir&&!hang){hang={anchorY:p.vertAnchor.y};assert.ok(p.parkWallGlue,`Kona ${mesh.name}: an authored pool hang must re-seat on its wall`);hangs++;}
      if(hang&&(p.isBailing||(!p.vertAir&&p.grounded))){
       done=true;assert.ok(!p.isBailing,`Kona ${mesh.name}: hang bailed at ${p.pos.toArray().map(v=>v.toFixed(2))}`);
       if(p.pos.y<hang.anchorY-.3||(p.groundHit?.vert===true&&p.groundHit.normal.y<.9))returns++;
      }
     }
    }
   }
  }
  assert.ok(hangs>=30&&returns>=hangs*.9,`Kona pools: ${returns} of ${hangs} glued hangs returned`);
  console.log(`PASS Kona authored pools: ${hangs} glued hangs, ${returns} back on the transition, no bails.`);
  l.dispose();
 }

 // Abandon Ship: a course move only, and a rapid double tap of X. One tap is the board's double jump.
 const ollieThenPress=(id,taps=1)=>{
  const l=build(id),p=rider(l,id);p.respawn(l,true,true);
  place(p,l,p.pos.clone(),p.axisF.lengthSq()?p.axisF.clone():V(0,-1),9);
  let airborne=-1,result=null;
  for(let f=0;f<60;f++){
   const input=makeInput();
   if(f===5){input.jumpPressed=true;input.jumpHeld=true;}else if(f>5&&f<12)input.jumpHeld=true;else if(f===12)input.jumpReleased=true;
   if(airborne<0&&f>12&&p.state==='air')airborne=f;
   const k=airborne<0?-1:f-airborne;
   // Each tap is pressed on its first frame, held for three and let go on the fifth; the pair is 6 frames apart.
   for(let tap=0;tap<taps;tap++){
    const t=k-3-tap*6;
    if(t===0){input.jumpPressed=true;input.jumpHeld=true;}else if(t>0&&t<4)input.jumpHeld=true;else if(t===4)input.jumpReleased=true;
   }
   step(p,l,input);
   if(k===9+(taps-1)*6)result={type:p.lastJumpType,mounted:p.freeSkate,loose:!!p.looseBoard};
  }
  l.dispose();
  assert.ok(result,`${id}: the ollie never left the ground`);
  return result;
 };
 for(const id of ['jungle-cup','waterpark-cup'])for(const taps of [1,2]){
  const r=ollieThenPress(id,taps);
  assert.ok(r.mounted&&!r.loose&&r.type==='Board Double Jump',`${id}: ${taps} X in a park air must double jump and keep the board ${JSON.stringify(r)}`);
 }
 const tapped=ollieThenPress('flats');
 assert.ok(tapped.type==='Board Double Jump'&&tapped.mounted&&!tapped.loose,`one X in a course air is the board's double jump ${JSON.stringify(tapped)}`);
 const course=ollieThenPress('flats',2);
 assert.ok(course.type==='Emergency Eject'&&!course.mounted&&course.loose,`courses keep Abandon Ship ${JSON.stringify(course)}`);
 {
  // A competition vert air spends its third release without throwing the board.
  const l=build('waterpark-cup'),p=rider(l,'waterpark-cup'),hp=l.halfpipes[4];
  place(p,l,hp.worldPos(-(hp.flatHalf+hp.radius*Math.PI/3),-164,new THREE.Vector3()),V(-1,0),23);
  let launched=-1,result=null;
  for(let f=0;f<120&&!result;f++){
   const input=makeInput();if(launched<0&&p.vertAir)launched=f;const k=launched<0?-1:f-launched;
   if(k===4||k===14){input.jumpPressed=true;input.jumpHeld=true;}else if((k>4&&k<8)||(k>14&&k<18))input.jumpHeld=true;else if(k===8||k===18)input.jumpReleased=true;
   step(p,l,input);
   if(k===20)result={type:p.lastJumpType,mounted:p.freeSkate,loose:!!p.looseBoard,stage:p.vertBoardRelease.stage};
  }
  l.dispose();
  assert.ok(result&&result.mounted&&!result.loose&&result.type!=='Board Abandon'&&result.stage===3,`park vert third release must keep the board ${JSON.stringify(result)}`);
 }
 console.log('PASS Abandon Ship: parks and competitions keep the board (ollie and vert); courses eject on a double tap; one tap double jumps.');
});
