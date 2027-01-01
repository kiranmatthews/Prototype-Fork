// Jungle's Edge (Grey Box) keeps its original ID for links and saved edits.
// Independent, editable port reference. Keep the two JSON files separate
// from the campaign and from one another. Neither is regenerated from a
// campaign source. The loader in greyboxLevels.ts links the summit bonus pad
// to Cold Storage without recording campaign progress.
//
// Coordinates are in metres, Y up. The gully goes north (-Z).
// First Tracks drops to the tarn. The crystal sits across the high wire.
// Ride the hoist and head east (+X) through the side-on stamp mill.
// The Old Adit is a separate gallery at x=500. The upper ledges return
// west into the screen, then Powderkeg Run turns south to the gate.
// Cold Storage runs along X at z=0.
//
// Group 9 follows both piste centres at roughly six-metre intervals.
// Downhill steering and the chase camera read the same bends. Keep
// the freeSkate rectangles over the gully, tarn, mill and works yard
// when moving a run. The gate belongs inside the last rectangle.
//
// Keep the banks and marker poles lined up with the invisible piste
// fences. Group 3 draws the slopes and group 5 holds the colliders.
// The lift has its own plain mesh so it keeps its colour as it moves.
// The five crate bridges use the exposed lids themselves for grinding.
// Their centres are 1.152 m apart. Keep the switch and its 17 outlines
// together in group 12 so a blast or a spin can raise the whole row.
// Leave room on each side of the TNT. Touching lids on the loading
// plate can catch a grind aimed at the bridge.
//
// Import as text so the build does not compile vertex arrays into code.
import type { CustomLevelData } from '../level';
import level from './powderkeg-peak-greybox.json?raw';
import bonus from './powderkeg-peak-greybox-bonus.json?raw';

export const POWDERKEG_PEAK_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const POWDERKEG_PEAK_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
