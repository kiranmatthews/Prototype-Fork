// node tools/enemies/check-clamps.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Closing gate',spawn:[0,.1,18],killY:-12,components:[
  {t:'platform',p:[0,-.5,0],s:[24,1,54]},
  {t:'platform',p:[0,2.5,-50],s:[42,1,14]},
  {t:'enemy',foe:'clamps',p:[0,0,0],wake:18},
  {t:'enemy',foe:'clamps',p:[-2,3,-50],yaw:90,wake:18},
  {t:'gate',p:[0,0,-18]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false},optimizeDeps:{noDiscovery:true}})}];
await withSkateRuntime(async ({level,player:p,CONST,TUNING,step,THREE:T,server})=>{
  const [post,across]=level.enemies,dt=CONST.fixedStep;
  const {enemyAttackHits,enemyHurtBox}=await server.ssrLoadModule('/src/enemies/combat.ts');
  const at=new T.Vector3(),v=new T.Vector3(),probe=new T.Box3(),feet=new T.Vector3(1,.92,1);
  let error=0,poses=0;
  const near=(a,b,msg='')=>assert.ok(Math.abs(a-b)<1e-5,msg+' '+a+' vs '+b);
  const point=(e,x,z,y=0)=>at.set(x,y,z).applyQuaternion(e.group.quaternion).add(e.homePosition);
  const tick=(n=1)=>{
    for(let i=0;i<n;i++){level.time+=dt;level.updateEnemies(dt);}
  };
  function start(e,n=0){
    p.respawn(level,true);
    p.invulnTimer=0;
    assert.ok(e.alive&&e.asleep&&!e.flungVel);
    assert.ok(e.mind.otherHand.isEmpty()&&(!e.attackBox||e.attackBox.isEmpty()));
    level.playerPos.copy(point(e,0,17));
    level.updateEnemies(0);
    assert.ok(!e.asleep);
    tick(n);
  }
  function hit(e,x,z,y=0){
    probe.setFromCenterAndSize(point(e,x,z,y+.46),feet);
    return enemyAttackHits(e,enemyHurtBox(probe,probe));
  }
  function contact(e,x,z){
    p.pos.copy(point(e,x,z));
    p.prevPos.copy(p.pos);
    p.collide(level);
  }
  function checkPose(e){
    const mesh=e.group.getObjectByName('Proxy'),skin=mesh.geometry.attributes.skinIndex;
    const right=new T.Box3(),left=new T.Box3(),body=new T.Box3();
    const parts=mesh.skeleton.bones.map(b=>/Hand|Mark/.test(b.name)?b.name.startsWith('Left')?left:right:body);
    e.group.updateMatrixWorld(true);
    for(let i=0;i<skin.count;i++){
      mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
      parts[skin.getX(i)].expandByPoint(v);
    }
    error=Math.max(error,Math.abs(body.min.y-e.baseY),Math.abs(body.max.y-e.box.max.y));
    for(const [visible,damage] of [[right,e.attackBox],[left,e.mind.otherHand]]){
      error=Math.max(error,visible.min.distanceTo(damage.min),visible.max.distanceTo(damage.max));
      near(damage.getSize(v).distanceTo(at.setScalar(.8)),0,'jaw stretched');
    }
    assert.ok(error<1e-5,'skin/contact mismatch '+error+' on pose '+poses);
    assert.ok(e.touchHurt&&e.spinKill&&e.stompKill&&e.meleeKill&&e.slamKill);
    assert.ok(e.group.position.equals(e.homePosition)&&e.mind.radius===0);
    poses++;
  }
  assert.equal(dt,1/60);
  near(post.baseY,0);near(across.baseY,3);
  const triangles=post.group.getObjectByName('Proxy').geometry.index.count/3;
  assert.ok(triangles<=30000);
  for(const e of [post,across]){
    start(e);
    near(e.group.rotation.y,e===post?0:Math.PI/2);
    const j=e.visual.joints;
    for(let i=0;i<=192;i++){
      if(i)tick();
      assert.equal(e.state,i<75||i===192?'open':i<108?'brace':i<135?'close':i<171?'closed':'reopen','tick '+i);
      checkPose(e);
      if(i<=108||i===192||i>=135&&i<=171){
        const span=i>=135&&i<=171?.65:1.85;
        near(e.attackBox.getCenter(v).distanceTo(point(e,-span,2.6,.45)),0);
        near(e.mind.otherHand.getCenter(v).distanceTo(point(e,span,2.6,.45)),0);
        assert.equal(hit(e,0,2.6),span===.65);
      }
      for(const side of [-1,1]){
        assert.ok(!hit(e,side*2.66,2.6)&&!hit(e,side*.77,1.46),'outer or drive hit');
        if(i===0){
          // A short diagonal graze touches a corner for just one sample.
          assert.deepEqual([[1,3.27],[1.08,3.36],[1.17,3.45]].map(([x,z])=>hit(e,side*x,z)),[false,true,false]);
          assert.ok(!hit(e,side*1.04,2.6)&&hit(e,side*1.06,2.6));
        }
      }
      if(i===107)assert.ok(e.mind.warning>.99&&j.LeftShoulder.position.x<.25&&j.RightShoulder.position.x>-.25);
      if(i===120){
        const a=e.attackBox.clone(),b=e.mind.otherHand.clone();
        level.updateEnemies(0);
        assert.ok(a.equals(e.attackBox)&&b.equals(e.mind.otherHand),'zero-time drift');
      }
      if(i===140)assert.ok(j.Shaft.scale.y<.9);
      if(i===146)assert.ok(j.Shaft.scale.y>1.05);
      if(i===162)near(j.Shaft.scale.y,1,'piston did not settle');
    }
    for(const mode of ['spin','slide','crawl']){
      start(e,135);
      p.state='ride';p.grounded=true;
      if(mode==='spin')p.spinTimer=.2;
      if(mode==='slide')p.slideTimer=.2;
      if(mode==='crawl')p.crawling=true;
      contact(e,mode==='spin'?-.65:0,2.6);
      assert.ok(e.alive&&p.state==='dead',mode+' bypassed a closed jaw');
    }
    start(e,135);
    const score=p.points;
    p.spinTimer=.2;
    contact(e,-1.56,0);
    assert.ok(!e.alive&&e.flungVel&&e.mind.otherHand.isEmpty()&&e.attackBox.isEmpty());
    assert.ok(j.LeftShoulder.scale.x<.01&&j.RightShoulder.scale.x<.01);
    contact(e,.65,2.6);
    assert.ok(p.state!=='dead'&&!level.killEnemy(e));
    assert.equal(p.points,score+CONST.ptsEnemy);
  }

  // Side stop, then a divider cutting just the left linkage. Removing
  // the divider underfoot cannot suddenly restore a weapon.
  start(post);
  const wall=new T.Box3(new T.Vector3(1.62,0,2.3),new T.Vector3(2,1,3));
  level.walls.push(wall);tick();
  near(post.mind.otherHand.max.x,1.62,'side wall');checkPose(post);
  wall.min.set(.3,0,.95);wall.max.set(2.5,1,1.2);tick();
  assert.ok(post.mind.otherHand.isEmpty()&&hit(post,-1.85,2.6));
  level.playerPos.set(1.85,0,2.6);
  level.walls.pop();tick();
  assert.ok(post.mind.otherHand.isEmpty());
  level.playerPos.set(0,0,10);tick();checkPose(post);
  post.headStart=2.25;
  start(post);assert.equal(post.state,'closed');
  const pose=post.attackBox.clone();tick(48);
  start(post);assert.ok(pose.equals(post.attackBox));
  post.headStart=0;

  // Full controller run from the lab's wake distance. Vary only arrival
  // time, crossing input, and the tap point for a descending counter.
  for(const [mode,lead,pressAt] of [['run',28,0],['spin',90,1.9],['jump',28,5],['jump',28,5.5]]){
    start(post,lead);
    const input=makeInput();
    let press=Infinity,crossed=false;
    for(let i=0;i<180;i++){
      if(p.pos.z<pressAt&&press===Infinity)press=i;
      input.moveY=i>8?1:0;
      input.spinPressed=mode==='spin'&&i===press;
      input.spinHeld=mode==='spin'&&i>=press;
      input.jumpPressed=mode==='jump'&&i===press;
      input.jumpHeld=mode==='jump'&&i>=press&&i<press+2;
      input.jumpReleased=mode==='jump'&&i===press+2;
      step(input);
      if(p.state==='dead'||!post.alive)break;
      if(Math.abs(p.pos.z-2.6)<.1){
        crossed=true;
        assert.equal(post.state,mode==='jump'?'closed':'open');
        if(mode==='jump')assert.ok(p.pos.y>post.attackBox.max.y);
      }
    }
    assert.equal(crossed,mode!=='run',mode);
    assert.equal(p.state==='dead',mode==='run');
    assert.equal(post.state,mode==='jump'?'stomped':mode==='spin'?'removed':'closed');
    if(mode==='jump')near(p.vVel,TUNING.crateBounce);
  }
  // As with the other exposed posts, ordinary slam shock at the controller
  // works from just outside the near edge. The jaws have no separate reward.
  for(const offset of [.4,.66]){
    start(post,135);
    p.state='air';p.grounded=false;
    p.pos.set(0,2,TUNING.slamRadius+offset);p.prevPos.copy(p.pos);
    const input=makeInput({grabPressed:true,grabHeld:true});
    for(let i=0;i<90&&!p.grounded;i++)step(input);
    assert.ok(p.grounded&&p.state!=='dead');
    assert.equal(post.alive,offset>.6);
  }
  console.log('PASS closing gate, '+poses+' poses, '+error.toExponential(2)+' m max error, '+triangles+
    ' triangles, both axes, corners, cover, rewind, open run, closed jump, flank, crouch, shock');
},{levelEntry:{id:'clamps-test',name:data.name,data},vitePlugins});
