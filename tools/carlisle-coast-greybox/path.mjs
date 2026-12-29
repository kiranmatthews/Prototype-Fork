// The line of the coast, section by section. A section begins at its checkpoint deck, runs straight along its star
// feature (square to the world: north, east or west) and leaves by its slide, which makes the bend.
// Every section's parts are placed from its own first metre (`start(id)`), so a length changed here moves the rest along.
import { Plan } from '../ripcord-river-greybox/kit.mjs';

/** id, straight metres, slide metres, turn of the slide in degrees (right is positive), height of its checkpoint deck. */
export const SECTIONS = [
  ['foam', 158, 0, 0, 30],
  ['scissor', 58, 76, 90, 32],
  ['lift', 136, 84, -90, 12],
  ['surf', 120, 92, 0, 14],
  ['winch', 134, 86, -90, 12],
  ['beacon', 142, 174, 450, 12],
  ['dial', 62, 86, 90, 18],
  ['pinwheel', 168, 80, -90, 16],
  ['dredger', 110, 100, -90, 14],
  ['thread', 117, 82, 90, 22],
  ['weights', 150, 92, 90, 20],
  ['shears', 131, 66, -90, 20],
  ['fingers', 146, 94, 0, 10],
  ['turbine', 119, 42, 0, 20],
  ['pier', 106, 70, 0, 48],
  ['rigging', 136, 70, -90, 26],
  ['crown', 170, 62, 90, 20],
  ['home', 140, 318, 0, 22],
];
export const plan = new Plan();
/** A bend of one radius nearly from end to end: `Plan.go` takes a quarter of the way at each end to come into it, which would leave a coil of 20 m only 15 in its middle. */
function coil(length, turn, k = .1) {
  const { x, z, h, step } = plan, n = Math.round(length / step), h0 = h.at(-1), turned = t => { const peak = 1 / (1 - k); return t < k ? peak * t * t / (2 * k) : t > 1 - k ? 1 - peak * (1 - t) ** 2 / (2 * k) : peak * (t - k / 2); };
  for (let i = 1; i <= n; i++) { const a = (h0 + turn * turned((i - .5) / n)) * Math.PI / 180; x.push(x.at(-1) + Math.sin(a) * step); z.push(z.at(-1) - Math.cos(a) * step); h.push(h0 + turn * turned(i / n)); }
}
const starts = new Map();
for (const [id, straight, slide, turn] of SECTIONS) {
  starts.set(id, plan.length); plan.go(straight);
  if (id === 'beacon') coil(slide, turn);
  else if (id === 'fingers') plan.go(slide / 2, 42).go(slide / 2, -42); else if (slide) plan.go(slide, turn);
}
/** First metre of a section. */
export const start = id => starts.get(id);
/** Where its slide begins. */
export const slideAt = id => starts.get(id) + SECTIONS.find(q => q[0] === id)[1];
export const next = id => { const i = SECTIONS.findIndex(q => q[0] === id); return SECTIONS[i + 1] ? starts.get(SECTIONS[i + 1][0]) : plan.length; };
export const level = id => SECTIONS.find(q => q[0] === id)[4];
