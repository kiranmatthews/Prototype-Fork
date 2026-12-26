// Exercise sight, attack volumes, tells and counters at the real fixed step.
// Load full rigs, with only texture upload omitted in this headless process.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';

const original = GLTFLoader.prototype.loadAsync;
const kinds=['snapper','ironback','burrower','hunter','mortar','diver','sweeper','pouncer','spinner','sentry','charger','moa','hopper','floater','skimmer','shade','keeper'];
const parts = kinds.map((foe,i)=>({t:'enemy',foe,p:[0,0,-40*i]}));
const data = {v:1,name:'Reactions',spawn:[0,.1,13],killY:-20,components:[
  {t:'platform',p:[0,-.5,-325],s:[18,1,700]}, ...parts,
  ...[9,5,2].map(z=>({t:'enemy',foe:'grunt',p:[6,0,z],range:0,speed:0})),
  {t:'enemy',foe:'grunt',p:[-6,0,9],range:0,speed:0},
  {t:'enemy',foe:'ironback',p:[-6,0,5],range:0,speed:0},
  {t:'enemy',foe:'grunt',p:[-6,0,2],range:0,speed:0},
  {t:'enemy',foe:'grunt',tex:'tribal-weave',p:[0,0,-545],range:0,speed:2.4},
  {t:'grindosaurus',p:[0,0,-18],yaw:45,speed:1.5,range:3},
  {t:'angryball',p:[0,0,-22],radius:.8,w:3,rise:4,range:8,speed:7},
  {t:'gate',p:[0,0,-530]},
]};
GLTFLoader.prototype.loadAsync=async function(url,...args){
  const name=String(url).match(/\/(enemies\/[a-z-]+\.glb|temple-night\/tiki-head\.glb|moonbone-vault\/moonbone-skull\.glb)$/)?.[1];
  if(!name)return original.call(this,url,...args);
  globalThis.navigator.userAgent ??= 'Node';
  const bytes=await readFile(new URL('../public/'+name,import.meta.url));
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .register(()=>({name:'NoTextureUpload',loadTexture:()=>Promise.resolve(null)}))
    .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
};
try {
  await withSkateRuntime(async ({THREE:T,server,level,player:p,CONST})=>{
    const {enemyAttackHits, crossesEnemyTop, crossesMovingTop}=await server.ssrLoadModule('/src/enemies/combat.ts');
    const {BEATS,deflectSpin}=await server.ssrLoadModule('/src/enemies/tactics.ts');
    const {normalizeCustomLevelData}=await server.ssrLoadModule('/src/level.ts');
    const {ENEMY_KINDS}=await server.ssrLoadModule('/src/enemies/types.ts');
    const {ENEMY_LAB_LEVEL:lab}=await server.ssrLoadModule('/src/levels/enemy-lab.ts');
    assert.ok(normalizeCustomLevelData(lab),'lab must survive the actual level importer');
    assert.deepEqual(new Set(lab.components.filter(c=>c.t==='enemy').map(c=>c.foe)),new Set(ENEMY_KINDS));
    assert.equal(lab.components.filter(c=>c.t==='gate').length,1);
    assert.equal(lab.components.some(c=>c.t==='crystal'),false);
    for (const kind of ['angryball','grindosaurus'])assert.ok(lab.components.some(c=>c.t===kind));
    assert.equal(lab.components.filter(c=>c.t==='checkpoint').length,9);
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
    const tucked=shell.mind.targetBox.getSize(new T.Vector3());
    close(Math.max(tucked.x,tucked.z),1.56,'tucked head leaves the spin target');
    assert.ok(shell.group.position.equals(from)&&!shell.touchHurt&&shell.stompKill,'stable tucked landing');
    assert.ok(crossesEnemyTop(shell,from.clone().setY(3),from.clone().setY(-.4),0),'swept fast descent');
    assert.ok(!crossesEnemyTop(shell,from.clone(),from.clone().setY(2),0),'rising feet');
    assert.ok(!crossesEnemyTop(shell,from.clone().set(2,2,from.z),from.clone().set(2,.5,from.z),0),'passing the side');
    until(shell,'patrol');
    assert.ok(shell.touchHurt&&shell.spinRecoil&&!shell.spinKill);
    const extended=shell.mind.targetBox.getSize(new T.Vector3());
    close(Math.max(extended.x,extended.z),2.02,'head is back in the spin target');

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
    until(sand,'exposed');
    level.killEnemy(sand);
    assert.ok(!sand.signal.visible && !exposed(sand));
    tick(24);
    const sandMesh=sand.signal.mesh;
    assert.ok(sand.signal.visible && !exposed(sand) && !sand.touchHurt);
    assert.ok(sandMesh.geometry.drawRange.count<=sandMesh.geometry.attributes.position.count);
    assert.ok(sandMesh.geometry.attributes.position.array.every(Number.isFinite));
    tick(21);
    assert.ok(!sand.group.visible && sand.signal.visible,'the last grains settle after the quills are gone');
    const retired=sand.visual.diagnostics.animationTime;
    tick(42);
    assert.ok(!sand.signal.visible && sand.visual.diagnostics.animationTime===retired,'the sand clears without ticking an invisible rig');
    reset();at(sand,0,3);until(sand,'exposed');
    level.killEnemy(sand);tick(24);
    level.reset(false);
    assert.ok(!sand.signal.visible,'a checkpoint restart clears the dust immediately');
    at(sand,0,3);until(sand,'exposed');
    level.killEnemy(sand,new T.Vector3(6,10,3));tick(24);
    assert.ok(!sand.signal.visible,'an airborne defeat leaves no burrow');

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
    close(diver.group.position.y,diver.mind.origin.y,'lock preserves current perch height');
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
    assert.equal(p.enemyDeath?.hit,'high-cut');

    reset();
    const toad=actor('pouncer');
    level.walls.push(box(0,3.2,toad.homePosition.z+2.5,4,.3));
    at(toad,0,5);tick(75);
    assert.equal(toad.state,'watch','a low roof interrupts an otherwise valid jump');
    level.walls.pop();until(toad,'crouch');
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
    const fin=actor('skimmer');
    const pool=level.swimmingSurfaceAt;
    level.swimmingSurfaceAt=(x,z)=>Math.abs(z-fin.homePosition.z)<=1.6?0:null;
    cover(fin,1.9);at(fin,0,4,-1.53);tick(84);
    assert.equal(fin.state,'swim','cover prevents a rush');
    level.walls.pop();
    let finHeight;
    for(let i=0;i<120&&fin.state==='swim';i++){
      finHeight=fin.group.position.y;tick();
    }
    assert.equal(fin.state,'flare');
    close(fin.group.position.y,finHeight,'flare starts at current bob height');
    const finMark=fin.mind.target.clone();
    assert.ok(finMark.z<=fin.homePosition.z+1.6,'the rush cannot leave the pool');
    at(fin,-4,-1);until(fin,'rush');
    close(fin.mind.target.distanceTo(finMark),0,'target locked at first flare');
    assert.ok(fin.touchHurt&&!fin.stompKill&&fin.spinKill);
    until(fin,'recover');close(Math.hypot(fin.group.position.x-finMark.x,fin.group.position.z-finMark.z),0,'swims to its mark');
    assert.ok(!fin.touchHurt);until(fin,'return');until(fin,'swim');
    assert.ok(fin.mind.cooldown>0,'must swim before the next attack');
    level.swimmingSurfaceAt=pool;

    reset();
    const shade=actor('shade');
    level.playerFacing.set(0,0,-1);at(shade,0,7);tick(30);
    assert.equal(shade.state,'frozen');assert.ok(shade.stompKill&&!shade.touchHurt);
    level.playerFacing.negate();until(shade,'stir');assert.ok(!shade.touchHurt);
    until(shade,'follow');tick(26);assert.ok(shade.touchHurt);
    const chased=shade.group.position.z;
    assert.ok(chased>shade.homePosition.z+1);
    level.playerFacing.negate();tick();
    assert.equal(shade.state,'frozen');assert.ok(!shade.touchHurt);
    close(shade.group.position.z,chased,'no momentum after eye contact');
    level.playerFacing.set(.95,0,-.31);
    for(let i=0;i<21;i++){
      tick();assert.ok(shade.group.position.y<=.611,'a low freeze cannot pop back to perch height');
    }
    assert.equal(shade.state,'frozen','hysteresis');
    level.playerFacing.set(0,0,1);cover(shade,4);tick(33);
    assert.equal(shade.state,'return');level.walls.pop();at(shade,0,20);until(shade,'roost');
    close(shade.group.position.z,shade.homePosition.z,'returns to roost');
    level.playerFacing.set(0,0,-1);

    reset();
    const idol=actor('keeper');
    atFeet(idol,0,1.3);p.spinTimer=.3;p.spinBox.copy(idol.box);p.collide(level);
    assert.ok(idol.alive&&idol.spinRecoil&&idol.mind.blockedSpin===p.debrisSpinToken);
    reset();at(idol,0,10);cover(idol,3);tick(85);
    level.walls.pop();tick(21);assert.equal(idol.state,'watch','acquisition requires uninterrupted sight');
    until(idol,'charge');tick(36);
    const idolAim=idol.mind.target.clone();
    at(idol,5,10);until(idol,'fire');
    const ember=level.projectiles.find(shot=>shot.owner===idol);
    close(idolAim.clone().sub(ember.mesh.position).normalize().distanceTo(ember.vel.clone().normalize()),0,'fixed aim');
    tick(40);p.spinTimer=.25;p.pos.copy(ember.mesh.position);p.prevPos.copy(p.pos);
    p.spinBox.copy(ember.box);p.playerBox.copy(ember.box);p.collide(level);
    assert.ok(ember.reflected&&ember.vel.z<0&&p.state!=='dead','return wins over touching the same ember');
    assert.ok(!level.reflectKeeperShot(level.projectiles.indexOf(ember),{}),'cannot reflect twice');
    until(idol,'stunned');
    assert.ok(!level.projectiles.includes(ember)&&idol.spinKill&&!idol.touchHurt);
    atFeet(idol,0,1.2);p.spinBox.copy(idol.box);p.collide(level);
    assert.ok(idol.alive,'the returning spin cannot kill too');
    p.debrisSpinToken={};p.collide(level);
    assert.ok(!idol.alive,'a fresh spin wins the second beat');

    reset();at(idol,0,10);until(idol,'fire');tick(30);
    level.reflectKeeperShot(level.projectiles.findIndex(shot=>shot.owner===idol),{});
    cover(idol,3);until(idol,'recover');assert.ok(!idol.spinKill&&!idol.touchHurt);
    level.walls.pop();until(idol,'fire');tick(23);
    level.reflectKeeperShot(level.projectiles.findIndex(shot=>shot.owner===idol),{});
    until(idol,'stunned');until(idol,'recover');assert.ok(idol.spinRecoil&&!idol.spinKill);
    until(idol,'fire');cover(idol,3);until(idol,'recover');level.walls.pop();
    until(idol,'fire');until(idol,'recover');assert.ok(idol.alive&&!idol.spinKill);
    until(idol,'fire');level.reflectKeeperShot(level.projectiles.findIndex(shot=>shot.owner===idol),{});
    reset();assert.equal(level.projectiles.length,0);assert.equal(idol.state,'watch');

    const gun=actor('sentry');
    cover(gun);at(gun,0,9);tick(100);assert.equal(gun.state,'track');
    level.walls.pop();until(gun,'charge');tick(21);
    const aim=gun.mind.target.clone();at(gun,4,10);until(gun,'fire');
    const orb=level.projectiles.find(v=>v.owner===gun);
    const predicted=aim.clone().sub(orb.mesh.position).normalize();
    close(orb.vel.clone().normalize().distanceTo(predicted),0,'straight shot locks before it fires');
    assert.equal(level.reflectKeeperShot(level.projectiles.indexOf(orb),{}),false,'ordinary shots cannot be returned');
    level.killEnemy(gun);assert.ok(!level.projectiles.some(v=>v.owner===gun),'orbs retire with gun');
    reset();
    const bull=actor('charger');
    at(bull,6,0);until(bull,'telegraph');at(bull,-6,0);until(bull,'dash');
    assert.ok(bull.dir===1&&!bull.spinKill&&!bull.stompKill&&!bull.meleeKill,'rush cannot reverse');
    assert.ok(bull.visual.getAttackPosition(tip)&&tip.x>bull.group.position.x+1);
    close(bull.attackBox.getCenter(centre).distanceTo(tip),0,'rush follows lowered muzzle');
    until(bull,'recover');assert.ok(!bull.touchHurt&&bull.spinKill&&bull.attackBox.isEmpty(),'first recovery tick is safe');

    const skid=bull.group.position.x;
    assert.ok(skid<bull.x1,'brakes before the end of the pen');
    tick(18);close(bull.group.position.x,bull.x1,'brakes to the endpoint');
    reset();
    at(bull,6,0);until(bull,'dash');
    const start=bull.group.position.x;
    level.walls.push(box(start+2.25,1,bull.group.position.z,.2,2));
    tick(12);level.walls.pop();
    assert.equal(bull.state,'recover','an obstacle entering the lane cuts the rush short');
    close(bull.group.position.x,start,'no movement through cover');
    reset();
    at(bull,6,0);until(bull,'dash');
    bull.terrainSupports=true;
    const brink=bull.group.position.x+.67;
    level.nearbyFloorY=(x,z,y)=>x>brink?null:floor.call(level,x,z,y);
    tick(24);
    assert.ok(bull.group.position.x<=brink&&bull.state==='recover'&&bull.dir===-1,'brakes at a drop');
    level.nearbyFloorY=floor;bull.terrainSupports=false;
    assert.ok(list.at(-1).group.position.equals(list.at(-1).homePosition),'zero patrol holds a guardian at its post');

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

    reset();
    const saur=level.grindosauri[0], ball=level.angryBalls[0];
    await Promise.all([saur.visual.ready,ball.ready]);
    assert.equal(saur.visual.diagnostics.status,'ready');assert.ok(ball.mesh.userData.assetReady);
    assert.ok(saur.touches(box(0,1,-18)));
    const diagonal=box(1.77,1,-18+1.77);
    assert.ok(saur.body.intersectsBox(diagonal)&&!saur.touches(diagonal),'air outside a diagonal patrol is safe');
    const railStart=saur.rail.points[0].clone();
    for(let i=0;i<126;i++)saur.step(dt,i*dt,p.pos);
    assert.equal(saur.state,'turn');assert.equal(saur.direction,-1);
    assert.ok(Math.abs(saur.group.rotation.y-Math.PI*.75)>.05,'turn is progressive');
    close(saur.rail.pointAt(saur.rail.totalLength/2).setY(0).distanceTo(saur.position),0,'ride follows shell');
    level.defeatGrindosaurus(saur);
    assert.ok(!saur.rail.grindable&&!saur.touches(diagonal));
    const railHome=saur.rail.object.position.y;
    assert.ok(saur.group.visible&&saur.rail.object.visible&&saur.body.isEmpty());
    for(let i=0;i<5;i++)saur.step(dt,i*dt,p.pos);
    assert.ok(saur.rail.object.position.y>railHome && !saur.rail.grindable,'free of the shell and no longer rideable');
    for(let i=0;i<28;i++)saur.step(dt,i*dt,p.pos);
    assert.ok(saur.group.visible&&!saur.rail.object.visible&&Math.abs(saur.visual.body.rotation.z)>.42);
    for(let i=0;i<25;i++)saur.step(dt,i*dt,p.pos);
    assert.ok(!saur.group.visible);
    const side=new T.Vector3(5,0,-22);
    ball.step(dt,side);assert.equal(ball.state,'wake');
    for(let i=0;i<17;i++)ball.step(dt,side);
    assert.equal(ball.u,0,'readable windup before the first roll');
    for(let i=0;i<47;i++)ball.step(dt,side);
    assert.ok(ball.mesh.position.y>ball.ballRadius,'rolls up the wall');
    const wall=ball.mesh.position.clone(), top=ball.normal.clone();
    level.defeatAngryBall(ball);
    assert.ok(ball.mesh.visible&&!ball.alive&&ball.box.isEmpty()&&ball.previousBox.isEmpty());
    for(let i=0;i<13;i++)ball.step(dt,side);
    const flight=ball.mesh.position.clone().sub(wall);
    assert.ok(flight.length()>.65*ball.ballRadius && flight.normalize().dot(top)>.99,'ricochet follows quarter-pipe normal');
    for(let i=0;i<39;i++)ball.step(dt,side);
    assert.ok(!ball.mesh.visible);
    ball.reset();for(let i=0;i<65;i++)ball.step(dt,side);
    side.x=-3;
    const stopped=ball.u;
    ball.step(dt,side);assert.equal(ball.state,'brake');
    for(let i=0;i<8;i++)ball.step(dt,side);
    assert.equal(ball.u,stopped,'brakes before reversing');
    for(let i=0;i<16;i++)ball.step(dt,side);
    assert.ok(ball.u<stopped);
    ball.step(dt,p.pos.clone().set(0,0,20));assert.equal(ball.state,'sleep');
    ball.reset();side.x=.1;
    for(let i=0;i<40;i++)ball.step(dt,side);
    assert.equal(ball.state,'wait');
    side.x=-.1;ball.step(dt,side);
    assert.equal(ball.state,'wait','small corrections cannot bypass the brake');
    close(ball.u,.1,'wait in the reversal dead zone');
    side.x=-.4;ball.step(dt,side);assert.equal(ball.state,'brake');
    ball.reset();
    const air=box(.74,.8,-22+.74);
    assert.ok(ball.box.intersectsBox(air)&&!ball.touches(air),'no phantom corner on the round shell');
    const lid=ball.box.max.y;
    const corner=new T.Vector3(.74,lid,-22+.74);
    // The player hull extends .5 m on each side. Cross the top plane
    // shallowly enough that its nearest bottom edge still clears the sphere.
    p.pos.copy(corner).setY(lid-.04);p.prevPos.copy(corner).setY(lid+.14);
    p.state='air';p.vVel=-9;p.grounded=false;
    assert.equal(crossesMovingTop(ball.box,ball.previousBox,p.prevPos,p.pos,0,ball.ballRadius),false);
    p.collide(level);
    assert.ok(!ball.touches(p.playerBox)&&ball.alive&&p.vVel<0&&p.state==='air','air at the square corner cannot launch a bounce');
    const earlier=ball.box.clone().translate(new T.Vector3(1.2,0,0));
    const over=new T.Vector3(1.22,lid+.2,-22);
    assert.ok(crossesMovingTop(ball.box,earlier,over,over.clone().setY(lid-.2),0,ball.ballRadius),
      'measure the round lid at the crossing, not just its final position');
    p.pos.copy(ball.mesh.position).setY(lid-.12);
    p.prevPos.copy(p.pos).setY(lid+.14);
    p.state='air';p.vVel=-9;p.grounded=false;
    p.playerBox.copy(box(0,lid+.34,-22,.95,.92));
    p.collide(level);
    assert.ok(!ball.alive&&ball.box.isEmpty()&&p.pos.y>=lid&&Number.isFinite(p.pos.y)&&p.vVel>0,
      'stomping preserves the bounce height after removing the rolling shell');
    for(const hard of [false,true]){
      level.reset(hard);
      assert.equal(level.projectiles.length,0);
      assert.ok(saur.alive&&saur.rail.grindable&&saur.rail.points[0].distanceTo(railStart)<1e-8);
      close(saur.rail.object.position.y,railHome,'rail returned to its spine');
      assert.ok(saur.rail.object.visible&&saur.visual.body.rotation.z===0);
      assert.ok(ball.alive&&ball.mesh.visible&&ball.state==='sleep'&&ball.u===ball.spawnU);
      for(const e of list){
        assert.ok(e.alive&&e.group.visible);
        assert.ok(!e.mind.locked&&!e.mind.blockedSpin&&!e.mind.radius,'cleared targeting and parries');
        assert.ok(!e.attackBox||e.attackBox.isEmpty());
        assert.ok(!e.signal?.mesh.visible);
      }
    }
    // Preserve which claw, and which contact, actually caused the death.
    const startFatal=()=>{p.respawn(level,true);reset();};
    const touch=(at,name)=>{
      p.pos.copy(at).y-=.46;p.prevPos.copy(p.pos);p.playerBox.copy(box(at.x,at.y,at.z,.1,.15));
      p.collide(level);assert.equal(p.enemyDeath?.hit,name,'fatal source for '+name);
    };
    startFatal();at(crab,0,3);until(crab,'snap');tick(8);
    const rightClaw=crab.mind.otherClaw.getCenter(new T.Vector3());
    const raised=box(rightClaw.x,rightClaw.y-.77,rightClaw.z);
    const origin=new T.Vector3();
    assert.ok(enemyAttackHits(crab,raised,1.5,origin) && origin.distanceTo(rightClaw)<1e-5,
      'upper torso contact must keep the near claw as origin');
    touch(rightClaw,'pinch');
    startFatal();touch(list.at(-1).mind.contactBox.getCenter(centre),'guardian');
    startFatal();touch(saur.body.getCenter(centre),'grindosaurus');
    startFatal();touch(ball.mesh.position.clone(),'angryball');
    console.log('PASS paired claw, elevated blade, guardian and mounted enemy reaction routing.');
    console.log('PASS enemy tactics, real attack joints, cover, locks, airborne paths, counters, radial contact, reset and lab import.');
  },{levelEntry:{id:'enemy-tactics',name:data.name,data}});
} finally {GLTFLoader.prototype.loadAsync=original;}
