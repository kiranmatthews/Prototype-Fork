import { createNightworksBonus } from './nightworks-bonus';
import { createCalderaBonus } from './nightworks-caldera-bonus';
import type { CustomLevelData, LevelEntry, SkyPreset } from '../level';
import { campaignLevelById, campaignLevelByKey, levelAllowsBonus, previousCourseForId } from '../campaign';
import {RUMBLEWATER_BONUS_LEVEL} from './rumblewater-bonus';
import {ROLLING_BONES_BONUS_LEVEL} from './rolling-bones-bonus';
import { CUSTARD_BONUS_LEVEL } from './custard-bonus';
import { TRIBAL_RUN_BONUS_LEVEL } from './tribal-run-bonus';
import { makeBonusCourse, type BonusPattern } from './bonus-course-kit';
import { arrangeCanopyCacheCrates } from './treehouse-bonus-crates';
import { BONUS_LAYOUT_REPLACEMENTS, replaceBonusLayout } from './puzzle-bonus';
import { dressJungleBonus } from './jungle-bonus';
import { arrangeFernReliquaryCrates } from './jungle-bonus-crates';
import { arrangeRooftopDeliveriesCrates } from './coastal-bonus-crates';
import { bonusCourseArt, bonusArtAtmosphere, type BonusArtTheme } from './bonus-course-art';
import { rebuildCarlisleBonus } from './carlisle-bonus';
import { arrangeQuaysideCrates } from './ambush-crate-arrangement';
import quaysideSource from './uga-ambush-greybox-bonus.json?raw';
import { arrangeValveHouseCrates } from './waterpark-crate-arrangement';
import { arrangeHauntedBonusCrates } from './haunted-crate-arrangement';
import { dressBlockworksBonus } from './blockworks-bonus';
import { decorateCoastalBonus } from './coastal-town-art';
import { dressDrownedCrownBonus } from './drowned-crown-bonus';
import { ROOFTOP_PORCH_BONUS } from './rooftop-porch-bonus';
import { dressBananaBayBonus } from './banana-bay-bonus';
import { createSkyBridgeBonus } from './sky-bridge-bonus';
import { WATERFALL_CLIMB_BONUS } from './waterfall-climb-bonus';
import { ANCIENT_GATES_BONUS } from './ancient-gates-bonus';
import { SKYSTREAM_BONUS_LEVEL } from './skystream-bonus';
import { CARLISLE_HARBOUR_BONUS } from './carlisle-harbour-bonus';
import { DUSTY_ROAD_BONUS_COURSE } from './dusty-road-bonus';
import { CINDER_VAULT_BONUS_LEVEL } from './cinder-vault-bonus';
import { TRIPWIRE_CROSSING } from './nightmare-grove/tripwire';
import { POWDERKEG_BONUS_LEVEL } from './powderkeg-bonus';

interface BonusRecipe {
  parentId: string;
  key: string;
  name: string;
  theme: BonusArtTheme;
  patterns: BonusPattern[];
  color: string;
  accent: string;
  tex: string;
  sky: SkyPreset;
  jungleAtmosphere?: boolean;
}

// Original room sequences informed by PLATFORMER_PUZZLE_RESEARCH.md. Each
// parent has its own setting and order of decisions. Shared modules encode
// tested reach and collision; they do not change the player's movement rules.
export const THEMED_BONUS_RECIPES: readonly BonusRecipe[] = [
  {parentId:'bryce-canyon',key:'bryce-canyon',name:'Bonus: Cactus Cache',theme:'desert',
    patterns:[],color:'#ce9869',accent:'#e9c88a',tex:'desert-trail',sky:'bryce-golden-hour'},
  {parentId:'treehouse-trail',key:'treehouse-trail',name:'Bonus: Canopy Cache',theme:'treehouse',
    patterns:['upper','relay'],color:'#b09053',accent:'#e2cf90',tex:'plank',sky:'day',jungleAtmosphere:true},
  {parentId:'jungle',key:'jungle',name:'Bonus: Fern Reliquary',theme:'jungle',
    patterns:['upper','bridge'],color:'#b1b38c',accent:'#83b792',tex:'jungle',sky:'day',jungleAtmosphere:true},
  {parentId:'test',key:'test-course',name:'Bonus: Quayside Cargo',theme:'coast',
    patterns:['fuse','bridge'],color:'#ba976e',accent:'#7ba6b4',tex:'stone',sky:'coast'},
  {parentId:'sky',key:'sky-bridge',name:'Bonus: Cloudtop Lockers',theme:'cloud',
    patterns:[],color:'#d4dde3',accent:'#9dbace',tex:'stone',sky:'day'},
  {parentId:'dark',key:'nightworks',name:'Bonus: The Lantern Line',theme:'nightworks',
    patterns:[],color:'#77748a',accent:'#db963f',tex:'stone',sky:'night'},
  {parentId:'beachfront',key:'beachside-run',name:'Bonus: Lifeguard Lockup',theme:'beach',
    patterns:['bridge','upper'],color:'#d4b783',accent:'#79b6bd',tex:'plank',sky:'coast'},
  {parentId:'coastal-street-run',key:'coastal',name:'Bonus: Rooftop Deliveries',theme:'street',
    patterns:['finite','fuse'],color:'#d2a286',accent:'#6dabb3',tex:'pavement',sky:'coast'},
  {parentId:'codex-lab',key:'codex-switchback',name:'Bonus: Haunted Hassle',theme:'blockworks',
    patterns:['return','bridge','finite'],color:'#a7aaab',accent:'#e2a34d',tex:'stone',sky:'day'},
  {parentId:'astra-chimeworks',key:'chimeworks',name:'Bonus: Belfry Counterweights',theme:'chimeworks',
    patterns:['finite','return'],color:'#9baaa4',accent:'#dcbd72',tex:'stone',sky:'sunset'},
  {parentId:'waterpark',key:'waterpark',name:'Bonus: Deadwater Valve House',theme:'waterpark',
    patterns:['fuse','bridge','return'],color:'#85b6bb',accent:'#df9d77',tex:'pavement',sky:'day'},
  {parentId:'nightworks-after-hours',key:'nightworks-after-hours',name:'Bonus: Caldera Counterweights',theme:'afterhours',
    patterns:[],color:'#666b81',accent:'#73d5ca',tex:'stone',sky:'night'},
  {parentId:'drowned-crown',key:'drowned-crown',name:"Bonus: The Captain’s Last Ledger",theme:'pirate',
    patterns:['return','fuse','bridge'],color:'#a67e52',accent:'#d2b572',tex:'plank',sky:'night'},
];

export const THEMED_BONUS_COURSES = THEMED_BONUS_RECIPES.filter(recipe => recipe.parentId !== 'astra-chimeworks' && levelAllowsBonus(recipe.parentId)).map(recipe => {
  if(recipe.parentId==='sky')return {...createSkyBridgeBonus(recipe.name),parentId:recipe.parentId,progressKey:recipe.key,id:`bonus-${recipe.key}`,theme:recipe.theme};
  if(recipe.parentId==='bryce-canyon')return {...DUSTY_ROAD_BONUS_COURSE,parentId:recipe.parentId,progressKey:recipe.key,id:`bonus-${recipe.key}`,theme:recipe.theme};
  if (recipe.parentId === 'dark') return {...createNightworksBonus(recipe.name),parentId:recipe.parentId,progressKey:recipe.key,id:`bonus-${recipe.key}`,theme:recipe.theme};
  if (recipe.parentId === 'nightworks-after-hours') return {...createCalderaBonus(),parentId:recipe.parentId,progressKey:recipe.key,id:`bonus-${recipe.key}`,theme:recipe.theme};
  const {name,patterns,color,accent,tex,sky,jungleAtmosphere}=recipe;
  const course=makeBonusCourse({name,patterns,style:{color,accent,tex,sky,jungleAtmosphere}});
  if(recipe.parentId==='treehouse-trail')arrangeCanopyCacheCrates(course);
  const layout = BONUS_LAYOUT_REPLACEMENTS[recipe.key];
  if (layout) {
    replaceBonusLayout(course.data,layout,{color,accent,tex,sky,jungleAtmosphere});
    course.rooms=[]; course.actions=[];
  }
  if(recipe.parentId==='jungle')arrangeFernReliquaryCrates(course.data);
  if(recipe.key==='coastal')arrangeRooftopDeliveriesCrates(course.data);
  const gate=course.data.components.find(component=>component.t==='gate')!;
  const end=gate.p[0]+8;
  if(recipe.key==='coastal')decorateCoastalBonus(course.data,end);
  else if(recipe.theme==='blockworks')dressBlockworksBonus(course.data);
  else if(recipe.parentId==='drowned-crown')dressDrownedCrownBonus(course.data,end);
  else{
    course.data.components.push(...bonusCourseArt(recipe.theme,end));
    Object.assign(course.data,bonusArtAtmosphere(recipe.theme));
  }
  if (recipe.parentId === 'test') {rebuildCarlisleBonus(course.data);arrangeQuaysideCrates(course.data);}
  if (recipe.parentId === 'jungle') dressJungleBonus(course.data);
  if (recipe.parentId === 'beachfront') dressBananaBayBonus(course.data);
  if (recipe.parentId === 'waterpark') arrangeValveHouseCrates(course.data);
  if (recipe.parentId === 'codex-lab') arrangeHauntedBonusCrates(course.data);
  return {...course,layout,parentId:recipe.parentId,progressKey:recipe.key,id:`bonus-${recipe.key}`,theme:recipe.theme};
});

export const BONUS_LEVEL_ENTRIES: LevelEntry[] = THEMED_BONUS_COURSES.map(({id,data})=>({id,name:data.name,data}));
BONUS_LEVEL_ENTRIES.push({id:'bonus-custard-creek',name:CUSTARD_BONUS_LEVEL.name,data:CUSTARD_BONUS_LEVEL});
const BONUS_BY_PARENT_ID=new Map(THEMED_BONUS_COURSES.map(course=>[course.parentId,course.data]));
const BONUS_BY_KEY=new Map(THEMED_BONUS_COURSES.map(course=>[course.progressKey,course.data]));
BONUS_BY_PARENT_ID.set('carlisle-coast',CARLISLE_HARBOUR_BONUS);
BONUS_BY_KEY.set('carlisle-coast',CARLISLE_HARBOUR_BONUS);
BONUS_LEVEL_ENTRIES.push({id:'bonus-carlisle-coast',name:CARLISLE_HARBOUR_BONUS.name,data:CARLISLE_HARBOUR_BONUS});
BONUS_BY_PARENT_ID.set('skystream',SKYSTREAM_BONUS_LEVEL);
BONUS_LEVEL_ENTRIES.push({id:'bonus-skystream',name:SKYSTREAM_BONUS_LEVEL.name,data:SKYSTREAM_BONUS_LEVEL});
BONUS_BY_PARENT_ID.set('tribal-run',TRIBAL_RUN_BONUS_LEVEL);
BONUS_BY_KEY.set('tribal-run',TRIBAL_RUN_BONUS_LEVEL);
BONUS_LEVEL_ENTRIES.push({id:'bonus-tribal-run',name:TRIBAL_RUN_BONUS_LEVEL.name,data:TRIBAL_RUN_BONUS_LEVEL});
BONUS_BY_KEY.set('custard-creek',CUSTARD_BONUS_LEVEL);
BONUS_BY_KEY.set('rumblewater-run',RUMBLEWATER_BONUS_LEVEL);
BONUS_BY_PARENT_ID.set('rolling-bones',ROLLING_BONES_BONUS_LEVEL);
BONUS_BY_PARENT_ID.set('rooftop-relay',ROOFTOP_PORCH_BONUS);
BONUS_BY_PARENT_ID.set('waterfall-climb',WATERFALL_CLIMB_BONUS);
BONUS_LEVEL_ENTRIES.push({id:'bonus-waterfall-climb',name:WATERFALL_CLIMB_BONUS.name,data:WATERFALL_CLIMB_BONUS});
BONUS_BY_PARENT_ID.set('jungle-gate-run',ANCIENT_GATES_BONUS);
BONUS_LEVEL_ENTRIES.push({id:'bonus-jungle-gate',name:ANCIENT_GATES_BONUS.name,data:ANCIENT_GATES_BONUS});
BONUS_LEVEL_ENTRIES.push({id:'bonus-rooftop-relay',name:ROOFTOP_PORCH_BONUS.name,data:ROOFTOP_PORCH_BONUS});
BONUS_LEVEL_ENTRIES.push({id:'bonus-rumblewater-run',name:RUMBLEWATER_BONUS_LEVEL.name,data:RUMBLEWATER_BONUS_LEVEL});
BONUS_LEVEL_ENTRIES.push({id:'bonus-rolling-bones',name:ROLLING_BONES_BONUS_LEVEL.name,data:ROLLING_BONES_BONUS_LEVEL});
// Cinder Sanctum authors its own five-room exam of the course's vocabulary.
BONUS_BY_PARENT_ID.set('cinder-sanctum',CINDER_VAULT_BONUS_LEVEL);
BONUS_LEVEL_ENTRIES.push({id:'bonus-cinder-sanctum',name:CINDER_VAULT_BONUS_LEVEL.name,data:CINDER_VAULT_BONUS_LEVEL});
BONUS_BY_PARENT_ID.set('jungle-minefield',TRIPWIRE_CROSSING);
BONUS_LEVEL_ENTRIES.push({id:'bonus-jungle-minefield',name:TRIPWIRE_CROSSING.name,data:TRIPWIRE_CROSSING});
BONUS_BY_PARENT_ID.set('powderkeg-peak',POWDERKEG_BONUS_LEVEL);
BONUS_LEVEL_ENTRIES.push({id:'bonus-powderkeg-peak',name:POWDERKEG_BONUS_LEVEL.name,data:POWDERKEG_BONUS_LEVEL});

// Uga's depot-to-docks rebuild is the built-in course. Its newer freight
// puzzle was authored separately. Keep the earlier pair together in debug.
const quayside: CustomLevelData = JSON.parse(quaysideSource);
quayside.name = 'Bonus: Quayside Cargo';
BONUS_BY_PARENT_ID.set('uga-ambush-greybox', BONUS_BY_PARENT_ID.get('test')!);
BONUS_BY_PARENT_ID.set('test', quayside);
BONUS_BY_KEY.set('test-course', quayside);
BONUS_LEVEL_ENTRIES.push({id:'bonus-uga-ambush-greybox',name:quayside.name,data:quayside});

/** Links a bonus room that arrived after launch to its course: a greybox copy brings its own room
 * (src/greyboxLevels.ts). Link it before the course is built, which counts the room's crates. */
export function registerBonusLevel(parentId:string,data:CustomLevelData):void {
  BONUS_BY_PARENT_ID.set(parentId,data);
}

// The picker groups only explicitly linked rooms with their parent.
export function authoredBonusLevel(parentId:string):CustomLevelData | undefined {
  // A previous course ID can also be the progress key for its replacement.
  // An explicit association always belongs to the exact course being played.
  const exact = BONUS_BY_PARENT_ID.get(parentId) ?? BONUS_BY_KEY.get(parentId);
  // Some originals had no dedicated room, for example Tunnelbore Tracks.
  // Downloading the new course must not change the old pad's destination.
  if (exact || previousCourseForId(parentId)) return exact;
  const definition = campaignLevelById(parentId) ?? campaignLevelByKey(parentId);
  if (!definition) return undefined;
  return BONUS_BY_PARENT_ID.get(definition.levelId)
    ?? (definition.original ? undefined : BONUS_BY_KEY.get(definition.progressKey));
}

// Unassigned entrances and editor courses use Willowmill's short terrace route.
export function resolveBonusLevel(parentId:string):CustomLevelData {
  return authoredBonusLevel(parentId) ?? CUSTARD_BONUS_LEVEL;
}

const UNCOUNTED_CRATES=new Set(['metal','metalbounce','bang','nitrobang']);
export function bonusCrateCount(parentId:string):number {
  if (!levelAllowsBonus(parentId)) return 0;
  return resolveBonusLevel(parentId).components.filter(component=>component.t==='outline'||
    (component.t==='crate'&&!UNCOUNTED_CRATES.has(component.kind??'wood'))).length;
}
