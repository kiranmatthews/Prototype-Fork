import * as THREE from 'three';
import { GameHudSurface } from '../gameHudSurface';
import { label, onLanguageChange } from '../i18n';
import type { InputAction } from '../inputBindings';
import { createInputGlyph, paintInputPrompts, sampleInputPrompts } from '../inputPromptUI';
import { inputPrompts, STICK_WAYS, type StickWay } from '../inputPrompts';
import { presentationCssViewport } from '../presentationCssViewport';
import { paintSilverSecondaryText } from '../secondaryText';
import type { Cue } from './types';
import './screen.css';

// THE FRIEND ON THE SOFA, ON SCREEN. Two small things and nothing else: what he is saying, at the edge of the
// picture, and the button he means, beside the rider, where the player is already looking. The elements keep
// layout and accessibility; in composited play their ink is painted into small textures under the CRT.

type Size = { width: number; height: number };
/** A face button's own element among the on-screen controls (touch.ts names them by shape). */
const TOUCH_BUTTON: Partial<Record<InputAction, string>> = { jump: 'x', grab: 'o', spin: 'sq', grind: 'tri' };
const GOLD = '#ffd278', PALE = '#fff8e6', DARK = '#10191c', RED = '#f0563f';
const CAPTION_TAIL = .55;
/** What belongs to the button before it: the end of a sentence (with the space some languages put there), or a Japanese particle. */
const STOP = /^(?:[\u00a0\u202f]?[.,:;!?…。、，！？：；]+|[をでがはにのもと](?=\S))/;
/** Pixels the button may trail behind him. */
const LAG = 12;
/** Which way is that, on the screen, and how far an arrow is turned from pointing right. */
const WAYS: Readonly<Record<StickWay, readonly [x: number, y: number, turn: number]>> = { right: [1, 0, 0], left: [-1, 0, Math.PI], up: [0, -1, -Math.PI / 2] };

const el = (tag: string, name: string): HTMLElement => { const node = document.createElement(tag); node.className = name; return node; };
const clamp = THREE.MathUtils.clamp, snug = (pixels: number): number => Math.ceil(pixels / 32) * 32;
/** A press, as a thumb does it: down quickly, up again a little slower. 1 is all the way down. */
const press = (t: number): number => t < 0 || t > .34 ? 0 : t < .09 ? t / .09 : 1 - (t - .09) / .25;

/** One element painted into its own small texture, so a hint never costs a full-screen upload. */
class Plate {
  private surface: GameHudSurface | null = null;
  private key = '';
  constructor(private readonly pad: number) {}
  forget(): void { this.key = ''; }
  draw(renderer: THREE.WebGLRenderer, size: Size, target: THREE.WebGLRenderTarget | null, box: DOMRect, key: string,
    paint: (ctx: CanvasRenderingContext2D) => void): void {
    if (box.width < 1 || box.height < 1) return;
    this.surface ??= new GameHudSurface({ lifeFaceUrl: '' });
    const ratio = target === null ? renderer.getPixelRatio() : 1;
    const raster = { width: Math.max(1, Math.round(size.width * ratio)), height: Math.max(1, Math.round(size.height * ratio)) };
    const view = presentationCssViewport(), sx = raster.width / view.width, sy = raster.height / view.height, pad = this.pad;
    const full = [key, raster.width, raster.height, view.left, view.top, view.width, view.height, box.x, box.y, box.width, box.height].join(':');
    if (full !== this.key) {
      this.key = full;
      this.surface.draw(raster, {
        // (in steps, or a hint that swells by a pixel would be given a new texture each time)
        rasterBounds: { x: (box.x - view.left - pad) * sx, y: (box.y - view.top - pad) * sy, width: snug((box.width + 2 * pad) * sx), height: snug((box.height + 2 * pad) * sy) },
        drawExtra: ctx => { ctx.scale(sx, sy); ctx.translate(-view.left, -view.top); paint(ctx); },
      });
    }
    this.surface.composite(renderer, size, target);
  }
  dispose(): void { this.surface?.dispose(); this.surface = null; }
}

export class CoachScreen {
  readonly root = el('section', 'coach');
  private readonly caption = el('p', 'coach-caption');
  private readonly cueBox = el('div', 'coach-cue');
  private readonly thumb = el('div', 'coach-thumb');
  private readonly plates = { caption: new Plate(26), cue: new Plate(58), thumb: new Plate(34) };
  private text = '';
  private captionShown = 0;
  private captionTail = 0;
  private cue: Cue | null = null;
  private cueShown = 0;
  private cueAge = 0;
  private cueKey = '';
  private pop = 0;
  private composited = false;
  private readonly spot = new THREE.Vector3();
  private readonly at = { x: 0, y: 0, ready: false };
  /** The side of him it is on, and how far it has gone from there (1: it may come back on the other). */
  private side = 0;
  private away = 0;
  private curtainElement: HTMLElement | null = null;
  private readonly stops: (() => void)[] = [];
  private readonly calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    this.root.hidden = true;
    this.caption.setAttribute('role', 'status'); this.caption.setAttribute('aria-live', 'polite');
    this.root.append(this.caption, this.cueBox, this.thumb); document.body.append(this.root);
    const refill = (): void => { this.cueKey = ''; this.plates.caption.forget(); };
    this.stops.push(onLanguageChange(refill), inputPrompts.subscribe(refill));
    document.fonts?.addEventListener('loadingdone', refill);
    this.stops.push(() => document.fonts?.removeEventListener('loadingdone', refill));
  }

  /** Fetch the button pictures while the loading screen is still up. */
  prepare(actions: readonly InputAction[]): void { for (const action of actions) createInputGlyph(action); }

  /** What he is saying, already in the player's language, with {jump} and its kind where a button is meant; null when he stops. */
  say(text: string | null, spoken = text ?? ''): void {
    if (text === null) { this.captionTail = CAPTION_TAIL; return; }
    this.captionTail = Infinity;
    if (text === this.text) return;
    this.text = text; this.plates.caption.forget();
    const parts = text.split(/(\{[a-z]+\})/g).filter(Boolean);
    this.caption.classList.toggle('coach-caption-keys', parts.length > 1 || text.startsWith('{'));
    if (!this.caption.classList.contains('coach-caption-keys')) { this.caption.removeAttribute('aria-label'); this.caption.textContent = text; return; }
    this.caption.setAttribute('aria-label', spoken);
    const word = (text: string, name = ''): HTMLElement => { const span = el('span', name); span.dataset.promptWord = ''; span.textContent = `${text} `; return span; };
    this.caption.replaceChildren(...parts.flatMap((part, i) => {
      if (part.startsWith('{')) {
        const action = part.slice(1, -1) as InputAction, button = createInputGlyph(action, label(action.toUpperCase())), stop = STOP.exec(parts[i + 1] ?? '')?.[0];
        // (they never part, not even at the end of a line)
        if (!stop) return [button];
        const held = el('span', 'coach-held'); held.append(button, word(stop, 'coach-glued')); return [held];
      }
      // (A space that must not break a line is part of its word.)
      const rest = i ? part.replace(STOP, '') : part, close = i > 0 && !/^\s/.test(rest);
      return rest.split(/[ \n]+/).filter(Boolean).map((text, j) => word(text, close && !j ? 'coach-glued' : ''));
    }));
  }

  /** The button he means. The same object may change its numbers while it is up. */
  show(cue: Cue | null): void {
    if (cue === this.cue) return;
    if (cue && !this.cue) this.pop = 1;
    this.cue = cue;
  }

  /** It worked: the button gives a little jump as it goes. */
  cheer(): void { if (this.cueShown > 0) this.pop = 1; }

  /** Every rendered frame. `hidden` (menus, a cutscene, the editor) drops everything at once. */
  frame(dt: number, hidden: boolean): void {
    this.captionTail -= dt;
    const talking = this.captionTail > 0 && this.text !== '';
    this.captionShown = hidden ? 0 : clamp(this.captionShown + dt * (talking ? 8 : -4), 0, 1);
    this.cueShown = hidden ? 0 : clamp(this.cueShown + dt * (this.cue ? 9 : -5), 0, 1);
    this.pop = Math.max(0, this.pop - dt * 4);
    this.cueAge = this.cue ? this.cueAge + dt : 0;
    if (this.cue) this.fill(this.cue);
    if (!talking && this.captionShown === 0) this.text = '';
    this.root.hidden = this.captionShown === 0 && this.cueShown === 0;
    if (this.root.hidden) { this.at.ready = false; return; }
    const veil = 1 - this.curtain();
    this.caption.style.opacity = (this.captionShown * veil).toFixed(2);
    this.cueBox.style.opacity = (this.cueShown * veil * (1 - this.away)).toFixed(2);
    this.caption.hidden = this.captionShown === 0;
    this.cueBox.hidden = this.cueShown === 0 || this.cueBox.childElementCount === 0;
    this.animate();
    this.touch(veil);
  }

  /** Put the button beside him: `spot` is a place in the world, seen through this frame's own camera. Two buttons are wider than one, and
   *  the rest of them goes `out`: -1 to the left of there, 1 to the right. */
  place(camera: THREE.Camera, spot: THREE.Vector3, out: number, dt: number): void {
    if (this.root.hidden || this.cueBox.hidden) { this.away = 0; return; }
    // To his other side, where the corner turns the picture: gone on this one, back on that one, and never across him.
    if (!this.at.ready) this.side = out;
    this.away = clamp(this.away + dt * (out === this.side ? -7 : 9), 0, 1);
    if (out !== this.side) { if (this.away < 1) return; this.side = out; this.at.ready = false; }
    const view = presentationCssViewport(), p = this.spot.copy(spot).project(camera);
    const box = this.cueBox, w = box.offsetWidth / 2 + 14, h = box.offsetHeight / 2 + 14;
    const x = clamp(view.left + (p.x + 1) / 2 * view.width + out * Math.max(0, w - h), view.left + w, view.left + view.width - w);
    const y = clamp(view.top + (1 - p.y) / 2 * view.height, view.top + h + 8, view.top + view.height - h);
    // A step behind him, never glued: it reads as something held up beside him, not a label on his head. But no more than a step.
    const follow = this.at.ready ? Math.max(1 - Math.exp(-16 * dt), 1 - LAG / Math.max(1e-3, Math.hypot(x - this.at.x, y - this.at.y))) : 1;
    this.at.x += (x - this.at.x) * follow; this.at.y += (y - this.at.y) * follow; this.at.ready = true;
    const grow = 1 + (this.calm ? 0 : .28 * this.pop * this.pop);
    box.style.transform = `translate(${this.at.x.toFixed(1)}px,${this.at.y.toFixed(1)}px) translate(-50%,-50%) scale(${grow.toFixed(3)})`;
  }

  setComposited(value: boolean): void { if (value !== this.composited) { this.composited = value; for (const plate of Object.values(this.plates)) plate.forget(); } }

  /** Under the CRT, with the rest of the game's own picture. */
  draw(renderer: THREE.WebGLRenderer, size: Size, target: THREE.WebGLRenderTarget | null): void {
    if (this.root.hidden) return;
    if (!this.caption.hidden && this.captionShown > 0) {
      const box = this.caption.getBoundingClientRect(), opacity = Number(this.caption.style.opacity);
      const fontSize = parseFloat(getComputedStyle(this.caption).fontSize), keys = this.caption.classList.contains('coach-caption-keys') ? sampleInputPrompts(this.caption) : null;
      this.plates.caption.draw(renderer, size, target, box, `${this.text}:${opacity}:${fontSize}:${keys?.glyphs.map(g => g.label + g.ready).join() ?? ''}`, ctx => {
        ctx.save(); ctx.globalAlpha = opacity; paintShade(ctx, box);
        for (const { text, x, y } of keys ? spacedWords(this.caption) : wrappedLines(this.caption)) paintSilverSecondaryText(ctx, text, x, y, fontSize);
        ctx.restore();
        if (keys) paintInputPrompts(ctx, this.caption, undefined, { ...keys, words: [] }); // carries the caption's opacity itself
      });
    }
    if (!this.cueBox.hidden) {
      const box = this.cueBox.getBoundingClientRect(), sampled = sampleInputPrompts(this.cueBox);
      this.plates.cue.draw(renderer, size, target, box, `${this.cueAge.toFixed(3)}:${this.cueBox.style.opacity}:${sampled.inputs.length}`, ctx => {
        ctx.save(); ctx.globalAlpha = Number(this.cueBox.style.opacity); this.paintKeys(ctx); ctx.restore();
        paintInputPrompts(ctx, this.cueBox, undefined, sampled); // carries the box's opacity itself
        for (const box of this.cueBox.querySelectorAll<HTMLElement>('.coach-key[data-how="off"]')) { ctx.save(); ctx.globalAlpha = Number(this.cueBox.style.opacity); paintBar(ctx, box.getBoundingClientRect()); ctx.restore(); }
      });
    }
    if (!this.thumb.hidden) {
      const box = this.thumb.getBoundingClientRect(), opacity = Number(this.thumb.style.opacity);
      this.plates.thumb.draw(renderer, size, target, box, `${this.cueAge.toFixed(3)}:${opacity}`, ctx => {
        ctx.globalAlpha = opacity; paintThumb(ctx, box, this.thumb.dataset.lean, this.cueAge, this.cue?.fill);
      });
    }
  }

  dispose(): void {
    for (const stop of this.stops) stop();
    for (const plate of Object.values(this.plates)) plate.dispose();
    this.root.remove();
  }

  private fill(cue: Cue): void {
    const key = [inputPrompts.family, cue.join, cue.word && label(cue.word), ...cue.keys.map(k => k.action + k.how)].join();
    if (key === this.cueKey) return;
    this.cueKey = key; this.cueAge = 0;
    const parts: HTMLElement[] = [];
    // The word goes first where it is an order about the button: HOLD (A).
    if (cue.word) { const word = el('span', 'coach-word'); word.textContent = label(cue.word); parts.push(word); }
    cue.keys.forEach((wanted, i) => {
      if (i && cue.join) { const join = el('span', 'coach-word coach-join'); join.textContent = cue.join === '+' ? '+' : '›'; parts.push(join); }
      const box = el('span', 'coach-key'), way = STICK_WAYS[wanted.action]; box.dataset.how = wanted.how;
      box.append(createInputGlyph(wanted.action, way ? label('DRAG') : label(wanted.action.toUpperCase())));
      if (way) { box.dataset.way = way; const arrow = el('span', 'coach-arrow'); arrow.dataset.way = way; box.append(arrow); }
      parts.push(box);
    });
    this.cueBox.replaceChildren(...parts);
  }

  /** The buttons show the rhythm of the move by themselves: tapped, tapped twice, held down, one and then the other. */
  private animate(): void {
    const cue = this.cue, boxes = this.cueBox.querySelectorAll<HTMLElement>('.coach-key');
    if (!cue) return;
    const taps = cue.keys.filter(k => k.how === 'tap').length, beat = Math.max(1.15, .32 * taps + .8), t = this.cueAge % beat;
    let nth = 0;
    boxes.forEach((box, i) => {
      const wanted = cue.keys[i]; if (!wanted) return;
      const waiting = cue.now !== undefined && cue.now !== i, fill = waiting ? 0 : cue.fill ?? 0; // (where two are held one after the other, the ring is the first one's)
      let down = 0;
      if (wanted.how === 'hold') down = fill > 0 ? 1 : this.cueAge % 1.9 < 1.25 ? Math.min(1, (this.cueAge % 1.9) / .12) : 0;
      else if (wanted.how === 'tap') { down = cue.close !== undefined ? (cue.close <= .02 ? 1 : 0) : press(t - .15 - .32 * nth); nth++; }
      if (this.calm && cue.fill === undefined && cue.close === undefined) down = 0;
      // (a stick is nudged the way it is to be pushed, and the arrow beside it goes ahead)
      const push = this.calm ? 0 : Math.max(0, Math.sin(this.cueAge * 5)), way = STICK_WAYS[wanted.action], [x, y] = way ? WAYS[way] : [0, 0];
      box.style.transform = `translate(${(x * push * 5).toFixed(1)}px,${(down * 3 + y * push * 5).toFixed(1)}px) scale(${(1 - .1 * down).toFixed(3)})`;
      const arrow = way ? box.querySelector<HTMLElement>('.coach-arrow') : null;
      if (arrow) arrow.style.transform = `translate(${(x * push * 9).toFixed(1)}px,${(y * push * 9).toFixed(1)}px)`;
      box.style.setProperty('--fill', String(wanted.how === 'hold' ? clamp(fill, 0, 1) : 0));
      box.style.opacity = waiting ? '.5' : '1';
    });
  }

  private paintKeys(ctx: CanvasRenderingContext2D): void {
    const cue = this.cue, boxes = this.cueBox.querySelectorAll<HTMLElement>('.coach-key');
    const touch = inputPrompts.family === 'touch';
    boxes.forEach((box, i) => {
      const r = box.getBoundingClientRect(), wide = r.width > r.height * 1.2, how = box.dataset.how;
      ctx.save(); ctx.globalAlpha *= Number(box.style.opacity || 1);
      ctx.shadowColor = '#0007'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.width, r.height, wide || touch ? r.height * .3 : r.height / 2);
      ctx.fillStyle = touch ? DARK : PALE; ctx.fill(); ctx.shadowColor = 'transparent';
      if (how === 'hold') {
        const fill = Number(box.style.getPropertyValue('--fill')) || 0, cx = r.x + r.width / 2, cy = r.y + r.height / 2, radius = Math.max(r.width, r.height) / 2 + 6;
        ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#0008'; ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
        if (fill > 0) { ctx.lineWidth = 5; ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + fill * Math.PI * 2); ctx.stroke(); }
      }
      const arrow = box.querySelector<HTMLElement>('.coach-arrow');
      if (arrow) paintArrow(ctx, arrow.getBoundingClientRect(), arrow.dataset.way as StickWay);
      if (cue?.close !== undefined && (cue.now ?? 0) === i) {
        const close = clamp(cue.close, 0, 1), cx = r.x + r.width / 2, cy = r.y + r.height / 2, base = Math.max(r.width, r.height) / 2 + 3;
        ctx.lineWidth = close <= .02 ? 6 : 4; ctx.strokeStyle = close <= .02 ? GOLD : '#fff'; ctx.globalAlpha *= 1 - close * .55;
        ctx.beginPath(); ctx.arc(cx, cy, base + close * 42, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    });
    for (const word of this.cueBox.querySelectorAll<HTMLElement>('.coach-word')) {
      const r = word.getBoundingClientRect(), scale = r.height / Math.max(1, word.offsetHeight);
      paintSilverSecondaryText(ctx, word.textContent ?? '', r.x, r.y, parseFloat(getComputedStyle(word).fontSize) * scale);
    }
  }

  /** Touch has the real button in view, so that is the one that glows. For the stick, a thumb print where one goes. */
  private touch(veil: number): void {
    // (what he is to let go of does not glow: that would ask for it)
    const cue = this.cue, wanted = cue?.keys.find((k, i) => i >= (cue.now ?? 0) && k.how !== 'off') ?? cue?.keys[0];
    let rect: DOMRect | null = null, lean = 'no';
    if (inputPrompts.family === 'touch' && wanted && this.cueShown > 0) {
      const key = TOUCH_BUTTON[wanted.action];
      if (key) rect = wanted.how === 'off' ? null : document.querySelector(`.tc-btn[data-touch-button="${key}"]`)?.getBoundingClientRect() ?? null;
      else if (wanted.how === 'lean') { lean = STICK_WAYS[wanted.action] ?? 'right'; const h = window.innerHeight, w = window.innerWidth, s = 92; rect = new DOMRect(Math.min(w * .2, 150) - s / 2, h - Math.min(h * .26, 150) - s / 2, s, s); }
    }
    this.thumb.hidden = !rect || rect.width < 1;
    if (!rect) return;
    this.thumb.dataset.lean = lean;
    this.thumb.style.opacity = (this.cueShown * veil).toFixed(2);
    Object.assign(this.thumb.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
  }

  /** Under the death curtain with the rest of the HUD. */
  private curtain(): number {
    if (!this.curtainElement?.isConnected) this.curtainElement = document.querySelector<HTMLElement>('.hud-fade');
    return this.curtainElement ? clamp(Number(getComputedStyle(this.curtainElement).opacity) || 0, 0, 1) : 0;
  }
}

/** No box: a soft shade behind the words, gone at the ends. */
function paintShade(ctx: CanvasRenderingContext2D, r: DOMRect): void {
  const x = r.x - 24, w = r.width + 48, shade = ctx.createLinearGradient(x, 0, x + w, 0);
  for (const [at, alpha] of [[0, 0], [.14, .4], [.86, .4], [1, 0]] as const) shade.addColorStop(at, `rgba(8,22,26,${alpha})`);
  ctx.fillStyle = shade; ctx.beginPath(); ctx.roundRect(x, r.y - 3, w, r.height + 8, 14); ctx.fill();
}

/** A fat arrow, gold with a dark edge, for the way a stick is pushed: nobody should have to look twice. */
function paintArrow(ctx: CanvasRenderingContext2D, r: DOMRect, way: StickWay): void {
  const s = Math.max(r.width, r.height) / 2;
  ctx.save(); ctx.translate(r.x + r.width / 2, r.y + r.height / 2); ctx.rotate(WAYS[way][2]);
  ctx.beginPath(); for (const [x, y] of [[-.9, -.34], [.02, -.34], [.02, -.92], [.98, 0], [.02, .92], [.02, .34], [-.9, .34]]) ctx.lineTo(x * s, y * s); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = s * .42; ctx.strokeStyle = DARK; ctx.stroke(); ctx.lineWidth = s * .12; ctx.strokeStyle = GOLD; ctx.stroke(); ctx.fillStyle = GOLD; ctx.fill();
  ctx.restore();
}
/** Struck out: let go of this one. */
function paintBar(ctx: CanvasRenderingContext2D, r: DOMRect): void {
  const s = r.height * .56, x = r.x + r.width / 2, y = r.y + r.height / 2;
  ctx.lineCap = 'round';
  for (const [width, color] of [[.2, DARK], [.12, RED]] as const) { ctx.lineWidth = r.height * width; ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(x - s, y + s); ctx.lineTo(x + s, y - s); ctx.stroke(); }
}

function paintThumb(ctx: CanvasRenderingContext2D, r: DOMRect, lean: string | undefined, age: number, fill?: number): void {
  const cx = r.x + r.width / 2, cy = r.y + r.height / 2, beat = (age % 1.1) / 1.1;
  if (lean && lean in WAYS) {
    const slide = Math.sin(Math.min(1, beat * 1.4) * Math.PI / 2), [x, y] = WAYS[lean as StickWay], far = 64 + 7 * slide, s = 34;
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffffffb0'; ctx.beginPath(); ctx.arc(cx, cy, 40, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff8e6e0'; ctx.beginPath(); ctx.arc(cx + x * slide * 26, cy + y * slide * 26, 17, 0, Math.PI * 2); ctx.fill();
    paintArrow(ctx, new DOMRect(cx + x * far - s / 2, cy + y * far - s / 2, s, s), lean as StickWay);
    return;
  }
  const radius = Math.max(r.width, r.height) / 2;
  ctx.lineWidth = 4; ctx.strokeStyle = GOLD; ctx.globalAlpha *= 1 - beat * .8;
  ctx.beginPath(); ctx.arc(cx, cy, radius + 4 + beat * 16, 0, Math.PI * 2); ctx.stroke();
  if (fill) { ctx.globalAlpha = 1; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, radius + 5, -Math.PI / 2, -Math.PI / 2 + clamp(fill, 0, 1) * Math.PI * 2); ctx.stroke(); }
}

/** A caption with buttons in it is a row of single words. */
function spacedWords(host: HTMLElement): { text: string; x: number; y: number }[] {
  return [...host.querySelectorAll<HTMLElement>('[data-prompt-word]')].map(word => { const r = word.getBoundingClientRect(); return { text: (word.textContent ?? '').trimEnd(), x: r.x, y: r.y }; });
}

/** The browser's own line breaks, as competition/surface.ts reads them. */
function wrappedLines(host: HTMLElement): { text: string; x: number; y: number }[] {
  const node = host.firstChild; if (!(node instanceof Text)) return [];
  const range = document.createRange(), lines: { start: number; end: number; x: number; y: number }[] = [];
  for (const match of node.data.matchAll(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^ \n\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)) {
    const start = match.index!, end = start + match[0].length;
    range.setStart(node, start); range.setEnd(node, end);
    const r = range.getBoundingClientRect(), last = lines[lines.length - 1];
    if (last && Math.abs(last.y - r.y) < 1) last.end = end; else lines.push({ start, end, x: r.x, y: r.y });
  }
  return lines.map(({ start, end, x, y }) => ({ text: node.data.slice(start, end).replace(/[ \n]+/g, ' '), x, y }));
}
