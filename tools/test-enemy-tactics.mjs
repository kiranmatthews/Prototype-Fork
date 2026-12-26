// Exercise sight, attack volumes, tells and counters at the real fixed step.
// Load full rigs, with only texture upload omitted in this headless process.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const original = GLTFLoader.prototype.loadAsync;
const kinds=['snapper','ironback','burrower','hunter','mortar','diver','sweeper','pouncer','spinner','sentry','charger','moa','hopper','floater'];
const parts = kinds.map((foe,i)=>({t:'enemy',foe,p:[0,0,-40*i]}));
const data = {v:1,name:'Reactions',spawn:[0,.1,13],killY:-20,components:[
  {t:'platform',p:[0,-.5,-255],s:[18,1,560]}, ...parts,
  ...[9,5,2].map(z=>({t:'enemy',foe:'grunt',p:[6,0,z],range:0,speed:0})),
  {t:'enemy',foe:'grunt',p:[-6,0,9],range:0,speed:0},
  {t:'enemy',foe:'ironback',p:[-6,0,5],range:0,speed:0},
  {t:'enemy',foe:'grunt',p:[-6,0,2],range:0,speed:0},
  {t:'enemy',foe:'grunt',tex:'tribal-weave',p:[0,0,-545],range:0,speed:0},
  {t:'gate',p:[0,0,-530]},
]};
GLTFLoader.prototype.loadAsync=async function(url,...args){
  const name=String(url).match(/\/enemies\/([a-z-]+\.glb)$/)?.[1];
  if(!name)return original.call(this,url,...args);
  globalThis.navigator.userAgent ??= 'Node';
  const bytes=await readFile(new URL('../public/enemies/'+name,import.meta.url));
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .register(()=>({name:'NoTextureUpload',loadTexture:()=>Promise.resolve(null)}))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
};
try {
  await withSkateRuntime(async ({THREE:T,server,level,player:p,CONST})=>{
    const {enemyAttackHits, crossesEnemyTop}=await server.ssrLoadModule('/src/enemies/combat.ts');
    const {BEATS,deflectSpin}=await server.ssrLoadModule('/src/enemies/tactics.ts');
    const {normalizeCustomLevelData}=await server.ssrLoadModule('/src/level.ts');
    const {ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
    const {ENEMY_LAB_LEVEL:lab}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
    assert.ok(normalizeCustomLevelData(lab),'lab must survive the actual level importer');
    assert.deepEqual(new Set(lab.components.filter(c=>c.t==='enemy').map(c=>c.foe)),new Set(ENEMY_KINDS));
    assert.equal(lab.components.filter(c=>c.t==='gate').length,1);
    assert.equal(lab.components.some(c=>c.t==='crystal'),false);
    const list=level.enemies, actor=kind=>list.find(e=>e.kind===kind);
    await Promise.all(list.map(e=>e.visual.ready));
    for(const e of list)assert.equal(e.visual.diagnostics.status,'ready',e.kind+' rig '+e.visual.diagnostics.error);
    const authored=()=>level.captureData().components.filter(c=>c.t==='enemy');
    const placements=authored();
    assert.equal(placements.at(-1).tex,'tribal-weave','guardian identity survives capture');
    const dt=CONST.fixedStep;
    const at=(e,x,z,y=0)=>level.playerPos.copy(e.homePosition).add(new T.Vector3(x,y,z));
    const tick=(n=1)=>{
      for(let i=0;i<n;i++){
        level.time+=dt;level.updateEnemies(dt);level.updateProjectiles(dt);
      }
    };
    const until=(e,state,max=300)=>{
      let n=0;while(e.state!==state && n++<max)tick();
      assert.equal(e.state,state,`${e.kind} missed ${state} after ${max} ticks`);
      return n;
    };
    const reset=()=>{
      level.reset(true);level.playerPos.set(100,10,100);level.updateEnemies(0);
      p.state='ride';p.grounded=true;p.vVel=p.invulnTimer=p.uberTimer=p.spinTimer=p.slideTimer=0;
      p.crawling=false;p.rawInput=makeInput();p.debrisSpinToken={};
    };
    const box=(x,y,z,w=.15,h=.15)=>new T.Box3().setFromCenterAndSize(new T.Vector3(x,y,z),new T.Vector3(w,h,w));
    const close=(a,b,label,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${label}: ${a} vs ${b}`);
    const cover=(e,z=1.5,height=3)=>{
      level.walls.push(box(e.homePosition.x,height/2,e.homePosition.z+z,.2,height)
        .expandByVector(new T.Vector3(5,0,0)));
    };
    const atFeet=(e,x,z,height=0)=>{
      p.pos.copy(e.group.position).setY(e.baseY+height);p.pos.x+=x;p.pos.z+=z;
      p.prevPos.copy(p.pos);level.playerPos.copy(p.pos);
      p.playerBox.setFromCenterAndSize(p.pos.clone().add(new T.Vector3(0,.46,0)),new T.Vector3(1,.92,1));
    };
    const exposed=e=>e.touchHurt||e.spinKill||e.stompKill||e.meleeKill;
    const centre=new T.Vector3(),tip=new T.Vector3();
    reset();
    const crab=actor('snapper');
    at(crab,0,3);tick();
    assert.equal(crab.state,'raise');assert.ok(!crab.spinKill&&crab.stompKill&&crab.spinRecoil);
    const token={};
    assert.ok(deflectSpin(crab,token));assert.ok(!deflectSpin(crab,token),'one clang per swing');
    tick(5);assert.ok(crab.mind.recoil>0,'shield absorbs the first impact');
    tick(19);assert.equal(crab.mind.recoil,0);
    const locked=crab.mind.target.clone();
    at(crab,3,-1);tick(8);
    assert.ok(crab.spinKill,'exposed back');assert.ok(locked.equals(crab.mind.target));
    until(crab,'snap');tick(3);
    assert.ok(!crab.attackBox||crab.attackBox.isEmpty(),'no claw hit during opening');
    tick(5);
    for(const [side,volume] of [['Left',crab.attackBox],['Right',crab.mind.otherClaw]]){
      assert.ok(crab.visual.getAttackPosition(tip,side));
      close(volume.getCenter(centre).distanceTo(tip),0,side+' pincer');
      assert.ok(tip.z>1.3,'claws reach beyond the shell');
      assert.ok(enemyAttackHits(crab,box(tip.x,tip.y,tip.z)));
    }
    until(crab,'recover');
    assert.ok(crab.attackBox.isEmpty()&&crab.mind.otherClaw.isEmpty()&&!crab.touchHurt&&crab.spinKill);
    atFeet(crab,0,.3);p.spinTimer=.25;p.spinBox.copy(crab.box);p.debrisSpinToken=token;p.collide(level);
    assert.ok(crab.alive,'the same cancelled spin cannot pass through the guard');
    p.debrisSpinToken={};p.collide(level);assert.ok(!crab.alive,'a fresh spin wins');

    reset();
    const shell=actor('ironback');
    const from=shell.group.position.clone();
    assert.ok(deflectSpin(shell,{}));tick(24);
    assert.ok(shell.group.position.equals(from)&&!shell.touchHurt&&shell.stompKill,'stable tucked landing');
    assert.ok(crossesEnemyTop(shell,from.clone().setY(3),from.clone().setY(-.4),0),'swept fast descent');
    assert.ok(!crossesEnemyTop(shell,from.clone(),from.clone().setY(2),0),'rising feet');
    assert.ok(!crossesEnemyTop(shell,from.clone().set(2,2,from.z),from.clone().set(2,.5,from.z),0),'passing the side');
    until(shell,'patrol');
    assert.ok(shell.touchHurt&&shell.spinRecoil&&!shell.spinKill);

    reset();
    const sand=actor('burrower');
    assert.ok(sand.box.isEmpty()&&!exposed(sand));
    at(sand,0,4);tick();
    assert.equal(sand.state,'tremor');tick(23);
    assert.ok(!exposed(sand)&&sand.mind.warning>.3,'no contact during the tell');
    until(sand,'erupt');tick(5);assert.equal(exposed(sand),false);
    tick(6);assert.ok(sand.touchHurt&&!sand.meleeKill&&!sand.spinKill&&!sand.stompKill);
    until(sand,'exposed');assert.ok(sand.meleeKill&&!sand.spinKill&&!sand.stompKill);
    until(sand,'buried');tick(30);assert.equal(sand.state,'buried','cannot instantly re-trigger');

    reset();
    const hunter=actor('hunter');
    cover(hunter);at(hunter,0,6);tick(40);
    assert.equal(hunter.state,'watch','no sight through cover');
    level.walls.pop();until(hunter,'chase');tick(22);
    assert.ok(hunter.group.position.z>hunter.homePosition.z+.55,'accelerated toward the player');
    const lastSeen=hunter.mind.target.clone();
    cover(hunter,3);at(hunter,3,6);tick(20);
    assert.ok(hunter.mind.target.equals(lastSeen),'investigate last sighting');
    until(hunter,'return');level.walls.pop();at(hunter,0,22);until(hunter,'watch');
    assert.ok(hunter.group.position.distanceTo(hunter.homePosition)<.18,'returned home');
    at(hunter,0,1.8);until(hunter,'gather');at(hunter,4,-2);
    until(hunter,'swipe');tick(8);
    assert.ok(hunter.visual.getAttackPosition(tip));
    close(hunter.attackBox.getCenter(centre).distanceTo(tip),0,'swipe follows the hand');
    assert.ok(tip.z>hunter.group.position.z+.4,'committed to previous heading');
    assert.ok(!enemyAttackHits(hunter,box(...level.playerPos.toArray())),'dodge clears the hand');
    level.walls.push(box(tip.x,1,(hunter.group.position.z+tip.z)*.5,.1,3).expandByVector(new T.Vector3(2,0,0)));
    tick();
    assert.ok(hunter.attackBox.isEmpty(),'a wall that enters the swipe blocks the hand');
    level.walls.pop();
    until(hunter,'recover');assert.ok(!hunter.touchHurt&&hunter.attackBox.isEmpty());
    assert.ok(hunter.group.position.distanceTo(hunter.homePosition)<=7.01,'inside pursuit leash');

    reset();
    const mortar=actor('mortar');
    at(mortar,0,10);cover(mortar,5,1.6);until(mortar,'charge');tick(25);
    const mark=mortar.mind.target.clone();at(mortar,4,11);
    until(mortar,'fire');
    const shot=level.projectiles.find(v=>v.owner===mortar);
    assert.ok(shot?.lob&&mark.equals(mortar.mind.target),'lob retains marked location');
    tick(25);assert.ok(shot.mesh.position.y>3,'clears low cover');
    until(mortar,'burst');level.walls.pop();
    close(shot.mesh.position.distanceTo(mark.clone().setY(mark.y+.45)),0,'analytic impact',.001);
    tick(6);
    assert.ok(enemyAttackHits(mortar,box(mark.x,.3,mark.z)));
    assert.ok(!enemyAttackHits(mortar,box(mark.x+1.4,.3,mark.z+1.4)),'splash is circular');
    until(mortar,'cooldown');assert.ok(mortar.attackBox.isEmpty());
    reset();cover(mortar,5,14);at(mortar,0,10);
    until(mortar,'flight');until(mortar,'cooldown',60);level.walls.pop();
    assert.ok(!level.projectiles.length&&!mortar.mind.radius,'blocked lob has no ghost explosion');

    reset();
    const diver=actor('diver');
    const actualFloor=level.nearbyFloorY;
    level.nearbyFloorY=()=>null;
    at(diver,1,1);tick(55);assert.equal(diver.state,'perch','no dive onto an unsupported lane');
    level.nearbyFloorY=()=>.28;
    at(diver,1,1);until(diver,'lock');const target=diver.mind.target.clone();
    at(diver,-3,2);until(diver,'drop');
    assert.ok(!diver.spinKill&&!diver.stompKill&&!diver.meleeKill&&diver.touchHurt);
    until(diver,'impact');close(diver.group.position.x,target.x,'dive cannot steer after lock');
    close(diver.group.position.y,.64,'impact follows measured floor');
    level.nearbyFloorY=actualFloor;
    assert.ok(!diver.touchHurt&&diver.stompKill&&diver.spinKill);
    until(diver,'perch');close(diver.group.position.x,diver.homePosition.x,'lift returns to patrol');

    reset();
    const reel=actor('sweeper'), wheel=actor('spinner');
    const edge=wheel.mind.radius;
    assert.ok(edge>1.8);
    assert.ok(enemyAttackHits(wheel,box(edge-.08,.9,wheel.baseY+wheel.group.position.z)));
    assert.ok(!enemyAttackHits(wheel,box(edge-.08,.9,wheel.group.position.z+edge-.08)),'outside the disc');
    until(reel,'rise');assert.ok(reel.spinKill&&!reel.touchHurt);
    until(reel,'high');assert.ok(!reel.touchHurt);tick(24);
    assert.ok(reel.touchHurt&&reel.mind.radius>1.4);
    atFeet(reel,0,1.2);p.crawling=true;p.collide(level);assert.equal(p.state,'ride','duck clears high pass');
    p.crawling=false;p.collide(level);assert.equal(p.state,'dead','standing in the same place catches the blade');

    reset();
    const toad=actor('pouncer');
    at(toad,0,5);until(toad,'crouch');
    const landing=toad.mind.target.clone();
    at(toad,3,-3);until(toad,'leap');assert.ok(!toad.stompKill&&toad.spinKill);
    tick(21);close(toad.group.position.y,2.25,'leap apex',.02);
    until(toad,'impact');close(toad.group.position.distanceTo(landing),0,'toad keeps the chosen landing');
    tick(24);
    const x=landing.x,z=landing.z,to=toad.mind.radius;
    assert.ok(enemyAttackHits(toad,box(x+to-.1,.18,z)),'live wave');
    assert.ok(!enemyAttackHits(toad,box(x+to-.1,.8,z)),'jump clears the wave');
    assert.ok(!enemyAttackHits(toad,box(x+.34,.18,z)),'hollow wake behind the wave');
    until(toad,'recover');assert.ok(toad.attackBox.isEmpty()&&toad.stompKill&&!toad.touchHurt);
    assert.deepEqual(authored(),placements,'capture saves patrol posts, not the position after a jump');
    reset();
    // A deliberately narrow floor must shorten a jump even when a predicted
    // target lies beyond the edge. The move must never overshoot its post.
    const floor=level.nearbyFloorY;
    level.nearbyFloorY=(x,z,y)=>x>2?null:floor.call(level,x,z,y);
    at(toad,6,0);until(toad,'crouch');assert.ok(toad.mind.target.x>0&&toad.mind.target.x<2);
    level.nearbyFloorY=floor;

    reset();
    const gun=actor('sentry');
    cover(gun);at(gun,0,9);tick(100);assert.equal(gun.state,'track');
    level.walls.pop();until(gun,'charge');tick(21);
    const aim=gun.mind.target.clone();at(gun,4,10);until(gun,'fire');
    const orb=level.projectiles.find(v=>v.owner===gun);
    const predicted=aim.clone().sub(orb.mesh.position).normalize();
    close(orb.vel.clone().normalize().distanceTo(predicted),0,'straight shot locks before it fires');
    level.killEnemy(gun);assert.ok(!level.projectiles.some(v=>v.owner===gun),'orbs retire with gun');
    reset();
    const bull=actor('charger');
    at(bull,6,0);until(bull,'telegraph');at(bull,-6,0);until(bull,'dash');
    assert.ok(bull.dir===1&&!bull.spinKill&&!bull.stompKill&&!bull.meleeKill,'rush cannot reverse');
    assert.ok(bull.visual.getAttackPosition(tip)&&tip.x>bull.group.position.x+1);
    close(bull.attackBox.getCenter(centre).distanceTo(tip),0,'rush follows lowered muzzle');
    until(bull,'recover');assert.ok(!bull.touchHurt&&bull.spinKill&&bull.attackBox.isEmpty(),'first recovery tick is safe');

    // Spin debris can score one extra takedown, with no pass-through hits
    // on the enemy behind armour, a wall or the first successful target.
    const [lead,middle,back,second,guard,behind]=list.slice(parts.length);
    const throwBody=(from,spin=true)=>{
      assert.equal(level.killEnemy(from,new T.Vector3(0,10,-42),spin?{}:undefined),true);
      for(let i=0;i<20;i++)level.update(dt);
    };
    reset();
    at(lead,0,2);tick();
    assert.equal(lead.state,'clack','react to a new approach');
    tick(60);assert.equal(lead.state,'patrol','gesture resolves even if he stays nearby');
    at(lead,0,11);tick();at(lead,0,2);tick();
    assert.equal(lead.state,'clack','approach is armed again outside its notice zone');
    reset();
    const points=p.points;
    throwBody(lead);
    assert.ok(!middle.alive&&back.alive,'one secondary hit');
    p.flushLevelCrateRewards(level);p.flushLevelCrateRewards(level);
    assert.equal(p.points,points+CONST.ptsEnemy,'secondary contact pays once');
    reset();throwBody(second);assert.ok(guard.alive&&behind.alive,'ironback stops the line');
    reset();cover(lead,-2);throwBody(lead);level.walls.pop();
    assert.ok(middle.alive&&back.alive,'no hit through a wall');
    reset();throwBody(lead,false);
    assert.ok(middle.alive,'environmental throws do not award a takedown');
    reset();level.killEnemy(lead,undefined,{},undefined,'stomp');
    level.flingCrabCarcass(lead,new T.Vector3(0,10,-42));
    for(let i=0;i<14;i++)level.update(dt);
    assert.ok(!middle.alive&&back.alive,'flattened crab works as a second-shot projectile');

    for(const hard of [false,true]){
      level.reset(hard);
      assert.equal(level.projectiles.length,0);
      for(const e of list){
        assert.ok(e.alive&&e.group.visible);
        assert.ok(!e.mind.locked&&!e.mind.blockedSpin&&!e.mind.radius,'cleared targeting and parries');
        assert.ok(!e.attackBox||e.attackBox.isEmpty());
        assert.ok(!e.signal?.mesh.visible);
      }
    }
    console.log('PASS enemy tactics, real attack joints, cover, locks, airborne paths, counters, radial contact, reset and lab import.');
  },{levelEntry:{id:'enemy-tactics',name:data.name,data}});
} finally {GLTFLoader.prototype.loadAsync=original;}
