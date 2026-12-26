import * as THREE from 'three';

// A title-first launch shows its panorama, logo and controls before streaming
// the opening island. Starting or loading a game and the level menu still wait
// for all their scenery under the loading vortex.
//
// Only scenery owners opt in: the shared asset cache and load queue, and the
// few direct texture loads a held level makes. The title's own assets never
// pass through here, so a hold cannot keep the title from appearing.

let held: Promise<void> | null = null;
let open: (() => void) | null = null;

/** Hold scenery downloads until `releaseSceneryLoads`. Call before the level is built. */
export function holdSceneryLoads(): void {
  if (held) return;
  held = new Promise<void>(resolve => { open = resolve; });
}

/** Let held scenery downloads start, in the order they were asked for. Safe to call twice. */
export function releaseSceneryLoads(): void {
  const start = open;
  held = null; open = null;
  start?.();
}

export const sceneryLoadsHeld = (): boolean => held !== null;

/** Resolves at once in an ordinary launch; after the title is on screen in a title-first one. */
export const whenSceneryLoadsMayStart = (): Promise<void> => held ?? Promise.resolve();

/** `TextureLoader.load` for a level's own texture: the same texture object at
 * once, its image fetched when scenery downloads may start. */
export function loadSceneryTexture(url: string, onLoad?: (texture: THREE.Texture) => void,
  onError?: (error: unknown) => void): THREE.Texture {
  if (!held) return new THREE.TextureLoader().load(url, onLoad, undefined, onError);
  const texture = new THREE.Texture();
  void held.then(() => new THREE.ImageLoader().load(url, image => {
    texture.image = image;
    texture.needsUpdate = true;
    onLoad?.(texture);
  }, undefined, onError));
  return texture;
}
