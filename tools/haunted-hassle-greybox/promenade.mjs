import { liftMarks, switchback, waltzer } from './pipes.mjs';
import { C, BOX, Body, at, ease } from './track.mjs';

// The upper face is the road. The three prizes sit more than a standing spin
// behind its edge. There is a solid back to each counter, out of reach of a
// player travelling on the upper deck.
function stall(c, end, top, nm, reward = 'life') {
  const low = top - 4.55;
  // Give the slide room behind the near lip in the profile shot.
  const clearance = 2.2; // 1.78 slide, 1.35 crawl, 2.55 standing
  c.deck(end - 10, end, top, nm + ' · counter', C.pink, { thick: top - low - clearance, crawlUnder: true });
  c.deck(end - 10, end, low, nm + ' · crawl in', C.mint, { feetOnly: true });
  c.item('wall', nm + ' · till', end - 8.25, low, 0, { s: [3.5, clearance, 5], tex: 'solid', color: C.wall });
  c.box(end - 5.85, low, 0, nm + ' · back of the till', reward);
  for (const i of [1, 2]) c.box(end - 5.85 + BOX * i, low, 0, nm + ' · lost tickets');
  c.line(end - 2.35, end - 0.55, low + 0.66, 0, 1.5, 'Under the counter');
}

// Missing the upper route leads to the second counter. There is open floor
// below the cut, plus a spring at the far end for coming out the way ahead.
function well(c, s, y, nm, reward) {
  stall(c, s, y, nm, reward);
  c.deck(s, s + 4.15, y - 4.55, nm + ' · collection floor', C.tread);
  c.item('trampoline', nm + ' · ride back up', s + 7.4, y - 5.57, 0, {
    s: [5.2, 0.36, 5],
    bounce: 24,
    amp: 1.1,
    color: C.orange,
    tex: 'solid',
    edgeGrinding: false,
  });
  c.jump(s, s + 10, y, { nm: 'Over the counter' });
}

export function midway(c) {
  c.scene(0, 'Last tickets');
  stall(c, -4, 4.55, 'Left luggage');
  c.item('clock', 'Time trial · on the ticket office', -8, 4.55);
  c.item('wall', 'End of the pier', -14.5, -5, 0, { s: [1, 15, 5], tex: 'solid', color: C.ink });
  c.deck(-4, 36, 0, 'Arrivals');
  c.stack(7.5, 0, 0, 2, 'Admit two');
  c.foe('grunt', 'Bowl the usher into three pins', 19, 0, 0, { range: 1.3, speed: 1.2, wake: 14 });
  c.stack(26, 0, 0, 3, 'Knockdown booth');
  well(c, 46, 0, 'Prize window', 'wood');
  c.deck(56, 83, 0, 'The pay desk');
  c.stack(66, 0, 0, 2, 'Two on the till');
  c.jump(83, 91, 0, { nm: 'First open water' });
  c.deck(91, 118, 0, 'High striker queue');
  c.scene(103, 'Ring the bell');
  c.check(103, 0, 'Test your strength');
  c.tower(139, 0, 4.3, 'Bell one');
  c.shelf(139, 176, 4.3, 'Bell one · prize shelf');
  // The second kick comes down on the plunger. It throws the board
  // over the live cable and makes the three prize boxes real.
  c.groups.push({ id: 102, nm: 'High striker · win the pins' });
  c.box(140.58, 4.3, 0, 'Ring the bell', 'bang', { grp: 102 });
  c.box(144, 4.3, 0, 'Keep the rebound', 'nitro');
  c.fruit(144, 8.15, 0, 'Over the cable');
  c.stack(153, 4.3, 0, 3, 'Cash the first bell', 'wood', { outline: true, grp: 102 });
  c.jump(176, 184, 4.3, { nm: 'From the balcony' });
  c.deck(184, 215, 4.3, 'Over the shooting gallery', C.road);
  c.row(196, 4.3, 0, 4, 'Tin ducks');
  c.jump(215, 223.75, 4.3, { nm: 'Over the duck pond' });
  c.deck(223.75, 255, 4.3, 'Second bell queue');
  c.scene(239, 'Double or nothing');
  c.check(239, 4.3, 'Two more strikes');
  c.tower(276, 4.3, 8.1, 'Bell two');
  // This bell has no balcony. Catch the rising wire straight out
  // of the last plant. The lower net gives a second shot at the bar.
  c.rail(276.7, 303, (s) => ease(279, 302, 13.65, 11.9)(s), 0, 'High wire · catch after four strikes', {
    axis: 'y',
    amp: 1.85,
    speed: 1.15,
    phase: 0.6,
  });
  liftMarks(c, 278, 11.8, 15.5, 'High wire · travel');
  liftMarks(c, 302, 10.05, 13.75, 'High wire · travel');
  c.line(280, 300, ease(279, 302, 15.15, 13.4), 0, 4, 'Ride the rising wire');
  c.item('trampoline', 'High wire · second chance', 288.55, 4.45, 0, {
    s: [23.8, 0.36, 5],
    bounce: 24,
    amp: 1.18,
    color: C.orange,
    tex: 'solid',
    edgeGrinding: false,
  });
  c.deck(300.5, 305, 9.9, 'High wire · run out');
  c.road(305, 315, ease(305, 315, 9.9, 12.4), 5, 'Up the grandstand', { rims: [0, 0], color: C.road });
  c.deck(315, 321, 12.4, 'Upper grandstand');
  c.foe('spiker', 'Spin the thorny usher', 316, 12.4, 0, { range: 1, speed: 1.65, wake: 14 });
  c.stack(319.7, 12.4, 0, 2, 'Pins on the roof');
  c.item('trampoline', 'High wire · first catch', 327.75, 9.35, 0, {
    s: [11.5, 0.36, 5],
    bounce: 20,
    amp: 1.4,
    color: C.orange,
    tex: 'solid',
    edgeGrinding: false,
  });
  c.deck(333.5, 348, 12.4, 'High wire · safety net');
  // A preview of the top car. The high arc earns the fruit, both flights
  // feed directly into the bank, and there is space to wind up on the flat.
  for (const [s, y] of [
    [327, 12.3],
    [331, 15.3],
    [335, 18.1],
    [339, 20],
    [343, 21.5],
    [347, 22.1],
    [351, 21.1],
  ])
    c.fruit(s, y, 0, 'The high wire');
  c.road(348, 365, ease(348, 365, 12.4, 9.9), 5, 'The first dip', { color: C.road, rims: [0, 0] });
  c.deck(365, 368, 9.9, 'Out of the dip');
  c.jump(368, 380, 9.9, { to: 5.4, nm: 'Down to the gondolas' });
  c.deck(380, 413, 5.4, 'Pendulum dock');
  c.row(393, 5.4, 0, 3, 'Gondola seats');
  switchback(c);
}

export function heights(c) {
  c.scene(1510, 'The crooked arcade');
  c.deck(1510, 1554, 3.4, 'Penny arcade');
  c.check(1519, 3.4, 'Behind the horses');
  c.foe('grunt', 'Last chance at the prize counter', 1531, 3.4, 0, { range: 1.4, speed: 2 });
  c.stack(1538, 3.4, 0, 2, 'Knockdown encore');
  well(c, 1564, 3.4, 'Fortune teller', 'life');
  c.deck(1574, 1593, 3.4, 'Steps up to the galleon');
  c.row(1586, 3.4, 0, 4, 'The gangplank');
  c.tower(1630, 3.4, 8.1, 'The mizzen', { spring: true });
  c.shelf(1630, 1673, 11.5, 'Boarding platform');
  c.check(1649, 11.5, 'The swinging ship');
  c.scene(1649, 'The swinging ship');
  c.jump(1673, 1681.4, 11.5, { nm: 'Board the ship' });
  // The whole boat swings down from the gantry as you clear the mast.
  const hull = new Body('Broadside · boarding deck');
  hull.box(at(1698.2, 10.75), [33.6, 1.5, 5], 0, C.gold);
  hull.box(at(1698.2, 8.15), [24.6, 3.7, 4.7], 0, C.wood, { taper: 1.32 });
  // Bring the boat to rest before the fastest board can land. The slide
  // easing seats it at the end of the swing, without a falling block's bounce.
  const swing = {
    by: 'runner',
    zone: [...at(1657, 13), 14, 14, 15],
    seconds: 1.12,
    ease: 'slide',
    from: { turn: -56, axis: [0, 0, 1], pivot: at(1699, 41) },
  };
  c.put(hull.emit({ solid: true, cue: { ...swing, quake: 0.3, dust: 3 } }));
  c.line(1687, 1707, 12.7);
  c.jump(1715, 1726, 11.5, { to: 10, nm: 'Leap for the quay', cue: swing });
  c.deck(1726, 1761, 10, 'Crow’s nest landing');
  c.stack(1739, 10, 0, 3, 'Unpack the hold');
  c.jump(1761, 1771, 10, { to: 8, nm: 'From the stern' });
  c.deck(1771, 1814, 8, 'The wheel queue');
  c.foe('spiker', 'Spring-loaded turnstile', 1786, 8, 0, { range: 1.35, speed: 2 });
  c.scene(1802, 'The hour wheel');
  c.check(1802, 8, 'The wheel · lower hub');
  c.tower(1835, 8, 12.2, 'The hour wheel', { offset: 1.35 });
  c.shelf(1835, 1868, 20.2, 'Observation balcony');
  // The switch rebound from bell one, now a live fuse. Ride the
  // bounce over the Nitros and be well away by the third tick.
  c.box(1836.55, 20.2, 0, 'Hit the crown from above', 'tnt');
  c.box(1839, 20.2, 0, 'Fuse clears the leading cable', 'nitro');
  c.box(1840.152, 20.2, 0, 'Fuse clears the trailing cable', 'nitro');
  c.fruit(1840, 24.3, 0, 'Let the fuse throw you');
  c.stack(1852, 20.2, 0, 2, 'Two high at the hub');
  c.item('trampoline', 'The wheel · spring below the top car', 1874.75, 17.15, 0, {
    s: [11.5, 0.36, 5],
    bounce: 20,
    amp: 1.4,
    color: C.orange,
    tex: 'solid',
    edgeGrinding: false,
  });
  c.deck(1880.5, 1934, 20.2, 'Upper hub');
  for (const [s, y] of [
    [1876, 20.4],
    [1879, 22.9],
    [1882, 25.3],
    [1884, 26.6],
    [1892, 29.5],
    [1896, 28.2],
    [1900, 25.6],
  ])
    c.fruit(s, y, 0, 'Hold through the net');
  c.item('crystal', 'The wheel · top car', 1887.25, 26.15);
  waltzer(c);
}
