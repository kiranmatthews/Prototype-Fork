import * as THREE from 'three';
import type { KiteFatal } from './kiteDrama';
import type { KitePicture, KitePuppet } from './kitePuppet';
import type { KiteStageFrame, KiteStageHost } from './kiteStage';

export class KiteWreck {
  active = false;
  constructor(private readonly host: KiteStageHost, private readonly picture: KitePicture) {}
  begin(_kind: KiteFatal, _side: number, _velocity: THREE.Vector3, _origin: THREE.Vector3 | null): boolean { return false; }
  present(_f: KiteStageFrame, _p: KitePuppet): void { void this.host; void this.picture; }
  reset(): void { this.active = false; }
  get diagnostics() { return { active: this.active }; }
}
