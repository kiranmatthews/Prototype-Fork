// node tools/enemies/check-burrower.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Ground ambush',spawn:[0,.1,12],killY:-14,components:[
  {t:'platform',p:[0,-.02,0],s:[38,.04,40]},
  {t:'enemy',foe:'burrower',p:[0,0,0]},
  {t:'platform',p:[0,2.5,-45],s:[20,1,24]},
  {t:'platform',p:[0,6.97,-45],s:[20,.06,24]},
  {t:'enemy',foe:'burrower',p:[0,7,-45],wake:12,yaw:90},
  {t:'gate',p:[0,7,-53]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async({THREE:T,server,level,player:p,CONST,step})=>{
  const {burrowerOpening,slideHitsBurrower}=await server.ssrLoadModule('/src/enemies/burrower.ts');
  const {enemyBodyHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const {ENEMY_ROSTER:{burrower:{size:[w,h]}}}=await server.ssrLoadModule('/src/enemies/catalog.ts');
  const [flat,high]=level.enemies,dt=CONST.fixedStep;
  const probe=new T.Box3(),visible=new T.Box3(),band=new T.Box3(),v=new T.Vector3();
  const before=new T.Vector3(),after=new T.Vector3(),size=new T.Vector3(1,.92,1);
  const at=(e,x=0,z=1.5,y=0)=>level.playerPos.set(x,y,z).add(e.homePosition);
  const mesh=e=>e.group.getObjectByName('Proxy');
  const tick=(n=1)=>{for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}};
  function reset(){
    p.rawInput=makeInput();p.respawn(level,false);p.invulnTimer=p.uberTimer=0;
    for(const e of level.enemies){
      assert.ok(e.alive&&!mesh(e).visible&&!e.touchHurt&&!e.meleeKill&&!e.mind.locked);
      assert.ok(e.box.isEmpty()&&e.mind.previousBox.isEmpty()&&e.mind.targetBox.isEmpty());
      assert.equal(e.state,'buried');
    }
  }
  function armed(e=flat,n=61){
    reset();at(e);tick();
    assert.equal(e.state,'tremor');
    tick(n);
  }
  assert.equal(dt,1/60);
  assert.ok(Math.abs(high.baseY-7)<1e-6);
  const tris=mesh(flat).geometry.index.count/3;
  assert.ok(tris<=30000);
  let poses=0,error=0;
  for(const e of [flat,high]){
    armed(e,0);
    const body=mesh(e),j=e.visual.joints,m=e.mind;
    for(let i=0;i<=153;i++){
      if(i)tick();
      const active=i>=45&&i<130,open=i>=61&&i<130;
      const stage=i<39?'tremor':i<61?'erupt':open?'exposed':i<153?'sink':'buried';
      assert.equal(e.state,stage,'tick '+i);
      assert.equal(m.locked,i>=27&&i<61);
      assert.equal(body.visible,i>=39&&i<153);
      assert.equal(e.signal.visible,!open);
      assert.equal(e.meleeKill,open);
      assert.ok(!e.spinKill&&!e.stompKill&&!e.slamKill);
      assert.equal(e.touchHurt,active);
      for(const box of [e.box,m.targetBox,m.contactBox])assert.equal(box.isEmpty(),!active);
      assert.equal(burrowerOpening(e,band).isEmpty(),!open);
      assert.ok(e.group.position.equals(e.homePosition));
      if(!body.visible)continue;
      e.group.updateMatrixWorld(true);
      visible.makeEmpty();
      for(let k=0;k<body.geometry.attributes.position.count;k++){
        visible.expandByPoint(body.getVertexPosition(k,v).applyMatrix4(body.matrixWorld));
      }
      error=Math.max(error,Math.abs(visible.min.y-e.baseY));
      if(active)error=Math.max(error,Math.abs(visible.max.y-e.box.max.y),Math.abs(visible.max.y-m.contactBox.max.y));
      assert.ok(error<1e-5,'mesh below deck or tip mismatch at tick '+i);
      if(open)assert.ok(band.min.y<e.baseY+.2*h&&band.max.y>e.baseY+.2*h&&band.max.y<e.baseY+.53*h);
      if(i===52)assert.ok(j.Shaft.scale.y>1.09,'missing stretch');
      if(i===55)assert.ok(j.Shaft.scale.y<.95,'missing compression');
      if(i===80)assert.equal(j.Shaft.scale.y,1);
      const trace=()=>body.skeleton.bones.flatMap(b=>b.matrixWorld.toArray());
      const pose=trace();
      level.updateEnemies(0);e.group.updateMatrixWorld(true);
      assert.deepEqual(trace(),pose,'zero-time drift');
      poses++;
    }
    tick(56);assert.equal(e.state,'buried');
    tick();assert.equal(e.state,'tremor');
  }

  reset();at(high,0,0,-4);tick(80);
  assert.equal(high.state,'buried','activated from the lower deck');
  const wall=new T.Box3(new T.Vector3(-1,0,.65),new T.Vector3(1,2,.69));
  level.walls.push(wall);
  at(flat);tick(75);assert.equal(flat.state,'buried');
  level.walls.pop();tick(7);assert.equal(flat.state,'tremor');
  at(flat,0,14);tick(62);assert.equal(flat.state,'exposed','retargeted after bait');
  const reach=burrowerOpening(flat,band).max.x+.5;
  for(const gap of [-.001,.001]){
    before.set(-.21,0,reach+gap);
    after.set(.21,0,reach+gap);
    probe.setFromCenterAndSize(v.copy(after).setY(.46),size);
    assert.equal(slideHitsBurrower(flat,probe,before,after,level),gap<0,'grazing sweep');
    before.x=-4;
    assert.ok(!slideHitsBurrower(flat,probe,before,after,level),'swept a warp');
  }

  function contact(mode,t,result,x=0,y=0,z=0){
    armed(flat,t);
    p.pos.set(x,y,z);p.prevPos.copy(p.pos);
    if(mode==='slide'||mode==='board'||mode==='air')p.slideTimer=.25;
    if(mode==='spin')p.spinTimer=.2;
    if(mode==='board')p.freeSkate=true;
    if(mode==='uber')p.uberTimer=1;
    if(mode==='slam'||mode==='stomp'||mode==='air'){
      p.state='air';p.grounded=false;p.vVel=-10;
      p.prevPos.y+=.18;p.slamActive=mode==='slam';
    }
    if(mode==='wall'){level.walls.push(wall);p.slideTimer=.25;}
    const score=p.points+p.comboPoints;
    p.collide(level);
    if(mode==='wall')level.walls.pop();
    assert.equal(p.state==='dead'?'dead':flat.alive?'clear':'hit',result,[mode,t,x,y,z].join(' '));
    if(!flat.alive){
      assert.ok(!flat.group.visible&&!flat.signal.visible&&flat.mind.contactBox.isEmpty());
      assert.ok(!level.killEnemy(flat));
      assert.equal(p.points+p.comboPoints,score+CONST.ptsEnemy);
    }
  }
  for(const t of [0,38,44,130,152])contact('slide',t,'clear');
  for(const t of [45,60])contact('slide',t,'dead');
  for(const t of [61,129])contact('slide',t,'hit');
  for(const mode of ['run','spin','board','air'])contact(mode,72,'dead');
  for(const mode of ['stomp','slam']){
    contact(mode,72,'dead',0,h-.061);
    contact(mode,72,'clear',0,h+.001);
  }
  contact('slide',72,'dead',0,.65);
  contact('wall',72,'clear',0,0,1.05);
  contact('uber',72,'hit',0,1.22);
  for(const gap of [-.001,.001]){
    const r=(reach+gap)/Math.SQRT2,d=(w/2-.09+.4+gap)/Math.SQRT2;
    contact('slide',72,gap<0?'hit':'clear',r,0,-r);
    contact('run',72,gap<0?'dead':'clear',-d,0,d);
  }

  // A rapid board can clear the entire patch. Slower approaches meet
  // a visible, open base. Crossing the optional side lane never arms it.
  for(const speed of [1,3,9,12,23])for(const side of [0,2.4]){
    reset();
    const start=Math.min(16,3+1.5*speed);
    let contact=false;
    for(let i=0;i<(start+1.5)/speed/dt;i++){
      const z=start-i*dt*speed;
      at(flat,(z-side)/Math.SQRT2,(z+side)/Math.SQRT2);
      tick();
      if(side)assert.equal(flat.state,'buried','off-axis trigger');
      probe.setFromCenterAndSize(v.copy(level.playerPos).setY(.46),size);
      if(enemyBodyHits(flat,enemyHurtBox(probe,probe))){
        assert.equal(flat.state,'exposed');contact=true;
      }
    }
    assert.equal(contact,!side&&speed<=12,'crossing at '+speed);
  }

  function run(angle,press=-1,jump=false){
    reset();
    const x=Math.sin(angle),z=Math.cos(angle);
    p.pos.set(12*x,.1,12*z);p.prevPos.copy(p.pos);
    const input=makeInput({moveY:z,moveX:-x});
    for(let i=0;i<142&&flat.alive&&p.state!=='dead';i++){
      if(jump){
        input.jumpPressed=i===press-24;input.jumpHeld=i>=press-24&&i<press;input.jumpReleased=i===press;
      }else input.grabPressed=input.grabHeld=i===press;
      step(input);
    }
    if(p.state==='dead')return 'dead';
    if(!flat.alive)return 'hit';
    assert.ok(p.grounded);
    return p.pos.x*x+p.pos.z*z<-1?'clear':'short';
  }
  assert.equal(run(0,67),'short');
  for(let i=68;i<=101;i++)assert.equal(run(0,i),'hit','slide '+i);
  assert.equal(run(0,102),'dead');
  for(const a of [Math.PI/4,Math.PI/2,Math.PI]){
    assert.equal(run(a),'dead');
    assert.equal(run(a,84),'hit');
    assert.equal(run(a,87,true),'clear');
  }

  armed(high,74);
  level.activateBonusCheckpoint(v.set(0,7.1,-39),0,0,0);
  reset();assert.equal(high.asleep,true);
  tick(10);assert.equal(high.state,'buried');
  assert.ok(!high.asleep&&high.signal.visible&&!mesh(high).visible);
  at(high);tick(46);assert.ok(high.touchHurt&&!high.meleeKill);
  console.log('PASS ground ambush',{poses,tris,error,reach,slideTicks:34});
},{levelEntry:{id:'burrower-test',name:data.name,data},vitePlugins});
