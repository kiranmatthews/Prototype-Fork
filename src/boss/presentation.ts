import * as THREE from 'three';
import { campaignLevelById } from '../campaign';
import { GameHudSurface } from '../gameHudSurface';
import { label } from '../i18n';
import type { CalderaColossusEncounter } from './calderaColossus';
import './presentation.css';

const chiefName = (): string => campaignLevelById('caldera-vert')?.name ?? 'High Chief Uga Ha ku';

/** The chief's mask, drawn once: basalt, a crown of slabs, two furnace eyes. No image file. */
function paintMask(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const u = size / 100;
  c.save(); c.scale(u, u);
  // Medallion.
  const glow = c.createRadialGradient(50, 58, 6, 50, 52, 50);
  glow.addColorStop(0, '#ffb13a'); glow.addColorStop(0.55, '#b3260d'); glow.addColorStop(1, '#2a0a08');
  c.fillStyle = glow; c.beginPath(); c.arc(50, 50, 47, 0, Math.PI * 2); c.fill();
  c.lineWidth = 4; c.strokeStyle = '#140907'; c.stroke();
  c.save(); c.beginPath(); c.arc(50, 50, 45, 0, Math.PI * 2); c.clip();
  // Crown of basalt slabs.
  c.fillStyle = '#241718'; c.strokeStyle = '#0d0707'; c.lineWidth = 1.6;
  for (let i = -3; i <= 3; i++) {
    const x = 50 + i * 9.5, h = 30 - Math.abs(i) * 4.5, lean = i * 2.4;
    c.beginPath(); c.moveTo(x - 4.6, 36); c.lineTo(x - 3.2 + lean, 36 - h); c.lineTo(x + 3.2 + lean, 34 - h); c.lineTo(x + 4.6, 36); c.closePath();
    c.fill(); c.stroke();
  }
  // Face block.
  const stone = c.createLinearGradient(0, 30, 0, 96);
  stone.addColorStop(0, '#5a4442'); stone.addColorStop(1, '#231516');
  c.fillStyle = stone;
  c.beginPath(); c.moveTo(20, 34); c.lineTo(80, 34); c.lineTo(84, 70); c.lineTo(68, 98); c.lineTo(32, 98); c.lineTo(16, 70); c.closePath();
  c.fill(); c.stroke();
  // Brow.
  c.fillStyle = '#1b1011';
  c.beginPath(); c.moveTo(17, 40); c.lineTo(50, 49); c.lineTo(83, 40); c.lineTo(83, 47); c.lineTo(50, 57); c.lineTo(17, 47); c.closePath(); c.fill();
  // Eyes.
  for (const side of [-1, 1]) {
    const ex = 50 + side * 17, ey = 58;
    const eye = c.createRadialGradient(ex, ey, 0.5, ex, ey, 9);
    eye.addColorStop(0, '#f2ffff'); eye.addColorStop(0.4, '#36e6dc'); eye.addColorStop(1, 'rgba(10,150,170,0)');
    c.fillStyle = eye; c.beginPath(); c.ellipse(ex, ey, 9, 6.2, side * -0.22, 0, Math.PI * 2); c.fill();
  }
  // Nose ridge and furnace mouth.
  c.fillStyle = '#2c1c1c'; c.beginPath(); c.moveTo(46, 56); c.lineTo(54, 56); c.lineTo(57, 74); c.lineTo(43, 74); c.closePath(); c.fill();
  const mouth = c.createLinearGradient(0, 78, 0, 92);
  mouth.addColorStop(0, '#ffd24a'); mouth.addColorStop(1, '#c2280a');
  c.fillStyle = mouth; c.beginPath(); c.moveTo(31, 79); c.lineTo(69, 79); c.lineTo(64, 91); c.lineTo(36, 91); c.closePath(); c.fill();
  c.fillStyle = '#1b1011';
  for (let i = 0; i < 5; i++) { const x = 34 + i * 7.2; c.fillRect(x, 79, 4.2, 5.2); c.fillRect(x + 1.6, 86.4, 4.2, 4.8); }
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
  private boss: CalderaColossusEncounter | null = null;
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

  render(boss: CalderaColossusEncounter | null, suppressed: boolean): void {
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
