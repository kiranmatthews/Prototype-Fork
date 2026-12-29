// The game registers Cold Storage before Level counts the boxes at the pad.
// Mirror that lazy load in the test's Vite module graph.
import { loadGreyboxLevel } from '../../src/greyboxLevels';
import { registerBonusLevel } from '../../src/levels/themed-bonuses';

const { entry, bonus } = await loadGreyboxLevel('powderkeg-peak-greybox');
registerBonusLevel(entry.id, bonus);
export const course = entry.data;
