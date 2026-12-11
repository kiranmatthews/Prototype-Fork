import { t } from '../i18n';
import type { Vector3 } from 'three';
import { WARP_PAD_RADIUS } from '../warpPad';
import { createInputGlyph } from '../inputPromptUI';
import { silverSecondaryLabel } from '../secondaryText';
import './style.css';

export class StormReplayHint {
  private readonly root = document.createElement('div');
  private readonly button = document.createElement('button');
  private opacity = 0;
  private active = false;

  constructor(replay: () => void) {
    this.root.className = 'storm-replay-ui';
    this.button.type = 'button';
    this.button.disabled = true;
    this.button.className = 'world-map-action';
    this.button.append(createInputGlyph('grind'), silverSecondaryLabel(() => t('Replay cutscene')));
    this.button.onclick = () => { if (this.active) replay(); };
    this.root.append(this.button);
    this.root.hidden = true;
    document.body.append(this.root);
  }

  update(dt: number, pad: Vector3 | null, feet: Vector3, pressed: boolean): boolean {
    const onPad = !!pad && Math.hypot(feet.x - pad.x, feet.z - pad.z) <= WARP_PAD_RADIUS &&
      Math.abs(feet.y - pad.y) <= .42;
    if (onPad !== this.active) {
      this.active = onPad;
      this.button.disabled = !onPad;
    }
    const opacity = pad ? Math.max(0, Math.min(1, this.opacity + dt * (onPad ? 6 : -3.2))) : 0;
    if (opacity !== this.opacity) {
      this.opacity = opacity;
      this.root.hidden = opacity === 0;
      this.root.style.opacity = String(opacity);
    }
    return this.active && pressed;
  }
}
