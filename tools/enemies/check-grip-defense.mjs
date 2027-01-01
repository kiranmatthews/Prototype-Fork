// node tools/enemies/check-grip-defense.mjs
import assert from 'node:assert/strict';
import { makeInput, withSkateRuntime } from '../jungle-cup-harness.mjs';

const data={v:1,name:'Grip defense',spawn:[0,.1,5],killY:-12,components:[
  {t:'platform',p:[0,-.5,-14],s:[38,1,48]},
  {t:'ladder',p:[0,6,0],len:6},
  {t:'ropeswing',p:[0,7,-12],len:6,amp:0,speed:1},
  {t:'platform',p:[0,2,-27],s:[10,4,6]},
  {t:'wall',p:[.88,0,-12],s:[.08,6,30]},
  {t:'enemy',foe:'disc',p:[-13,0,-12]},
  {t:'enemy',foe:'seeker',p:[-13,0,-18]},
  // This fixture inserts an orb already in flight at each of the three grips.
  {t:'enemy',foe:'sentry',p:[-13,0,-24],fireRange:32},
  {t:'enemy',foe:'grunt',p:[-13,0,-30],speed:0,range:0},
  {t:'gate',p:[0,0,-34]},
]};
const vitePlugins=[{name:'no-hmr',config:()=>({server:{hmr:false,ws:false}})}];
await withSkateRuntime(async({THREE:T,level,player:p,step,server,CONST})=>{
  const [disc,seeker,sentry,grunt]=level.enemies;
  const ladder=level.ladders[0],rope=level.ropeSwings[0];
  const lip=level.walls.find(w=>Math.abs(w.max.y-3.75)<.01);
  const {updateCombatBoxes}=await server.ssrLoadModule('/src/enemies/combat.ts');
  assert.ok(lip);

  function hold(grip,spin,climb=false){
    p.rawInput=makeInput();
    p.respawn(level,true);
    step(makeInput()); // Leave the last ordinary spin box at the spawn.
    p.state='air';p.grounded=false;p.groundHit=null;p.vVel=-2;p.invulnTimer=0;
    if(grip==='ladder')ladder.feet(2,p.pos);
    else if(grip==='rope')p.pos.set(0,3,-12);
    else p.pos.set(0,2.8,-23.48);
    p.prevPos.copy(p.pos);
    if(grip==='ledge'){
      p.lastVelZ=-2;
      p.rawInput=makeInput({moveY:1});
      assert.ok(p.tryLedgeGrab(lip,level));
    }else step(makeInput({moveY:grip==='ladder'?1:0}));
    for(let n=0;n<14;n++)step(makeInput());
    if(climb)for(let n=0;n<44;n++)step(makeInput({moveY:1}));
    assert.equal(p.state,grip==='ledge'?'hang':'rope');
    if(grip==='ledge')assert.equal(p.ledgePhase,'grip');
    if(grip==='ladder')assert.ok(p.heldLadder===ladder);
    if(grip==='rope')assert.ok(p.ropeObj===rope);
    // A rung attack goes live on tick five. The other grips must
    // respond on the press, including the ledge pop-up.
    const input=makeInput({spinPressed:spin,spinHeld:spin});
    if(grip==='ladder'&&spin)for(let n=0;n<4;n++)step(input);
    assert.ok(!p.spinning&&!p.invincible&&!p.invulnTimer);
    return input;
  }

  function shot(mode,dx=-.5,dy=.55){
    assert.equal(level.projectiles.length,0);
    const owner=mode==='fire'?sentry:mode==='disc'?disc:seeker;
    const from=p.pos.clone().add(new T.Vector3(dx,dy,0));
    const to=p.pos.clone().setY(from.y);
    assert.equal(level.projectilePathBlocked(to,from),dx>0);
    level.spawnProjectile(owner,from,to);
    // Refresh the fireball's box. One actual step commits a nearby seeker.
    level.updateProjectiles(mode==='straight'?CONST.fixedStep:0);
    const pr=level.projectiles[0];
    assert.equal(pr.mode,mode==='fire'?undefined:mode);
    return pr;
  }

  function walker(dx){
    grunt.group.position.copy(p.pos).x+=dx;
    updateCombatBoxes(grunt);
    assert.ok(grunt.alive&&grunt.spinKill&&grunt.touchHurt);
  }

  function contact(input,survives,label){
    const state=p.state,deaths=p.totalDeaths;
    step(input);
    assert.equal(p.state,survives?state:'dead',label);
    assert.equal(p.totalDeaths,deaths+Number(!survives),label);
    if(survives){
      assert.equal(p.spinning,input.spinHeld,label);
      if(state==='hang'&&input.spinHeld)assert.equal(p.ledgePhase,'climb',label);
    }
  }

  for(const grip of ['ladder','ledge','rope']){
    for(const spin of [false,true]){
      for(const mode of ['disc','seeker','straight','fire']){
        const input=hold(grip,spin),pr=shot(mode);
        const parry=spin&&mode!=='fire',label=grip+' '+mode+(spin?' spin':' idle');
        contact(input,parry,label);
        assert.equal(level.projectiles.includes(pr),parry&&mode==='disc',label);
        if(parry&&mode==='disc')assert.equal(pr.mode,'return',label);
      }
      const input=hold(grip,spin);
      walker(-.58);
      contact(input,spin,grip+' walker');
      assert.equal(grunt.alive,!spin,grip+' walker');
    }
    // The same spin can swat a walker and return a disc. Move both
    // across the wall at equal range and neither should be affected.
    for(const side of [-1,1]){
      const input=hold(grip,true),pr=shot('disc',side*1.5);
      walker(side*1.66);
      contact(input,true,grip+' reach');
      assert.equal(grunt.alive,side>0,grip+' walker cover');
      assert.ok(level.projectiles.includes(pr));
      assert.equal(pr.mode,side>0?'disc':'return',grip+' disc cover');
    }
  }

  // The catch is 85 cm above the settled rope hold and just over a metre
  // below the climbed hold. The sweep must forget both old positions.
  for(const grip of ['rope','ladder'])for(const spin of [false,true]){
    const input=hold(grip,spin,grip==='ladder');
    const pr=shot('disc',-.5,grip==='ladder'?-.5:1.51);
    contact(input,true,grip+' stale catch');
    assert.ok(level.projectiles.includes(pr)&&pr.mode==='disc',grip+' stale parry');
  }
  const windup=hold('ladder',false);
  windup.spinPressed=windup.spinHeld=true;
  shot('disc');
  contact(windup,false,'ladder wind-up');
  console.log('PASS ladder, ledge and swing rope defense, cover, live spin windows and swept contacts');
},{levelEntry:{id:'grip-defense',name:data.name,data},vitePlugins});
