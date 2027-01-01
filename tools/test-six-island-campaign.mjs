import {campaignTestModule} from './campaign-test-module.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const memory=new Map();
globalThis.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};
const code=await campaignTestModule();
const c=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const {CampaignStore,CAMPAIGN_LEVELS:levels,CAMPAIGN_ISLANDS:islands,CAMPAIGN_BOSSES:bosses,campaignLevelByKey:byKey}=c;
// Each main route has exactly one boss at the end. Competitions gate the next
// course with a trophy and never substitute for an island boss.
const playable=levels.filter(d=>!d.placeholder);
const mainIslands=islands.filter(i=>i.id!=='hidden-shores');
assert.deepEqual(bosses.map(d=>d.progressKey),mainIslands.map(i=>i.levelKeys.at(-1)));
assert.deepEqual(bosses.map(d=>d.levelId),['caldera-vert','king-tide','rusty-rails','the-last-straw','utu-boys']);
assert.equal(byKey('ghost-train').name,'Petra Fye');
assert.equal(byKey('country-club').levelId,'pier-pressure');
assert.equal(c.campaignLevelById('country-club'),null);
assert.equal(byKey('secret-6'),null);
assert.equal(c.campaignLevelById('coconut-cart-rally'),null);
assert.deepEqual(byKey('secret-7').unlockAfter,['secret-5']);
assert.deepEqual(byKey('rumblewater-run').unlockAfter,['waterpark-cup']);
assert.deepEqual(byKey('slipstream').unlockAfter,['rumblewater-run']);
assert.deepEqual(byKey('waterpark-cup').unlockAfter,['codex-switchback']);
assert.deepEqual(byKey('maynard-course-5').unlockAfter,['rooftop-relay']);
assert.deepEqual(byKey('maynard-boss').unlockAfter,['maynard-course-5']);
assert.equal(new Set(levels.map(d=>d.levelId)).size,levels.length);
assert.equal(new Set(levels.map(d=>d.progressKey)).size,levels.length);
assert.deepEqual(c.validateCampaignMapGraph(),[]);
assert.equal(c.CAMPAIGN_MAP_EDGES.length,levels.length-1);
const path=new CampaignStore();path.startEphemeral();
const mainRoute=playable.filter(d=>d.islandId!=='hidden-shores');
for(const [index,level] of mainRoute.entries()){
 assert.deepEqual(mainRoute.filter(d=>path.levelPlayable(d.levelId)&&!path.levelProgress(d.levelId).cleared),[level],level.name+' should be the next stop');
 if(level.competition){
  assert.ok(!level.boss);
  path.recordLevelFinished(level.levelId);
  assert.equal(path.levelPlayable(mainRoute[index+1].levelId),false,'a loss opened the next stop');
  path.commitCompetitionWin(level.levelId);
 }else path.commitClear(level.levelId,{crystal:false,boxGem:false,comboGem:false});
}
// IDs in old point arrays are reserved even when the course is no longer assigned.
for(const [key,index] of [['jungle',0],['test-course',1],['sky-bridge',2],['island-hopper',7],['codex-switchback',9],['treehouse-trail',12],['crab-chief',23],['ghost-train',24],['rumblewater-run',27]])assert.equal(c.campaignMapPointIndex(key),index);
// Untouched older editor captures adopt new positions; authored custom points survive.
const oldPoints=[[-151,22,0,1.35],[-111,22,0,4],[-71,22,0,6],[-47,22,0,3],[-111,-1,0,9],[48,16,0,1.35],[67,14,0,1.75],[86,14,0,2.4],[122,14,0,3.1],[104,14,0,2.8],[67,26,0,2.3],[-31,22,0,3.8],[-175,22,0,1.35],[67,4,0,6],[90,4,0,12],[143,29,0,2.1],[157,34,0,2.4],[171,29,0,3.1],[-81,-1,0,10],[-151,7,0,7],[-131,7,0,11],[294,14,0,1.4],[322,14,0,3],[350,14,0,2],[322,34,0,6],[-111,46,0,2.4],[-47,-1,0,11],[-96,65,0,2.5]];
const currentPoints=c.CAMPAIGN_MAP_HUBS.map(d=>[d.mapPosition[0],d.mapPosition[2],0,d.mapPosition[1]]);
for(const count of [11,12,13,14,28])assert.deepEqual(c.migrateCampaignMapPoints(oldPoints.slice(0,count)),currentPoints);
const beforeReorder=oldPoints.slice(0,13).map(point=>[...point]);
beforeReorder[8]=[104,14,0,3.1];beforeReorder[9]=[-71,-1,0,11];
for(const count of [12,13]){
 assert.deepEqual(c.migrateCampaignMapPoints(beforeReorder.slice(0,count)),currentPoints);
 const swapped=structuredClone(beforeReorder.slice(0,count));[swapped[3],swapped[4]]=[swapped[4],swapped[3]];
 assert.deepEqual(c.migrateCampaignMapPoints(swapped),currentPoints);
}
const beforeDeadwater=structuredClone(oldPoints);beforeDeadwater[13]=[86,4,0,6];beforeDeadwater[14]=[109,4,0,12];
assert.deepEqual(c.migrateCampaignMapPoints(beforeDeadwater),currentPoints);
const customPoints=structuredClone(oldPoints);customPoints[0][0]+=3;
assert.equal(c.migrateCampaignMapPoints(customPoints),customPoints);
assert.equal(c.migrateCampaignMapPoints(currentPoints),currentPoints);
const preSwap = structuredClone(currentPoints);
const tracks = c.campaignMapPointIndex('hollowwake-descent'), river = c.campaignMapPointIndex('rumblewater-run');
[preSwap[tracks], preSwap[river]] = [preSwap[river], preSwap[tracks]];
assert.deepEqual(c.migrateCampaignMapPoints(preSwap),currentPoints);
preSwap[river][0] += .01;
assert.equal(c.migrateCampaignMapPoints(preSwap),preSwap,'preserve edited positions across the chase swap');
// Actual published captures retain stable point identities while the two
// course positions exchange slots. A local map edit must remain untouched.
const previousMotu=JSON.parse(await readFile(new URL('./fixtures/motu-before-ripcord-reorder.json',import.meta.url),'utf8'));
for(const version of previousMotu.versions){
 assert.deepEqual(c.migrateCampaignMapPoints(version.points),currentPoints,version.revision+': stock map did not adopt reordered slots');
 for(const index of [0,27,12]){
  const edited=structuredClone(version.points);edited[index][0]+=.01;
  assert.equal(c.migrateCampaignMapPoints(edited),edited,'authored map coordinates changed');
 }
}
// Adding Dusty Road must append its map identity, preserve every old hub and
// upgrade only an untouched stock map. Saved authored map points remain exact.
const beforeDusty=JSON.parse(await readFile(new URL('./fixtures/campaign-before-dusty-road.json',import.meta.url),'utf8'));
assert.deepEqual(c.CAMPAIGN_MAP_HUBS.slice(0,beforeDusty.keys.length).map(h=>h.progressKey),
 beforeDusty.keys.map(key=>key==='secret-6'?'king-tide':key));
assert.equal(c.campaignMapPointIndex('shore-thing'),beforeDusty.keys.length+1);
assert.equal(c.campaignMapPointIndex('secret-6'),-1);
assert.equal(c.campaignMapPointIndex('bryce-canyon'),beforeDusty.keys.length);
assert.deepEqual(c.migrateCampaignMapPoints(beforeDusty.points),currentPoints);
const editedDustyMap=structuredClone(beforeDusty.points);editedDustyMap[37][0]+=.01;
assert.equal(c.migrateCampaignMapPoints(editedDustyMap),editedDustyMap);
// Factory Fuss and Temple of Embers were deleted with their slots: their map
// identities stay reserved, and the trail runs straight past them.
assert.equal(byKey('warehouse'),null);assert.equal(byKey('secret-2'),null);
assert.equal(c.campaignMapPointIndex('warehouse'),37);assert.equal(c.campaignMapPointIndex('secret-2'),42);
for(const key of ['warehouse','secret-2'])assert.equal(c.CAMPAIGN_MAP_HUBS[c.campaignMapPointIndex(key)].inactive,true);
assert.deepEqual(c.CAMPAIGN_ISLAND_SLOTS['island-5'],['warehouse',...islands[4].levelKeys]);
assert.deepEqual(c.CAMPAIGN_ISLAND_SLOTS['hidden-shores'].filter(byKey),islands[5].levelKeys);
assert.deepEqual(byKey('bryce-canyon').unlockAfter,['maynard-course-4']);
assert.deepEqual(byKey('secret-3').unlockAfter,['secret-1']);
assert.deepEqual(byKey('jungle-minefield').unlockAfter,['bryce-canyon']);
assert.equal(c.levelAllowsBonus('bryce-canyon'),true);
const desertProgress=new CampaignStore();desertProgress.newGame(4);
desertProgress.commitClear(byKey('maynard-boss').levelId,{});
assert.equal(desertProgress.levelPlayable('bryce-canyon'),false);
desertProgress.commitClear('the-last-straw',{});
assert.equal(desertProgress.levelPlayable('bryce-canyon'),true);
assert.equal(desertProgress.levelPlayable('jungle-minefield'),false);
desertProgress.commitClear('bryce-canyon',{crystal:true,boxGem:false,comboGem:false});
assert.equal(desertProgress.levelPlayable('jungle-minefield'),true);
desertProgress.saveActive();const desertReload=new CampaignStore();desertReload.load(4);
assert.equal(desertReload.levelProgress('bryce-canyon').crystal,true);
assert.deepEqual(byKey('hollowwake-descent').unlockAfter,['beachside-run']);
assert.deepEqual(byKey('jungle-cup').unlockAfter,['hollowwake-descent']);
assert.deepEqual(byKey('jungle').unlockAfter,['jungle-cup']);
assert.deepEqual(byKey('coastal').unlockAfter,['jungle']);
const oldMotuSave=new CampaignStore();oldMotuSave.newGame(2);
for(const id of [byKey('treehouse-trail').levelId,byKey('beachside-run').levelId,byKey('jungle').levelId])oldMotuSave.commitClear(id,{crystal:true,boxGem:true,comboGem:false});
oldMotuSave.commitTimeTrial(byKey('jungle').levelId,{time:73,medal:'gold'});oldMotuSave.setMapFocus('jungle');oldMotuSave.saveActive();
const jungleAwards=structuredClone(oldMotuSave.levelProgress(byKey('jungle').levelId));
const reloadedMotu=new CampaignStore();reloadedMotu.load(2);
assert.deepEqual(reloadedMotu.levelProgress(byKey('jungle').levelId),jungleAwards);
assert.equal(reloadedMotu.levelProgress(byKey('hollowwake-descent').levelId).cleared,false,'Jungle rewards moved to Tunnelbore');
assert.equal(reloadedMotu.levelPlayable('jungle'),true,'a completed Jungle Ruins was relocked');
assert.equal(reloadedMotu.recommendedMapLevelKey(),'jungle','remembered course identity moved to another level');
const beforeJungle=new CampaignStore();beforeJungle.newGame(3);
for(const id of ['shore-thing',byKey('treehouse-trail').levelId,byKey('beachside-run').levelId])beforeJungle.commitClear(id,{});
beforeJungle.active.mapFocus='jungle';beforeJungle.saveActive();
const frontier=new CampaignStore();frontier.load(3);
assert.equal(frontier.recommendedMapLevelKey(),'hollowwake-descent','old unfinished Jungle focus must recover to the new unlocked frontier');
const fresh=new CampaignStore();fresh.newGame(1);
assert.equal(fresh.recommendedMapLevelKey(),'shore-thing');
assert.equal(fresh.levelPlayable('treehouse-trail'),false);
assert.equal(c.campaignHasCourseRewards(byKey('shore-thing')),false);
assert.equal(c.levelAllowsBonus('shore-thing'),false);
fresh.commitClear('shore-thing',{crystal:false,boxGem:false,comboGem:false});
assert.equal(fresh.levelPlayable('treehouse-trail'),true);
assert.equal(fresh.runModesUnlocked('shore-thing'),false);
assert.equal(fresh.levelPlayable('beachside-run'),false);
fresh.commitClear(byKey('treehouse-trail').levelId,{crystal:true,boxGem:true,comboGem:false});
assert.equal(fresh.levelPlayable('beachside-run'),true);assert.equal(fresh.levelPlayable('jungle'),false);
fresh.commitClear(byKey('beachside-run').levelId,{crystal:false,boxGem:false,comboGem:false});
assert.equal(fresh.levelPlayable('rumblewater-run'),false);
assert.equal(fresh.levelPlayable('hollowwake-descent'),true);assert.equal(fresh.levelPlayable('jungle'),false);
fresh.commitClear(byKey('hollowwake-descent').levelId,{crystal:false,boxGem:false,comboGem:false});
assert.equal(fresh.levelPlayable('jungle-cup'),true);
assert.equal(fresh.levelPlayable('jungle'),false);
fresh.commitCompetitionWin(byKey('jungle-cup').levelId);
assert.equal(fresh.levelPlayable('jungle'),true);assert.equal(fresh.levelPlayable('coastal'),false);
for(const id of [byKey('jungle').levelId,byKey('coastal').levelId])fresh.commitClear(id,{crystal:false,boxGem:false,comboGem:false});
assert.equal(fresh.levelPlayable('caldera-vert'),true);assert.equal(fresh.levelPlayable('custard-creek'),false);
fresh.commitClear('caldera-vert',{});assert.equal(fresh.levelPlayable('custard-creek'),true);
fresh.commitClear(byKey('custard-creek').levelId,{crystal:false,boxGem:false,comboGem:false});
assert.equal(fresh.levelUnlocked('tribal-run'),true);assert.equal(fresh.levelPlayable('tribal-run'),true);
assert.equal(fresh.levelPlayable('waterfall-climb'),false,'Tribal Run must be cleared before Slimewire Stream');
assert.equal(fresh.levelPlayable('test'),false,'Tribal Run must be cleared before Uga Ambush');
fresh.commitClear(byKey('tribal-run').levelId,{crystal:true,boxGem:false,comboGem:false});
assert.equal(fresh.levelPlayable('waterfall-climb'),true,'Tribal Run clear did not unlock Slimewire Stream');
assert.equal(fresh.levelPlayable('test'),false,'Slimewire Stream must be cleared before Uga Ambush');
fresh.commitClear(byKey('waterfall-climb').levelId,{crystal:true,boxGem:false,comboGem:false});
assert.equal(fresh.levelPlayable('test'),true,'Slimewire Stream clear did not unlock Uga Ambush');
for(const def of levels.filter(d=>d.placeholder)){
 assert.equal(fresh.levelPlayable(def.progressKey),false);
 assert.equal(fresh.commitClear(def.levelId,{crystal:true,boxGem:true,comboGem:true}),null);
 assert.equal(fresh.commitTimeTrial(def.levelId,{time:1,medal:'gold'}),null);
 assert.equal(fresh.active.levels[def.progressKey].cleared,false);
}
assert.equal(fresh.levelPlayable('bryce-canyon'),false,'unfinished Maynard finale allowed next island');
fresh.commitClear('test',{crystal:true,boxGem:true,comboGem:false});fresh.commitTimeTrial('test',{time:53,medal:'silver'});
fresh.active.levels['sky-bridge']={cleared:true,crystal:true,boxGem:true,comboGem:true,timeRelic:true,trialTimes:[42]};
// Rewards banked before Ghost Train and Mayfield Mall were deleted stay in the save. A boss now fills each of those
// slots: a clear of the course that was there is not a win over the boss, and a boss has no crystal.
for(const key of ['ghost-train','maynard-course-4'])fresh.active.levels[key]={cleared:true,crystal:true,boxGem:true,comboGem:false,timeRelic:true,timeMedal:'gold',bestTime:90,trialTimes:[90]};
fresh.saveActive();const reload=new CampaignStore();reload.load(1);
assert.equal(reload.levelProgress('test').crystal,true);assert.equal(reload.levelProgress('test').timeMedal,'silver');
for(const key of ['ghost-train','maynard-course-4'])assert.deepEqual(reload.active.levels[key],{cleared:false,crystal:false,boxGem:true,comboGem:false,timeRelic:true,timeMedal:'gold',bestTime:90,trialTimes:[90]},`deleted ${key} lost its banked rewards`);
assert.equal(reload.levelPlayable('test'),true);assert.equal(reload.levelPlayable('carlisle-coast'),false,'new Carlisle inherited Uga Ambush save');
// Activating former Tribal Run and Slimewire Stream placeholders must preserve old Uga clears.
const savedSlots=memory.get('solProtoCampaignSavesV1'),beforeNewCourses=JSON.parse(savedSlots);
for(const key of ['tribal-run','waterfall-climb'])delete beforeNewCourses[0].levels[key];
memory.set('solProtoCampaignSavesV1',JSON.stringify(beforeNewCourses));
const oldUgaSave=new CampaignStore();oldUgaSave.load(1);
assert.equal(oldUgaSave.levelPlayable('test'),true,'new prerequisites relocked a completed Uga Ambush');
assert.equal(oldUgaSave.levelProgress(byKey('tribal-run').levelId).cleared,false,'migration invented a Tribal Run clear');
assert.equal(oldUgaSave.levelProgress(byKey('waterfall-climb').levelId).cleared,false,'migration invented a Slimewire Stream clear');
assert.equal(oldUgaSave.levelProgress('test').timeMedal,'silver');memory.set('solProtoCampaignSavesV1',savedSlots);
assert.deepEqual(reload.active.levels['sky-bridge'],{cleared:true,crystal:false,boxGem:true,comboGem:true,timeRelic:true,timeMedal:'gold',bestTime:42,trialTimes:[42]},'Secret Island migration should retain gems and medals');
assert.equal(reload.totals().maxLevels,playable.length);assert.equal(reload.runModesUnlocked('bryce-canyon'),false);
assert.deepEqual(reload.levelProgress('sky'),reload.active.levels['sky-bridge'],'reassigned Sky Bridge lost its older rewards');
assert.equal(reload.levelPlayable('sky'),false,'old completion bypassed the secret-island boss gate');
for(const [key,id,requirement] of [['secret-1','sky','medals-5'],['secret-3','jungle-gate-run','medals-10'],['secret-4',byKey('secret-4').levelId,'gems-15'],['secret-5','skystream','medals-20']]){
 assert.equal(byKey(key).levelId,id);assert.equal(byKey(key).secretRequirement,requirement);assert.equal(!!byKey(key).placeholder,false);
}
assert.equal(reload.totals().maxCups,2);
// Independently earned secret criteria; a medal tier upgrade counts once.
const secret=new CampaignStore();secret.startEphemeral();const save=secret.active;
const main=levels.filter(d=>d.islandId!=='hidden-shores'&&c.campaignHasTimeTrial(d));
for(const d of main.slice(0,4))save.levels[d.progressKey].timeMedal='gold';
assert.equal(c.secretRequirementMet('secret-1',save),false);
save.levels[main[4].progressKey].timeMedal='bronze';assert.equal(c.secretRequirementMet('secret-1',save),true);
assert.equal(c.secretIslandUnlocked(save),false,'medals alone exposed secret island');
for(const d of bosses)Object.assign(save.levels[d.progressKey],{cleared:true,cup:true});
assert.equal(c.secretIslandUnlocked(save),true);
for(const d of bosses){const progress=save.levels[d.progressKey],field=d.competition?'cup':'cleared';progress[field]=false;assert.equal(c.secretIslandUnlocked(save),false,`${d.name} was omitted from all-bosses requirement`);progress[field]=true;}
for(const d of main)save.levels[d.progressKey].timeMedal=undefined;
// Temple of Embers (gems-5) was the only five-gem opening; the next gem opening is Rolling Bones at fifteen.
for(const d of main.slice(0,14))save.levels[d.progressKey].boxGem=true;
assert.equal(c.secretIslandUnlocked(save),false,'fourteen clear gems opened Secret Island without a five-gem course');
save.levels[main[14].progressKey].boxGem=true;
assert.equal(c.secretIslandUnlocked(save),true,'clear-gem-only opening wrongly depends on first medal slot');
assert.equal(secret.levelUnlocked('secret-1'),true,'locked secret nodes must permit travel to independent unlocked slots');
for(const [key,field,n]of [['secret-3','timeMedal',10],['secret-4','boxGem',15],['secret-5','timeMedal',20]]){
 for(const d of main)save.levels[d.progressKey][field]=undefined;
 for(const d of main.slice(0,n-1))save.levels[d.progressKey][field]=field==='boxGem'?true:'silver';
 assert.equal(c.secretRequirementMet(key,save),false);
 save.levels[main[n-1].progressKey][field]=field==='boxGem'?true:'bronze';assert.equal(c.secretRequirementMet(key,save),true);
}
// Grandfathered secret courses: Ghost Train and Mayfield Mall gems and medals no longer
// count, but a secret course the save has already cleared stays open and playable.
{
 const kept=new CampaignStore();kept.startEphemeral();const old=kept.active;
 for(const d of bosses)Object.assign(old.levels[d.progressKey],{cleared:true,cup:true});
 const current=levels.filter(d=>d.islandId!=='hidden-shores'&&c.campaignHasCourseRewards(d));
 for(const d of current.slice(0,13))old.levels[d.progressKey].boxGem=true;
 for(const key of ['ghost-train','maynard-course-4'])Object.assign(old.levels[key],{cleared:true,boxGem:true,timeMedal:'gold'});
 assert.equal(c.secretRequirementMet('secret-4',old),false,'deleted courses still count toward the gem threshold');
 assert.equal(kept.levelPlayable('secret-4'),false);
 old.levels['secret-4'].cleared=true;
 assert.equal(c.secretRequirementMet('secret-4',old),true,'a cleared secret course locked again');
 assert.equal(kept.levelPlayable('secret-4'),true);assert.equal(kept.levelStatus('secret-4'),'Ready to play');
 assert.equal(c.secretRequirementMet('secret-5',old),false,'the grandfather rule opened an uncleared secret course');
 // The all-rewards finales only got easier, so a clear record alone never opens them.
 for(const key of ['secret-7','secret-8'])old.levels[key].cleared=true;
 assert.equal(c.secretRequirementMet('secret-7',old),false,'a clear record bypassed the all-clear-gems finale');
 assert.equal(c.secretRequirementMet('secret-8',old),false,'a clear record bypassed the all-rewards finale');
 for(const key of ['secret-7','secret-8'])old.levels[key].cleared=false;
 // Only the medals from the deleted courses opened Secret Island here; its cleared course keeps the island open.
 for(const d of current)old.levels[d.progressKey].boxGem=undefined;
 for(const key of ['ghost-train','maynard-course-4'])old.levels[key].boxGem=undefined;
 old.levels['secret-4'].cleared=false;
 for(const d of current.filter(c.campaignHasTimeTrial).slice(0,3))old.levels[d.progressKey].timeMedal='gold';
 assert.equal(c.secretIslandUnlocked(old),false);
 old.levels['secret-1'].cleared=true;
 assert.equal(c.secretIslandUnlocked(old),true,'a cleared secret course lost Secret Island');
 assert.equal(kept.levelPlayable('secret-1'),true);
}
for(const d of main)Object.assign(save.levels[d.progressKey],{boxGem:true,timeMedal:'bronze'});
for(const key of ['secret-1','secret-3','secret-4','secret-5'])Object.assign(save.levels[key],{boxGem:true,timeMedal:'silver'});
assert.equal(c.secretRequirementMet('secret-7',save),true,'secret 7 requires its own unearned gem');
assert.equal(c.secretRequirementMet('secret-8',save),false,'unearned yellow gem auto-unlocked finale');
assert.equal(byKey('bryce-canyon').colouredGem,'yellow');
assert.equal(byKey('jungle').colouredGem,'green');
assert.equal(byKey('maynard-boss').colouredGem,'blue');
save.levels.jungle.comboGem=true;
Object.assign(save.levels['secret-7'],{boxGem:true,timeMedal:'gold'});
for(const d of levels.filter(level=>level.colouredGem)){
 assert.equal(c.secretRequirementMet('secret-8',save),false,`missing ${d.colouredGem} gem bypassed finale`);
 save.levels[d.progressKey].colouredGem=true;
}
assert.equal(c.secretRequirementMet('secret-8',save),true,'finale requires its own rewards');
// Reordering the chases must not turn an old Motu time into a Tunnelbore
// medal, or allow an early Ripcord clear to bypass the Deadwater Cup.
const oldRiver=new CampaignStore();oldRiver.newGame(4);
for(const key of ['shore-thing','treehouse-trail','beachside-run'])oldRiver.commitClear(byKey(key).levelId,{});
oldRiver.commitClear(byKey('rumblewater-run').levelId,{crystal:true,boxGem:true,comboGem:false});
oldRiver.commitTimeTrial(byKey('rumblewater-run').levelId,{time:125,medal:'gold'});
oldRiver.setMapFocus('rumblewater-run');
oldRiver.saveActive();
const resumed=new CampaignStore();resumed.load(4);
assert.equal(resumed.recommendedMapLevelKey(),'hollowwake-descent','old Motu save stranded on Spooky Shores');
assert.deepEqual(resumed.levelProgress(byKey('rumblewater-run').levelId),oldRiver.levelProgress(byKey('rumblewater-run').levelId));
assert.equal(resumed.levelProgress(byKey('hollowwake-descent').levelId).cleared,false);
assert.equal(resumed.levelPlayable('rumblewater-run'),true);
assert.equal(resumed.levelPlayable('slipstream'),false);
resumed.commitCompetitionWin(byKey('waterpark-cup').levelId);
assert.equal(resumed.levelPlayable('slipstream'),true);
resumed.setMapFocus('rumblewater-run');resumed.saveActive();
const spooky=new CampaignStore();spooky.load(4);
assert.equal(spooky.recommendedMapLevelKey(),'rumblewater-run','reachable Ripcord focus moved back to Motu');
// A completed older course remains available without inventing prerequisite clears.
const older=new CampaignStore();older.startEphemeral();older.active.levels['hollowwake-descent'].cleared=true;
assert.equal(older.levelPlayable('hollowwake-descent'),true);assert.equal(older.active.levels['crab-chief'].cleared,false);
// The slots two deleted courses left are bosses now, each under a level id of its own: met between the course before the slot
// and the one after it, worth a clear and nothing else, and beaten only by whoever has beaten the boss.
for(const [key,id,name,gone,before,after,opened] of [
 ['ghost-train','rusty-rails','Petra Fye',['ghost-train'],'slipstream','carlisle-coast',['crab-chief','waterpark']],
 ['maynard-course-4','the-last-straw','The Last Straw',['mayfield-mall','bonus-mayfield-mall'],'maynard-boss','bryce-canyon',['waterpark-cup','carlisle-coast']],
]){
 const slot=byKey(key),none={crystal:false,boxGem:false,comboGem:false};
 assert.equal(slot.levelId,id);assert.equal(slot.name,name);assert.equal(slot.previewKey,id);assert.equal(slot.boss,true);assert.equal(!!slot.placeholder,false);assert.equal(!!slot.inactive,false);assert.equal(slot.bonus,undefined);
 for(const old of gone)assert.equal(c.campaignLevelById(old),null,`a saved ${old} could open in its place`);
 assert.equal(c.campaignLevelById(id),slot);
 assert.equal(c.campaignHasCourseRewards(slot),false);assert.equal(c.campaignHasTimeTrial(slot),false);assert.equal(c.levelAllowsBonus(id),false);assert.equal(c.levelAllowsCrystal(id),false);
 assert.deepEqual(slot.unlockAfter,[before]);assert.deepEqual(byKey(after).unlockAfter,[key]);
 const run=new CampaignStore();run.startEphemeral();for(const done of opened)Object.assign(run.active.levels[done],{cleared:true,cup:true});
 assert.equal(run.levelPlayable(id),false);run.commitClear(byKey(before).levelId,none);
 assert.equal(run.levelPlayable(id),true);assert.equal(run.levelStatus(id),'Ready to play');assert.equal(run.levelPlayable(after),false);
 run.commitClear(id,none);assert.equal(run.levelPlayable(after),true);
 // Whoever had already cleared the course behind the boss keeps it, and what that course opened, without having met the boss.
 const past=new CampaignStore();past.startEphemeral();past.active.levels[after].cleared=true;assert.equal(past.levelPlayable(after),true);assert.equal(past.levelProgress(id).cleared,false);
 // Beaten, it stays beaten; a clear of the course that had the slot before is not a win, nor the save's last finish.
 const won=new CampaignStore();won.newGame(2);won.commitClear(id,none);won.saveActive();
 const again=new CampaignStore();again.load(2);assert.equal(again.levelProgress(id).cleared,true);assert.equal(again.active.lastFinishedLevel,key);assert.equal(c.campaignSavePreviewLevel(again.active),slot);
 const slots=JSON.parse(memory.get('solProtoCampaignSavesV1')),stock=JSON.stringify(slots);
 delete slots[1].levels[key].beaten;slots[1].levels[key].bestTime=90;memory.set('solProtoCampaignSavesV1',JSON.stringify(slots));
 const course=new CampaignStore();course.load(2);assert.equal(course.levelProgress(id).cleared,false);assert.equal(course.active.lastFinishedLevel,undefined);assert.notEqual(c.campaignSavePreviewLevel(course.active).levelId,id);
 // Nor is a win over whoever else might once have stood in the slot.
 Object.assign(slots[1].levels[key],{cleared:true,beaten:'somebody-else'});memory.set('solProtoCampaignSavesV1',JSON.stringify(slots));
 const other=new CampaignStore();other.load(2);assert.equal(other.levelProgress(id).cleared,false);
 // An old clear banks no win, and the next real one does.
 course.commitClear(id,none);course.saveActive();const at=new CampaignStore();at.load(2);assert.equal(at.levelProgress(id).cleared,true);assert.equal(at.levelProgress(id).bestTime,90,'the time banked in the slot was lost');
 memory.set('solProtoCampaignSavesV1',stock);
}
// A finished save from before the Maynard Quay boss (every course cleared, every other boss beaten, the old mall cleared
// too): it keeps every course and every reward, but Secret Island waits for Hank, and the last win opens it again.
{
 const stash=memory.get('solProtoCampaignSavesV1');memory.delete('solProtoCampaignSavesV1');
 const maker=new CampaignStore();maker.newGame(1);maker.saveActive();
 const raw=JSON.parse(memory.get('solProtoCampaignSavesV1'));
 for(const d of levels.filter(d=>!d.placeholder&&d.levelId!=='the-last-straw'))Object.assign(raw[0].levels[d.progressKey],{cleared:true,...(d.competition?{cup:true}:{}),...(d.boss&&!d.competition?{beaten:d.levelId}:{}),...(c.campaignHasTimeTrial(d)?{boxGem:true,timeMedal:'gold'}:{}),crystal:true});
 Object.assign(raw[0].levels['maynard-course-4'],{cleared:true,crystal:true,boxGem:true,timeMedal:'gold',bestTime:90,trialTimes:[90]});
 raw[0].mapFocus='secret-3';raw[0].lastFinishedLevel='maynard-course-4';memory.set('solProtoCampaignSavesV1',JSON.stringify(raw));
 const done=new CampaignStore();done.load(1);
 assert.equal(done.totals().cleared,playable.length-1);assert.equal(done.totals().maxLevels,playable.length);assert.equal(done.totals().gems,done.totals().maxGems);assert.equal(done.totals().relics,done.totals().maxRelics);assert.equal(done.totals().crystals,done.totals().maxCrystals);
 for(const d of levels.filter(d=>!d.placeholder&&d.islandId!=='hidden-shores'))assert.equal(done.levelPlayable(d.progressKey),true,`${d.name} was locked again`);
 assert.equal(c.secretIslandUnlocked(done.active),false);assert.equal(done.levelPlayable('secret-1'),false);
 assert.equal(done.recommendedMapLevelKey(),'maynard-course-4','the map does not lead a finished save to the new boss');
 done.commitClear('the-last-straw',{crystal:false,boxGem:false,comboGem:false});
 assert.equal(c.secretIslandUnlocked(done.active),true);assert.equal(done.totals().cleared,playable.length);assert.equal(done.levelPlayable('secret-1'),true);assert.equal(done.recommendedMapLevelKey(),'secret-3');
 if(stash===undefined)memory.delete('solProtoCampaignSavesV1');else memory.set('solProtoCampaignSavesV1',stash);
}
// Inspection unlocks are in-memory access, not synthetic completed rewards.
const inspection=new CampaignStore();inspection.startEphemeral({unlockAll:true});
const shelfBefore=JSON.stringify(inspection.listSlots());
for(const def of levels){
 assert.equal(inspection.levelUnlocked(def.progressKey),!def.inactive);
 assert.equal(inspection.levelRevealed(def.progressKey),!def.inactive);
 assert.equal(inspection.levelPlayable(def.progressKey),!def.placeholder);
 assert.equal(inspection.levelProgress(def.levelId).cleared,false);
 assert.equal(inspection.levelProgress(def.levelId).boxGem,false);
 assert.equal(inspection.levelProgress(def.levelId).timeMedal,undefined);
}
assert.equal(inspection.levelStatus('secret-8'),'Unlocked · Coming soon');
assert.equal(inspection.saveActive().reason,'ephemeral-save');
assert.equal(JSON.stringify(inspection.listSlots()),shelfBefore);
inspection.startEphemeral();assert.equal(inspection.levelRevealed('secret-8'),false);
inspection.startEphemeral({unlockAll:true});inspection.newGame(2);
assert.equal(inspection.levelRevealed('secret-8'),false,'inspection unlock leaked into a new save');
inspection.startEphemeral({unlockAll:true});inspection.load(2);
assert.equal(inspection.levelRevealed('beachside-run'),false,'inspection unlock leaked into a loaded save');
console.log('PASS six-island assignments, stable save keys, placeholders, boss victories, threshold boundaries, independent secret openings, circularity prevention and old-save preservation.');

// Merge retained course records into the new slots without losing better newer runs.
const reassigned=new CampaignStore();reassigned.newGame(3);
for(const [slot,old] of [['secret-1','sky-bridge'],['secret-3','jungle-gate']]){
 Object.assign(reassigned.active.levels[old],{cleared:true,crystal:true,boxGem:true,timeMedal:'gold',bestTime:42,trialTimes:[42,50]});
 Object.assign(reassigned.active.levels[slot],{timeMedal:'silver',bestTime:39,trialTimes:[39,45]});
}
// Temple of Embers' deleted slot and its older key keep their records apart, unmerged.
const templeRecord={cleared:true,crystal:true,boxGem:true,comboGem:false,timeRelic:true,timeMedal:'gold',bestTime:42,trialTimes:[42,50]};
for(const key of ['secret-2','jungle-terraces'])reassigned.active.levels[key]=structuredClone(templeRecord);
reassigned.active.mapFocus='jungle-gate';reassigned.active.lastFinishedLevel='sky-bridge';reassigned.saveActive();
const migrated=new CampaignStore();migrated.load(3);
assert.equal(migrated.active.mapFocus,'secret-3');assert.equal(migrated.active.lastFinishedLevel,'secret-1');
for(const key of ['secret-2','jungle-terraces'])assert.deepEqual(migrated.active.levels[key],templeRecord,`deleted ${key} lost its banked rewards`);
for(const id of ['sky','jungle-gate-run']){
 const progress=migrated.levelProgress(id);
 assert.equal(progress.cleared,true);assert.equal(progress.crystal,false);assert.equal(progress.boxGem,true);
 assert.equal(progress.timeMedal,'gold');assert.equal(progress.bestTime,39);assert.deepEqual(progress.trialTimes,[39,42,45]);
 assert.equal(migrated.levelPlayable(id),false,'archived completion bypassed the secret island gate');
}
console.log('PASS secret-course save migration preserves rewards, strongest medals, best runs and remembered course identities.');

const secretRewards=new CampaignStore();secretRewards.startEphemeral({unlockAll:true});
for(const def of levels.filter(level=>level.islandId==='hidden-shores'&&!level.placeholder)){
 assert.equal(secretRewards.runModesUnlocked(def.levelId),false);
 secretRewards.commitClear(def.levelId,{crystal:true,boxGem:true,comboGem:true});
 assert.equal(secretRewards.runModesUnlocked(def.levelId),true,'A secret-course clear must unlock its medals without a crystal');
 secretRewards.commitTimeTrial(def.levelId,{time:42,medal:'gold'});
 const progress=secretRewards.levelProgress(def.levelId);
 assert.equal(progress.crystal,false);assert.equal(progress.boxGem,true);assert.equal(progress.timeMedal,'gold');
}
assert.equal(secretRewards.totals().crystals,0);
assert.equal(secretRewards.totals().gems,4);assert.equal(secretRewards.totals().relics,4);
assert.equal(secretRewards.totals().maxCrystals,levels.filter(d=>d.islandId!=='hidden-shores'&&c.campaignHasCourseRewards(d)).length);
console.log('PASS Secret Island awards and counts gems and medals only.');

// Saves made before Factory Fuss and Temple of Embers were deleted: three slots
// hold records, focus and last finish on the deleted keys. Every slot must load,
// keep its banked rewards, move its remembered course to the next one along the
// trail, and survive another slot being saved.
{
 const stash=memory.get('solProtoCampaignSavesV1');memory.delete('solProtoCampaignSavesV1');
 const banked={cleared:true,crystal:true,boxGem:true,comboGem:true,timeRelic:true,timeMedal:'gold',bestTime:61,trialTimes:[61,70]};
 const builder=new CampaignStore();
 for(const slot of [1,2,3]){builder.newGame(slot);builder.saveActive();}
 const raw=JSON.parse(memory.get('solProtoCampaignSavesV1'));
 const cases=[[1,'warehouse','bryce-canyon'],[2,'secret-2','secret-3'],[3,'jungle-terraces','secret-3']];
 for(const [slot,key] of cases){
  const save=raw[slot-1];save.levels[key]=structuredClone(banked);save.mapFocus=key;save.lastFinishedLevel=key;
 }
 memory.set('solProtoCampaignSavesV1',JSON.stringify(raw));
 const shelf=new CampaignStore().listSlots();
 assert.deepEqual(shelf.map(save=>save?.slot??null),[1,2,3,null],'a deleted course key dropped a save slot');
 for(const [slot,key,successor] of cases){
  const loaded=new CampaignStore();assert.ok(loaded.load(slot),`slot ${slot} with ${key} progress did not load`);
  assert.deepEqual(loaded.active.levels[key],banked,`slot ${slot} lost its ${key} rewards`);
  assert.equal(loaded.active.mapFocus,successor,`slot ${slot} focus on ${key} was not moved along the trail`);
  assert.equal(loaded.active.lastFinishedLevel,successor);
  assert.equal(loaded.recommendedMapLevelKey()!==key,true);
  assert.equal(loaded.saveActive().ok,true);
  const after=new CampaignStore();
  assert.deepEqual(after.listSlots().map(save=>save?.slot??null),[1,2,3,null],`saving slot ${slot} erased another slot`);
  for(const [other,otherKey] of cases)assert.deepEqual(after.listSlots()[other-1].levels[otherKey],banked,`saving slot ${slot} dropped slot ${other}'s ${otherKey} rewards`);
 }
 const totals=new CampaignStore();totals.load(1);
 assert.equal(totals.totals().crystals,0,'a deleted course crystal counted toward the campaign total');
 if(stash===undefined)memory.delete('solProtoCampaignSavesV1');else memory.set('solProtoCampaignSavesV1',stash);
}
console.log('PASS deleted Factory Fuss and Temple of Embers slots keep three-slot v1 saves, their rewards and remembered courses.');
