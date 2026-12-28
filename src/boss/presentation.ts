import type * as THREE from 'three';
import { GameHudSurface } from '../gameHudSurface';
import { label } from '../i18n';
import { presentationCssViewport } from '../presentationCssViewport';
import { getRooAppearance } from '../roo-type/settings';
import type { BossEncounter } from './encounter';
import { BossMeter } from './meter';
import { paintMeter, portraitWidth } from './meterArt';
import './presentation.css';

/** The same native canvas supplies the pre-CRT texture and the direct page view. */
export class BossPresentation {
  readonly root = document.createElement('section');
  private readonly bar = document.createElement('div');
  private readonly name = document.createElement('span');
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private meter: BossMeter | null = null;
  private surface?: GameHudSurface;
  private composited = false;
  private curtain: HTMLElement | null = null;
  private lastPaint = '';
  private appearance = getRooAppearance();

  constructor() {
    this.root.className = 'boss-hud'; this.root.hidden = true;
    this.bar.className = 'boss-health'; this.bar.setAttribute('role', 'meter');
    this.bar.setAttribute('aria-valuemin', '0');
    this.name.className = 'boss-name'; this.name.setAttribute('aria-hidden', 'true');
    this.root.append(this.name, this.bar); document.body.append(this.root);
  }

  render(boss: BossEncounter | null, suppressed: boolean, dt: number): void {
    if (boss?.plate !== this.meter?.plate || boss?.arriving) this.meter = null;
    const visible = !!boss && !suppressed && !boss.arriving;
    if (visible === this.root.hidden) {
      this.root.hidden = !visible;
      document.body.classList.toggle('boss-hud-on', visible);
    }
    if (!visible || !boss) return;
    if (!this.surface) {
      this.surface = new GameHudSurface();
      const canvas = this.surface.displayCanvas;
      canvas.className = 'boss-portrait'; canvas.setAttribute('aria-hidden', 'true');
      this.root.prepend(canvas);
    }
    if (!this.meter) {
      this.meter = new BossMeter(boss.plate, boss.maxHealth, boss.health);
      this.lastPaint = '';
      this.bar.setAttribute('aria-valuemax', String(boss.maxHealth));
    } else {
      this.meter.update(boss.health, dt);
    }
    const name = label(boss.plate.name), title = label(boss.plate.name.toUpperCase());
    if (this.name.textContent !== title) this.name.textContent = title;
    if (this.root.getAttribute('aria-label') !== name) {
      this.root.setAttribute('aria-label', name);
      this.bar.setAttribute('aria-label', name);
    }
    const value = String(Math.round(boss.health * 1000) / 1000);
    if (this.bar.getAttribute('aria-valuenow') !== value) this.bar.setAttribute('aria-valuenow', value);
    if (!this.composited) this.direct();
  }

  setComposited(value: boolean): void {
    if (this.composited === value) return;
    this.composited = value; this.root.classList.toggle('boss-composited', value);
    if (!value && !this.root.hidden) this.direct();
  }

  private direct(): void {
    const ratio = window.devicePixelRatio || 1;
    this.paint(Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio));
  }

  private paint(width: number, height: number): void {
    const meter = this.meter, surface = this.surface;
    if (!meter || !surface || this.root.hidden) return;
    const viewport = this.composited ? presentationCssViewport() : { width: innerWidth, height: innerHeight, left: 0, top: 0 };
    const sx = width / viewport.width, sy = height / viewport.height;
    const box = this.root.getBoundingClientRect(), x = box.left - viewport.left, y = box.top - viewport.top;
    const left = portraitWidth(meter);
    const available = Math.max(1, box.width);
    const scale = Math.min(2, Math.max(.56, innerHeight / 900), available / (left + 294));
    const length = Math.min(left + 312, available / scale);
    // Include the entire shard flight in one fixed crop. The GPU texture never resizes on a hit.
    const rasterBounds = { x: Math.max(0, Math.floor((x - 24 * scale) * sx)),
      y: Math.max(0, Math.floor((y - 24 * scale) * sy)),
      width: Math.ceil((length + 98) * scale * sx), height: Math.ceil(202 * scale * sy) };
    const motion = !this.reduced.matches;
    const key = motion ? '' : [meter.health, meter.cel, width, height,
      x, y, sx, sy, scale, length, this.composited].join('/');
    if (key && key === this.lastPaint && this.appearance === getRooAppearance()) return;
    this.appearance = getRooAppearance();
    surface.draw({ width, height }, { rasterBounds, drawExtra: c => {
      c.translate(x * sx, y * sy); c.scale(scale * sx, scale * sy);
      paintMeter(c, meter, length, motion);
    } });
    this.lastPaint = meter.plate.portraits?.naturalWidth && meter.plate.gauge?.naturalWidth ? key : '';
    if (!this.composited) {
      const canvas = surface.displayCanvas;
      canvas.style.left = (rasterBounds.x / sx - x) + 'px'; canvas.style.top = (rasterBounds.y / sy - y) + 'px';
      canvas.style.width = canvas.width / sx + 'px'; canvas.style.height = canvas.height / sy + 'px';
    }
    const clear = Math.ceil(box.top + scale * 138) + 'px';
    if (document.body.style.getPropertyValue('--boss-bottom') !== clear) document.body.style.setProperty('--boss-bottom', clear);
  }

  draw(renderer: THREE.WebGLRenderer, size: { width: number; height: number }, target: THREE.WebGLRenderTarget | null): void {
    if (this.root.hidden || !this.surface) return;
    // The DOM version already sits under the death curtain. Fade the flattened texture as a unit.
    if (!this.curtain?.isConnected) this.curtain = document.querySelector('.hud-fade');
    const veil = this.curtain ? Number(getComputedStyle(this.curtain).opacity) || 0 : 0;
    if (veil >= 1) return;
    this.surface.opacity = 1 - veil;
    const ratio = target === null ? renderer.getPixelRatio() : 1;
    this.paint(Math.round(size.width * ratio), Math.round(size.height * ratio));
    this.surface.composite(renderer, size, target);
  }

  get diagnostics() {
    return { visible: !this.root.hidden, composited: this.composited, health: this.meter?.health,
      surface: this.surface?.diagnostics ?? null };
  }
}
