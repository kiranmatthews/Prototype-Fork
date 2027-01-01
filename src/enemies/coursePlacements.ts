import { practicePlacements } from './practice';
import { CAMPAIGN_LEVELS } from '../campaign';
import { isGreyboxLevel, loadGreyboxLevel } from '../greyboxLevels';
import { migrateCustomLevel, type CustomLevelData } from '../level';
import { levelSources, levelSourcesLoaded } from '../levelSources';

export const courses=CAMPAIGN_LEVELS.filter(c=>!c.inactive&&!c.placeholder);

// Resolve the same revision as Level Select. Load a single hand-edited course
// on demand. Standalone lab visits never download the campaign registry.
async function source(id:string):Promise<CustomLevelData>{
  if(!courses.some(c=>c.levelId===id))throw Error('Unknown campaign level');
  if(isGreyboxLevel(id))return (await loadGreyboxLevel(id)).entry.data!;
  if(!levelSourcesLoaded())await import('../builtinLevels');
  const { BUILTIN_LEVELS, NIGHTWORKS_LEVEL }=levelSources();
  const data=BUILTIN_LEVELS.find(e=>e.id===id)?.data??(id==='dark'?NIGHTWORKS_LEVEL:undefined);
  if(!data)throw Error('No source for '+id);
  return data;
}

export async function coursePractice(id:string){
  // Migration removes retired roles. Never run it on the editor's live copy.
  const data=migrateCustomLevel(structuredClone(await source(id)),{crateLayout:false});
  return practicePlacements(data);
}

export async function coursePlacements(id:string){
  return (await coursePractice(id)).map(p=>p.component);
}
