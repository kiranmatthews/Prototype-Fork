// One wall instead of many: joins the hidden edges of neighbouring pieces and sections once the whole course is laid out.
/** Hidden edges that meet end to end become one wall: he slides along inside one wall path without ever catching on a joint. */
export function joinEdges(c, near = .9) {
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), out = []; let chains = [];
  for (const q of c) { const w = q.t === 'wallpath' && q.invisible && q.containment && !q.closed && q.pts.map(v => [q.p[0] + v[0], q.p[2] + v[1]]); if (!w || far(w[0], w[w.length - 1]) < .05) out.push(q); else { chains.push({ q, w, lo: q.p[1], hi: q.p[1] + q.rise, n: 1 }); out.push(q); } }
  const along = (w, e) => { let best = [1e9, 0], s = 0; for (let i = 0; i + 1 < w.length && s < 4; i++) { const [a, b] = [w[i], w[i + 1]], L = far(a, b) || 1e-6, u = Math.min(1, Math.max(0, ((e[0] - a[0]) * (b[0] - a[0]) + (e[1] - a[1]) * (b[1] - a[1])) / L / L)), d = far(e, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); if (d < best[0] - 1e-6) best = [d, s + u * L]; s += L; } return best; }; // how close the start of a wall runs past a point, and how far along
  const fit = (a, b) => { const [d, s] = along(b.w, a.w[a.w.length - 1]); return d < near && s < 3.5 && Math.abs(a.hi - b.hi) < 12 && (s < near || along([...a.w].reverse(), b.w[0])[0] < near) && a.lo < b.hi - 2 && b.lo < a.hi - 2 ? s : -1; }; // a wall that ends lower on purpose (under a deck) stays on its own, and so does one that only touches another
  for (let again = true; again;) { again = false; search: for (const a of chains) for (const b of chains) { if (a === b) continue; for (const [x, y] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { const A = { ...a, w: x ? [...a.w].reverse() : a.w }, B = { ...b, w: y ? [...b.w].reverse() : b.w }; const s0 = fit(A, B); if (s0 < 0) continue;
    const e = A.w[A.w.length - 1], rest = []; let s = 0; B.w.forEach((v, i) => { if (i) s += far(v, B.w[i - 1]); if (s > s0 + .25 || i === B.w.length - 1 && !rest.length) rest.push(v); }); if (far(rest[0], e) < .02) rest.shift(); // what overlaps is dropped
    if (!rest.length) continue; const f = A.w[A.w.length - 2]; if ((e[0] - f[0]) * (rest[0][0] - e[0]) + (e[1] - f[1]) * (rest[0][1] - e[1]) < -.3 * far(e, f) * far(rest[0], e)) continue; // a wall that would double back stays on its own
    a.w = [...A.w, ...rest]; a.lo = Math.min(a.lo, b.lo); a.hi = Math.max(a.hi, b.hi); a.n += b.n; if (out.indexOf(b.q) < out.indexOf(a.q)) out[out.indexOf(b.q)] = a.q, out.splice(out.lastIndexOf(a.q), 1); else out.splice(out.indexOf(b.q), 1); chains = chains.filter(q => q !== b); again = true; break search; } } }
  for (const { q, w, lo, hi, n } of chains) if (n > 1) { const p = w[0], r = v => Math.round(v * 1000) / 1000 + 0; q.p = [r(p[0]), r(lo), r(p[1])]; q.pts = w.map(v => [r(v[0] - p[0]), r(v[1] - p[1])]); q.rise = r(hi - lo); q.nm = q.nm.replace(/^\S+ · /, '') + ` · ${n} joined`; }
  return out;
}

/** The hidden edges stand a hand's breadth outside the ground. On the very edge he would come off an edge grind on either side of the wall, and on the wrong one he falls off the world. On the shore (z near 0) they hold him to the play line instead and stay where they are. */
export const BACK = .14;
export function setBack(c) {
  const lane = c.filter(q => q.t === 'camnode' && !q.cameraView).map(q => [q.p[0], q.p[2]]), r = v => Math.round(v * 1000) / 1000 + 0, ease = t => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); }; if (lane.length < 2) return c;
  const nearest = (x, z) => { let m = 1e18, at = lane[0]; for (let i = 0; i + 1 < lane.length; i++) { const [a, b] = [lane[i], lane[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), px = a[0] + dx * u, pz = a[1] + dz * u, d = (x - px) ** 2 + (z - pz) ** 2; if (d < m) { m = d; at = [px, pz]; } } return at; };
  return c.map(q => { if (q.t !== 'wallpath' || !q.invisible || !q.containment || q.closed || q.stay) { if (!q.stay) return q; const { stay, ...rest } = q; return rest; }
    const w = q.pts.map(v => [q.p[0] + v[0], q.p[2] + v[1]]).filter((v, i, all) => !i || Math.hypot(v[0] - all[i - 1][0], v[1] - all[i - 1][1]) > 1e-3), N = w.slice(1).map((b, i) => { const a = w[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L, L]; }); let vote = 0;
    N.forEach(([nx, nz, L], i) => { const m = [(w[i][0] + w[i + 1][0]) / 2, (w[i][1] + w[i + 1][1]) / 2], o = nearest(...m); vote += (nx * (m[0] - o[0]) + nz * (m[1] - o[1])) / (Math.hypot(m[0] - o[0], m[1] - o[1]) || 1) * L; }); const side = vote < 0 ? -1 : 1; // away from the lane
    const moved = w.flatMap((v, i) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)], back = side * BACK * ease(-v[1] / 40), dot = a[0] * b[0] + a[1] * b[1], out = side * (a[0] * b[1] - a[1] * b[0]) < 0; // out: the corner points away from the ground
      if (out && dot < .3) { const L = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1, m = [(a[0] + b[0]) / L, (a[1] + b[1]) / L]; return [a, ...(L > .2 ? [m] : []), b].map(n => [v[0] + n[0] * back, v[1] + n[1] * back]); } // round the outside of a sharp corner
      const k = back / Math.max(.09, 1 + dot); return [[v[0] + (a[0] + b[0]) * k, v[1] + (a[1] + b[1]) * k]]; }), o = moved[0];
    return { ...q, p: [r(o[0]), q.p[1], r(o[1])], pts: moved.map(v => [r(v[0] - o[0]), r(v[1] - o[1])]) }; });
}
/** On the shore he runs in one plane. An edge a metre and a half beside it would pull him out of it, so nothing there can be taken with Grind but the rails. */
export const plain = c => c.map(q => /^S0[1-5] · /.test(q.nm ?? '') && ['mesh', 'platform', 'ramp', 'terrain', 'crumble', 'rock', 'wall'].includes(q.t) && q.solid !== false ? { ...q, edgeGrinding: false } : q);

/** Hidden edges as `coastwall`: he glides along them (up to about 37 degrees of lean without losing any pace), where a hidden `wallpath` brakes the board on every step of contact. */
export const soften = c => c.map(q => q.t === 'wallpath' && q.invisible && q.containment && !q.closed ? { t: 'coastwall', p: q.p, pts: q.pts, w: q.w, rise: q.rise, nm: q.nm, ...(q.grp ? { grp: q.grp } : {}) } : q);
