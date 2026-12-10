import type {Vector3} from 'three';

/** The archived renderer exposes a deliberately narrow, versioned adapter.
 * Its Three/Rapier build is independent from the main game's Three build. */
export interface ShopifyHost {
  version: number;
  fixedStep: number;
  frameAlpha(): number;
  createWheelSampler(): (point: Vector3, face: Vector3, heading: Vector3, collider: number) => Vector3;
  bodyOffset: number;
  playing(): boolean;
  mode(): string;
  setMenu(open:boolean): void;
  touch(): {x:number;y:number;crouch:boolean;pressed:boolean};
  level(): string;
  rails(): any[];
  copings(): any[];
  camera(): any;
  scene(): any;
  renderTypes: Record<string, any>;
  material(source: any, wind: boolean): any;
  stepRails(dt: number): void;
  /** The sea's height (park metres) over a point in its colliders' own x and z (the scene's), or null. */
  sea?(x: number, z: number): number | null;
}

export interface ShopifyWindow extends Window {
  sim?: any;
  rider?: any;
  /** Shopify's board sounds, and the mixer they play through. */
  skateSfx?: any;
  shopifyBoneMan?: any;
}

export const skateWindow = window as ShopifyWindow;
export const siteRoot = new URL('../', new URL('./', location.href));

export async function loadHost(): Promise<ShopifyHost> {
  // Import only after the original application has mounted. Importing its
  // cyclic chunks during boot can run the React entry before #root exists.
  const url = new URL('./assets/World-CZoNt2LH.js', location.href).href;
  return (await import(/* @vite-ignore */ url)).boneManHost;
}
