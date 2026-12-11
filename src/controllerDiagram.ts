import { label } from './i18n';
import { INPUT_BINDINGS } from './inputBindings';
import { controllerGlyph, type ControllerFamily } from './inputPrompts';
import type { ControllerModel } from './controllerHardware';
import './controller-diagram.css';

export type ControllerContext = 'skate' | 'cart' | 'rail';

const controllers: Record<ControllerModel, { name: string; family: ControllerFamily | null }> = {
  xbox: { name: 'Xbox controller', family: 'xbox' },
  dualshock: { name: 'DualShock 4', family: 'ps4' },
  dualsense: { name: 'DualSense', family: 'ps5' },
  switch: { name: 'Nintendo Switch Pro Controller', family: 'switch' },
  deck: { name: 'Steam Deck', family: 'steamdeck' },
  standard: { name: 'Standard controller layout', family: null },
};

type GuideInput = 'jump' | 'grab' | 'spin' | 'grind' | 'inventory' | 'brake' | 'transfer'
  | 'restart' | 'pause' | 'move' | 'look';

const actions: Record<ControllerContext, readonly [GuideInput, string][]> = {
  skate: [
    ['move', 'Move / aim'], ['look', 'Look around'],
    ['jump', 'Jump / ollie'], ['grab', 'Grab'],
    ['spin', 'Spin / flip'], ['grind', 'Grind'],
    ['inventory', 'Show inventory'], ['brake', 'Board brake'], ['transfer', 'Transfer / revert'],
    ['restart', 'Restart'], ['pause', 'Pause'],
  ],
  cart: [
    ['move', 'Steer'], ['jump', 'Hold to accelerate'], ['grab', 'Brake'],
    ['transfer', 'Drift'], ['spin', 'Flame thrusters'], ['grind', 'Enter / steal / bail'],
    ['brake', 'Use weapon'],
  ],
  rail: [
    ['move', 'Balance / aim'], ['jump', 'Hold, release at amber marks'], ['grind', 'Press again to catch'],
  ],
};

const standardNames: Record<number, string> = {
  0: 'South', 1: 'East', 2: 'West', 3: 'North', 4: 'Left bumper',
  6: 'Left trigger', 7: 'Right trigger', 8: 'Left center', 9: 'Right center',
};

function controlName(family: ControllerFamily | null, input: GuideInput): string {
  if (input === 'move') return 'Left stick / D-pad';
  if (input === 'look') return 'Right stick';
  const index = INPUT_BINDINGS[input].button;
  return family ? controllerGlyph(family, index).label : standardNames[index];
}

/** All interpolated values are from the fixed hardware and action catalogues. */
export function controllerDiagramMarkup(model: ControllerModel, context: ControllerContext): string {
  const { name, family } = controllers[model];
  const bindings = actions[context].map(([input, action]) =>
    `<div><dt>${label(controlName(family, input))}</dt><dd>${label(action)}</dd></div>`).join('');
  return `<figure class="controller-diagram" data-controller-model="${model}" data-controller-context="${context}">
    <figcaption>${label(name)}</figcaption>
    <img src="${import.meta.env.BASE_URL}controller-diagrams/${model}.svg" alt="${name} button positions" draggable="false">
    <dl class="controller-diagram-bindings">${bindings}</dl>
  </figure>`;
}
