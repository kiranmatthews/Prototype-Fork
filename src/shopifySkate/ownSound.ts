import {sfx} from '../audio';
import {skateWindow} from './host';

let quiet: boolean | null = null;

/** BoneMan's own sounds play through the main game's mixer, which knows
 * nothing of the park's sound switch. Follow that switch, and the silence the
 * park keeps while it is paused or its tab is hidden. */
export function followParkSound(): boolean {
  const engine = skateWindow.skateSfx?.engine;
  const next = Boolean(engine && (engine.muted || engine.paused || engine.hidden));
  if (next !== quiet) {
    quiet = next;
    sfx.setVolumes({sfxVolume: next ? 0 : 1, musicVolume: next ? 0 : 1});
  }
  return next;
}
