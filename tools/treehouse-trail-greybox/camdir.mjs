/** The camera direction the game works with, for a runtime without a camera: main.ts eases it toward the lane at the
 *  player's place, takes it over at once after a respawn, and hands it to the player before every step. Ledge catches and
 *  the board's steering look at it. Returns the context with a `tick` that does the same. */
export function camdir(ctx) {
  const { p, l } = ctx, cursor = { s: -1 }; let x = 0, z = -1, snap = null;
  const tick = (...input) => {
    const jump = snap !== p.renderSnapVersion; if (jump) { cursor.s = -1; snap = p.renderSnapVersion; }
    const want = l.cameraDirAt(p.pos.x, p.pos.y, p.pos.z, cursor) ?? { x: 0, z: -1 }, k = jump ? 1 : 3.5 / 60;
    x += (want.x - x) * k; z += (want.z - z) * k; const n = Math.hypot(x, z) || 1; x /= n; z /= n;
    p.camDir.set(x, 0, z); return ctx.tick(...input);
  };
  return Object.create(ctx, { tick: { value: tick } });
}
