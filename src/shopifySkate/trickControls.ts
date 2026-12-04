import {DECK_TRICKS, GRAB_TRICKS, GRIND_TRICKS} from '../skateTricks';
import {SPECIAL_TRICKS} from '../specialTricks';
import {sourceComboLabelLine} from '../comboHud';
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
  section('△ Grinds, manuals and reverts', 'Use Triangle or E with a direction to catch a rail. A fresh press can change the grind. Tap up then down, or down then up, for manuals. R2 or T on a vert touchdown reverts into the next combo link.',
    Object.values(GRIND_TRICKS).map(t=>[t.direction,t.label]));
  section('Ramps and coping', 'Walk up from the deck to perch. Let the stick centre, then press into the bowl or tap × to tip in. Press away to back out. A medium roll drops in and a fast one flies off. Carve to build speed and hold × to pump harder. Approach square with △ to stall. × drops back in and R2 exits behind you. In vert air, press and release × toward a deck or across a spine to transfer. The following fresh release abandons the board.');
  section('Specials', 'Build SPECIAL with tricks. When it lights, tap the first direction, then the second with the indicated button.',
    SPECIAL_TRICKS.map(t=>[t.controls,t.label]));

  const readout = document.createElement('output'); readout.id = 'boneman-trick'; readout.hidden = true;
  document.body.append(readout);
  let outcome = '', until = 0;
  const finish = (label: string) => { outcome = label; until = performance.now()+1400; };
  player.onComboBank = (_, labels) => { if (labels) finish('Landed · '+labels); };
  player.onComboBail = labels => { if (labels) finish('Bail · '+labels); };
  return (playing: boolean) => {
    if (!playing) { readout.hidden = true; until = 0; return; }
    const trick = player.comboHudPreview?.labels || sourceComboLabelLine(player.comboLabels);
    const line = trick || (performance.now() < until ? outcome : '');
    const text = player.specialReady ? [line, 'SPECIAL ready'].filter(Boolean).join(' · ') : line;
    if (readout.textContent !== text) readout.textContent = text;
    readout.hidden = !text;
  };
}
