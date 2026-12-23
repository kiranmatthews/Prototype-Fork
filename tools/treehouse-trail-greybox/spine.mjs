// Centre lines: a section's path as straights and arcs. walk(F, [len | [R, turn]...]) -> { end: Frame, len, segs }. turn in degrees, + = right.
import { Frame } from './kit.mjs';
const deg = Math.PI / 180;
export function walk(F, list) {
  const segs = []; let G = F, s = 0;
  for (const q of list) { if (typeof q === 'number') { segs.push({ s, len: q, F: G }); G = G.next(q); s += q; } else { const [R, turn] = q, len = R * Math.abs(turn) * deg, a = turn * deg, side = Math.sign(turn); segs.push({ s, len, F: G, R, turn, side }); G = G.next(R * Math.sin(Math.abs(a)), side * R * (1 - Math.cos(a)), turn); s += len; } }
  return { end: G, len: s, segs };
}
/** The frame at s metres along a walk (its heading is the direction of travel there). */
export function frameAt(W, s, h = 0) {
  let q = W.segs[0]; for (const g of W.segs) if (g.s <= s + 1e-9) q = g; const d = s - q.s, G = q.F;
  if (!q.R || d < 0 || d > q.len + 1e-6 && q === W.segs[W.segs.length - 1]) { if (!q.R) return new Frame(...G.at(d, 0), G.heading, h); }
  if (d > q.len) { const E = W.end; return new Frame(...E.at(d - q.len, 0), E.heading, h); }
  const a = q.turn * deg * d / q.len; return new Frame(...G.at(q.R * Math.sin(Math.abs(a)), q.side * q.R * (1 - Math.cos(a))), G.heading + q.turn * d / q.len, h);
}
