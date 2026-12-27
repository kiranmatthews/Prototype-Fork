// node tools/enemies/check-cable.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'High tripwire',spawn:[0,.1,16],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[22,1,54]},
  {t:'platform',p:[0,2.5,-50],s:[42,1,14]},
  {t:'enemy',foe:'cable',p:[-2.8,0,0],wake:16},
  {t:'enemy',foe:'cable',p:[0,2.8,-52.8],yaw:90,wake:16},
  {t:'gate',p:[0,3,-54]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async ({level,player:p,CONST,step,THREE:T,server})=>{
  const dt=CONST.fixedStep,[post,side]=level.enemies, {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const point=new T.Vector3(), size=new T.Vector3(), bounds=new T.Box3();
  const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<1e-5,why+' '+a+' vs '+b);
  const reset=()=>{
    p.respawn(level,true);
    p.invulnTimer=0;
    level.playerPos.set(0,0,16);
    for(const e of [post,side]){
      assert.ok(e.alive&&e.asleep&&!e.flungVel&&e.state==='idle'&&!e.mind.locked);
      assert.ok(!e.attackBox||e.attackBox.isEmpty());
      near(e.visual.joints.Terminal.position.z,0,'stowed');
    }
  };
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  };
  const place=(e,d)=>{
    level.playerPos.copy(e.homePosition);
    level.playerPos[e.axis]+=2.8;
    level.playerPos[e.axis==='x'?'z':'x']+=d;
  };
  const contact=(e,x,z,y=0)=>{
    p.pos.copy(e.homePosition);
    p.pos[e.axis]+=x;
    p.pos[e.axis==='x'?'z':'x']+=z;
    p.pos.y+=y;
    p.prevPos.copy(p.pos);
    p.collide(level);
  };
  const checkShape=e=>{
    const mesh=e.group.getObjectByName('Proxy'), j=e.visual.joints;
    e.group.updateMatrixWorld(true);
    bounds.setFromObject(mesh,true);
    near(bounds.min.y,e.baseY,'fixed heel');
    near(bounds.max.y,e.box.max.y,'landing pad');
    assert.ok(e.group.position.equals(e.homePosition)&&e.group.scale.equals(size.setScalar(1)));
    assert.ok(e.spinKill&&e.stompKill&&e.meleeKill&&e.slamKill&&!e.touchHurt);
    assert.equal(e.mind.radius,0);
    assert.ok(e.visual.getMuzzlePosition(point));
    near(point.distanceTo(e.mind.origin),0,'outlet');
    if(e.state==='live'){
      near(j.Terminal.getWorldPosition(point).distanceTo(e.mind.target),0,'terminal');
      near(e.attackBox.min[e.axis],e.mind.origin[e.axis],'start');
      near(e.attackBox.max[e.axis],e.mind.target[e.axis],'end');
      near(bounds.max[e.axis],e.attackBox.max[e.axis],'last visible link');
      near(e.attackBox.min.y,e.baseY+1.2);
      near(e.attackBox.max.y,e.baseY+1.4);
      for(let i=0;i<16;i++){
        const b=j['Wire'+i];
        near(b.getWorldPosition(point).y,e.baseY+1.3);
        near(b.scale.lengthSq(),3);
      }
    }else assert.ok(!e.attackBox||e.attackBox.isEmpty());
  };
  assert.equal(dt,1/60);
  near(post.baseY,0);near(side.baseY,3);
  const triangles=post.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<30000);
  for(const e of [post,side]){
    reset();place(e,16);tick(90);assert.ok(e.asleep);
    place(e,15);tick();assert.ok(!e.asleep&&e.state==='idle');
    place(e,0);
    const j=e.visual.joints;
    for(let i=0;i<=216;i++){
      tick();
      assert.equal(e.state,i<54||i===216?'charge':i<135?'live':'recover','tick '+i);
      checkShape(e);
      if(i===10)assert.ok(j.Terminal.position.z>0&&j.Terminal.position.z<4);
      if(i===26)assert.ok(j.Guide7.position.y<-.35&&j.Drum.rotation.x>10);
      if(i===53){
        assert.ok(j.Guide7.position.y>-.05&&e.mind.warning>.95);
        const warn=e.mind.warning;
        level.updateEnemies(0);
        near(e.mind.warning,warn,'zero elapsed warning');
        contact(e,2.8,0);assert.notEqual(p.state,'dead');
      }
      if(i===54){
        const box=e.attackBox.clone(), t=j.Wire2.rotation.z;
        level.updateEnemies(0);
        assert.ok(e.attackBox.equals(box));
        near(j.Wire2.rotation.z,t);
        for(const [x,z,hit] of [[.51,0,false],[.53,0,true],[5.59,0,true],[5.61,0,false],[3,.11,false]]){
          const v=e.homePosition.clone();
          v[e.axis]+=x;v[e.axis==='x'?'z':'x']+=z;
          const probe=new T.Box3().setFromCenterAndSize(v,size.set(.001,1.6,.001));
          assert.ok(!enemyAttackHits(e,probe));
          assert.equal(enemyAttackHits(e,probe,2.25),hit,'raised contact at '+[x,z]);
        }
      }
      if(i===143)assert.ok(j.Terminal.position.z>1&&j.Terminal.position.z<4);
      if(i===160)near(j.Terminal.position.z,0);
    }

    for(const pace of [9,12,23])for(const direction of [1,-1]){
      reset();
      for(let i=0;i<=Math.ceil(16/(pace*dt));i++){
        place(e,direction*(16-pace*i*dt));tick();
      }
      assert.equal(e.state,pace===23?'charge':'live','crossing '+[pace,direction]);
    }
    reset();place(e,1);tick(55);
    contact(e,2.8,.51);assert.notEqual(p.state,'dead');
    contact(e,2.8,.49);assert.equal(p.state,'dead');
    reset();place(e,1);tick(55);
    p.spinTimer=.2;contact(e,2.8,0);
    assert.ok(p.state==='dead'&&e.alive,'a distant spin cannot interrupt the wire');
    reset();place(e,1);tick(55);
    const before=p.points;
    p.spinTimer=.2;contact(e,1,0);
    assert.ok(!e.alive&&e.flungVel&&e.attackBox.isEmpty()&&p.state!=='dead');
    near(j.Terminal.position.z,0,'flung post');
    contact(e,2.8,0);assert.equal(p.points,before+CONST.ptsEnemy);
  }
  reset();place(post,1);
  const wall=new T.Box3(new T.Vector3(.6,0,-.12),new T.Vector3(.7,2,.12));
  level.walls.push(wall);tick(32);level.walls.pop();tick(23);
  near(post.attackBox.max.x,.6,'removed cover during warning');
  // Start a solid crate two centimetres above the wire. The game's stack
  // solver moves it through the line after this tick's enemy update.
  const crate={alive:true,box:new T.Box3(),mesh:new T.Group(),fallVel:6};
  crate.mesh.userData.groundBaseY=0;
  crate.mesh.position.set(-.1,1.9,0);
  crate.box.setFromCenterAndSize(crate.mesh.position,size.setScalar(.96));
  level.crates.push(crate);
  level.update(dt);
  assert.ok(crate.box.min.y<1.4);
  near(post.attackBox.max.x,-.58,'moving crate');checkShape(post);
  crate.alive=false;tick();near(post.attackBox.max.x,-.58,'broken crate');
  level.crates.pop();
  place(post,18);tick(214);assert.equal(post.state,'idle');
  place(post,-4);tick(54);assert.equal(post.state,'charge');
  tick();near(post.attackBox.max.x,2.8,'changed sides, new cycle');
  const deck=new T.Mesh(new T.BoxGeometry(.24,2,2),new T.MeshBasicMaterial());
  deck.position.set(.12,1,0);deck.updateMatrixWorld();
  level.groundMeshes.push(deck);tick();near(post.attackBox.max.x,0,'raised deck');
  level.groundMeshes.pop();deck.geometry.dispose();deck.material.dispose();
  wall.translate(point.set(-3,0,0));level.walls.push(wall);tick();
  assert.ok(post.attackBox.isEmpty());near(post.visual.joints.Terminal.position.z,0,'outlet covered');
  level.walls.pop();tick();assert.ok(post.attackBox.isEmpty());
  level.enemyTargetLive=false;tick();assert.ok(post.state==='idle'&&!post.mind.locked);

  // Use the complete controller and real motion, starting 16 m before the line.
  for(const mode of ['run','slide','jump','crawl']){
    reset();
    const crawl=mode==='crawl';
    if(crawl)p.respawn(level,true,false,{position:point.set(0,.1,1.5),heading:size.set(0,0,-1)});
    const input=makeInput();
    let crossed=false,press=Infinity;
    for(let i=0;i<180;i++){
      if(p.pos.z<3.2&&press===Infinity)press=i;
      input.moveY=i>8?1:0;
      input.jumpPressed=mode==='jump'&&i===press;
      input.jumpHeld=mode==='jump'&&i>=press&&i<press+2;
      input.jumpReleased=mode==='jump'&&i===press+2;
      input.grabPressed=mode==='slide'&&i===press;
      input.grabHeld=crawl||mode==='slide'&&i>=press;
      step(input);
      if(p.state==='dead')break;
      if(Math.abs(p.pos.z)<.22){
        assert.equal(post.state,'live',mode);
        assert.ok(p.sliding||p.crawling||p.pos.y>post.attackBox.max.y);
        crossed=true;
      }
      if(p.pos.z<-.65)break;
    }
    assert.equal(p.state==='dead',mode==='run',mode);
    assert.equal(crossed,mode!=='run',mode);
  }
  console.log('PASS high tripwire, 54 warning / 81 live / 81 open ticks, both axes and approaches, cover, spin, reset, jump, slide, crawl, '+triangles+' triangles');
},{levelEntry:{id:'cable-test',name:data.name,data},vitePlugins});
