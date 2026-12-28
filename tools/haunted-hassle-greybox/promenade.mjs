import { C, BOX, Body, at, ease } from './track.mjs';

// The upper face is the road. The three prizes sit more than a standing spin
// behind its edge. There is a solid back to each counter, out of reach of a
// player travelling on the upper deck.
function stall(c, end, top, nm, reward = 'life') {
  const low = top - 4.55;
  c.deck(end - 10, end, top, nm + ' · counter', C.pink, { thick: 2.81, crawlUnder: true });
  c.deck(end - 10, end, low, nm + ' · crawl in', C.mint, { feetOnly: true });
  c.item('wall', nm + ' · till', end - 9.5, low, 0, { s: [1, 1.74, 5], tex: 'solid', color: C.wall });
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
  well(c, 46, 0, 'Prize window', 'multihit');
  c.deck(56, 83, 0, 'The pay desk');
  c.stack(66, 0, 0, 2, 'Two on the till');
  c.jump(83, 91, 0, { nm: 'First open water' });
  c.deck(91, 118, 0, 'High striker queue');
  c.scene(103, 'Ring the bell');
  c.check(103, 0, 'Test your strength');
  c.tower(139, 0, 4.3, 'Bell one');
  c.shelf(139, 176, 4.3, 'Bell one · prize shelf');
  c.stack(151, 4.3, 0, 3, 'Cash the first bell');
  c.jump(176, 184, 4.3, { nm: 'From the balcony' });
  c.deck(184, 215, 4.3, 'Over the shooting gallery', C.road);
  c.row(196, 4.3, 0, 4, 'Tin ducks');
  c.jump(215, 223.75, 4.3, { nm: 'Over the duck pond' });
  c.deck(223.75, 255, 4.3, 'Second bell queue');
  c.scene(239, 'Double or nothing');
  c.check(239, 4.3, 'Two more strikes');
  c.tower(276, 4.3, 8.1, 'Bell two');
  c.shelf(276, 309, 12.4, 'Upper grandstand');
  c.foe('spiker', 'Spin the thorny usher', 294, 12.4, 0, { range: 1.2, speed: 1.65, wake: 15 });
  c.stack(300, 12.4, 0, 2, 'Pins on the roof');
  c.deck(309, 321, 12.4, 'Look for the acrobat');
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
  c.scene(404, 'The serpent');
  c.check(404, 5.4, 'The serpent · first car');
  c.deck(413, 486, 5.4, 'The loop bed', C.road, { w: 7.2 });
  c.hoop(432, 5.4, 'The serpent · loop');
  c.stack(454, 5.4, 0, 3, 'Punch through the banner');
  c.jump(486, 498, 5.4, { to: 3.4, nm: 'Out through the tail' });
  c.road(498, 540, 3.4, ease(498, 538, 5, 13), 'Back on the midway');
  c.pad(520, 3.4, 22, 'Follow the track into the park', 7);
}

export function heights(c) {
  c.scene(1510, 'The crooked arcade');
  c.deck(1510, 1554, 3.4, 'Penny arcade');
  c.check(1519, 3.4, 'Behind the horses');
  c.foe('grunt', 'Last chance at the prize counter', 1531, 3.4, 0, { range: 1.4, speed: 2 });
  c.stack(1538, 3.4, 0, 2, 'Knockdown encore');
  well(c, 1564, 3.4, 'Fortune teller', 'life');
  c.deck(1574, 1609, 3.4, 'Steps up to the galleon');
  c.row(1586, 3.4, 0, 4, 'The gangplank');
  c.tower(1630, 3.4, 8.1, 'The mizzen');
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
  c.tower(1835, 8, 12.2, 'The hour wheel');
  c.shelf(1835, 1868, 20.2, 'Observation balcony');
  c.stack(1850, 20.2, 0, 2, 'Two high at the hub');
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
  c.check(1910, 20.2, 'One more turn');
  c.scene(1910, 'The escape wheel');
  c.hoop(1930, 20.2, 'The escape wheel · loop');
  c.deck(1934, 1963, 20.2, 'Roll through the ring');
  c.stack(1951, 20.2, 0, 3, 'Out through the teeth');
  c.road(1963, 2013, ease(1963, 2013, 20.2, 9), 5, 'The helter skelter', { rims: [0, 0], color: C.road });
  c.deck(2013, 2034, 9, 'First domino');
  c.jump(2034, 2046, 9, { to: 7, nm: 'Skip a domino' });
  c.deck(2046, 2076, 7, 'Middle domino');
  c.jump(2076, 2084.5, 7, { nm: 'Off the last domino' });
  c.road(2084.5, 2160, 7, ease(2084.5, 2145, 5, 13), 'Race the train');
  c.pad(2130, 7, 23, 'Out of the arcade', 7);
}
