import assert from 'node:assert/strict';
import {withSkateRuntime,makeInput} from './jungle-cup-harness.mjs';

// What a kite route draws of its close calls and its deaths: each fatal kind has a performance of its own and gives him
// back to the course, a close call leaves nothing behind it, and the run is the same to the last bit with none of it
// drawn. It has a bench of its own, one hazard to a stretch, so the grey box can be redrawn without touching this.
const FLOOR=20,KINDS=['wall','trip','scrape','crush','sand','fall','hit','balance'];
const box=(t,from,to,s,x=0,y=0,more={})=>({t,p:[x,FLOOR+y,-(from+to)/2],s:[s[0],s[1],to-from],tex:'solid',color:'#bbbbbb',...more});
const road=(from,to,x=0,w=14)=>box('platform',from,to,[w,1],x,-.5);
const bench={v:1,name:'Kite drama bench',spawn:[0,FLOOR+.2,-4],killY:-20,kiteTow:true,
  kiteRoute:{path:[[0,FLOOR,0],[0,FLOOR,-1100]],release:1000,wind:.45,fall:9,flights:[{at:[800,1002]}]},
  components:[road(-20,440),road(440,540,-4,6),road(620,800),road(990,1110),
    box('wall',100,102,[14,6]),box('wall',200,201.6,[14,.9]),box('wall',250,350,[1,6],-7),
    {t:'crusher',p:[0,FLOOR,-400],s:[5.2,2.4,3.6],supports:true,cycle:3.8,phase:0},
    {t:'mesh',p:[3,FLOOR,-490],vertices:[-4,0,50,6,0,50,-4,0,-50,6,0,-50],indices:[0,1,2,1,3,2],beachSand:true,edgeGrinding:false,tex:'solid',color:'#e6d6ab'},
    {t:'rail',p:[0,FLOOR+1.1,-650],pts:[[0,0,0],[0,-25,0],[0,-50,0],[0,-75,0]]},
    {t:'enemy',p:[0,FLOOR,-770],foe:'grunt',range:.01,speed:.01},
    {t:'gate',p:[0,FLOOR,-1090],yaw:0}]};
const middle=p=>({moveX:Math.max(-1,Math.min(1,-p.pos.x))});
// Where to start, how far to one side, how to steer, and anything the hazard needs to be told.
const RUNS={
  wall:[60],trip:[160],scrape:[256,-4,()=>({moveX:-1})],sand:[452,3,()=>({moveX:.3})],fall:[545],hit:[735,0,middle],
  balance:[646,0,(p,i)=>({moveX:p.state==='grind'?1:0,grindHeld:true,grindPressed:i%5===0&&p.state!=='grind'}),1.4],
  // (held up until he is a step short of it, and then let go)
  crush:[360,0,(p,i,level)=>{const c=level.crushers[0],near=400-p.kiteD<2.3;if(i===0)c.sprung=false;
    if(!c.sprung){c.phase=(((near?.40:.2)*c.cycle-level.time)%c.cycle+c.cycle)%c.cycle;c.sprung=near;}return middle(p);}],
};
const report={deaths:{},close:{}};

const entry={levelEntry:{id:'kite-drama-bench',name:bench.name,data:bench}};
const drive_=({level,player:p,CONST})=>{
  p.competitionMode=p.endlessDeaths=false;
  assert.ok(level.kiteRoute,'the bench is a kite route');
  const place=(d,x=0,up=.2)=>{level.currentSpawn.set(x,FLOOR+up,-d);p.lives=99;p.respawn(level,false);p.kiteMotion.reset(17);level.time=0;};
  const tick=(o={})=>{const input=makeInput({spinPressed:!p.kiteDiagnostics?.started,...o});p.step(CONST.fixedStep,input,level);level.update(CONST.fixedStep);input.consumeEdges();};
  return {place,tick};
};
// The run is the same with none of it drawn. The two are given a world each, for what he touches is measured from his
// body, and that carries its breathing over from one life to the next.
const SCRIPT=[[60],[256,-4,i=>({moveX:i<44?-1:i<70?1:-1})],[452,3,i=>({moveX:i<34?.3:-1})],[430,3.4,i=>({moveX:i%90<45?.5:-.5})],[545],[735],
  [805,0,i=>({moveX:Math.sin(i/28)>0?1:-1,jumpHeld:i%150>110})],[646,0,i=>({moveX:Math.sin(i/9),grindHeld:true,grindPressed:i%5===0}),1.4]];
const trace=(on,{level,player:p,CONST})=>{
  const {place,tick}=drive_({level,player:p,CONST}),out=[],seen=new Set();
  place(10);tick();p.kiteStage.on=on;
  for(const [d,x=0,drive=()=>({}),up=.2] of SCRIPT){place(d,x,up);
    for(let i=0;i<360;i++){tick(drive(i));const {closeKind,fatalKind}=p.kiteDrama;if(closeKind)seen.add(closeKind);if(fatalKind)seen.add(fatalKind);
      out.push([d,i,p.state,closeKind,fatalKind,p.pos.x,p.pos.y,p.pos.z,p.speed,p.vVel,p.lives].join());}}
  p.kiteStage.on=true;return {out,seen:[...seen].sort()};
};
let drawn;const {random}=Math;Math.random=()=>.5;

await withSkateRuntime(async({server,THREE,Level,level,player:p,CONST})=>{
  drawn=trace(true,{level,player:p,CONST});Math.random=random;
  const {place,tick}=drive_({level,player:p,CONST});
  const pose=()=>{const out=[];p.bodyGroup.traverse(n=>out.push(...n.position.toArray(),n.quaternion.x,n.quaternion.y,n.quaternion.z,n.quaternion.w,...n.scale.toArray()));return out;};
  // Whatever is drawn is off him again before the game next looks at him, dead or alive.
  const stage=p.kiteStage,{present,restore,reset}=stage;let before=null,left=0,undone=0;
  stage.present=function(...a){before=pose();return present.apply(this,a);};
  stage.reset=function(...a){before=null;return reset.apply(this,a);};
  stage.restore=function(...a){const r=restore.apply(this,a);
    if(before){pose().forEach((v,i)=>left=Math.max(left,Math.abs(v-before[i])));undone++;before=null;}return r;};
  const finite=label=>p.bodyGroup.traverse(n=>assert.ok(Number.isFinite(n.quaternion.x+n.quaternion.w+n.position.x+n.position.y+n.position.z+n.scale.x),`${label}: ${n.name||n.type} is somewhere`));
  const held=()=>{const k=p.kiteVisual;return k&&p.kiteTowing?Math.max(...k.gripErrors):0;};
  // However far he is stretched he is in one piece: a bone goes from its joint to the next, his socks go down to his
  // shoes and his shorts as far along the thigh as they did. A hand that has hold of the bar is closed round it.
  const {directStretchableBones,stretchableBoneLengthScale}=await server.ssrLoadModule('/src/character/stretchableBone.ts');
  const named=name=>{const node=p.bodyGroup.getObjectByName(name);assert.ok(node,`he has a ${name}`);return node;},box3=new THREE.Box3();
  let stretched=1,shortest=1,closed=0;
  const whole=label=>{for(const side of ['right','left']){
    for(const [from,to] of [['shoulder','elbow'],['elbow','wrist'],['hip','knee'],['knee','ankle']]){
      const bone=directStretchableBones(named(`${from}-${side}`))[0],drawn=bone.metadata.baseLength*stretchableBoneLengthScale(bone),apart=Math.abs(named(`${to}-${side}`).position.y);
      assert.ok(Math.abs(drawn-apart)<.004,`${label}: his ${side} ${from} is ${drawn.toFixed(3)} m long and the ${to} ${apart.toFixed(3)} m away`);
      if(from==='knee'){stretched=Math.max(stretched,apart/.353);shortest=Math.min(shortest,apart/.353);}}
    const sock=named(`sock-${side}`),ankle=named(`ankle-${side}`).position.y;sock.updateMatrix();
    const end=box3.setFromBufferAttribute(sock.geometry.attributes.position).applyMatrix4(sock.matrix).min.y;
    assert.ok(Math.abs(end-ankle)<.012,`${label}: his ${side} sock ends ${(end-ankle).toFixed(3)} m off his shoe`);}};
  const grips=(label,hands)=>hands.forEach((on,i)=>{if(!on)return;closed++;
    const curl=named(`finger-middle-proximal-${i?'left':'right'}`).rotation.x;assert.ok(curl>.5,`${label}: his ${i?'left':'right'} hand is closed on the bar (${curl.toFixed(2)})`);});

  // Every way to go: its own performance, moving as it should, and the course back afterwards.
  for(const kind of KINDS){
    const [d,x=0,drive=()=>({}),up=.2]=RUNS[kind];place(d,x,up);
    let i=0;for(;i<600&&p.state!=='dead';i++)tick(drive(p,i,level));
    assert.equal(p.state,'dead',`${kind}: he is killed (at ${p.kiteD.toFixed(1)})`);
    assert.equal(p.kiteDrama.fatalKind,kind,`${kind}: reported as itself`);
    const wreck=p.kiteStage.wreck;
    assert.ok(wreck.active&&wreck.kind===kind,`${kind}: has the performance of its own, not ${wreck.kind}`);
    const from=new THREE.Vector3(...wreck.diagnostics.hips),phases=new Set();let far=0,frames=0,gone=-1;
    while(p.state==='dead'&&frames<400){tick();frames++;if(p.state!=='dead')break;finite(kind);
      const w=wreck.diagnostics;phases.add(w.phase);if(!w.broken)whole(kind);grips(kind,w.held);
      if(kind==='wall'&&frames===12)assert.ok(w.hips[2]>-100&&w.hips[2]<-99.5,`flat to the wall (${(w.hips[2]+100).toFixed(2)} m from it)`);far=Math.max(far,from.distanceTo(new THREE.Vector3(...w.hips)));
      if(gone<0&&!w.held[0]&&!w.held[1])gone=frames;}
    assert.ok(frames>90&&frames<200,`${kind}: he is put back, after ${frames} steps`);
    assert.ok(far>.5,`${kind}: he goes somewhere (${far.toFixed(2)} m)`);
    assert.ok(phases.size>=2,`${kind}: contact and what comes of it`);
    assert.ok(gone>=0&&gone<100,`${kind}: the kite gets away (${gone})`);
    assert.ok(!wreck.active&&p.kiteStage.still,`${kind}: nothing of it is left on him`);
    for(let k=0;k<30;k++)tick();
    assert.notEqual(p.state,'dead',`${kind}: and he plays on`);
    report.deaths[kind]={after:i,frames,metres:+far.toFixed(2),letsGo:gone};
  }

  // In the air under the kite a blow leaves him by one hand first.
  place(815);for(let i=0;i<60;i++)tick();
  assert.ok(p.kiteSwing.active,'he swings');
  p.blastCheck=function(){delete p.blastCheck;p.die('contact',p.pos.clone().addScaledVector(p.axisL,-1));};tick();
  assert.equal(p.kiteDrama.fatalKind,'hit');assert.equal(p.kiteDrama.fatalSide,1,'thrown away from what hit him');
  let one=0;while(p.state==='dead'){tick();const h=p.kiteStage.wreck.diagnostics.held;if(p.state==='dead'&&h[0]!==h[1])one++;}
  assert.ok(one>25,`hung by one hand for ${one} steps`);report.deaths.hitAloft={oneHand:one};

  assert.ok(stretched>1.2&&shortest<.98,`drawn out and pressed short along the way (${shortest.toFixed(2)} to ${stretched.toFixed(2)})`);
  report.onePiece={shin:[+shortest.toFixed(2),+stretched.toFixed(2)],handsClosed:closed};

  // Told 'wall' where there is only the side of one, he goes along that and never into it.
  place(256,-4);for(let i=0;i<200&&!(p.kiteDrama.scrapeSide&&p.kiteDrama.scrapeSeconds>.1);i++)tick({moveX:-1});
  assert.ok(p.kiteDrama.scrapeSide,'he is along the wall');
  p.blastCheck=function(){delete p.blastCheck;p.kiteDrama.fatal('wall',0);p.die('wall');};tick({moveX:-1});
  assert.equal(p.kiteDrama.fatalKind,'wall');assert.equal(p.kiteStage.wreck.kind,'scrape','ground along what is beside him');
  let nearest=Infinity;while(p.state==='dead'){const w=p.kiteStage.wreck.diagnostics;if(!w.broken)whole('beside');nearest=Math.min(nearest,w.hips[0]+6.5);tick();}
  assert.ok(nearest>0&&nearest<.7,`against it, not through it (${nearest.toFixed(2)} m)`);report.beside=+nearest.toFixed(2);

  // Close calls: seen, and then gone to exactly nothing, with him drawn as the game posed him.
  for(const kind of ['clip','lip','sand','landing','kick','dismount']){
    const aloft=kind==='kick',foot=kind==='dismount';
    place(foot?985:aloft?815:10);
    for(let i=0;i<(foot?200:50)&&!(foot&&!p.kiteTowing);i++)tick();
    if(!foot){p.kiteStage.reset();p.kiteDrama.close(kind,1,1);if(kind==='landing'){p.kiteStage.landAge=0;p.kiteStage.landForce=1;}}
    else assert.equal(p.kiteDrama.closeKind,'dismount','let go of in mid-air');
    let most=0,steps=0,grip=0;
    const rest=aloft?null:()=>p.kiteStage.still;
    for(;steps<240;steps++){tick();finite(kind);const {wreck:_,still:__,...c}=p.kiteStage.diagnostics;
      most=Math.max(most,...Object.values(c).map(Math.abs),p.kiteStage.flipTurn&&foot?p.kiteStage.flipTurn:0);if(kind!=='clip')grip=Math.max(grip,held());
      if(steps>20&&rest?.())break;}
    assert.ok(most>.1,`${kind}: can be seen (${most.toFixed(3)})`);
    if(!aloft){assert.ok(steps<200&&p.kiteStage.still,`${kind}: over in ${steps} steps, and all of it`);
      tick();const drawn=pose();p.kiteStage.restore();assert.deepEqual(pose(),drawn,`${kind}: then he is the game's own pose, joint for joint`);}
    assert.ok(grip<.02,`${kind}: his hands stay on the bar (${grip.toFixed(4)})`);
    report.close[kind]={steps,most:+most.toFixed(3),grip:+grip.toFixed(4)};
  }
  assert.ok(left<1e-9&&undone>1500,`all of it comes off again (${left} over ${undone} steps)`);report.undone=undone;
  stage.present=present;stage.reset=reset;stage.restore=restore;

  // Knocked round one corner into the next he only catches the end of a wall: what he is flattened on is the wall.
  const EDGE=-.6,FACE=-62.7,corner=new Level(new THREE.Scene(),{id:'kite-corner',name:'Corner',data:{v:1,name:'Corner',spawn:[0,.2,-20],killY:-10,kiteTow:true,
    kiteRoute:{path:[[0,0,0],[0,0,-300]],release:290,wind:.45,fall:9},
    components:[{t:'platform',p:[0,-.5,-140],s:[14,1,320]},{t:'wall',p:[2.2,0,-60.5],s:[4,6,1]},{t:'wall',p:[EDGE+2.5,0,FACE-.5],s:[5,6,1]},{t:'gate',p:[0,0,-290]}]}});
  try{
    p.respawn(corner,true);p.kiteMotion.reset(17);p.lives=9;let clipped=false;
    const step=(o={})=>{p.step(CONST.fixedStep,makeInput(o),corner);corner.update(CONST.fixedStep);};
    for(let i=0;i<400&&p.state!=='dead';i++){clipped||=p.kiteDrama.closeKind==='clip';step({spinPressed:!p.kiteDiagnostics?.started,moveX:clipped?0:middle(p).moveX});}
    assert.ok(clipped&&p.kiteDrama.fatalKind==='wall','round the first and into the second');
    const caught=p.pos.x-EDGE;assert.ok(caught<-.05&&caught>-.5,`by the shoulder: the middle of him goes past the end of it (${caught.toFixed(2)})`);
    for(let i=0;i<14;i++)step();
    const [x,,z]=p.kiteStage.wreck.diagnostics.hips;assert.equal(p.kiteStage.wreck.kind,'wall');
    assert.ok(x>EDGE&&x<EDGE+.5&&z>FACE&&z<FACE+.5,`his chest is on it (${(x-EDGE).toFixed(2)} m in, ${(z-FACE).toFixed(2)} m off)`);
    report.corner={caught:+caught.toFixed(2),flattened:+(x-EDGE).toFixed(2)};
  }finally{corner.dispose();}

  // A kite tow with no route keeps the ending it has always had.
  const plain=new Level(new THREE.Scene(),{id:'kite-plain',name:'Plain tow',data:{v:1,name:'Plain tow',spawn:[0,.2,0],killY:-10,kiteTow:true,
    components:[{t:'platform',p:[0,-.5,-100],s:[14,1,240]},{t:'wall',p:[0,0,-40],s:[14,6,2]},{t:'gate',p:[0,0,-200]}]}});
  try{
    p.respawn(plain,true);p.kiteMotion.reset(17);p.lives=9;
    for(let i=0;i<400&&p.state!=='dead';i++){const input=makeInput({spinPressed:!p.kiteDiagnostics?.started});p.step(CONST.fixedStep,input,plain);plain.update(CONST.fixedStep);}
    assert.equal(p.state,'dead');assert.ok(!p.kiteStage?.wreck.active,'no route, no performance');
    assert.equal(p.breakApart.diagnostics.style,'kite-collapse');report.plain=p.breakApart.diagnostics.style;
  }finally{plain.dispose();}
},entry);

Math.random=()=>.5;
await withSkateRuntime(async runtime=>{
  const plain=trace(false,runtime);
  drawn.out.forEach((step,i)=>assert.equal(step,plain.out[i],`step ${i} goes as if none of it were drawn`));
  report.sameSteps=drawn.out.length;report.met=drawn.seen;
},entry);
Math.random=random;
console.log(JSON.stringify(report,null,1));
