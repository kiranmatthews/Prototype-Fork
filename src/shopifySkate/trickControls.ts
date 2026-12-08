import {DECK_TRICKS, GRAB_TRICKS, GRIND_TRICKS} from '../skateTricks';
import {SPECIAL_TRICKS} from '../specialTricks';
import {installParkHud} from './hud';
import type {Player} from '../player';

/** Data and move names come from the same catalogue the fixed-step player reads. */
export function installTrickControls(panel: HTMLElement, player: Player) {
  const guide = panel.querySelector<HTMLElement>('[data-board-guide]')!;
  function section(title: string, help: string, entries: readonly (readonly [string,string])[] = []) {
    const group = document.createElement('details'), summary = document.createElement('summary'), text = document.createElement('p');
    summary.textContent = title; text.textContent = help; group.append(summary, text);
    if (entries.length) {
      const list = document.createElement('dl');
      for (const [direction, name] of entries) {
        const input = document.createElement('dt'), trick = document.createElement('dd');
        input.textContent = direction; trick.textContent = name; list.append(input,trick);
      }
      group.append(list);
    }
    guide.append(group);
  }
  section('□ Flips', 'Tap a direction with Square or F. You can tap just before releasing a charged ollie, including off a rail. Let the deck finish turning before touchdown. Tap again near the catch to queue the next flip.',
    DECK_TRICKS.map(t=>[t.recipe.split(' + □')[0],t.label]));
  section('○ Grabs and spins', 'Hold Circle or Q in board air. The entry direction picks the grab. Holding left or right rotates the rider. Release in time to bring the board back underfoot. Square can queue a flip as the grab releases.',
    GRAB_TRICKS.map(t=>[t.direction,t.label]));
  section('△ Grinds, manuals and reverts', 'Use Triangle or E with a direction to catch a rail. A fresh press can change the grind. Press Circle or Q while grinding a high rail with clear air below to swing underneath it. Tap up then down, or down then up, for manuals. R2 or T on a vert touchdown reverts into the next combo link.',
    Object.values(GRIND_TRICKS).map(t=>[t.direction,t.label]));
  section('□ Air spin glide & skinny rail tightrope', 'On foot in mid-air (including after Abandon Ship): press or hold Square or F to helicopter-spin, slow your fall, and steer freely in 360°; release to drop. Landing, wall kicks, ledges and box clambers refresh your glide. Jump and land on foot atop a freestanding skinny rail to tightrope-walk forward or backward for a random 1–3 seconds before slipping off — jump off before falling, jump into Triangle to grind, or re-land on foot to get hilariously wrecked by the bar.');
  section('Ramps and coping', 'Walk up from the deck to perch. Let the stick centre, then press into the bowl or tap × to tip in. Press away to back out. A medium roll drops in and a fast one flies off. Carve to build speed and hold × to pump harder. Approach square with △ to stall. × drops back in and R2 exits behind you. In vert air, press and release × with the stick over the lip, or up, to fly across a spine onto the far wall, or out over the lip onto what lies beyond. The following fresh release abandons the board.');
  section('Walls and ledges', 'On foot, run straight up a transition. A low lip is vaulted, a reachable lip can be caught and climbed, and a high wall sends you back down. Push into a block, box or platform too high to step onto and you clamber up it. At a ledge, move sideways to shimmy, press into it to climb, or hold away to let go. Hold △ in the air to wallride. Charge × on the wall and release for a higher wallie. For a wall plant, press × just before or just after impact. You can chain kicks between facing walls.');
  section('Specials', 'Build SPECIAL with tricks. When it lights, tap the first direction, then the second with the indicated button.',
    SPECIAL_TRICKS.map(t=>[t.controls,t.label]));

  return installParkHud(player);
}
