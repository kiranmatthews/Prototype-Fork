import type { ControllerFamily } from './inputPrompts';

export type ControllerModel = 'xbox' | 'dualshock' | 'dualsense' | 'switch' | 'deck' | 'standard';

const models: Record<ControllerFamily, ControllerModel> = {
  ps4: 'dualshock', ps5: 'dualsense', xbox: 'xbox', switch: 'switch', steamdeck: 'deck',
};

/** Physical legends are meaningful only when the input adapter supplies a known layout. */
export function detectControllerModel(
  pad: Pick<Gamepad, 'connected' | 'mapping' | 'id'> | null,
  hostFamily: ControllerFamily | null = null,
): ControllerModel | null {
  // An integrated console controller may be exposed by its native adapter alone.
  if (!pad?.connected) return hostFamily ? models[hostFamily] : null;
  if (pad.mapping !== 'standard') return null;
  const id = pad.id;
  // Split or sideways Joy-Cons have different controls and physical positions.
  if (/joy[\s-]?con|057e.*(?:2006|2007)|adaptive|fight\s*stick|racing\s*wheel/i.test(id)) return null;
  if (/steam\s*deck|neptune|28de.*1205/i.test(id)) return 'deck';
  if (/dualsense|playstation\s*5|\bps5\b|054c.*(?:0ce6|0df2)/i.test(id)) return 'dualsense';
  if (/dualshock\s*4|playstation\s*4|\bps4\b|054c.*(?:05c4|09cc|0ba0)/i.test(id)) return 'dualshock';
  if (/switch\s*pro|057e.*2009/i.test(id)) return 'switch';
  if (/045e.*(?:02d1|02dd|02ea|02fd|0b12|0b13)/i.test(id)) return 'xbox';
  // Known 360 hardware uses Back/Start. An anonymous XInput endpoint can also
  // represent the console's built-in controls via Steam Input.
  if (/045e.*(?:028e|0719)/i.test(id) || (/360/i.test(id) && !/xinput/i.test(id))) return 'standard';
  if (/x-?box[ -]+(?:one|series|wireless)/i.test(id)) return 'xbox';
  if (/xinput/i.test(id)) return hostFamily ? models[hostFamily] : 'standard';
  if (/x-?box\b/i.test(id)) return 'xbox';
  return hostFamily ? models[hostFamily] : 'standard';
}
