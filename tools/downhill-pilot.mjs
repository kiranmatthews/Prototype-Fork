/** How far across the road he may be by the time he is there: what is coming, creeping or lying within sight of him. */
function wayPast(rules, s, v, half) {
  let from = -half + .8, to = half - .8; const past = (u, clear) => { if (u < 0) from = Math.max(from, u + clear); else to = Math.min(to, u - clear); };
  for (const cart of rules?.carts ?? []) {
    const gap = cart.s - s, closing = v - cart.v;
    if ((cart.phase === 'driving' || cart.phase === 'hit') && gap > -3 && gap < Math.max(14, closing * 2.4)) past(cart.u, 1.8);
  }
  for (const fall of rules?.stones ?? []) if (fall.rolling >= 0 && fall.at - s > -8 && fall.at - s < v * 2.4)
    for (const stone of fall.stones) if (stone.r >= .3) { if (stone.from > 0) to = Math.min(to, stone.to - stone.r - 1); else from = Math.max(from, stone.to + stone.r + 1); }
  for (const cone of rules?.cones ?? []) if (cone.flung < 0 && cone.s0 - s > -1 && cone.s0 - s < v * 1.5) past(cone.u0, .8);
  return { from, to, narrow: from > -half + .8 || to < half - .8 };
}

/** Hands for a downhill road. They see the road ahead as a player does and hold nothing a player could not. */
export function makePilot({ road, player: p, spot, traffic = () => null }) {
  return ({ grip, tucks, target }) => {
    const { s, u } = road.locate(p.pos.x, p.pos.z, spot.s, spot), v = p.speed, half = road.halfWidth;
    let late = 0, sharp = 0;
    for (let a = 4; a < 12 + v * 1.5; a += 4) {
      const bend = road.bend(s + a), room = Math.max(0, a - v * .5), holds = Math.sqrt(grip / Math.max(1e-4, Math.abs(bend)));
      late = Math.max(late, v - Math.sqrt(holds * holds + 14 * room));
      if (Math.abs(bend) > Math.abs(sharp)) sharp = bend;
    }
    const way = wayPast(traffic(), s, v, half), here = road.bend(s + v * .25), line = target ?? Math.max(-half + 1, Math.min(half - 1, sharp * 45));
    const aim = way.from > way.to ? (way.from + way.to) / 2 : Math.max(way.from, Math.min(way.to, line)), firm = way.narrow || target !== undefined ? 2 : 1;
    const drift = v * Math.sin(Math.atan2(p.axisF.x, -p.axisF.z) - road.heading(s));
    // (too fast for the bend, or being carried out of the line he wants)
    const slide = p.grounded && (late > .4 || v * v * Math.abs(here) > 12.5 || v * v * Math.abs(here) > 7.5 && (aim - u) * Math.sign(here) > 1.2);
    let ahead = 0; for (const later of [0, .3, .6, .9]) ahead = Math.max(ahead, v * v * Math.abs(road.bend(s + v * later)));
    const over = Math.max(-1, Math.min(1, (aim - u) * .28 * firm - drift * .22 * firm));
    return { moveX: slide ? way.narrow ? Math.max(-1, Math.min(1, Math.sign(here || sharp) * .35 + over)) : Math.sign(here || sharp) * .6 : over,
      moveY: !slide && (tucks ? ahead < 5.2 : v < 12) ? 1 : 0, grabHeld: slide };
  };
}
