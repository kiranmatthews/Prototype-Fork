// Optional end-to-end run of Enemy Lab with the normal input and animation path.
// No enemy is moved, muted, made invulnerable or killed by the harness.
import assert from 'node:assert/strict';
import {withSkateRuntime, makeInput} from './jungle-cup-harness.mjs';

const placeholder = {id:'start',name:'Start',data:{v:1,name:'Start',spawn:[0,.1,8],killY:-12,
  components:[{t:'platform',p:[0,-.5,0],s:[16,1,100]},{t:'gate',p:[0,0,-42]}]}};
await withSkateRuntime(async ({server,scene,Level,level:stock,player:p,CONST})=>{
  stock.dispose();
  const {findLevel}=await server.ssrLoadModule('/src/level.ts');
  const level=new Level(scene,findLevel('enemy-lab')), dt=CONST.fixedStep;
  const [spine]=level.grindosauri,[ball]=level.angryBalls;
  const enemy=kind=>level.enemies.find(e=>e.kind===kind);
  const tick=(options={})=>{
    const input=makeInput(options);
    p.step(dt,input,level);
    level.update(dt);
    p.flushLevelCrateRewards(level);
    p.commitRenderStep(level);
    input.consumeEdges();
    assert.ok(Number.isFinite(p.pos.x+p.pos.y+p.pos.z),'finite player position');
  };
  const distance=()=>-p.pos.z;
  function spawn(d=0,x=0,warm=0){
    level.reset(true);
    level.time=0;
    p.respawn(level,true,false,d?{position:p.pos.clone().set(x,.15,-d),heading:p.pos.clone().set(0,0,-1)}:undefined);
    for(let i=0;i<20+Math.round(warm/dt);i++)tick();
    assert.ok(p.grounded&&p.state==='ride','supported start at '+d);
  }
  function act(jump,spin,other={}){
    tick({moveY:1,jumpHeld:jump>=0&&jump<2,jumpPressed:jump===0,jumpReleased:jump===2,
      spinHeld:spin>=0&&spin<3,spinPressed:spin===0,...other});
  }
  function bypass(){
    spawn();
    let j=-99,s=-99;
    for(let k=0;k<82/dt&&p.state!=='finished';k++){
      const d=distance(),goal=d<498?4.75:d<537?2.65:d<638?4.75:0;
      if(d>168.5&&d<172&&s<0)s=k;
      if([254,385,412,453,521.1].some(a=>d>a-3.2&&d<a-2.6)&&k-j>50)j=k;
      act(k-j,k-s,{moveX:Math.max(-1,Math.min(1,(goal-p.pos.x)*.65))});
      assert.notEqual(p.state,'dead','bypass at '+d);
    }
    assert.equal(p.state,'finished');
    assert.ok(spine.alive&&ball.alive&&level.enemies.every(e=>e.alive),'finish with every foe alive');
    console.log('PASS full wharf with zero takedowns.');
  }
  function grind(warm){
    spawn(473.4,0,warm);
    let j=-99,s=-99,held=false,rode=false;
    for(let k=0;k<16/dt&&distance()<541;k++){
      const d=distance();
      if(d>484.5&&j<0)j=k;
      if(d>500&&s<0&&Math.hypot(ball.mesh.position.x-p.pos.x,
          ball.mesh.position.y-p.pos.y-.55,ball.mesh.position.z-p.pos.z)<2.6)s=k;
      const grind=d>485.15&&d<497&&spine.alive;
      act(k-j,k-s,{grindHeld:grind,grindPressed:grind&&!held});
      held=grind;
      rode||=p.state==='grind'&&p.grindRail===spine.rail;
      assert.notEqual(p.state,'dead','grind run '+warm+' s at '+d);
    }
    assert.ok(rode&&!spine.alive&&!ball.alive&&distance()>=541,'ride and roll '+warm+' s');
    console.log('PASS moving spine catch, exit, then rolling skull at '+warm+' s.');
  }
  function swim(mode){
    const fish=enemy('skimmer');
    spawn(544.5,mode==='evade'?-2.5:0,mode==='attack'?.3:0);
    let j=-99,s=-99,water=false,rush=false;
    for(let k=0;k<620&&distance()<588&&p.state!=='dead';k++){
      if(mode!=='contact'&&distance()>(mode==='attack'?566:564)&&j<0)j=k;
      if(mode==='attack'&&s<0&&k-j<46&&p.state==='air'&&Math.abs(fish.group.position.z-p.pos.z)<2.2)s=k;
      const jump=k-j;
      act(jump,k-s,{jumpHeld:jump<3,jumpReleased:jump===3});
      water||=p.swimming;
      rush||=fish.state==='rush';
    }
    assert.ok(water&&rush,'swimming player and live rush');
    if(mode==='contact'){
      assert.ok(p.state==='dead'&&fish.alive,'head-on swim into the rush');
      assert.ok(p.enemyDeath?.hit==='skimmer'&&p.enemyDeath.overWater,'fatal swimming contact');
    }
    else assert.ok(p.grounded&&distance()>=588&&fish.alive===(mode==='evade'),'swim '+mode);
    console.log('PASS swimming '+mode+'.');
  }
  function face(){
    const shade=enemy('shade');
    spawn(599,-1);
    assert.equal(shade.state,'frozen');
    for(let i=0;i<65;i++)tick({moveY:-1});
    assert.equal(shade.state,'follow','turning away releases the pursuer');
    for(let i=0;i<24;i++)tick({moveY:1});
    assert.equal(shade.state,'frozen');
    for(let i=0;i<120&&shade.alive;i++){
      const close=Math.abs(shade.group.position.z-p.pos.z)<2.15;
      tick({moveY:1,spinPressed:close&&!p.spinning,spinHeld:close});
    }
    assert.ok(!shade.alive&&p.state!=='dead','stop then spin');
    console.log('PASS facing, pursuit, freeze and spin.');
  }
  function idol(){
    const idol=enemy('keeper');
    spawn(620);
    let shot=false,returned=false,stunned=false;
    for(let k=0;k<320&&idol.alive&&p.state!=='dead';k++){
      const ember=level.projectiles.find(pr=>pr.owner===idol);
      shot||=!!ember;
      returned||=!!ember?.reflected;
      stunned||=idol.state==='stunned';
      const spin=(!returned&&ember&&Math.abs(ember.mesh.position.z-p.pos.z)<1.8) ||
        (stunned&&distance()>627.6);
      tick({moveY:stunned?1:0,spinPressed:!!spin&&!p.spinning,spinHeld:!!spin});
    }
    assert.ok(shot&&returned&&stunned&&!idol.alive&&p.state!=='dead','return and follow-up');
    assert.equal(level.projectiles.length,0);
    console.log('PASS spin-returned ember followed by a fresh attack.');
  }
  try{
    scene.updateMatrixWorld(true);
    p.competitionMode=false;
    p.endlessDeaths=true;
    assert.equal(level.checkpoints.length,9);
    const only=process.argv.slice(2);
    for(const [name,test] of Object.entries({
      face,idol,swim:()=>['contact','attack','evade'].forEach(swim),
      grind:()=>[0,1,2,3,4,5].forEach(grind),bypass,
    }))if(!only.length||only.includes(name))test();
  }finally{level.dispose();}
},{levelEntry:placeholder,animationScheme:'D'});
