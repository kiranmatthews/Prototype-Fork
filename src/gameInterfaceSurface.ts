// Explicit Canvas-native mirrors of map and touch UI. Semantic DOM keeps
// layout, accessibility and hit areas; only its ink moves beneath CRT.
import * as THREE from "three";
import { GameHudSurface } from "./gameHudSurface";
import { paintSilverSecondaryText } from "./secondaryText";
import { paintInputPrompts, sampleInputPrompts } from "./inputPromptUI";
import { presentationCssViewport } from './presentationCssViewport';
import type { CompetitionPresentation } from "./competition/presentation";
import type { BossPresentation } from './boss/presentation';
import type { CoachScreen } from './coach/screen';

// The black transition curtain is compositor-owned. Copying it into this
// texture froze its opacity whenever the world stopped rendering.
const INK = ".storm-dialogue-ui, .storm-replay-ui, .world-map-ui, .tc-zone, .tc-look, .tc-pause, .game-cartoon-cursor, .input-glyph, .input-prompt-row, .competition-host";

/** Layers with a cropped surface of their own: the shared full-screen pass leaves their ink alone. */
const OWN_SURFACE = '.competition-host, .coach';

// Include only semantic nodes whose ink the painters below actually read.
// Layout/style values are sampled every rendered frame: CSS transitions and
// hover/focus never wait for a mutation observer or a lower-rate UI clock.
const PAINT_NODES = ".world-map-ui, .world-map-island-name, .world-map-level-card, .world-map-enter-touch, .world-map-action, .world-map-action .secondary-silver, .world-map-action > span, .world-map-action kbd, .storm-face-label, .storm-face-transport, .storm-face-transport > *, .tc-zone, .tc-stick, .tc-stick-body, .tc-stick-ring, .tc-stick-halo, .tc-stick-heading, .tc-stick-ghost, .tc-stick-thumb, .tc-btn, .tc-trigger, .tc-glyph, .tc-label, .tc-contact, .tc-look-cue, .tc-pause, .tc-pause span, .game-cartoon-cursor";
const PAINT_STYLES = [
  'display', 'opacity', 'backgroundColor', 'borderTopWidth', 'borderTopColor',
  'borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius',
  'fontWeight', 'fontSize', 'fontFamily', 'textAlign', 'justifyContent', 'paddingLeft', 'paddingRight',
  'letterSpacing', 'color', 'webkitTextStrokeWidth', 'webkitTextStrokeColor', 'textOverflow',
] as const;
type PaintInput = string | number | boolean;
interface ElementPaintMeasurement { rect: DOMRect; style: CSSStyleDeclaration; }

export class GameInterfaceSurface {
  private surface: GameHudSurface | null = null;
  private composited = false;
  private cursorDrawn = false;
  private paintInputs: readonly PaintInput[] | null = null;
  private cachedCursorDrawn = false;
  private paintRevision = 0;
  private readonly measurements = new Map<HTMLElement, ElementPaintMeasurement>();
  private observedRenderer: THREE.WebGLRenderer | null = null;
  private readonly invalidate = (): void => { this.paintRevision++; };
  /** The first level's coach, while there is one (main.ts). */
  coach: CoachScreen | null = null;
  constructor(private competition?: CompetitionPresentation, private boss?: BossPresentation) {
    const style = document.createElement("style");
    // Filter opacity preserves source CSS opacity (including fades), layout,
    // pointer capture and hit testing. Never hide via display/visibility here.
    style.textContent = INK.split(", ").filter(selector=>selector!=='.competition-host').map(selector => `body.game-interface-composited ${selector}`).join(",") + " { filter:opacity(0) !important; }" +
      // The fullscreen competition root has no authored opacity animation.
      // Zero opacity preserves input/layout and allows the browser to skip
      // painting it entirely; a CSS filter can allocate an offscreen surface.
      "body.game-interface-composited .competition-host { opacity:0 !important; filter:none !important; }" +
      // This DOM ink is already invisible and mirrored into WebGL. Leaving
      // nine frosted-glass backdrops active still asks the browser to blur the
      // moving canvas at native device resolution, even when the game is 540p.
      "body.game-interface-composited :is(.tc-btn,.tc-pause) { -webkit-backdrop-filter:none !important; backdrop-filter:none !important; }";
    document.head.appendChild(style);
    document.fonts?.addEventListener('loadingdone', this.invalidate);
    document.fonts?.addEventListener('loadingerror', this.invalidate);
  }
  setComposited(value: boolean): void {
    if (this.composited !== value) this.invalidate();
    this.composited = value;
    document.body.classList.toggle("game-interface-composited", value);
    this.competition?.setComposited(value);
    this.boss?.setComposited(value);
    this.coach?.setComposited(value);
  }
  get diagnostics() { return { composited: this.composited, cursorDrawn: this.cursorDrawn, competition: this.competition?.diagnostics ?? null, surface: this.surface?.diagnostics ?? null }; }
  draw(renderer: THREE.WebGLRenderer, size: { width: number; height: number }, target: THREE.WebGLRenderTarget | null, opacity = 1): void {
    this.boss?.draw(renderer, size, target);
    this.coach?.draw(renderer, size, target);
    this.drawShared(renderer,size,target,opacity);
    this.competition?.draw(renderer,size,target);
  }
  private drawShared(renderer: THREE.WebGLRenderer, size: { width: number; height: number }, target: THREE.WebGLRenderTarget | null, opacity: number): void {
    this.cursorDrawn = false;
    if (opacity === 0) return;
    this.measurements.clear();
    // Retire the cached menu/map/touch ink while the loading scene owns the
    // framebuffer. Reopening it must sample a fresh destination frame.
    if (document.body.classList.contains('game-shell-transitioning') || document.body.classList.contains('game-startup-loading')) {
      this.paintInputs = null;
      this.cachedCursorDrawn = false;
      return;
    }
    if (this.observedRenderer !== renderer) {
      this.observedRenderer?.domElement.removeEventListener('webglcontextrestored', this.invalidate);
      this.observedRenderer = renderer;
      renderer.domElement.addEventListener('webglcontextrestored', this.invalidate);
      this.invalidate();
    }
    // Ordinary desktop gameplay has no map/touch/cursor ink. Do not upload
    // another full-screen transparent texture just to draw nothing.
    const visible=[...document.querySelectorAll(INK)].filter(element=>!element.closest(OWN_SURFACE)&&this.visible(element));
    if(!visible.length){this.paintInputs=null;return;}
    this.surface ??= new GameHudSurface();
    this.surface.opacity = opacity;
    // A null render target is expressed in CSS pixels by Three.js, while its
    // drawing buffer is physical pixels. Match GameFlowSurface's direct-path
    // contract so prompt icons do not become the menu's lone 1x layer on a
    // Retina display.
    const pixelRatio = target === null ? renderer.getPixelRatio() : 1;
    const raster = {
      width: Math.max(1, Math.round(size.width * pixelRatio)),
      height: Math.max(1, Math.round(size.height * pixelRatio)),
    };
    const prompts = sampleInputPrompts(document, OWN_SURFACE);
    const display = presentationCssViewport();
    const inputs: PaintInput[] = [raster.width, raster.height, display.left, display.top, display.width, display.height, this.paintRevision];
    for (const element of document.querySelectorAll<HTMLElement>(PAINT_NODES)) {
      const { rect, style } = this.measure(element);
      inputs.push(element.tagName, element.className, rect.x, rect.y, rect.width, rect.height, element.textContent ?? '', element.firstChild?.textContent ?? '',
        element.matches(':hover'), element.matches(':focus-visible'));
      if (element instanceof HTMLInputElement && element.type === 'range') inputs.push(element.value);
      for (const property of PAINT_STYLES) inputs.push(style[property]);
    }
    inputs.push(...prompts.inputs);
    if (this.paintInputs && inputs.length === this.paintInputs.length && inputs.every((value, index) => value === this.paintInputs![index])) {
      this.cursorDrawn = this.cachedCursorDrawn;
      this.surface.composite(renderer, size, target);
      return;
    }
    const drawn = this.surface.draw(raster, { drawExtra: ctx => {
      this.cursorDrawn = false;
      ctx.scale(raster.width / display.width, raster.height / display.height);
      ctx.translate(-display.left,-display.top);
      this.paintMap(ctx); this.paintTouch(ctx);
      paintInputPrompts(ctx,document,OWN_SURFACE,prompts); this.paintCursor(ctx);
    } });
    this.paintInputs = inputs;
    this.cachedCursorDrawn = this.cursorDrawn;
    if (drawn) this.surface.composite(renderer, size, target);
  }

  private measure(element: HTMLElement): ElementPaintMeasurement {
    let measurement = this.measurements.get(element);
    if (!measurement) {
      measurement = { rect: element.getBoundingClientRect(), style: getComputedStyle(element) };
      this.measurements.set(element, measurement);
    }
    return measurement;
  }
  private visible(element: Element | null): element is HTMLElement {
    if (!(element instanceof HTMLElement)) return false;
    const { rect, style } = this.measure(element);
    return rect.width > .5 && rect.height > .5 && style.display !== "none" && Number(style.opacity) > .001;
  }
  private box(ctx: CanvasRenderingContext2D, element: HTMLElement, fill?: string | CanvasGradient): void {
    const { rect, style } = this.measure(element);
    ctx.save(); ctx.globalAlpha *= Number(style.opacity);
    const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].map(value => Math.min(parseFloat(value) || 0, rect.height / 2));
    ctx.beginPath(); ctx.roundRect(rect.x, rect.y, rect.width, rect.height, radii);
    ctx.fillStyle = fill ?? style.backgroundColor; ctx.fill();
    const border = parseFloat(style.borderTopWidth);
    if (border > 0) { ctx.strokeStyle = style.borderTopColor; ctx.lineWidth = border; ctx.stroke(); }
    ctx.restore();
  }
  private text(ctx: CanvasRenderingContext2D, element: HTMLElement, override?: string, blockShadow = 0): void {
    if (!this.visible(element)) return;
    const { rect, style } = this.measure(element);
    let text = override ?? element.textContent ?? "";
    if (!text.trim()) return;
    ctx.save(); ctx.globalAlpha *= Number(style.opacity);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const padding = parseFloat(style.paddingLeft) || 0;
    const available = Math.max(1, rect.width - padding - (parseFloat(style.paddingRight) || 0));
    const centered = style.textAlign === "center" || style.justifyContent === "center";
    const tx = centered ? rect.x + rect.width / 2 : rect.x + padding;
    if (centered) ctx.textAlign = "center";
    if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
    if (style.textOverflow === "ellipsis" && ctx.measureText(text).width > rect.width) {
      while (text && ctx.measureText(text + "…").width > rect.width) text = text.slice(0,-1);
      text += "…";
    }
    const stroke = parseFloat(style.webkitTextStrokeWidth);
    if (blockShadow > 0) {
      ctx.fillStyle = ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(1, stroke); ctx.lineJoin = "round";
      // Sweep the extrusion so the white comic face has a solid black backing.
      for (let offset = blockShadow; offset > 0; offset -= .5) {
        ctx.strokeText(text, tx + offset, rect.y + rect.height / 2 + offset, available);
        ctx.fillText(text, tx + offset, rect.y + rect.height / 2 + offset, available);
      }
    }
    ctx.fillStyle = style.color;
    if (stroke > 0) { ctx.strokeStyle=style.webkitTextStrokeColor; ctx.lineWidth=stroke; ctx.lineJoin="round"; ctx.strokeText(text,tx,rect.y+rect.height/2,available); }
    ctx.fillText(text, tx, rect.y + rect.height / 2, available);
    ctx.restore();
  }
  private paintMap(ctx: CanvasRenderingContext2D): void {
    const root = document.querySelector(".storm-dialogue-ui, .storm-replay-ui:not([hidden])") ?? document.querySelector(".world-map-ui");
    if (!this.visible(root)) return;
    if (root.classList.contains('storm-face-study')) this.paintFaceStudy(ctx, root);
    const islandName = root.querySelector<HTMLElement>(".world-map-island-name");
    if (this.visible(islandName)) this.text(ctx, islandName, undefined, 4);
    for (const button of root.querySelectorAll<HTMLElement>(".world-map-action")) {
      if (!this.visible(button)) continue;
      const touchLabel = button.querySelector<HTMLElement>(".world-map-enter-touch");
      if (this.visible(touchLabel)) {
        this.box(ctx, button);
        this.text(ctx, button, touchLabel.textContent ?? "");
        continue;
      }
      const label = button.querySelector<HTMLElement>(".secondary-silver");
      if (this.visible(label)) {
        const { rect: r, style } = this.measure(label);
        ctx.save();
        if (root.classList.contains('storm-replay-ui')) ctx.globalAlpha *= Number(this.measure(root).style.opacity);
        if (button.matches(":hover")) ctx.filter = "brightness(1.2)";
        paintSilverSecondaryText(ctx,label.firstChild?.textContent ?? "",r.x,r.y,parseFloat(style.fontSize));
        ctx.restore();
      }
      for (const element of button.querySelectorAll<HTMLElement>(":scope > span, kbd")) {
        if (element.classList.contains("input-glyph")) continue;
        if (!this.visible(element)) continue;
        if (element.tagName === "KBD") this.box(ctx,element);
        this.text(ctx,element);
      }
      if (button.matches(":focus-visible")) {
        const { rect: r } = this.measure(button); ctx.save(); ctx.strokeStyle="#e8f0f4"; ctx.lineWidth=2; ctx.strokeRect(r.x-4,r.y-4,r.width+8,r.height+8); ctx.restore();
      }
    }
  }
  private paintFaceStudy(ctx: CanvasRenderingContext2D, root: HTMLElement): void {
    for (const element of root.querySelectorAll<HTMLElement>('.storm-face-label, .storm-face-transport, .storm-face-transport > *')) {
      if (!this.visible(element)) continue;
      const { rect, style } = this.measure(element);
      ctx.save();
      if (element instanceof HTMLInputElement) {
        const x = rect.x + 7, width = Math.max(0, rect.width - 14), y = rect.y + rect.height / 2;
        const progress = width * element.valueAsNumber / Number(element.max);
        ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = '#727579';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + width, y); ctx.stroke();
        ctx.fillStyle = ctx.strokeStyle = style.accentColor;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + progress, y); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + progress, y, 6, 0, Math.PI * 2); ctx.fill();
      } else {
        this.box(ctx, element);
        if (!element.classList.contains('storm-face-transport')) this.text(ctx, element);
      }
      if (element.matches(':focus-visible')) {
        ctx.strokeStyle = '#ffe7a3'; ctx.lineWidth = 2;
        ctx.strokeRect(rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2);
      }
      ctx.restore();
    }
  }
  private paintTouch(ctx: CanvasRenderingContext2D): void {
    for (const stick of document.querySelectorAll<HTMLElement>(".tc-stick")) this.paintStick(ctx, stick);
    for (const pad of document.querySelectorAll<HTMLElement>(".tc-btn, .tc-trigger, .tc-look-cue, .tc-pause")) {
      const zone = pad.closest(".tc-zone, .tc-look");
      if (!this.visible(pad) || (zone && !this.visible(zone))) continue;
      this.box(ctx,pad);
      if (pad.matches(".tc-pause")) {
        for (const bar of pad.querySelectorAll<HTMLElement>("span")) this.box(ctx,bar);
      } else if (pad.matches('.tc-look-cue')) {
        const contact = pad.querySelector<HTMLElement>('.tc-contact');
        if (this.visible(contact)) this.box(ctx,contact);
      } else {
        const ink = pad.querySelectorAll<HTMLElement>('.tc-glyph, .tc-label');
        if (ink.length) for (const label of ink) this.text(ctx,label);
        else this.text(ctx,pad);
      }
      if (pad.matches(':focus-visible')) {
        const { rect: r, style } = this.measure(pad);
        ctx.save(); ctx.strokeStyle = '#ffd278'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(r.x-4.5,r.y-4.5,r.width+9,r.height+9,
          Math.min((r.height+9)/2,(parseFloat(style.borderTopLeftRadius)||0)+4.5));
        ctx.stroke(); ctx.restore();
      }
    }
  }
  /** Shopify skate's thumb-stick. Its plates, rings and thumb are boxes read
   * from the page, entrance and fade included; the arc, chevrons and the
   * thumb's ring are drawn here from the push the controls record on it. */
  private paintStick(ctx: CanvasRenderingContext2D, stick: HTMLElement): void {
    const zone = stick.closest(".tc-zone");
    const body = stick.querySelector<HTMLElement>(".tc-stick-body");
    const thumb = stick.querySelector<HTMLElement>(".tc-stick-thumb");
    if (!this.visible(stick) || (zone && !this.visible(zone)) || !this.visible(body) || !this.visible(thumb)) return;
    const [tx = 0, ty = 0] = (stick.dataset.push ?? "").split(",").map(Number);
    const pull = Math.min(1, Math.hypot(tx, ty) / 56);
    const tilted = stick.classList.contains("tc-stick-tilt");
    const { rect: plate, style: plateStyle } = this.measure(body);
    const cx = plate.x + plate.width / 2, cy = plate.y + plate.height / 2, scale = plate.width / 118;
    ctx.save(); ctx.globalAlpha *= Number(this.measure(stick).style.opacity);
    this.box(ctx, body);
    // The plate's own entrance fades and grows everything that rides on it.
    ctx.globalAlpha *= Number(plateStyle.opacity);
    ctx.strokeStyle = "#1e0b2e38"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, plate.width / 2 + .5, 0, Math.PI * 2); ctx.stroke();
    for (const ring of stick.querySelectorAll<HTMLElement>(".tc-stick-ring, .tc-stick-halo")) if (this.visible(ring)) this.box(ctx, ring);
    const heading = stick.querySelector<HTMLElement>(".tc-stick-heading");
    if (this.visible(heading)) {
      ctx.save(); ctx.globalAlpha *= Number(this.measure(heading).style.opacity);
      ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.rotate(Math.atan2(tx, -ty));
      ctx.lineCap = ctx.lineJoin = "round";
      const reach = Math.PI * 52 / 180;
      ctx.strokeStyle = tilted ? "#c288f7" : "#fff"; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(0, 0, 59, -Math.PI / 2 - reach, -Math.PI / 2 + reach); ctx.stroke();
      // The chevrons lead the thumb outward; the second joins at a full push.
      ctx.translate(0, -pull * 56);
      const chevrons = new Path2D(tilted ? "M-10 -37L0 -47L10 -37M-9 -45L0 -54L9 -45" : "M-10 -37L0 -47L10 -37");
      ctx.strokeStyle = "#1e0b2eb8"; ctx.lineWidth = 6.4; ctx.stroke(chevrons);
      ctx.strokeStyle = tilted ? "#c288f7" : "#fff"; ctx.lineWidth = 3.6; ctx.stroke(chevrons);
      ctx.restore();
    }
    for (const ghost of stick.querySelectorAll<HTMLElement>(".tc-stick-ghost")) if (this.visible(ghost)) this.box(ctx, ghost);
    const { rect: knob, style: knobStyle } = this.measure(thumb);
    const kx = knob.x + knob.width / 2, ky = knob.y + knob.height / 2, radius = knob.width / 2;
    // Canvas shadows are measured in backing pixels, not in the page's.
    const backing = ctx.getTransform().a;
    ctx.save();
    ctx.shadowColor = "#1e0b2e4d"; ctx.shadowBlur = 4 * backing; ctx.shadowOffsetY = 2 * backing;
    ctx.fillStyle = knobStyle.backgroundColor;
    ctx.beginPath(); ctx.arc(kx, ky, radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    this.box(ctx, thumb);
    if (stick.classList.contains("tc-stick-pull") || tilted) {
      ctx.strokeStyle = tilted ? "#b678f2" : "#c288f7"; ctx.lineWidth = 3.5 * scale;
      ctx.beginPath(); ctx.arc(kx, ky, radius - 3.25 * scale, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = "#1e0b2e"; ctx.lineWidth = 1.5 * scale;
    ctx.beginPath(); ctx.arc(kx, ky, 9.25 * scale, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  private paintCursor(ctx: CanvasRenderingContext2D): void {
    const cursor = document.querySelector(".game-cartoon-cursor");
    if (!this.visible(cursor)) return;
    this.cursorDrawn = true;
    const { rect: r, style } = this.measure(cursor);
    ctx.save(); ctx.globalAlpha *= Number(style.opacity); ctx.translate(r.x,r.y); ctx.scale(r.width/54,r.height/64); ctx.lineJoin="round";
    const path = new Path2D("M6 4 47 35 29 39 39 57 29 62 19 43 7 55Z");
    ctx.fillStyle="#ff8c22"; ctx.strokeStyle="#47190c"; ctx.lineWidth=5; ctx.stroke(path); ctx.fill(path);
    ctx.fillStyle="#ffd846"; ctx.fill(new Path2D("M11 12 37 33 24 35 31 49 27 51 18 36 11 44Z")); ctx.restore();
  }
}
