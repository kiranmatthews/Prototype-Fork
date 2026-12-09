import {skateWindow} from './host';

/** What Shopify's sound system reads each frame from its controller. */
interface BoardSoundState {
  state: 'ride'|'air'|'grind';
  speed: number;
  groundSpeed: number;
  steering: number;
  braking: boolean;
  manual: boolean;
  casper: boolean;
}

let boardAway: () => boolean = () => false;
let brakeOverride: () => boolean | null = () => null;
let patched: object | null = null;

/** Shopify sounds its board from its controller, and BoneMan drives that
 * controller whether or not a board is under him. On foot his run read as a
 * roll: the wheel loop and the pavement seams played at running speed, and
 * wheels spun in the air of a jump. While `away` holds, the sound system
 * hears a board at rest. Returns false until that system exists. */
export function quietBoardWhileAway(away: () => boolean, braking?: () => boolean | null): boolean {
  boardAway = away;
  brakeOverride = braking ?? (() => null);
  const sound = skateWindow.skateSfx, type = sound && Object.getPrototypeOf(sound);
  if (!type || typeof type.update !== 'function') return false;
  // The page makes a new sound system when its scene mounts again. Every one
  // shares this class.
  if (patched === type) return true;
  const update = type.update;
  type.update = function (state: BoardSoundState, dt: number) {
    if (boardAway()) {
      state.state = 'ride';
      state.speed = state.groundSpeed = state.steering = 0;
      state.braking = state.manual = state.casper = false;
    } else {
      const b = brakeOverride();
      if (b !== null) state.braking = b;
    }
    return update.call(this, state, dt);
  };
  patched = type;
  return true;
}
