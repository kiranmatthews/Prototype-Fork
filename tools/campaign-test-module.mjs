// Bundle the real discovery ledger dependency for isolated Node campaign tests.
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
export async function campaignTestModule() {
  const result=await build({entryPoints:[fileURLToPath(new URL('../src/campaign.ts',import.meta.url))],bundle:true,platform:'node',format:'esm',write:false});
  return result.outputFiles[0].text;
}

// Follow the map's load order in tests that construct live campaign levels.
// The parent counts its room's crates in the Level constructor.
export async function loadCampaignCourse(server, { levelId, fallbackLevelId }) {
  const api = await server.ssrLoadModule('/src/level.ts');
  const layouts = await server.ssrLoadModule('/src/greyboxLevels.ts');
  if (layouts.isGreyboxLevel(levelId) && !api.isBuiltin(levelId)) {
    const { entry, bonus, bonusEntry } = await layouts.loadGreyboxLevel(levelId);
    if (bonus) {
      const rooms = await server.ssrLoadModule('/src/levels/themed-bonuses.ts');
      rooms.registerBonusLevel(levelId, bonus);
    }
    api.registerLevelSource(entry);
    if (bonusEntry) api.registerLevelSource(bonusEntry);
  }
  return api.findLevel(levelId) ?? (fallbackLevelId ? api.findLevel(fallbackLevelId) : null);
}
