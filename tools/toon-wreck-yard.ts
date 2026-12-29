// A YARD FOR WHAT GIVES WAY, MOVES AND HURTS (src/toonWrecks.ts): one of each on a flat deck, for tools/test-toon-wrecks.mjs and for pictures.
import { looseBoards, nailedBoards, board } from '../src/parkKit/boards';
import { circle, curve, plot, straight } from '../src/parkKit/curves';
import { ParkPlan, rectangle } from '../src/parkKit/plan';
import { cutout, disc, moved } from '../src/parkKit/shapes';
import { tube } from '../src/parkKit/surfaces';

export const YARD_SEA = -8;
export default function yard() {
  const plan = new ParkPlan(), deck = plan.zone('Deck'), hole = rectangle([0, -20], [8, 14], 0), pond = rectangle([40, 30], [16, 16], 0), pool = rectangle([-44, -44], [16, 12], 0);
  const edge = plot([-70, 0, -70], [70, 0, -70], [70, 0, 70], [-70, 0, 70]);
  deck.ground('Deck', 'deck', edge, [hole, pond, pool], { spacing: 9 }); deck.face('Deck edge', 'timber', edge, -1.2, 'out');
  for (const [name, h] of [['Hole', hole], ['Pond', pond], ['Pool', pool]] as const) deck.face(`${name} edge`, 'timber', h, -1.2, 'in');
  deck.ground('Bed', 'sand', plot([-70, -6, -70], [70, -6, -70], [70, -6, 0], [-70, -6, 0]), [], { spacing: 20 });
  const z = plan.zone('Wrecks');
  // a rotten bridge over the hole, with a rail on it
  z.wreck('Bridge', { does: 'gives', hold: .6, back: 8 }, w => { looseBoards(w, 'Span', curve([[0, 0, -12.8], [0, 0, -27.2]]), 6); w.rail(straight([2.6, .55, -13], [2.6, .55, -27]), { posts: 4, height: .5, name: 'Bridge rail' }); });
  // a barricade to burst through
  z.wreck('Barricade', { does: 'smashes', speed: 7, back: 10 }, w => nailedBoards(w, 'Boards', [24, 0, -20], [30, 0, -20], 4, { crossed: true }));
  // a tower that falls over the pool and is a bridge from then on
  z.wreck('Tower', { does: 'topples', pivot: [-44, 0, -34], from: { turn: 82, axis: [1, 0, 0] }, zone: [-44, 1.5, -20, 10, 4, 6], hold: .6, seconds: 1.1, back: 15 }, w => {
    w.box('Tower', { top: 'green', side: 'cream' }, [-44, -44.5], [4, 19], .5, -.1);
    for (const x of [-45.8, -42.2]) board(w, 'Rails', { top: 'timber-white' }, [x, .9, -36], [x, .9, -53], .2, .2, { closed: true });
    w.rail(straight([-42.2, .95, -36], [-42.2, .95, -53]), { bare: true, name: 'Tower edge' });
  });
  // a carousel, a pendulum that knocks, a jaw, a raft, a blowhole
  z.wreck('Carousel', { does: 'turns', speed: 40, pivot: [-30, 0, 20] }, w => { w.block('Platform', { top: 'deck-cream', side: 'red' }, circle(-30, 20, 7, { y: .2, step: 1 }), 0); w.turned('Post', 'plum', [-30, 20], [[.8, .2], [.8, 5]], { sides: 12 }); });
  z.wreck('Ship', { does: 'swings', angle: 40, every: 5, pivot: [0, 11, 30], axis: [0, 0, 1], knocks: true }, w => { w.box('Hull', { top: 'deck', side: 'navy' }, [0, 30], [7, 3], 1.8, .5); board(w, 'Arm', { top: 'iron' }, [0, 11, 30], [0, 1.8, 30], .4, .4, { up: [0, 0, 1], closed: true, solid: false }); });
  z.wreck('Jaw', { does: 'slams', from: { turn: -62, axis: [1, 0, 0] }, beat: { every: 5, on: 2 }, pivot: [0, .1, 52] }, w => w.box('Jaw', { top: 'bone', side: 'bone-dark' }, [0, 56.5], [6, 9], .22, 0));
  z.wreck('Raft', { does: 'floats', heave: .15, tilt: 2, every: 5 }, w => w.box('Raft', { top: 'deck-pale', side: 'timber' }, [40, 30], [9, 9], .05, -.8));
  z.wreck('Blowhole aside', { does: 'blows', up: 18, high: 6, aside: [0, 5], beat: { every: 4, on: 1.2 } }, w => w.turned('Hole aside', 'night', [-10, 9], [[1.3, .02], [0, .021]], { sides: 14, solid: false, shadow: false }));
  z.wreck('Blowhole', { does: 'blows', up: 18, high: 6, beat: { every: 4, on: 1.2 } }, w => w.turned('Hole', 'night', [-10, 0], [[1.3, .02], [0, .021]], { sides: 14, solid: false, shadow: false }));
  // a ring of three-sided bar, wide enough to ride through; a bell that hangs far too low; a notice nobody reaches but with his head
  z.wreck('Ring', { does: 'swings', angle: 10, every: 4.2, pivot: [32, 14, 0], axis: [0, 0, 1], knocks: true }, w => w.put('Ring', 'red', tube(curve(Array.from({ length: 24 }, (_, i): [number, number, number] => [32 + 4.5 * Math.cos(i / 12 * Math.PI), 3.2 + 4.5 * Math.sin(i / 12 * Math.PI), 0]), { closed: true }), .3, 3)));
  z.wreck('Bell', { does: 'swings', angle: 24, every: 5.6, pivot: [17, 9, 14], axis: [0, 0, 1], knocks: true }, w => w.turned('Bell', 'iron', [17, 14], [[0, 4.1], [.9, 3.9], [1.3, 2.7], [1.7, 1.1], [1.5, 1.1], [1.1, 2.6], [0, 3.6]], { sides: 14 }));
  z.wreck('Notice', { does: 'smashes', speed: 7, back: 10 }, w => { for (const y of [1.7, 2.1]) board(w, 'Notice', { top: 'timber-white' }, [13, y, -30], [19, y, -30], .3, .06, { closed: true }); });
  // two eyes: one flat on a wall, that slides, and one on a ball in the deck, that turns
  z.wreck('Flat eye', { does: 'watches', pivot: [-20, 2, -60], looks: [0, 0, 1], slide: [.3, .1] }, w => w.put('Pupil', 'night', disc([-20, 2, -59.9], [0, 0, 1], .3, .05, 8), { solid: false }));
  z.wreck('Ball eye', { does: 'watches', pivot: [-10, -2, -50], looks: [0, 1, 0], turn: [12, 4] }, w => w.put('Pupil', 'night', disc([-10, 1, -50], [0, 1, 0], .5, .05, 8), { solid: false }));
  // a loose floor as high as one can hang from
  z.wreck('Loft', { does: 'gives', hold: 1.2, back: 6 }, w => looseBoards(w, 'Loft', curve([[20, 3, 40], [20, 3, 50]]), 8, { beams: false, slab: .6 }));
  // two tubs of a big wheel: up from the deck and down again. (The side that goes ahead is one plate that looks inwards)
  for (const k of [0, 1]) z.wreck(`Tub ${k + 1}`, { does: 'circles', pivot: [-56, 3.4, -20], hub: [-56, 13.4, -20], every: 16, late: k * 8 }, w => { w.box('Tub', { top: 'deck-pale', side: 'mustard' }, [-56, -20], [4, 4], .15, -.3); w.put('Plate', 'mustard', { positions: [-54, .15, -22, -54, .15, -18, -54, 1.2, -18, -54, 1.2, -22], normals: [-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3] }, { visible: false }); board(w, 'Arm', { top: 'iron' }, [-56, 3.4, -21.9], [-56, .15, -21.9], .2, .2, { closed: true, solid: false }); });
  // the front of a house that comes down round whoever stands where its window will be; and an arm as thick as he is tall that comes down slowly
  z.wreck('Front', { does: 'topples', pivot: [58, 0, 10], from: { turn: 88, axis: [1, 0, 0] }, zone: [58, 1.5, 2, 6, 3, 4], hold: .4, seconds: 1, back: 20 }, w => {
    const pane = moved(cutout([[-6, 0], [6, 0], [6, 14], [-6, 14]], .2, [[[-1.6, 6.4], [1.6, 6.4], [1.6, 9.6], [-1.6, 9.6]]]).front, { turn: [-90, 0, 0], at: [58, .2, 10] }), under = moved(cutout([[-6, 0], [6, 0], [6, 14], [-6, 14]], .2, [[[-1.6, 6.4], [1.6, 6.4], [1.6, 9.6], [-1.6, 9.6]]]).edge, { turn: [-90, 0, 0], at: [58, .2, 10] });
    w.put('Front', 'cream', pane); w.put('Front', 'timber', under);
  });
  z.wreck('Arm', { does: 'slams', from: { turn: 70, axis: [1, 0, 0] }, beat: { every: 9, on: 3 }, warn: 1, fall: 1.2, lift: 2.5, pivot: [-60, 1, 40] }, w => w.put('Arm', 'kraken', tube(curve([[-60, 1, 40], [-60, 1, 16]]), 1.5, 10)));
  // a board on a post that drops and one that turns round, both only seen: they strike nobody, here or at the middle of the level
  z.wreck('Signal', { does: 'slams', pivot: [-20, 3, -40], from: { turn: 50, axis: [0, 0, 1] }, beat: { every: 4, on: 2 }, warn: .5, fall: .3, lift: .5 }, w => board(w, 'Signal', { top: 'red' }, [-20, 3, -40], [-16, 3, -40], .8, .1, { closed: true, solid: false }));
  z.wreck('Mark', { does: 'topples', pivot: [-26, 3, -40], from: { turn: 180, axis: [0, 1, 0], move: [0, .4, 0] }, zone: [-26, 1.5, -34, 4, 3, 4], hold: .1, seconds: .3, back: 4 }, w => board(w, 'Mark', { top: 'cream' }, [-27, 3, -40], [-25, 3, -40], .8, .1, { closed: true, solid: false }));
  // the same loose boards in three places
  z.repeat([[50, 0, -40, 180], [56, 0, -40, 180], [50, 0, -52, 90]], t => t.wreck('Trap', { does: 'gives', hold: .3, back: 6 }, w => { looseBoards(w, 'Trap', curve([[50, .5, -38], [50, .5, -42]]), 3, { beams: .4, slab: .5 }); w.rail(straight([51.4, .55, -38], [51.4, .55, -42]), { bare: true, name: 'Trap edge' }); }));
  return { v: 1, name: 'Wreck yard', spawn: [0, .2, 8] as [number, number, number], killY: -30, sky: 'sunset', skatepark: true,
    atmosphere: { fogEnabled: true, fogNear: 0, fogFar: 900, fogColor: '#d9a08f', backdrop: 'fog', ambientSky: '#e8d8f0', ambientGround: '#b89a90', ambientIntensity: 1.2, sunColor: '#ffe2b8', sunIntensity: 1.6, sunDirection: [-.8, .46, .38], fillColor: '#b8a0d0', fillIntensity: .35, shadowStrength: 1, drawDistance: 2000 }, keepPlayFog: true,
    toonPark: { look: 'deadwater', water: [{ minX: -400, maxX: 400, minZ: -400, maxZ: 400, y: YARD_SEA }] }, components: plan.components(() => false), groups: plan.groups };
}
