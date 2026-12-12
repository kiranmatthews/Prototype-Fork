import type { CustomComponent } from '../level';

// Lane buttons put the player on the corresponding painted arrow. Keep the
// centre clear even where one side needs a real hole in the road.
export const SOUND_ACTIONS = [
  { id: 'bridges', label: 'Bridges', left: 'Run on hanging deck', right: 'Spin to lower bridge' },
  { id: 'swing', label: 'Swing & catch', left: 'Stripe → rope', right: 'Stripe → chain', rx: 9 },
  { id: 'ledge', label: 'Ledge & clamber', left: 'Jump at stripe', right: 'Clamber on board' },
  { id: 'balance', label: 'Rope & rail', left: 'Balance or grind', right: 'Vault crossbar' },
  { id: 'wall', label: 'Wall & air', left: 'Wallride or kick', right: 'Boost into jump' },
  { id: 'impact', label: 'Bails', left: 'High collision', right: 'Low trip' },
  { id: 'boxes', label: 'Crate sounds', left: 'Spin through wood', right: 'Bounce & steel' },
  { id: 'pickup', label: 'Pickups', left: 'Masks & extra life', right: 'Jump for crystal' },
  { id: 'blast', label: 'Fuse & switches', left: 'Jump on TNT', right: 'Switches & nitro' },
  { id: 'swim', label: 'Deep water', left: 'Dive, stroke, exit', right: 'Water death' },
  { id: 'props', label: 'Breakable props', left: 'Hit trash cans', right: 'Glass & sign' },
  { id: 'moving', label: 'Moving floors', left: 'Crumble & lift', right: 'Timed & sliding steps' },
  { id: 'tricks', label: 'Tricks & portal', left: 'Kickflip gate', right: 'Enter portal' },
  { id: 'traps', label: 'Hazards', left: 'Crusher & stone', right: 'Fire & pit' },
  { id: 'patrol', label: 'Patrols', left: 'Grunt & spiker', right: 'Turtle & spinner' },
  { id: 'attack', label: 'Attacks', left: 'Charger & hopper', right: 'Floater & sentry' },
  { id: 'moa', label: 'Moa', left: 'Approach & evade', right: 'Spin or jump' },
] as const;

type Part = CustomComponent;
type Lane = -1 | 1;
export function addActionBays(components: Part[], first: number, length: number) {
  for (const [offset, section] of SOUND_ACTIONS.entries()) {
    const { id, label } = section, i = first + offset, z = -length * i;
    const add = (part: Part, name = part.t as string) => components.push({
      ...part, grp: i + 1, nm: label + ' · ' + name,
    });
    const slab = (x: number, w: number, a: number, b: number, color: string) => {
      add({ t: 'platform', p: [x, -.5, z - (a+b)/2], s: [w, 1, b-a],
        tex: 'pavement', color, edgeGrinding: false }, 'runway');
    };
    slab(0, 7, 0, length, '#e3e6e8');
    add({ t: 'checkpoint', p: [2, 0, z-3] }, 'checkpoint');
    for (const side of [-1, 1] as Lane[]) {
      const gap = id === 'bridges' ? (side < 0 ? [10, 30] : [12, 20])
        : id === 'swing' && side < 0 ? [12, 21]
        : id === 'swim' ? [12, 28] : id === 'moving' ? [12, 24] : null;
      const floor = (a: number, b: number) => slab(side * 8, 9, a, b, side < 0 ? '#9ed9e6' : '#ffe1a6');
      if (gap) { floor(0, gap[0]); floor(gap[1], length); }
      else floor(0, length);
      const x = side < 0 ? -7 : 'rx' in section ? section.rx : 7;
      if (id === 'swing' || (id === 'ledge' && side < 0)) {
        // Jump when the front foot reaches the stripe.
        add({ t: 'mesh', p: [x,side < 0 ? .026 : 1.826,z-11], solid: false, castShadow: false,
          tex: 'solid', color: '#fff576', doubleSided: true,
          vertices: [-1.8,0,.2, 1.8,0,.2, 1.8,0,-.2, -1.8,0,-.2], indices: [0,1,2, 0,2,3] }, 'jump line');
      }
      if (id === 'swing' && side > 0) continue;
      add({ t: 'mesh', p: [x, .026, z-8], solid: false, castShadow: false, doubleSided: true,
        tex: 'solid', color: side < 0 ? '#04668b' : '#b24411',
        vertices: [-1.4,0,1, 0,0,-1, 1.4,0,1, 0,0,.1], indices: [0,1,3,1,2,3] }, 'lane arrow');
    }

    const crate = (x: number, d: number, kind: Part['kind'], outline = false) =>
      add({ t: 'crate', p: [x, 0, z-d], kind, outline }, kind);
    const enemy = (side: Lane, d: number, foe: Part['foe']) =>
      add({ t: 'enemy', p: [side * 7, 0, z-d], range: 1.5, foe }, foe);
    const boost = (x: number) =>
      add({ t: 'speedpad', p: [x, .015, z-14], s: [4, .08, 5], speed: 25, cycle: 1.3 });

    switch (id) {
      case 'bridges': {
        const bridgeSpan: NonNullable<Part['bridgeSpan']> = [[-7,0,z-10],[-7,0,z-30]];
        add({ t: 'platform', p: [-7,-.09,z-20], s: [4.2,.18,20], tex: 'bridge-timber',
          color: '#ffffff', bridgeSpan }, 'suspended deck');
        for (const sign of [-1, 1]) {
          add({ t: 'rope', p: [-7+sign*2.3,1.35,z-20], len: 20, amp: .65, shake: 3, bridgeSpan }, 'hand rope');
          add({ t: 'decor', dkind: 'braidedrope', p: [-7+sign*1.72,-.3,z-20],
            s: [.24,.24,20], solid: false, bridgeSpan }, 'bearing rope');
        }
        add({ t: 'spinbridge', p: [7,0,z-12], s: [8,.36,4.2], yaw: 90, cycle: .4, hold: 5, tex: 'plank' });
        break;
      }
      case 'swing':
        add({ t: 'ropeswing', p: [-7,7,z-14.8], len: 6, speed: 0, amp: .18, yaw: 90 });
        // A chain can only be held above the ball's clearance zone.
        add({ t: 'ramp', p: [9,0,z-6], w: 4, len: 5, rise: 1.8, tex: 'plank' });
        add({ t: 'platform', p: [9,.9,z-10.25], s: [4,1.8,3.5], tex: 'plank' });
        add({ t: 'pendulum', p: [9,6.8,z-14.5], len: 5.6, speed: 1.3, amp: .22 });
        break;
      case 'ledge':
        for (const x of [-7, 7]) {
          const h = x < 0 ? 3.35 : 1.35;
          add({ t: 'platform', p: [x,h/2,z-20], s: [5,h,8], tex: x < 0 ? 'stone' : 'plank',
            edgeGrinding: false }, x < 0 ? 'high lip' : 'low lip');
        }
        break;
      case 'balance':
        add({ t: 'rope', p: [-7,1.12,z-20], len: 18, amp: .55, shake: .8 });
        add({ t: 'rail', p: [7,.62,z-17], len: 6, yaw: 90 });
        add({ t: 'rail', p: [7,1.18,z-29], len: 6, yaw: 90, trip: true });
        break;
      case 'wall':
        add({ t: 'wall', p: [-8.6,0,z-21], s: [.8,6,21], tex: 'stone' });
        boost(7);
        add({ t: 'ramp', p: [7,0,z-21], w: 5, rise: 2.2, len: 6, tex: 'metal' });
        break;
      case 'impact':
        for (const x of [-7, 7]) {
          boost(x);
          add({ t: 'wall', p: [x,0,z-29], s: [5,x < 0 ? 3.2 : .5,.7], tex: 'solid', color: '#eb8054' });
        }
        break;
      case 'boxes':
        crate(-7,13,'wood'); crate(-7,19,'empty'); crate(-7,25,'multihit'); crate(-7,31,'mystery');
        crate(7,13,'bouncy'); crate(7,22,'metalbounce'); crate(7,31,'metal');
        break;
      case 'pickup':
        for (const d of [12,18,24]) crate(-7,d,'mask');
        crate(-7,30,'life');
        // The optional crystal sits above the right lane. The same kicker
        // and raised pad from the material bays provide a short run-up.
        add({ t: 'ramp', p: [7,0,z-16], w: 4, len: 6, rise: 1.25, tex: 'plank' });
        add({ t: 'platform', p: [7,.625,z-21], s: [4,1.25,4], tex: 'plank' });
        for (const [d,y] of [[12,1],[15,1.45],[18,2.1],[21,2.25]]) add({ t: 'wumpa', p: [7,y,z-d] });
        add({ t: 'crystal', p: [7,3.1,z-25] });
        break;
      case 'blast':
        crate(-7,16,'tnt'); crate(-7,30,'nitro');
        crate(7,12,'bang'); crate(7,18,'wood',true); crate(7,24,'nitrobang'); crate(7,32,'nitro');
        break;
      case 'swim':
        for (const x of [-8,8]) add({ t: 'mesh', p: [x,0,z-20], solid: false, doubleSided: true,
          tex: 'waterslide-shallows', materialStyle: 'water', castShadow: false,
          ...(x < 0 ? { swimDepth: 6 } : { lethal: true }),
          vertices: [-4.5,0,8, 4.5,0,8, 4.5,0,-8, -4.5,0,-8], indices: [0,1,2, 0,2,3],
          uvs: [0,0,1,0,1,1,0,1] }, x < 0 ? 'swimming pool' : 'lethal water');
        break;
      case 'props':
        for (const d of [15,26]) {
          add({ t: 'decor', dkind: 'trashcan', p: [-7,0,z-d] }, 'trash can');
          const breakable = d === 15 ? 'glass' : 'sign';
          add({ t: 'mesh', p: [7,0,z-d], solid: false, doubleSided: true, breakable,
            tex: 'solid', color: d === 15 ? '#86d6f2' : '#e46929',
            vertices: [-2,0,0, 2,0,0, 2,2.8,0, -2,2.8,0], indices: [0,1,2, 0,2,3] }, breakable);
        }
        break;
      case 'moving':
        add({ t: 'crumble', p: [-7,0,z-15], s: [5,.3,6], shake: .8, tex: 'plank' });
        add({ t: 'mover', p: [-7,0,z-21], s: [5,.3,6], axis: 'y', speed: 1.6, amp: 1 });
        for (const beat of [0,1]) add({ t: 'phasepad', p: [7,0,z-15-beat*6], s: [5,.3,6], cycle: 4, beats: 2, beat });
        add({ t: 'slotstep', p: [7,1.3,z-31], s: [4,.35,3], cycle: 4 });
        break;
      case 'tricks':
        add({ t: 'ramp', p: [-7,0,z-14], w: 5, rise: 1.2, len: 6, tex: 'plank' });
        add({ t: 'trickgate', p: [-7,2.1,z-20], radius: 2.2, trick: 'kick' });
        add({ t: 'returnportal', p: [7,-.15,z-18], s: [4,3.2,1], to: [7,.1,z-31], exitYaw: 0 });
        break;
      case 'traps':
        add({ t: 'crusher', p: [-7,0,z-15], s: [4,2,4], cycle: 3 });
        add({ t: 'stone', p: [-7,0,z-28], range: 4, radius: 1, speed: 3 });
        add({ t: 'firetiki', p: [9,0,z-15], range: 4, amp: 30, yaw: -90 });
        add({ t: 'pit', p: [7,.08,z-28], s: [5,1,6] });
        break;
      case 'patrol':
        enemy(-1,14,'grunt'); enemy(-1,28,'spiker'); enemy(1,14,'turtle'); enemy(1,28,'spinner');
        break;
      case 'attack':
        enemy(-1,14,'charger'); enemy(-1,28,'hopper'); enemy(1,14,'floater'); enemy(1,28,'sentry');
        break;
      case 'moa':
        enemy(-1,20,'moa'); enemy(1,20,'moa');
        break;
    }
  }
}
