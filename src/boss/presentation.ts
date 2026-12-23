import * as THREE from 'three';
import { GameHudSurface } from '../gameHudSurface';
import { label } from '../i18n';
import type { BossEncounter } from './encounter';
import { CHIEF_PLATE, type BossPlate } from './plate';
import './presentation.css';

/** Name and health, painted through the shared pre-CRT surface. */
export class BossPresentation {
  readonly root = document.createElement('section');
  private readonly bar = document.createElement('div');
  private readonly name = document.createElement('div');
  private readonly faces = new WeakMap<BossPlate, HTMLCanvasElement>();
  private plate: BossPlate | null = null;
  /** The state its picture was drawn in. */
  private painted = '';
  private surface: GameHudSurface | null = null;
  private boss: BossEncounter | null = null;
  private key = '';
  private composited = false;
  private shownHealth = 0;
  private flash = 0;
  private lastTime = 0;
  private probe: HTMLElement | null = null;
  private curtainElement: HTMLElement | null = null;
  private insetSize = '';
  private readonly inset = { left: 0, top: 0 };

  constructor() {
    this.root.className = 'boss-hud'; this.root.hidden = true;
    this.bar.className = 'boss-health'; this.bar.setAttribute('role', 'meter');
    this.bar.setAttribute('aria-valuemin', '0');
    this.name.className = 'boss-name';
    this.root.append(this.name, this.bar); document.body.append(this.root);
  }

  /** The bar is made out to whoever this fight is with. */
  private bill(plate: BossPlate, boss: BossEncounter): void {
    const state = plate.state ?? '';
    if (this.plate === plate && this.painted === state) return;
    if (this.plate !== plate) {
      if (this.plate) this.faces.get(this.plate)?.remove();
      this.plate = plate; this.shownHealth = boss.health; this.flash = 0; this.bar.replaceChildren();
      this.root.style.setProperty('--wide', String(plate.wide ?? 1));
    }
    this.key = ''; this.painted = state;
    let face = this.faces.get(plate);
    if (!face || plate.state !== undefined) { face?.remove(); face = plate.paint(192); face.className = 'boss-portrait'; this.faces.set(plate, face); }
    this.root.prepend(face);
  }

  /** The round a pip belongs to: they stand a little apart. */
  private roundOf(pip: number): number {
    const rounds = this.plate?.rounds ?? []; let round = 0;
    for (let left = pip; round < rounds.length - 1 && left >= rounds[round]; round++) left -= rounds[round];
    return round;
  }

  render(boss: BossEncounter | null, suppressed: boolean): void {
    this.boss = suppressed || boss?.arriving ? null : boss; this.root.hidden = !this.boss;
    // (one that makes an entrance has its meter filled as it is announced)
    if (boss?.arriving) { this.bill(boss.plate ?? CHIEF_PLATE, boss); this.shownHealth = 0; }
    // While the plate is up, the HUD's top-left counters open below it (presentation.css).
    if (document.body.classList.contains('boss-hud-on') !== !!this.boss) document.body.classList.toggle('boss-hud-on', !!this.boss);
    if (!this.boss) { this.key = ''; return; }
    const plate = this.boss.plate ?? CHIEF_PLATE; this.bill(plate, this.boss);
    const name = label(plate.name), title = label(plate.name.toUpperCase());
    if (this.name.textContent !== title) this.name.textContent = title;
    // (the meter's own value says how much is left: the name is all it needs to be called)
    if (this.root.getAttribute('aria-label') !== name) { this.root.setAttribute('aria-label', name); this.bar.setAttribute('aria-label', name); }
    this.bar.setAttribute('aria-valuemax', String(this.boss.maxHealth));
    this.bar.setAttribute('aria-valuenow', String(this.boss.health));
    // The uncomposited page shows the same meter in plain elements.
    while (this.bar.childElementCount < this.boss.maxHealth) {
      const i = this.bar.childElementCount, pip = document.createElement('span');
      pip.classList.toggle('last', i < this.boss.maxHealth - 1 && this.roundOf(i) !== this.roundOf(i + 1)); this.bar.append(pip);
    }
    for (let i = 0; i < this.bar.childElementCount; i++) this.bar.children[i].classList.toggle('spent', i >= this.boss.health);
  }

  setComposited(value: boolean): void { this.composited = value; this.root.classList.toggle('boss-composited', value); }

  /** The page's safe-area insets, read from a probe whenever the viewport changes size. */
  private insets(): { left: number; top: number } {
    const size = `${window.innerWidth}x${window.innerHeight}`;
    if (size === this.insetSize) return this.inset;
    this.insetSize = size;
    if (!this.probe) {
      this.probe = document.createElement('div');
      this.probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;'
        + 'padding:env(safe-area-inset-top) 0 0 env(safe-area-inset-left)';
      document.body.append(this.probe);
    }
    const style = getComputedStyle(this.probe);
    this.inset.left = parseFloat(style.paddingLeft) || 0; this.inset.top = parseFloat(style.paddingTop) || 0;
    return this.inset;
  }

  /** How far the death curtain has come down: the plate goes under it with the rest of the HUD. */
  private curtain(): number {
    if (!this.curtainElement?.isConnected) this.curtainElement = document.querySelector<HTMLElement>('.hud-fade');
    return this.curtainElement ? THREE.MathUtils.clamp(Number(getComputedStyle(this.curtainElement).opacity) || 0, 0, 1) : 0;
  }

  draw(renderer: THREE.WebGLRenderer, size: { width: number; height: number }, target: THREE.WebGLRenderTarget | null): void {
    const boss = this.boss, plate = this.plate;
    if (!boss || !plate) return;
    this.surface ??= new GameHudSurface();
    const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - this.lastTime));
    this.lastTime = now;
    // A lost pip drains and flashes; the bar never just blinks to its new value.
    if (boss.health < this.shownHealth - 1e-3) { this.flash = 1; }
    this.shownHealth += (boss.health - this.shownHealth) * (1 - Math.exp(-9 * dt));
    if (Math.abs(boss.health - this.shownHealth) < 0.01) this.shownHealth = boss.health;
    this.flash = Math.max(0, this.flash - dt * 2.4);
    const ratio = target === null ? renderer.getPixelRatio() : 1;
    const raster = { width: Math.round(size.width * ratio), height: Math.round(size.height * ratio) };
    const title = label(plate.name.toUpperCase());
    const veil = Math.round(this.curtain() * 20) / 20;
    // Layout, in CSS pixels. The plate steps right of the touch pause button and inside the safe area.
    const width = window.innerWidth, small = width < 700 || window.innerHeight < 480;
    const inset = this.insets(), touch = document.body.classList.contains('tc-on');
    const x = touch ? Math.max(72, inset.left + 64) : (small ? 10 : 22) + inset.left;
    const y = Math.max(small ? 10 : 18, inset.top), face = small ? 60 : 84;
    const barWidth = small ? Math.min(210, width - x - 110) : 300, barHeight = small ? 16 : 20;
    const wide = plate.wide ?? 1, left = x + face * (wide - 0.18), top = y + face * 0.5;
    const key = [raster.width, raster.height, width, window.innerHeight, x, y, boss.maxHealth, boss.phase, veil,
      this.shownHealth.toFixed(2), this.flash.toFixed(2), title].join(':');
    if (key !== this.key) {
      const sx = raster.width / width, sy = raster.height / window.innerHeight;
      const right = left + barWidth + 6 + 16, bottom = top + barHeight + 14;
      this.surface.draw(raster, { rasterBounds: { x: 0, y: 0, width: Math.ceil(right * sx), height: Math.ceil(Math.max(bottom, y + face) * sy) }, drawExtra: ctx => {
        if (veil >= 1) return;
        ctx.globalAlpha = 1 - veil;
        ctx.scale(sx, sy);
        // Name plate.
        ctx.font = `bold ${small ? 15 : 20}px Roo,sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.lineJoin = 'round'; ctx.lineWidth = small ? 4 : 5; ctx.strokeStyle = '#140907';
        ctx.strokeText(title, left + 10, top - 7, barWidth); ctx.fillStyle = '#ffe9c2'; ctx.fillText(title, left + 10, top - 7, barWidth);
        // Health: one notch per blow, grouped by the round it is taken in.
        const pips = boss.maxHealth, gap = 3, group = 7;
        const pipWidth = (barWidth - gap * (pips - 1) - group * this.roundOf(pips - 1)) / pips;
        ctx.fillStyle = '#140907'; ctx.fillRect(left - 3, top - 3, barWidth + 6, barHeight + 6);
        for (let i = 0; i < pips; i++) {
          const px = left + i * (pipWidth + gap) + this.roundOf(i) * group;
          const filled = THREE.MathUtils.clamp(this.shownHealth - i, 0, 1);
          ctx.fillStyle = '#3a1c14'; ctx.fillRect(px, top, pipWidth, barHeight);
          if (filled > 0) {
            const heat = ctx.createLinearGradient(0, top, 0, top + barHeight);
            heat.addColorStop(0, '#ffe07a'); heat.addColorStop(0.5, '#ff8a1c'); heat.addColorStop(1, '#d1300a');
            ctx.fillStyle = heat; ctx.fillRect(px, top, pipWidth * filled, barHeight);
          }
          if (this.flash > 0 && i >= Math.floor(boss.health) && i < Math.ceil(this.shownHealth + 0.999)) {
            ctx.fillStyle = `rgba(255,255,255,${(this.flash * 0.85).toFixed(3)})`; ctx.fillRect(px, top, pipWidth, barHeight);
          }
        }
        // (faces that have just been hit ring with it)
        const ring = plate.state === undefined ? 0 : Math.sin(this.flash * 42) * this.flash * face * .05;
        ctx.drawImage(this.faces.get(plate)!, x + ring, y, face * wide, face);
      } });
      this.key = key;
    }
    this.surface.composite(renderer, size, target);
  }

  get diagnostics() {
    return { visible: !!this.boss, composited: this.composited, health: this.boss?.health,
      surface: this.surface?.diagnostics ?? null };
  }
}
