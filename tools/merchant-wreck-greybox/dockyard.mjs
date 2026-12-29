// Drawing tools for the first layout. No level is read here. Only the plain JSON ships.
// s measures travel in the current leg, u is right of that line and y is absolute.
import { Body, n2, slim, shade, range, lerp } from '../ripcord-river-greybox/kit.mjs';
export { Body, n2, slim, shade, range, lerp };
export const BOW = 560, STERN = 450, BOX = 1.152;
// A single spin can clear the packing cases and lower the gangplank. Meet
// that run on the upstroke. Advance the machinery as a group so the lifts
// still meet the player coming through all three weights without a stop.
export const weights = [113.95, 134.5, 149.8];
export const winchLead = 1, winchCycle = 3.4; // seconds
export const liftSpeed = 2 * Math.PI / winchCycle;
export function winchMotion(speed, phase) {
  return { speed, phase: (phase + speed * winchLead) % (2 * Math.PI) };
}
export const C = {
  pier: '#e5c59b', plank: '#c79167', sole: '#ffe5af', cargo: '#c7decf', hull: '#544253',
  iron: '#343447', oak: '#866056', tar: '#273148', light: '#faedce', blue: '#508ba0',
  cue: '#ff6045', loose: '#ed664d', lift: '#ffd04a', latch: '#69d99a', rail: '#ffbf28',
  foam: '#a0e9e9', water: '#208eac', deep: '#195774', flag: '#bd323c', brass: '#e9a94d',
  fog: '#b7d4d9', rock: '#657689', far: '#96abaf', slate: '#44536a',
};
export const components = [], groups = [];
export function group(id, nm, parent) {
  groups.push({ id, nm, ...(parent ? { parent } : { editorOnly: true }) });
  return id;
}

export function beam(b, a, z, w, color) {
  const [x, y, h] = z.map((v, i) => v - a[i]);
  b.box(a.map((v, i) => (v + z[i]) / 2), [Math.hypot(x, y, h), w, w],
    Math.atan2(-h, x) * 180 / Math.PI, color, { roll: Math.atan2(y, Math.hypot(x, h)) * 180 / Math.PI });
}

export function leg(which, origin = [STERN, -BOW]) {
  const side = which === 'hold', out = which === 'escape';
  const point = (s, u = 0, y = 0) => side ? [s, y, -BOW + u] : [(out ? origin[0] : 0) + u, y, (out ? origin[1] : 0) - s];
  const size = (w, h, d) => side ? [d, h, w] : [w, h, d];
  const yaw = side ? -90 : 0;
  const deckEdge = side ? { edgeGrinding: false } : {}; // a side-on run is confined to its centre
  let grp;
  const scene = (id, name) => { grp = group(id, String(id).padStart(2, '0') + ' · ' + name); };
  const put = (t, nm, p, options = {}) => {
    const c = { t, nm, p, grp, ...options };
    components.push(c);
    return c;
  };
  const body = (b, options) => {
    for (const part of b.emit(options)) components.push({ grp, ...slim(part) });
  };
  const block = (b, a, z, u, w, low, top, color, turn = 0, opts) =>
    b.box(point((a + z) / 2, u, (top + low) / 2), [w, top - low, z - a], yaw + turn, color, opts);
  const cue = (s, motion, depth = 7, width = 44) => ({
    by: 'runner', zone: [...point(s + depth / 2, 0, 14), ...size(width, 92, depth)], ...motion,
  });

  // The trim and knees stop below the contact face. A single box owns the whole playable top.
  function floor(nm, a, b, y, w = 9, u = 0, { color = C.pier, h = 1, base, piers = true, ...options } = {}) {
    const part = put('platform', nm, point((a + b) / 2, u, y - h / 2),
      { s: size(w, h, b - a), color, tex: 'solid', ...deckEdge, ...options });
    const edge = new Body(nm + ' · keel');
    block(edge, a - .01, b + .01, u, w + .035, y - h + .06, y - h + .24, C.oak);
    if (base !== undefined) block(edge, a + .35, b - .35, u, w - .65, base, y - h, C.hull);
    else if (piers) {
      for (const t of range(a + 1, b - 1, 8)) for (const sign of [-1, 1])
        block(edge, t - .32, t + .32, u + sign * (w / 2 - .65), .64, -8, y - h, C.oak);
    }
    body(edge);
    return part;
  }
  function wall(nm, a, b, y, h, w, u, color = C.hull, extra = {}) {
    return put('wall', nm, point((a + b) / 2, u, y),
      { s: size(w, h, b - a), tex: 'solid', color, ...extra });
  }
  // Paint the actual lip. Extra bars mean a long jump. The same mark grows at board speed.
  function lip(s, y, w, u = 0, { board = false, long = false, drop = false } = {}) {
    const b = new Body(drop ? 'Roll off' : long ? 'Two beats' : 'Take-off');
    const stripe = (back, d, color) => block(b, s - back - d, s - back, u, w - .12, y - .05, y + .021, color);
    stripe(.025, board ? .65 : .34, drop ? C.light : C.cue);
    if (drop) return body(b, { castShadow: false });
    if (long) stripe(board ? 1.18 : .76, board ? .45 : .24, C.cue);
    // From the first thin stripe to the last: a full .4 s of charge
    // at 23 m/s. Leave a short window to release before the thick bar.
    if (board) for (const back of [3.5, 8, 13]) stripe(back, .25, C.cue);
    body(b, { castShadow: false });
  }
  function arrow(s, u, y, right = 0, scale = 1, color = C.light) {
    const b = new Body('Course chevron');
    for (const e of [-1, 1]) {
      const a = right * Math.PI / 180;
      b.box(point(s - .5 * e * scale * Math.sin(a), u + .5 * e * scale * Math.cos(a), y - .026),
        [.33 * scale, .1, 1.49 * scale], yaw - right + e * 46, color);
    }
    body(b, { castShadow: false });
  }
  function moving(nm, a, b, y, w, u, motion, bars = []) {
    const loose = 'shake' in motion, h = loose ? .58 : .84;
    const [wide, , deep] = size(w, h, b - a);
    const color = loose ? C.loose : C.lift;
    // Centre at half a thickness below the contact. The first faces own the whole
    // top. Below it, a pale sash over a dark foot makes separate loads legible
    // when seen almost edge on. The painting travels and breaks with the board.
    const slab = new Body(nm);
    const rim = (dy, inset = 0) => {
      const x = wide / 2 - inset, z = deep / 2 - inset;
      return [[-x, dy, z], [x, dy, z], [x, dy, -z], [-x, dy, -z]];
    };
    const face = rim(h/2), band = rim(h/2 - .18), sill = rim(h/2 - .29), base = rim(-h/2, .09);
    // Paint the top face itself, including the underside of the take-off
    // stripe in the same collision plane. The mark travels with the lift.
    if (!side && !bars.length) bars = [[b - .4, b - .06]];
    if (!bars.length) slab.quad(...face, color);
    else {
      const cuts = [a, ...bars.flat(), b].map(s => s - (a + b) / 2);
      for (let i = 1; i < cuts.length; i++) {
        const lo = cuts[i - 1], hi = cuts[i];
        const tint = i % 2 ? color : C.cue;
        if (side) slab.quad([lo, h/2, deep/2], [hi, h/2, deep/2], [hi, h/2, -deep/2], [lo, h/2, -deep/2], tint);
        else slab.quad([-wide/2,h/2,-lo],[wide/2,h/2,-lo],[wide/2,h/2,-hi],[-wide/2,h/2,-hi],tint);
      }
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      for (const [low, top, tint] of [[band, face, color], [sill, band, loose ? C.iron : C.light],
        [base, sill, loose ? '#a93139' : C.oak]]) slab.quad(low[i], low[j], top[j], top[i], tint);
    }
    slab.quad(...[...base].reverse(), C.hull);
    const [{ vertices, indices, colors }] = slab.emit({ origin: [0, 0, 0] });
    return put(loose ? 'crumble' : 'mover', nm, point((a + b) / 2, u, y), {
      s: [wide, h, deep], tex: 'solid', color: '#ffffff', vertices, indices, colors, grindTopTriangles: 2 + 4 * bars.length,
      ...deckEdge, ...motion,
    });
  }
  const fruit = (s, u, y) => put('wumpa', 'Line', point(s, u, y));
  function arc(a, b, y, h, u = 0, v = u, high = 1.65, count = 3) {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      fruit(lerp(a, b, t), lerp(u, v, t), lerp(y, h, t) + .92 + high * 4 * t * (1 - t));
    }
  }
  // Recipes read from the floor up. The side-view stacks are laid along the run.
  function load(nm, s, u, y, rows, { along = side, ...props } = {}) {
    const kind = { w: 'wood', l: 'life', n: 'nitro', t: 'tnt', m: 'multihit', b: 'bang', g: 'nitrobang', a: 'metalbounce' };
    const n = Math.max(...rows.map(r => r.length));
    rows.forEach((row, j) => [...row].forEach((code, i) => {
      if (code === ' ') return;
      if (!kind[code]) throw Error('Unknown crate ' + code);
      const d = (i - (n - 1) / 2) * BOX;
      put('crate', nm, point(s + (along ? d : 0), u + (along ? 0 : d), y + j * BOX),
        { kind: kind[code], ...props });
    }));
  }
  const checkpoint = (nm, s, y, u = 0) => put('checkpoint', nm, point(s, u, y), { yaw });
  const enemy = (nm, s, u, y, range, speed, foe = 'grunt', extra = {}) =>
    put('enemy', nm, point(s, u, y), { range, speed, foe, ...extra });
  // Small inset boost strips sit entirely on another deck. Their painted
  // sides must not steal a catch from the rail they feed. The deck keeps its edges.
  const pad = (nm, s, y, w, speed, cycle = 1.2, u = 0) => put('speedpad', nm, point(s, u, y + .04),
    { s: [w, .28, 5], yaw, speed, cycle, ...(u ? { edgeGrinding: false } : {}) });
  const bridge = (nm, s, y, len, w, u = 0, extra = {}) => put('spinbridge', nm, point(s, u, y),
    { s: [len, .46, w], yaw: yaw + 90, cycle: .38, tex: 'solid', color: C.latch, ...deckEdge, ...extra });
  function shot(nm, a, b, { height = 2, distance = 13, above = 4, lead = 0, fov = 55, radius = 6, pan = 0, width = 46 } = {}) {
    const at = point((a + b) / 2, 0, 12);
    put('camnode', nm, at, {
      cameraView: true, cameraPresentationOnly: true, s: size(width, 92, b - a), radius,
      cameraPosition: [at[0] - pan, at[1] + above, at[2] + distance], cameraTarget: at,
      cameraFov: fov, cameraFollowDistance: distance, cameraFollowTargetHeight: height,
      cameraKeepDistance: true, cameraFollowLead: lead, ...(distance > 18 ? { cameraTelephoto: true } : {}),
    });
  }
  const join = id => { grp = id; };
  return { point, size, yaw, scene, join, put, body, block, cue, floor, wall, lip, arrow, moving, fruit, arc,
    load, checkpoint, enemy, pad, bridge, shot };
}
