// node tools/enemies/check-pulse.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Ground wave',spawn:[0,.1,18],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[12,1,54]},
  {t:'enemy',foe:'pulse',p:[0,0,0]},
  // A raised deck with an actual break 1.25 m ahead of its emitter.
  {t:'platform',p:[0,2.5,-50],s:[12,1,10.5]},
  {t:'platform',p:[0,2.5,-40],s:[12,1,8.5]},
  {t:'enemy',foe:'pulse',p:[0,3,-46],yaw:90,wake:12},
  {t:'gate',p:[0,3,-53]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({publicDir:false,server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({THREE:T,level,player:p,CONST,step,server})=>{
  const {PULSE}=await server.ssrLoadModule('/src/enemies/pulse.ts');
  const {enemyAttackHits}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const [e,upper]=level.enemies,dt=CONST.fixedStep,j=e.visual.joints,mesh=e.group.getObjectByName('Proxy');
  const bounds=new T.Box3(),point=new T.Vector3(),size=new T.Vector3(),origin=new T.Vector3();
  const shoes=[j.FrontShoe,j.LeftShoe,j.RearShoe,j.RightShoe];
  const near=(a,b,why='')=>assert.ok(Math.abs(a-b)<1e-5,why+' '+a+' vs '+b);
  const score=()=>p.points+p.comboPoints;
  function reset(hard=true){
    p.rawInput=makeInput();p.respawn(level,hard);p.invulnTimer=0;
    for(const actor of [e,upper]){
      assert.ok(actor.alive&&actor.state==='idle'&&actor.group.visible&&!actor.touchHurt);
      assert.ok(actor.group.position.equals(actor.homePosition)&&actor.mind.previousBox.isEmpty());
      assert.ok(!actor.mind.warning&&!actor.mind.radius&&!actor.mind.cooldown&&!actor.signal.visible);
      assert.ok(!actor.attackBox||actor.attackBox.isEmpty());
      assert.ok(actor.visual.joints.Crown.position.y>0);
    }
    assert.ok(upper.asleep);
  }
  function tick(n=1){
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  }
  function mark(actor,z,x=0,y=0){
    level.playerPos.copy(actor.homePosition).add(point.set(x,y,z));
  }
  function front(actor){
    const g=actor.signal.mesh.geometry;
    let max=0;
    for(let i=0;i<g.drawRange.count;i++)if(Math.abs(g.attributes.position.getX(i))<1.9)max=Math.max(max,g.attributes.position.getZ(i));
    return max;
  }
  function hit(actor,z,x=0,y=.06,w=.8){
    point.copy(actor.homePosition);point.x+=x;point.y+=y+.4;point.z+=z;
    bounds.setFromCenterAndSize(point,size.set(w,.8,w));
    return enemyAttackHits(actor,bounds,0,origin,level);
  }
  const triangles=mesh.geometry.index.count/3;
  assert.ok(triangles<=30000);near(dt,1/60);
  let error=0,stroke=0,previous=j.FrontShoe.position.y;
  reset();mark(e,2);
  for(let age=0;age<=180;age++){
    tick();
    const brace=age<48||age===180,wave=age>=48&&age<=75;
    assert.equal(e.state,brace?'brace':wave?'wave':age===179?'idle':'recover','tick '+age);
    near(e.mind.warning,age<48?age/48:0);
    assert.ok(!e.touchHurt&&e.group.position.equals(e.homePosition)&&e.group.scale.equals(size.setScalar(1)));
    for(const flag of [e.spinKill,e.stompKill,e.slamKill,e.meleeKill])assert.equal(flag,!wave);
    e.group.updateMatrixWorld(true);bounds.setFromObject(mesh,true);
    error=Math.max(error,Math.abs(bounds.min.y-e.baseY),Math.abs(bounds.max.y-e.box.max.y));
    near(e.mind.targetBox.max.y,e.box.max.y+.065,'moving counter');
    assert.equal(j.Crown.position.y<0,wave);
    assert.ok(e.visual.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)&&b.scale.y>0));
    stroke=Math.max(stroke,j.FrontShoe.position.y);
    assert.ok(Math.abs(previous-j.FrontShoe.position.y)<.06);
    previous=j.FrontShoe.position.y;
    for(const shoe of shoes){
      if(wave)near(shoe.getWorldPosition(point).y,e.baseY,'planted striker');
      if(brace)assert.ok(shoe.position.y>0);
    }
    assert.equal(e.signal.visible,brace||wave);
    if(brace||wave){
      const {geometry}=e.signal.mesh,{position:v}=geometry.attributes;
      let min=Infinity,max=0,high=0;
      for(let i=0;i<geometry.drawRange.count;i++){
        const r=Math.hypot(v.getX(i),v.getZ(i));
        min=Math.min(min,r);max=Math.max(max,r);high=Math.max(high,v.getY(i));
      }
      near(max,wave?e.mind.radius:PULSE.radius,'outer warning');
      if(wave){near(min,0,'filled all the way to the centre');near(high,PULSE.height);}
    }
    if(wave){
      const r=e.mind.radius;
      near(r,.94+(age-48)*3.6/27,'crest');
      assert.ok(hit(e,0)&&hit(e,r-.1)&&!hit(e,r-.1,0,.321));
      near(origin.y,PULSE.height*.5);
      for(const fraction of [0,.1,.25,.5,.75,1]){
        assert.ok(hit(e,r*fraction)&&hit(e,-r*fraction),'entire radius is live');
        assert.ok(!hit(e,r*fraction,0,PULSE.height+.001),'jump clears the whole surface');
      }
      assert.ok(!hit(e,r+.401)&&hit(e,r+.399));
      for(const side of [-1,1]){
        const clear=(r+.401)*Math.SQRT1_2,clip=(r+.399)*Math.SQRT1_2;
        assert.ok(!hit(e,clear,side*clear)&&hit(e,clip,side*clip),'diagonal graze');
      }
    }else assert.ok(!e.mind.radius&&(!e.attackBox||e.attackBox.isEmpty()));
    if([0,47,48,65,75,76].includes(age)){
      const box=e.box.clone(),r=e.mind.radius,foot=j.FrontShoe.position.y;
      level.updateEnemies(0);
      assert.ok(e.box.equals(box));near(e.mind.radius,r);near(j.FrontShoe.position.y,foot);
    }
  }
  assert.ok(error<1e-5&&stroke>.4,'skinned contact error '+error+' lift '+stroke);

  // Acquisition needs sight. The committed front checks low, current cover
  // on contact, including newly inserted and subsequently removed solids.
  const wall=new T.Box3(new T.Vector3(-2,0,1.05),new T.Vector3(2,2,1.15));
  reset();mark(e,3);level.walls.push(wall);tick(60);
  assert.equal(e.state,'idle');level.walls.pop();tick(6);assert.equal(e.state,'brace');
  mark(e,-9);tick(63);assert.equal(e.state,'wave');assert.ok(hit(e,3));
  wall.max.y=.22;
  level.walls.push(wall);assert.ok(!hit(e,3)&&hit(e,-3));
  level.updateEnemies(0);assert.ok(front(e)<1.3,'no wave drawn through cover');
  level.walls.pop();
  const crate={alive:true,pending:false,box:wall};
  level.crates.push(crate);assert.ok(!hit(e,3));
  level.updateEnemies(0);assert.ok(front(e)<1.3,'crate clips the wave');
  crate.pending=true;assert.ok(hit(e,3));
  level.updateEnemies(0);assert.ok(front(e)>2.9,'removed crate no longer clips the wave');
  level.crates.pop();
  level.enemyTargetLive=false;assert.ok(!hit(e,3));
  reset();level.enemyTargetLive=false;mark(e,2);tick(60);assert.equal(e.state,'idle');
  level.enemyTargetLive=true;mark(e,2,0,3);tick(60);assert.equal(e.state,'idle');
  reset();mark(upper,-2);tick(58);
  assert.ok(!hit(upper,1.5)&&hit(upper,-1.5),'no strike over open air');
  tick(9);assert.ok(!hit(upper,2.7)&&hit(upper,-2.7),'no strike across a break');

  assert.ok(front(upper)<1.55,'no wave drawn beyond a break');

  // The cue accounts for approach speed, with the same result from both
  // directions on each axis. A top-speed board outruns the release.
  for(const speed of [9,12,23])for(const x of [true,false])for(const sign of [1,-1]){
    reset();
    let hitAt=0;
    for(let d=19;d>=-6;d-=speed*dt){
      const z=x?0:sign*d,side=x?sign*d:0;
      mark(e,z,side);tick();
      if(hit(e,z,side)){hitAt=d;break;}
    }
    assert.ok(speed===23?hitAt===0:hitAt>2&&hitAt<4.1,'approach '+[speed,x,sign,hitAt]);
  }
  for(const age of [22,48,75,109]){
    reset();mark(e,2);tick(age+1);
    level.activateBonusCheckpoint(point.set(0,.1,14),0,0,0);reset(false);
  }
  // A spin or slide cannot erase a passing crest. A counter on the core
  // before the last warning or on the first recovery frame pays only once.
  for(const action of ['spin','slide','stomp','slam'])for(const age of [47,48,75,76]){
    reset();mark(e,2);tick(age+1);
    const before=score(),open=age===47||age===76;
    p.pos.copy(e.group.position);p.prevPos.copy(p.pos);
    if(action==='spin')p.spinTimer=.2;
    if(action==='slide')p.slideTimer=.2;
    if(action==='stomp'||action==='slam'){
      p.state='air';p.grounded=false;p.vVel=-12;p.airJumpUsed=true;p.slamActive=action==='slam';
      p.prevPos.y=e.box.max.y+.15;p.pos.y=e.box.max.y-.15;
    }
    p.collide(level);
    assert.equal(!e.alive,open,action+' at '+age);
    const grounded=action==='spin'||action==='slide';
    assert.equal(p.state==='dead',grounded&&!open,action+' at centre on tick '+age);
    if(open){
      if(action==='stomp')assert.ok(p.vVel>0&&!p.airJumpUsed);
      p.collide(level);
      assert.ok(!e.signal.visible&&(!e.attackBox||e.attackBox.isEmpty()));
    }else if(action==='spin'||action==='slide'){
      p.pos.z=e.mind.radius-.1;p.prevPos.copy(p.pos);p.collide(level);
      assert.ok(e.alive&&p.state==='dead',action+' versus active front');
    }
    assert.equal(score()-before,open?CONST.ptsEnemy:0);
  }

  // Hold forward using the actual player controller. Start both at cruise
  // approach distance and at the shorter 12 m practice reset.
  for(const [z,mode,jump=-9] of [[18,'run'],[18,'left'],[18,'right'],[18,'early',38],
    [18,'clear',45],[18,'bonk',60],[18,'late',68],[12,'run'],[12,'clear',46],[4,'spin'],[4,'slide']]){
    p.respawn(level,true,false,{position:point.set(0,.1,z),heading:size.set(0,0,-1)});
    p.invulnTimer=0;
    const input=makeInput({moveY:1}),side=mode==='left'?-1:mode==='right'?1:0,before=score();
    let age=-1,attack=false,notice=0;
    for(let i=0;i<225;i++){
      input.moveX=age>=12&&Math.abs(p.pos.x)<4.97?side:0;
      input.jumpPressed=age===jump;input.jumpHeld=age>=jump&&age<jump+2;input.jumpReleased=age===jump+2;
      input.spinPressed=mode==='spin'&&p.pos.z<1.86&&!attack;
      input.grabHeld=mode==='slide'&&p.pos.z<1.86;
      input.grabPressed=input.grabHeld&&!attack;
      attack||=input.grabPressed||input.spinPressed;
      step(input);
      if(e.state==='brace'||age>=0)age++;
      if(age===0)notice=p.pos.z;
      if(p.state==='dead'||!e.alive||p.pos.z<-6)break;
    }
    const lose=['run','early','late'].includes(mode),win=['bonk','spin','slide'].includes(mode);
    assert.equal(p.state==='dead',lose,mode+' from '+z);
    assert.equal(!e.alive,win,mode+' from '+z);
    assert.equal(score()-before,(win?CONST.ptsEnemy:0)+(mode==='slide'?CONST.ptsSlide:0),mode+' reward');
    if(side)assert.ok(side*p.pos.x>4.94);
    if(!lose&&!win)assert.ok(p.pos.z<-6);
    if(mode==='bonk')assert.ok(p.vVel>0&&!p.airJumpUsed);
    if(mode==='run'&&z===18)assert.ok(notice>13&&age>=64&&age<=67);
  }
  console.log('PASS Ground wave, 48 tell / 28 filled disk / 104 open, both axes, 9/12/23 m/s, cover, ledge, jump, sidestep, counters, checkpoint,',
    triangles,'triangles, lift',stroke,'max contact error',error);
},{levelEntry:{id:'pulse-test',name:data.name,data},vitePlugins});
