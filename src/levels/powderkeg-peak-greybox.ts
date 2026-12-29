// Independent, editable port reference. Keep the two JSON files separate
// from the campaign and from one another. Neither is regenerated from a
// campaign source. The loader in greyboxLevels.ts links the summit bonus pad
// to Cold Storage without recording campaign progress.
//
// The gully goes north (-Z). First Tracks drops to the tarn, where the
// crystal sits across the high wire. Ride the hoist and travel east (+X)
// in profile through the stamp mill. The old adit is a separate gallery
// at x=500. The upper ledges return west into the screen, then Powderkeg
// Run turns south to the gate. Bridge crates sit 1.152 m apart.
// The five freight lines use the exposed lids themselves for grinding.
//
// Import as text so the build does not compile vertex arrays into code.
import type { CustomLevelData } from '../level';
import level from './powderkeg-peak-greybox.json?raw';
import bonus from './powderkeg-peak-greybox-bonus.json?raw';

export const POWDERKEG_PEAK_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const POWDERKEG_PEAK_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
