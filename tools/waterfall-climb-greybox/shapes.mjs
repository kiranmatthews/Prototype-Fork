// Flat-colour collision shapes, in metres. No drawing of a leaf over a square collider.
// Every triangle above the water on a lily belongs to the platform that carries the rider.
export const round = n => Math.round(n * 10000) / 10000;
const tau = 2 * Math.PI;
const channel = v => round(v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const tint = hex => [16, 8, 0].map(bits => channel(((hex >> bits) & 255) / 255));

/** An oval, with a cleft cut out of one shoulder. Keep the slit out of the line of travel. The
 * petals are in the top itself. The skirt repeats their colour for a player looking across it. */
export function leaf(width, depth, spring, side) {
  const vertices = [], indices = [], colors = [];
  const put = (x, y, z, rgb) => { vertices.push(round(x), y, round(z)); colors.push(...tint(rgb)); };
  const n = 24, half = .34;
  const hub = spring ? 0xffd554 : 0xb9ee97;
  put(0, half, 0, hub);
  const first = side ? -Math.PI / 2 : 0;
  // Petals/veins, leaf, rim, underside. A single connected triangulation keeps internal
  // colour transitions out of the engine's list of edges.
  for (let band = 0; band < 5; band++) {
    for (let i = 0; i < n; i++) {
      const a = first + tau * i / n;
      const r = [spring ? .21 : .14, spring ? (i % 3 === 1 ? .78 : .36) : .52, .88, 1, .93][band]
        * (i === 0 && band > 1 ? .69 : 1);
      const petal = i % 3 === 1 ? 0xffedf0 : 0xff739b;
      const colour = spring ? [0xffc13a, petal, 0xc5256d, 0xff95a8, 0x8a2752][band]
        : [0x96e89b, i % 3 ? 0x19bb82 : 0x7cdd94, 0x13996d, 0x96f6ae, 0x086254][band];
      put(Math.cos(a) * width * r / 2, band === 4 ? -half : half, Math.sin(a) * depth * r / 2, colour);
    }
  }
  for (let i = 0; i < n; i++) indices.push(0, 1 + (i + 1) % n, 1 + i);
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
    const a = 1 + n * k + i, b = 1 + n * k + (i + 1) % n;
    indices.push(a, b, a + n, b, b + n, a + n);
  }
  const bottom = vertices.length / 3;
  put(0, -half, 0, 0x124e50);
  for (let i = 0; i < n; i++) indices.push(bottom, 4 * n + i + 1, 4 * n + (i + 1) % n + 1);
  return { vertices, indices, colors, grindTopTriangles: 7 * n };
}

/** Sections are [distance, top, width, sideways, crossfall]. Crossfall is the height
 * of the right edge above the left. The striped surface really does slide towards the low edge. */
export function mossShape(rows, point) {
  const p = point(rows[0][0], rows[0][1], rows[0][3]);
  const vertices = [], colors = [], indices = [];
  const cross = [-.5, -.47, -.34, -.31, .31, .34, .47, .5], n = cross.length;
  const put = (pos, colour) => { vertices.push(...pos.map((v, i) => round(v - p[i]))); colors.push(...tint(colour)); };
  for (const [s, y, w, u = 0, bank = 0] of rows) {
    for (let j = 0; j < n; j++) {
      const c = cross[j];
      put(point(s, y + c * bank, u + c * w), [0xd9ed73, 0x729638, 0x92bd39, 0xb5d64c, 0xb5d64c, 0x92bd39, 0x729638, 0xd9ed73][j]);
    }
  }
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < n; j++) {
    const k = i * n + j;
    indices.push(k, k + 1, k + n, k + 1, k + 1 + n, k + n);
  }
  const grindTopTriangles = indices.length / 3;
  // Trace the rim once, with a deep vertical face and a closed sole.
  const last = n * (rows.length - 1), base = n * rows.length;
  for (const [s, y, w, u = 0, bank = 0] of rows) for (const c of [-.5, .5]) {
    put(point(s, y + c * bank - 1.28, u + c * w), 0x35494b);
  }
  for (let j = 0; j + 1 < n; j++) {
    indices.push(j, base, j + 1, last + j + 1, base + last * 2 / n, last + j);
  }
  indices.push(n - 1, base, base + 1, last + n - 1, base + last * 2 / n + 1, base + last * 2 / n);
  for (let i = 0; i + 1 < rows.length; i++) {
    const a = i * n, b = a + n - 1, c = base + i * 2;
    indices.push(a, a + n, c, c, a + n, c + 2, b, c + 1, b + n, c + 1, c + 3, b + n,
      c, c + 2, c + 1, c + 1, c + 2, c + 3);
  }
  return { p, vertices, indices, colors, grindTopTriangles, solid: true, solidSides: true, sweptLanding: true, flatShading: true };
}

// Non-colliding quads packed by function and scene. The pit owns contact, the foam and water lines
// show its extent. A cue can part two halves of a curtain without moving a single playable surface.
export function sheets(quads) {
  const p = quads[0][1], vertices = [], indices = [], colors = [];
  for (const [rgb, ...pts] of quads) {
    const n = vertices.length / 3;
    for (const q of pts) { vertices.push(...q.map((x, k) => round(x - p[k]))); colors.push(...tint(rgb)); }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  return { p, vertices, indices, colors, solid: false, doubleSided: true, castShadow: false };
}
