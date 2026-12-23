/** Stable semantic actions; prompts and input read the same physical bindings. */
export const INPUT_BINDINGS = {
  jump: { key: 'Space', button: 0 }, grab: { key: 'KeyQ', button: 1 },
  spin: { key: 'KeyF', button: 2 }, grind: { key: 'KeyE', button: 3 },
  // L1 (C) shows the collection inventory. L2 brakes on the board.
  // Use I for the brake as on the Shopify page, where B switches BoneMan in and out.
  inventory: { key: 'KeyC', button: 4 }, brake: { key: 'KeyI', button: 6 }, transfer: { key: 'KeyT', button: 7 },
  restart: { key: 'KeyR', button: 8 }, pause: { key: 'KeyP', button: 9 },
  cutsceneSkip: { key: 'Escape', button: 3 },
  confirm: { key: 'Enter', button: 0 }, back: { key: 'Escape', button: 1 },
  mapEnter: { key: 'Enter', button: 0 }, mapProgress: { key: 'KeyI', button: 9 },
  mapOptions: { key: 'KeyP', button: 9 }, mapSaveLoad: { key: 'KeyL', button: 2 },
  // Circle opens the selected course's greybox copy, so Quit Game sits on Triangle.
  mapGreybox: { key: 'KeyG', button: 1 }, mapQuit: { key: 'KeyQ', button: 3 },
  mapLevelSelect: { key: 'Tab', button: 17 },
  up: { key: 'ArrowUp', button: 12 }, down: { key: 'ArrowDown', button: 13 },
  left: { key: 'ArrowLeft', button: 14 }, right: { key: 'ArrowRight', button: 15 },
  // Movement is an axis, not a button. These exist for prompts only, one for each way to push: the key and button named
  // here are the nearest single control (W, D or A, and the stick's own click). `resolve` draws the stick or the movement keys.
  moveUp: { key: 'KeyW', button: 10 }, moveRight: { key: 'KeyD', button: 10 }, moveLeft: { key: 'KeyA', button: 10 },
} as const;
export type InputAction = keyof typeof INPUT_BINDINGS;
export function actionButtonDown(pad: Gamepad | null, action: InputAction): boolean {
  if (action === 'mapLevelSelect')
    return pad?.buttons[17]?.pressed === true || pad?.buttons[8]?.pressed === true;
  if (action === 'brake') {
    const button = pad?.buttons[INPUT_BINDINGS.brake.button];
    return button?.pressed === true || (button?.value ?? 0) > 0.2;
  }
  return pad?.buttons[INPUT_BINDINGS[action].button]?.pressed === true;
}
