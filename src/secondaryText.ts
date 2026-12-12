import { onLanguageChange } from './i18n/locale';
import "./secondary-text.css";

let nextLabelId = 0;
const SVG_NS = "http://www.w3.org/2000/svg";
const INK = "#050608";
const SILVER_STOPS = [
  [0, "#f8fafb"], [.27, "#e2e9ee"], [.54, "#cbd6de"],
  [.68, "#c1cdd6"], [.84, "#cdd8df"], [1, "#e1e8ed"],
] as const;
// Sweep the solid black shadow back to the face in overlapping diagonal steps.
const SHADOW_OFFSETS = [1.5, 1.2, .9, .6, .3, 0];

// The comic font uses a thin black stroke over its fill. CJK fonts can build
// one glyph from overlapping contours, so keep all their black ink behind it.
const hasCjk = (label: string) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(label);

export function silverSecondaryLabel(source: string | (() => string)): HTMLElement {
  const host = document.createElement("strong");
  host.className = "secondary-silver";
  const copy = document.createTextNode("");
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  const id = `secondary-silver-${nextLabelId++}`;
  svg.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    ${SILVER_STOPS.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join("")}
  </linearGradient></defs>`;
  svg.setAttribute("stroke", INK);
  svg.setAttribute("stroke-linejoin", "round");
  const glyph = (offset: number, fill: string) => {
    const text = document.createElementNS(SVG_NS, "text");
    text.setAttribute("x", String(-offset));
    text.setAttribute("y", String(offset));
    text.setAttribute("dominant-baseline", "text-before-edge");
    text.setAttribute("fill", fill);
    svg.appendChild(text);
    return text;
  };
  const shadow = SHADOW_OFFSETS.map(offset => glyph(offset, INK));
  const face = glyph(0, `url(#${id})`);
  const render = () => {
    const label = typeof source === "function" ? source() : source;
    copy.data = label;
    for (const layer of shadow) layer.textContent = label;
    face.textContent = label;
    face.setAttribute("stroke-width", hasCjk(label) ? "0" : "1");
  };
  render();
  if (typeof source === "function") onLanguageChange(render);
  host.append(copy, svg);
  return host;
}

/** Synchronous Canvas twin for the pre-CRT pass; never rasterizes DOM/SVG. */
export function paintSilverSecondaryText(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, fontSize: number): void {
  ctx.save();
  ctx.font = `700 ${fontSize}px "Staging Secondary", Impact, sans-serif`;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.lineJoin = "round";
  const metrics = ctx.measureText(label);
  const baseline = y + (metrics.fontBoundingBoxAscent || fontSize * .85);
  const gradient = ctx.createLinearGradient(x, baseline - metrics.actualBoundingBoxAscent, x, baseline + metrics.actualBoundingBoxDescent);
  for (const [at, color] of SILVER_STOPS) gradient.addColorStop(at, color);
  ctx.fillStyle = ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  for (const offset of SHADOW_OFFSETS) {
    ctx.strokeText(label, x - offset, baseline + offset);
    ctx.fillText(label, x - offset, baseline + offset);
  }
  ctx.fillStyle = gradient;
  ctx.fillText(label, x, baseline);
  if (!hasCjk(label)) ctx.strokeText(label, x, baseline);
  ctx.restore();
}
