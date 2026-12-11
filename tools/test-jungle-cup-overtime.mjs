import assert from 'node:assert/strict';
import { withSkateRuntime, makeInput } from './jungle-cup-harness.mjs';
await withSkateRuntime(async ({ THREE, server, player, level, step, CONST }) => {
  const { JungleCupEvent } = await server.ssrLoadModule('/src/competition/event.ts');
  const fresh = () => { const e=new JungleCupEvent(()=>.5);e.startRun();e.stepPresentation(3);return e; };
  const event=fresh();
  assert.equal(event.stepRun(59.99,1234,true),false);
  assert.equal(event.overtime,false);
  assert.equal(event.stepRun(.02,1234,true),false);
  assert.equal(event.remaining,0);assert.equal(event.overtime,true);assert.equal(event.phase,'running');
  document.body.dataset={};document.head=document.createElement('head');
  const { CompetitionPresentation }=await server.ssrLoadModule('/src/competition/presentation.ts');
  const presentation=new CompetitionPresentation(()=>{});presentation.render(event);
  assert.ok(presentation.element.innerHTML.includes('0:00'),'overtime clock did not render zero');
  assert.ok(presentation.element.innerHTML.includes('FINAL COMBO'),'overtime HUD cue missing');
  for(let i=0;i<100;i++)assert.equal(event.stepRun(60,1234+i,true),false,'overtime imposed a duration limit');
  assert.equal(event.runs.length,0,'judges ran before the combo resolved');
  event.stepPresentation(600);assert.equal(event.overtime,true,'pause/presentation consumed overtime');
  assert.equal(event.stepRun(1/60,20000,true),false,'a current combo was cut off');
  assert.equal(event.stepRun(1/60,20000,false,false),false,'a bare air was cut off');
  assert.equal(event.stepRun(1/60,20000,false,true),true);
  assert.equal(event.phase,'finishing');assert.equal(event.runs.length,0);
  assert.equal(event.stepFinish(.6,true,true),true);
  assert.equal(event.runs[0].gameplayScore,20000,'final bank was not judged');
  assert.equal(event.remaining,0);assert.equal(event.overtime,false);
  assert.equal(event.stepRun(60,50000,true),false);assert.equal(event.runs.length,1,'run judged twice');
  event.stepPresentation(3);event.showStandings();event.startRun();
  assert.equal(event.remaining,60);assert.equal(event.overtime,false,'overtime leaked into next run');
  event.stepPresentation(3);assert.equal(event.stepRun(60,100,true),false,'old resolution latch leaked');
  const empty=fresh();assert.equal(empty.stepRun(60,456,false,false),false,'empty air was ended before landing');
  assert.equal(empty.stepRun(1/60,456,false,true),true);assert.equal(empty.phase,'finishing');
  const early=fresh();assert.equal(early.stepRun(60,0,true),false,'pre-buzzer bank blocked a later combo');

  const place=()=>{
    player.respawn(level,true,true,{position:new THREE.Vector3(0,.1,14),heading:new THREE.Vector3(0,0,-1)});
    player.groundHit=player.queryGround(level);player.rideNormal.copy(player.groundHit.normal);
    player.freeSkate=true;player.speed=12;player.onWipeout=()=>{};
    player.onComboBank=()=>{};player.onComboBail=()=>{};
  };
  const seedCombo=()=>{player.comboPoints=120;player.comboMult=3;player.comboHasTrick=true;player.comboLabels=['Manual'];player.comboTimer=.2;};
  // A real manual survives the buzzer; releasing it uses normal link grace,
  // and the ordinary bank callback closes the event with the final purse.
  place();seedCombo();player.manualing=1;player.points=1234;
  const manual=fresh();manual.remaining=.01;
  player.onComboBank=()=>{};player.onComboBail=()=>{};
  for(let i=0;i<12;i++){
    step(makeInput());assert.equal(manual.stepRun(CONST.fixedStep,player.points,player.competitionComboActive,player.competitionReadyToStop),false);
  }
  assert.equal(player.manualing,1);assert.equal(player.points,1234,'manual was forcibly cashed at zero');
  assert.equal(manual.remaining,0);assert.equal(manual.overtime,true);
  player.manualing=0;player.comboTimer=.1;
  for(let i=0;i<15&&manual.phase==='running';i++){
    step(makeInput());manual.stepRun(CONST.fixedStep,player.points,player.competitionComboActive,player.competitionReadyToStop);
  }
  assert.equal(manual.phase,'finishing');manual.stepFinish(.6,true,true);
  assert.equal(manual.phase,'judges');assert.equal(manual.runs[0].gameplayScore,1594);
  for (const manualType of [1, -1]) {
    place();
    step(makeInput());
    player.enterManual(manualType);
    player.score(100, 'Kickflip');
    const expected = player.points + player.comboPoints * player.comboMult;
    const finalManual = fresh();
    finalManual.stepRun(60, player.points, player.competitionComboActive);
    assert.ok(finalManual.overtime);
    const landingDirection = -manualType;
    player.balance = landingDirection * .995;
    player.balanceVel = landingDirection * 2;
    step(makeInput());
    assert.equal(player.points, expected);
    assert.ok(finalManual.stepRun(CONST.fixedStep, player.points, player.competitionComboActive, player.competitionReadyToStop));
    finalManual.stepFinish(.6, true, true);
    assert.equal(finalManual.runs[0].gameplayScore, expected, 'judges missed the four-wheel landing');
    assert.equal(finalManual.runs[0].bails, 0);
  }
  // Bail at zero loses only the pending combo, includes the last bail, and
  // cannot respawn into another extension of the already-ended run.
  place();seedCombo();player.points=1234;
  const bail=fresh();player.onWipeout=()=>bail.bail();player.onComboBail=()=>{};
  bail.stepRun(60,player.points,player.competitionComboActive);player.bail();
  assert.equal(player.competitionComboActive,false);
  assert.equal(bail.stepRun(CONST.fixedStep,player.points,player.competitionComboActive,player.competitionReadyToStop),false);
  for(let i=0;i<600&&bail.phase==='running';i++){step(makeInput());bail.stepRun(CONST.fixedStep,player.points,player.competitionComboActive,player.competitionReadyToStop);}
  assert.equal(bail.phase,'finishing');bail.stepFinish(.6,true,true);
  assert.equal(bail.runs[0].gameplayScore,1234);assert.equal(bail.runs[0].bails,1);
  // A protected wipeout that preserves the string is still the same combo.
  place();seedCombo();const protectedRun=fresh();
  protectedRun.stepRun(60,player.points,player.competitionComboActive);
  player.bail(true);
  assert.equal(player.competitionComboActive,true,'protected combo was cut off during recovery');
  assert.equal(protectedRun.stepRun(1/60,player.points,player.competitionComboActive),false);

  // An already-started flip is visible as a live combo before its award.
  place();player.state='air';player.grounded=false;player.airFromSkate=true;player.airGrav='board';
  assert.equal(player.competitionComboActive,false,'bare ollie invented a combo');
  player.flipT=.2;player.flipName='Kickflip';assert.equal(player.competitionComboActive,true,'pending flip lost at buzzer');
  player.bail();assert.equal(player.competitionComboActive,false);

  // A wipeout ends on foot, as on the Shopify page: nothing hands the board
  // back, and X with the stick mounts it again. (An older take recalls it.)
  const wipeout=()=>{
    place();player.speed=20;player.bail();assert.ok(player.bailTimeLeft>0);assert.equal(player.freeSkate,false);
    let recovered=false;
    for(let i=0;i<600;i++){
      step(makeInput());
      if(player.bailTimeLeft===0&&player.grounded){recovered=true;break;}
    }
    assert.ok(recovered,'neutral recovery never completed');
    assert.equal(player.totalDeaths,0);
  };
  wipeout();
  for(let i=0;i<60;i++)step(makeInput());
  assert.equal(player.freeSkate,false,'a wipeout handed the board back');
  // Off the board any other way, he is on foot until he mounts again: a
  // competition lets him walk, as a park does. A take from before they did
  // still recalls the board at once.
  const { setLegacyBoardRulesReplay } = await server.ssrLoadModule('/src/boardRulesPolicy.ts');
  place();player.throwBoard(true);player.freeSkate=false;player.boardSnapT=10;player.skateBlockT=10;
  step(makeInput());assert.equal(player.freeSkate,false,'a board put away was handed straight back');
  place();player.pos.y=5;player.prevPos.copy(player.pos);player.state='air';player.grounded=false;
  player.freeSkate=false;player.airFromSkate=false;player.airGrav='foot';player.vVel=-2;player.boardSnapT=10;
  step(makeInput());assert.equal(player.freeSkate,false,'a walker in the air was put on a board');
  assert.equal(player.airFromSkate,false);assert.equal(player.airGrav,'foot');
  setLegacyBoardRulesReplay(true);
  try{
    assert.equal(level.alwaysSkate,true,'an older take no longer holds him on the board');
    wipeout();
    assert.equal(player.freeSkate,true,'an older take got up from a wipeout on foot');assert.equal(player.boardSnapT,0);
    assert.equal(player.flyBoard,null,'loose board still owned the mounted rider');
    place();player.throwBoard(true);player.freeSkate=false;player.boardSnapT=10;player.skateBlockT=10;
    step(makeInput());assert.equal(player.freeSkate,true,'other board loss was not recalled');assert.equal(player.boardSnapT,0);
    place();player.pos.y=5;player.prevPos.copy(player.pos);player.state='air';player.grounded=false;
    player.freeSkate=false;player.airFromSkate=false;player.airGrav='foot';player.vVel=-2;player.boardSnapT=10;
    step(makeInput());assert.equal(player.freeSkate,true,'air recovery retained a foot state');
    assert.equal(player.airFromSkate,true);assert.equal(player.airGrav,'board');assert.equal(player.boardSnapT,0);
  }finally{setLegacyBoardRulesReplay(false);}
  // Abandon Ship works in a judged competition run as on any course: a second
  // jump in the air leaves the board, and the air lands on foot.
  place();player.chargeTimer=.4;player.chargedJump(CONST.fixedStep);
  step(makeInput({jumpHeld:true,jumpPressed:true}));
  for(let i=0;i<3;i++)step(makeInput({jumpHeld:true}));
  step(makeInput({jumpReleased:true}));
  assert.equal(player.lastJumpType,'Emergency Eject','a second jump in a competition air kept the board');
  assert.equal(player.freeSkate,false,'a competition air kept the rider on the board');
  for(let i=0;i<240&&!player.grounded;i++)step(makeInput());
  assert.equal(player.grounded,true,'the competition air never landed');assert.equal(player.freeSkate,false,'landed on the board');
  for(let i=0;i<240&&(player.isBailing||player.emergencyEjectLandingPending);i++)step(makeInput());
  // Circle+down is still a board grab, not the on-foot pancake slam.
  place();player.chargeTimer=.4;player.chargedJump(CONST.fixedStep);
  step(makeInput({moveY:-1,grabHeld:true,grabPressed:true}));
  assert.equal(player.slamActive,false);assert.equal(player.airFromSkate,true);assert.equal(player.grabPhase,'enter');
  // The park's vert release chain spends release three abandoning ship, as a
  // course's does. Real ramp takeoff is covered by test-vert-ollie-sequence.
  const {beginVertBoardRelease}=await server.ssrLoadModule('/src/vertBoardRelease.ts');
  place();player.pos.y=20;player.prevPos.copy(player.pos);
  player.state='air';player.grounded=false;player.airFromSkate=true;player.airGrav='board';player.vVel=2;
  beginVertBoardRelease(player.vertBoardRelease);
  for(let i=0;i<2;i++){step(makeInput({jumpHeld:true,jumpPressed:true}));step(makeInput({jumpReleased:true}));}
  assert.equal(player.vertBoardRelease.stage,3);assert.equal(player.freeSkate,false,'the competition vert release kept the board');
  console.log('PASS competition overtime: 100-minute extension, final bank/bail, safe landing/recovery before finishing, reset/pause, real manual linking and pending flips; a wipeout ending on foot (an older take recalling the board), and a second release or a vert third release that abandons ship.');
});
