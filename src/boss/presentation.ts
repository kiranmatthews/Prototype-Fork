import * as THREE from 'three';
import { campaignLevelById } from '../campaign';
import { GameHudSurface } from '../gameHudSurface';
import { label } from '../i18n';
import type { BossEncounter } from './encounter';
import './presentation.css';

const chiefName = (): string => campaignLevelById('caldera-vert')?.name ?? 'High Chief Uga Ha ku';

/** The titan's face, drawn once in the greybox's own greys: a block skull, a brow shelf over two
 * amber eyes, a jaw with tusks. No image file. */
function paintMask(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const u = size / 100;
  c.save(); c.scale(u, u);
  // Medallion.
  const disc = c.createRadialGradient(50, 44, 8, 50, 50, 50);
  disc.addColorStop(0, '#c9d2da'); disc.addColorStop(0.6, '#79838c'); disc.addColorStop(1, '#2b3036');
  c.fillStyle = disc; c.beginPath(); c.arc(50, 50, 47, 0, Math.PI * 2); c.fill();
  c.lineWidth = 4; c.strokeStyle = '#15181b'; c.stroke();
  c.save(); c.beginPath(); c.arc(50, 50, 45, 0, Math.PI * 2); c.clip();
  c.strokeStyle = '#15181b'; c.lineWidth = 1.6; c.lineJoin = 'round';
  const block = (x: number, y: number, w: number, h: number, fill: string): void => {
    c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 3); c.fill(); c.stroke();
  };
  // Crown, temples and skull.
  block(31, 10, 38, 14, '#4b545c');
  block(13, 32, 10, 26, '#4b545c'); block(77, 32, 10, 26, '#4b545c');
  block(20, 18, 60, 50, '#5f6973');
  // The face: a flat mask under a heavy brow.
  block(24, 46, 52, 22, '#6e7882');
  block(17, 36, 66, 11, '#3c444b');
  block(45, 44, 10, 16, '#4b545c');
  // Eyes in the hollow under the brow.
  for (const side of [-1, 1]) {
    const ex = 50 + side * 14, ey = 51;
    const eye = c.createRadialGradient(ex, ey, 0.5, ex, ey, 8);
    eye.addColorStop(0, '#fff6d8'); eye.addColorStop(0.45, '#ffb04a'); eye.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = eye; c.beginPath(); c.ellipse(ex, ey, 8, 5.6, 0, 0, Math.PI * 2); c.fill();
  }
  // Jaw, teeth and tusks.
  block(27, 68, 46, 22, '#525b64');
  c.fillStyle = '#d3d7db';
  for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(34 + i * 8.4, 66, 5.4, 6, 1.2); c.fill(); c.stroke(); }
  for (const side of [-1, 1]) {
    c.beginPath(); c.moveTo(50 + side * 21, 74); c.lineTo(50 + side * 27, 60); c.lineTo(50 + side * 17, 70); c.closePath(); c.fill(); c.stroke();
  }
  c.restore(); c.restore();
  return canvas;
}

/** Break a prompt that will not fit into two lines: at a sentence's end, else a space, else anywhere (scripts written without spaces). */
function splitHint(ctx: CanvasRenderingContext2D, text: string, room: number): string[] {
  if (ctx.measureText(text).width <= room) return [text];
  let best = -1, rank = -1;
  for (let i = 1; i < text.length; i++) {
    if (ctx.measureText(text.slice(0, i).trimEnd()).width > room) break;
    const before = text[i - 1], at = text[i];
    const here = /[!?.！？。]/.test(before) ? 3 : /[、，,]/.test(before) ? 2 : at === ' ' || before === ' ' ? 1 : 0;
    if (here >= rank) { best = i; rank = here; }
  }
  return best > 0 ? [text.slice(0, best).trimEnd(), text.slice(best).trimStart()] : [text];
}

/** Name, health and the fight's one-line prompt, painted through the shared pre-CRT surface. */
export class BossPresentation {
  readonly root = document.createElement('section');
  private readonly bar = document.createElement('div');
  private readonly name = document.createElement('div');
  private readonly hint = document.createElement('div');
  private readonly mask = paintMask(192);
  private surface: GameHudSurface | null = null;
  private boss: BossEncounter | null = null;
  private key = '';
  private composited = false;
  private shownHealth = 9;
  private flash = 0;
  private lastTime = 0;
  private measure: CanvasRenderingContext2D | null = null;
  private probe: HTMLElement | null = null;
  private curtainElement: HTMLElement | null = null;
  private insetSize = '';
  private readonly inset = { left: 0, top: 0 };
  private split = { key: '', lines: [] as string[] };

  constructor() {
    this.root.className = 'boss-hud'; this.root.hidden = true;
    this.bar.className = 'boss-health'; this.bar.setAttribute('role', 'meter');
    this.bar.setAttribute('aria-valuemin', '0');
    this.name.className = 'boss-name'; this.hint.className = 'boss-hint'; this.hint.setAttribute('aria-live', 'polite');
    this.mask.className = 'boss-portrait';
    this.root.append(this.mask, this.name, this.bar, this.hint); document.body.append(this.root);
  }

  render(boss: BossEncounter | null, suppressed: boolean): void {
    this.boss = suppressed ? null : boss; this.root.hidden = !this.boss;
    // While the plate is up, the HUD's top-left counters open below it (presentation.css).
    if (document.body.classList.contains('boss-hud-on') !== !!this.boss) document.body.classList.toggle('boss-hud-on', !!this.boss);
    if (!this.boss) { this.key = ''; return; }
    const name = label(chiefName()), title = label(chiefName().toUpperCase());
    if (this.name.textContent !== title) this.name.textContent = title;
    // (the meter's own value says how much is left: the name is all it needs to be called)
    if (this.root.getAttribute('aria-label') !== name) { this.root.setAttribute('aria-label', name); this.bar.setAttribute('aria-label', name); }
    this.bar.setAttribute('aria-valuemax', String(this.boss.maxHealth));
    this.bar.setAttribute('aria-valuenow', String(this.boss.health));
    // The uncomposited page shows the same meter in plain elements.
    while (this.bar.childElementCount < this.boss.maxHealth) this.bar.append(document.createElement('span'));
    for (let i = 0; i < this.bar.childElementCount; i++) this.bar.children[i].classList.toggle('spent', i >= this.boss.health);
    this.root.classList.toggle('boss-vulnerable', this.boss.vulnerable);
    const hint = this.boss.hint ? label(this.boss.hint) : '';
    if (this.hint.textContent !== hint) this.hint.textContent = hint;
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

  /** The left edge of the lives counter, where it stands level with `top`..`bottom` (CSS pixels), or the page's width. */
  private livesEdge(top: number, bottom: number): number {
    const row = document.querySelector<HTMLElement>('.hud-life-row');
    const rect = row?.getBoundingClientRect();
    return rect && rect.width > 0 && rect.bottom > top && rect.top < bottom ? rect.left : window.innerWidth;
  }

  draw(renderer: THREE.WebGLRenderer, size: { width: number; height: number }, target: THREE.WebGLRenderTarget | null): void {
    const boss = this.boss;
    if (!boss) return;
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
    const hint = boss.hint ? label(boss.hint) : '';
    const title = label(chiefName().toUpperCase());
    const veil = Math.round(this.curtain() * 20) / 20;
    // Layout, in CSS pixels. The plate steps right of the touch pause button and inside the safe area.
    const width = window.innerWidth, small = width < 700 || window.innerHeight < 480;
    const inset = this.insets(), touch = document.body.classList.contains('tc-on');
    const x = touch ? Math.max(72, inset.left + 64) : (small ? 10 : 22) + inset.left;
    const y = Math.max(small ? 10 : 18, inset.top), face = small ? 60 : 84;
    const barWidth = small ? Math.min(210, width - x - 110) : 300, barHeight = small ? 16 : 20;
    const left = x + face * 0.82, top = y + face * 0.5;
    const hintFont = `bold ${small ? 12 : 15}px Roo,sans-serif`, hintTop = top + barHeight + (small ? 17 : 22), hintStep = small ? 15 : 19;
    // The prompt keeps clear of the lives counter, wrapping onto a second line rather than squeezing.
    let lines: string[] = [], room = 0;
    if (hint) {
      this.measure ??= document.createElement('canvas').getContext('2d');
      room = Math.max(120, Math.min(left + 2 + 420, this.livesEdge(hintTop - hintStep, hintTop + hintStep + 6) - 12) - (left + 2));
      const splitKey = `${hintFont}|${room}|${hint}`;
      if (this.split.key !== splitKey) {
        if (this.measure) this.measure.font = hintFont;
        this.split = { key: splitKey, lines: this.measure ? splitHint(this.measure, hint, room) : [hint] };
      }
      lines = this.split.lines;
    }
    const key = [raster.width, raster.height, width, window.innerHeight, x, y, boss.maxHealth, boss.phase, veil,
      this.shownHealth.toFixed(2), this.flash.toFixed(2), lines.join('\n'), room, title, boss.vulnerable ? Math.floor(now * 8) : -1].join(':');
    if (key !== this.key) {
      const sx = raster.width / width, sy = raster.height / window.innerHeight;
      const right = left + Math.max(barWidth + 6, room + 2) + 16, bottom = (lines.length ? hintTop + hintStep * (lines.length - 1) : top + barHeight) + 14;
      this.surface.draw(raster, { rasterBounds: { x: 0, y: 0, width: Math.ceil(right * sx), height: Math.ceil(Math.max(bottom, y + face) * sy) }, drawExtra: ctx => {
        if (veil >= 1) return;
        ctx.globalAlpha = 1 - veil;
        ctx.scale(sx, sy);
        // Name plate.
        ctx.font = `bold ${small ? 15 : 20}px Roo,sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.lineJoin = 'round'; ctx.lineWidth = small ? 4 : 5; ctx.strokeStyle = '#140907';
        ctx.strokeText(title, left + 10, top - 7, barWidth); ctx.fillStyle = '#ffe9c2'; ctx.fillText(title, left + 10, top - 7, barWidth);
        // Health: one notch per blow, grouped in threes for the three rounds.
        const pips = boss.maxHealth, gap = 3, group = 7;
        const pipWidth = (barWidth - gap * (pips - 1) - group * 2) / pips;
        ctx.fillStyle = '#140907'; ctx.fillRect(left - 3, top - 3, barWidth + 6, barHeight + 6);
        for (let i = 0; i < pips; i++) {
          const px = left + i * (pipWidth + gap) + Math.floor(i / 3) * group;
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
        // Prompt under the bar; it brightens while he can be hurt.
        if (lines.length) {
          const pulse = boss.vulnerable ? 0.75 + 0.25 * Math.sin(now * 9) : 1;
          ctx.font = hintFont; ctx.lineWidth = small ? 3 : 4; ctx.strokeStyle = '#140907';
          ctx.fillStyle = boss.vulnerable ? `rgba(255,${Math.round(200 + 55 * pulse)},90,1)` : '#f3d9b0';
          lines.forEach((line, i) => {
            ctx.strokeText(line, left + 2, hintTop + hintStep * i, room);
            ctx.fillText(line, left + 2, hintTop + hintStep * i, room);
          });
        }
        ctx.drawImage(this.mask, x, y, face, face);
      } });
      this.key = key;
    }
    this.surface.composite(renderer, size, target);
  }

  get diagnostics() {
    return { visible: !!this.boss, composited: this.composited, health: this.boss?.health, hint: this.boss?.hint ?? null,
      surface: this.surface?.diagnostics ?? null };
  }
}
