import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import ts from 'typescript';
const fixture=await readFile(new URL('./test-game-flow-results.mjs',import.meta.url),'utf8');
const support=fixture.slice(fixture.indexOf('class FakeClassList'),fixture.indexOf('function findClass'));
const FakeElement=new Function('noop',support+'installHeadlessDom();return FakeElement;')(()=>{});
globalThis.HTMLInputElement=FakeElement;
FakeElement.prototype.click=function(){if(!this.disabled)for(const listener of this.listeners.get('click')??[])listener({target:this});};
const server=await createServer({appType:'custom',logLevel:'silent',server:{middlewareMode:true}});
try {
 await server.ssrLoadModule('/src/level.ts');
 const {GameFlowUI}=await server.ssrLoadModule('/src/gameFlowUI.ts');
 const {CampaignStore,CAMPAIGN_LEVELS:levels,CAMPAIGN_ISLANDS:islands,CAMPAIGN_BOSSES:bosses,campaignLevelById,campaignHasCourseRewards}=await server.ssrLoadModule('/src/campaign.ts');
 const {inputPrompts}=await server.ssrLoadModule('/src/inputPrompts.ts');
 const campaign=new CampaignStore();campaign.startEphemeral();const calls=[];
 const ui=new GameFlowUI(campaign,{onResume:()=>calls.push('resume'),onLevelSelect:id=>calls.push(id),getLevelSelectFocus:()=> 'shore-thing',getPlayMode:()=> 'classic',onAudioOptions(){}},{sfxVolume:1,musicVolume:1});
 const rowKeys=()=>ui.navButtons.filter(b=>b.dataset.levelKey).map(b=>b.dataset.levelKey);
 ui.showMapSection('level-select');
 assert.deepEqual(rowKeys(),['shore-thing']);
 assert.deepEqual(ui.levelSelectIslands().map(i=>i.id),['island-1']);
 assert.ok(ui.panel.querySelectorAll('.game-island-arrow').every(button=>button.disabled));
 ui.changeLevelSelectIsland(1);assert.equal(ui.levelSelectIsland,'island-1');
 ui.updateLevelSelectChoice('beachside-run',true);assert.equal(ui.levelSelectKey,'shore-thing','locked name entered the detail panel');
 ui.levelSelectKey='beachside-run';ui.playSelectedLevel();assert.deepEqual(calls,[]);
 campaign.setDebugUnlockAll(true);ui.refreshCampaignAvailability();
 assert.equal(ui.levelSelectIslands().length,islands.length);
 assert.equal(ui.levelSelectKeys().size,levels.length);
 ui.changeLevelSelectIsland(-1);ui.updateLevelSelectChoice('secret-5',true);
 assert.equal(ui.levelSelectPlay.disabled,false);
 ui.screen='confirm-level-select';campaign.setDebugUnlockAll(false);ui.refreshCampaignAvailability();
 assert.equal(ui.currentScreen,'level-select');
 assert.deepEqual(rowKeys(),['shore-thing']);
 assert.match(ui.levelSelectDetail.textContent,/TUTORIAL/);
 assert.equal(ui.levelSelectDetail.querySelectorAll('.game-reward-slot').length,0);
 campaign.commitClear('shore-thing',{crystal:false,boxGem:false,comboGem:false});
 ui.showMapSection('level-select');assert.deepEqual(rowKeys(),['shore-thing','treehouse-trail']);
 assert.match(ui.levelSelectDetail.textContent,/COURSE CLEAR/);
 campaign.commitClear('treehouse-trail-greybox',{crystal:false,boxGem:false,comboGem:false});
 ui.showMapSection('level-select');assert.deepEqual(rowKeys(),['shore-thing','treehouse-trail','beachside-run']);
 ui.updateLevelSelectChoice('beachside-run',true);ui.playSelectedLevel();assert.deepEqual(calls,['banana-bay-greybox']);
 ui.showPause({levelName:'Treehouse Trail',inWarpRoom:false});ui.openLevelSelect();ui.playSelectedLevel();assert.equal(ui.currentScreen,'confirm-level-select');
 ui.goBack();assert.equal(ui.currentScreen,'level-select');ui.goBack();assert.equal(ui.currentScreen,'pause');
 // The cup opens the next course. The final boss opens the next island.
 for(const key of islands[0].levelKeys.slice(0,-1))campaign.active.levels[key].cleared=true;
 campaign.commitCompetitionWin('motu-beach-invitational-greybox');
 assert.deepEqual(ui.levelSelectIslands().map(i=>i.id),['island-1']);
 campaign.commitClear('caldera-vert',{});
 ui.showMapSection('level-select');ui.changeLevelSelectIsland(1);
 assert.deepEqual(rowKeys(),['custard-creek']);
 campaign.commitClear('sunset-safari-greybox',{crystal:false,boxGem:false,comboGem:false});
 ui.render();assert.deepEqual(rowKeys(),['custard-creek','tribal-run']);
 campaign.commitClear('tribal-run-greybox',{crystal:true,boxGem:false,comboGem:false});
 ui.render();assert.deepEqual(rowKeys(),['custard-creek','tribal-run','waterfall-climb']);
 campaign.commitClear('waterfall-climb-greybox',{crystal:true,boxGem:false,comboGem:false});
 ui.render();assert.deepEqual(rowKeys(),['custard-creek','tribal-run','waterfall-climb','test-course']);
 for(const [key,name] of [['custard-creek','Current Affair'],['waterfall-climb','Slimewire Stream']]){
  ui.updateLevelSelectChoice(key,true);
  assert.ok(ui.levelSelectDetail.textContent.toUpperCase().includes(name.toUpperCase()),name);
  assert.doesNotMatch(ui.levelSelectDetail.textContent,/Grey Box|Sunset Safari|Waterfall Climb|-old version/i);
 }
 // Secret discovery is per slot: fifteen clear gems reveal Rolling Bones, not slot 1.
 // Temple of Embers, the five-gem course, was deleted with its slot, so fewer gems open nothing.
 campaign.startEphemeral();
 const gemCourses=levels.filter(d=>d.islandId!=='hidden-shores'&&campaignHasCourseRewards(d));
 for(const d of gemCourses.slice(0,14))campaign.active.levels[d.progressKey].boxGem=true;
 assert.ok(!ui.levelSelectIslands().some(i=>i.id==='hidden-shores'));
 for(const d of bosses)Object.assign(campaign.active.levels[d.progressKey],{cleared:true,cup:true});
 assert.ok(!ui.levelSelectIslands().some(i=>i.id==='hidden-shores'),'fourteen clear gems revealed Secret Island');
 campaign.active.levels[gemCourses[14].progressKey].boxGem=true;
 ui.showMapSection('level-select');ui.changeLevelSelectIsland(-1);
 assert.equal(ui.levelSelectIsland,'hidden-shores');assert.deepEqual(rowKeys(),['secret-4']);
 ui.levelSelectKey='secret-1';ui.render();assert.equal(ui.levelSelectKey,'secret-4','locked remembered selection leaked its preview');
 // Fully progressed fixtures expose every satisfied destination; the finale
 // stays hidden until the authored coloured gems are owned.
 for(const d of levels)Object.assign(campaign.active.levels[d.progressKey],{cleared:true,boxGem:true,timeMedal:'silver',cup:true});
 calls.length=0;ui.showMapSection('level-select');
 assert.equal(ui.levelSelectIslands().length,6);
 for(const island of islands) {
  const expected=island.levelKeys.filter(key=>key!=='secret-8');
  assert.equal(ui.levelSelectIsland,island.id);assert.deepEqual(rowKeys(),expected);
  for(const key of expected){
   const def=levels.find(d=>d.progressKey===key);
   if(def.inactive){
    const row=ui.navButtons.find(b=>b.dataset.levelKey===key),selected=ui.levelSelectKey;
    assert.equal(row.disabled,true);assert.equal(row.dataset.availability,'inactive');
    row.click();ui.updateLevelSelectChoice(key,true);
    assert.equal(ui.levelSelectKey,selected);assert.deepEqual(calls,[]);
    continue;
   }
   ui.updateLevelSelectChoice(key,true);assert.equal(ui.levelSelectKey,key);
   assert.equal(ui.levelSelectPlay.disabled,!campaign.levelPlayable(key));
   if(def.placeholder){assert.match(ui.levelSelectDetail.textContent,/COMING SOON/);assert.match(ui.levelSelectPreview.src,/coming-soon.svg$/);}
   if(!campaign.levelPlayable(key)){ui.playSelectedLevel();assert.deepEqual(calls,[],'placeholder destination launched');}
  }
  ui.changeLevelSelectIsland(1);
 }
 assert.equal(ui.levelSelectIsland,'island-1');
 // Inspection exposes the whole current roster, including the locked finale.
 const earnedSave=campaign.active;
 campaign.startEphemeral({unlockAll:true});ui.showMapSection('level-select');
 assert.equal(ui.levelSelectKeys().size,levels.length);assert.equal(ui.levelSelectIslands().length,6);
 ui.changeLevelSelectIsland(-1);assert.deepEqual(rowKeys(),islands[5].levelKeys);
 ui.updateLevelSelectChoice('secret-8',true);assert.match(ui.levelSelectDetail.textContent,/Unlocked · Coming soon/);
 assert.equal(ui.levelSelectPlay.disabled,true);
 campaign.startEphemeral();ui.showMapSection('level-select');assert.deepEqual(rowKeys(),['shore-thing']);
 Object.assign(campaign.active.levels,earnedSave.levels);
 // Completion and tier-owned reward models remain tied to stable IDs.
 for(const d of levels.filter(d=>!d.placeholder))Object.assign(campaign.active.levels[d.progressKey],{cleared:true,crystal:true,boxGem:true,timeMedal:'silver',bestTime:64.15,trialTimes:[64.15,68.3],cup:true});
 ui.showMapSection('level-select');ui.updateLevelSelectChoice('jungle',true);
 assert.deepEqual(rowKeys(),islands[0].levelKeys);
 assert.match(ui.levelSelectDetail.textContent,/1:04.15/);assert.equal(ui.levelSelectDetail.querySelectorAll('.game-reward-slot').length,4);
 assert.ok(ui.levelSelectDetail.querySelectorAll('.game-reward-slot').some(slot=>slot.dataset.reward==='green'));
 assert.ok(ui.levelSelectDetail.querySelectorAll('.game-reward-slot').some(slot=>slot.dataset.medal==='silver'));
 ui.updateLevelSelectChoice('jungle-cup',true);assert.match(ui.levelSelectDetail.textContent,/MOTU BEACH INVITATIONAL/);assert.doesNotMatch(ui.levelSelectDetail.textContent,/BEST TIMES/);
 ui.changeLevelSelectIsland(1);ui.updateLevelSelectChoice('test-course',true);ui.changeLevelSelectIsland(1);ui.changeLevelSelectIsland(-1);assert.equal(ui.levelSelectKey,'test-course');
 // Confirm edge and transition lock work on the new roster.
 const pad={id:'DualSense',mapping:'standard',connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))};
 inputPrompts.update(pad,false);calls.length=0;pad.buttons[0].pressed=true;
 ui.showMapSection('level-select');ui.update();assert.deepEqual(calls,[]);
 pad.buttons[0].pressed=false;ui.update();pad.buttons[0].pressed=true;ui.update();ui.update();assert.deepEqual(calls,['shore-thing']);
 ui.transitionActive=true;ui.playSelectedLevel();assert.equal(calls.length,1);ui.transitionActive=false;
 pad.buttons[0].pressed=false;ui.update();
 const {Input}=await server.ssrLoadModule('/src/input.ts');
 ui.showMapSection('level-select');assert.equal(ui.liveMapBackground,true);
 pad.buttons[17].pressed=true;ui.update();assert.equal(calls.at(-1),'resume','Touchpad did not close the map list');
 pad.buttons[17].pressed=false;ui.update();
 assert.equal(inputPrompts.resolve('mapLevelSelect').label,'Touchpad');
 assert.match(inputPrompts.resolve('mapLevelSelect').url,/P5_Touch_Pad/);
 inputPrompts.update({...pad,id:'DualShock 4'},false);assert.match(inputPrompts.resolve('mapLevelSelect').url,/P4_Touch_Pad_Stylized/);
 inputPrompts.update({...pad,id:'Xbox'},false);assert.equal(inputPrompts.resolve('mapLevelSelect').label,'View');
 // Gameplay input owns the Touchpad edge, including map travel and modal release guards.
 const input=new Input(true);input.pollGamepad=()=>pad;
 document.body.classList.add('world-map-active');
 pad.buttons[17].pressed=true;input.update();assert.equal(input.mapLevelSelectPressed,true);
 input.consumeEdges();input.update();assert.equal(input.mapLevelSelectPressed,false,'Touchpad repeats while held');
 input.armMenuReleaseGuard();input.update();assert.equal(input.mapLevelSelectPressed,false);
 pad.buttons[17].pressed=false;input.update();pad.buttons[17].pressed=true;input.update();assert.equal(input.mapLevelSelectPressed,true);
 input.consumeEdges();pad.buttons[17].pressed=false;input.update();document.body.classList.remove('world-map-active');pad.buttons[17].pressed=true;input.update();assert.equal(input.mapLevelSelectPressed,false,'map shortcut leaks into gameplay');
 // Touch an unlocked planned row to inspect it, then launch each built Uga course, the Maynard Quay boss and the final one.
 inputPrompts.update(null,true);calls.length=0;ui.showMapSection('level-select');
 for(let i=0;i<5;i++)ui.changeLevelSelectIsland(1);
 const planned=ui.navButtons.find(b=>b.dataset.levelKey==='secret-7');planned.click();
 assert.equal(ui.levelSelectKey,'secret-7');assert.match(ui.levelSelectDetail.textContent,/COMING SOON/);assert.deepEqual(calls,[]);
 for(const {progressKey:key,levelId:id,islandId} of bosses){
  const island=islands.findIndex(i=>i.id===islandId);
  calls.length=0;ui.showMapSection('level-select');for(let i=0;i<island;i++)ui.changeLevelSelectIsland(1);
  ui.updateLevelSelectChoice(key,true);assert.match(ui.levelSelectDetail.textContent,/BOSS DEFEATED/);assert.doesNotMatch(ui.levelSelectDetail.textContent,/COMING SOON|BEST TIMES/);assert.ok(ui.levelSelectPreview.src.endsWith(`/level-previews/${id}.jpg`),ui.levelSelectPreview.src);
  ui.navButtons.find(b=>b.dataset.levelKey===key).click();assert.deepEqual(calls,[id]);
 }
 for(const [key,id] of [['custard-creek','sunset-safari-greybox'],['tribal-run','tribal-run-greybox'],['waterfall-climb','waterfall-climb-greybox'],['test-course','test']]){
  calls.length=0;ui.showMapSection('level-select');ui.changeLevelSelectIsland(1);
  ui.navButtons.find(b=>b.dataset.levelKey===key).click();assert.deepEqual(calls,[id]);
 }
 ui.showMapSection('level-select');ui.panel.querySelector('.game-map-close').click();assert.equal(calls.at(-1),'resume');
 ui.levelSelectKey='nightworks';ui.levelSelectIsland='island-5';campaign.startEphemeral();ui.playSelectedLevel();assert.equal(calls.at(-1),'resume','stale completion launched a locked level after replacing save');
 ui.render();assert.equal(ui.levelSelectIsland,'island-1');assert.deepEqual(rowKeys(),['shore-thing']);assert.equal(ui.levelSelectKey,'shore-thing');assert.match(ui.levelSelectPreview.src,/shore-thing.jpg$/);
 // A touch switch out of gameplay still requires confirmation and supports cancel.
 calls.length=0;ui.showPause({levelName:'Treehouse Trail',inWarpRoom:false});ui.openLevelSelect();
 ui.navButtons.find(b=>b.dataset.levelKey==='shore-thing').click();
 assert.equal(ui.currentScreen,'confirm-level-select');assert.deepEqual(calls,[]);
 ui.navButtons.find(b=>b.textContent==='CANCEL').click();assert.equal(ui.currentScreen,'level-select');
 ui.navButtons.find(b=>b.dataset.levelKey==='shore-thing').click();
 ui.navButtons.find(b=>b.textContent==='SWITCH LEVEL').click();assert.deepEqual(calls,['shore-thing']);
 inputPrompts.update(null,false);
 // Execute the real host callback: locked levels cannot launch, and a
 // gameplay switch carries the run-forfeit flag into the existing transition.
 const main=await readFile(new URL('../src/main.ts',import.meta.url),'utf8');
 const ast=ts.createSourceFile('main.ts',main,ts.ScriptTarget.Latest,true);
 const fn=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='selectLevelFromMenu');
 const code=ts.transpileModule(fn.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 for(const unlocked of [false,true])for(const isCampaignMap of [false,true]){
   const events=[];
   const handler=new Function('campaignLevelById','campaign','guardGameplayFromMenu','level','current','enterCampaignLevel',code+';return selectLevelFromMenu;')(
     campaignLevelById,{levelPlayable:()=>unlocked},()=>events.push('guard'),{isCampaignMap},{id:isCampaignMap?'warproom':'treehouse-trail-greybox'},(id,forfeit)=>events.push([id,forfeit]));
   handler('treehouse-trail-greybox');
   assert.deepEqual(events,unlocked?['guard',['treehouse-trail-greybox',!isCampaignMap]]:[]);
 }
 // An old standalone discovery appears immediately in every collection menu,
 // without granting clear gems, crystals, clears or any other colour.
 const {colouredGemCollection,ColouredGemCollection,COLOURED_GEM_STORAGE_KEY}=await server.ssrLoadModule('/src/colouredGems.ts');
 campaign.startEphemeral({unlockAll:true});ui.showMapSection('level-select');
 for(let i=0;i<4;i++)ui.changeLevelSelectIsland(1);
 ui.updateLevelSelectChoice('bryce-canyon',true);
 const yellow=()=>ui.levelSelectDetail.querySelectorAll('.game-reward-slot').find(slot=>slot.dataset.reward==='yellow');
 assert.equal(ui.levelSelectDetail.querySelectorAll('.game-reward-slot').length,4);
 assert.equal(yellow().dataset.earned,'false');assert.match(yellow().getAttribute('aria-label'),/Yellow gem empty socket/);
 const before=structuredClone(campaign.active);
 assert.equal(colouredGemCollection.collect('bryce-canyon','yellow'),true);
 ui.updateLevelSelectChoice('bryce-canyon',true);assert.equal(yellow().dataset.earned,'true');
 assert.equal(campaign.colouredGemEarned('bryce-canyon'),true);
 assert.deepEqual(campaign.active,before,'menu projection mutated course progress');
 const card=ui.progressCard(),coloured=card.querySelector('.game-coloured-sockets');
 assert.deepEqual(coloured.children.map(n=>n.dataset.reward),['yellow','red','blue','green','purple']);
 assert.deepEqual(coloured.children.map(n=>n.dataset.earned),['true','false','false','false','false']);
 assert.equal(card.querySelector('.game-progress-grid').querySelectorAll('.game-reward-slot').length,4);
 assert.equal(campaign.totals().gems,0);assert.equal(campaign.totals().colouredGems,1);assert.equal(campaign.totals().maxColouredGems,3);
 ui.changeLevelSelectIsland(-1);ui.updateLevelSelectChoice('maynard-boss',true);
 assert.match(ui.levelSelectDetail.textContent,/JUNGLE'S EDGE/);
 assert.ok(ui.levelSelectDetail.querySelectorAll('.game-reward-slot').some(slot=>slot.dataset.reward==='blue'));
 const oldRecord=JSON.stringify({v:1,discoveries:[['bryce-canyon','yellow']]});
 assert.equal(new ColouredGemCollection({getItem:key=>key===COLOURED_GEM_STORAGE_KEY?oldRecord:null,setItem(){throw Error('read only');}}).has('bryce-canyon','yellow'),true);
 console.log('PASS level discovery, navigation and launch guards; separate coloured-gem sockets, existing discovery ownership and unchanged ordinary rewards.');
} finally {await server.close();}

process.exit(0);
