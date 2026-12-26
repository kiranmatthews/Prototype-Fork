import { ENEMY_KINDS, type EnemyKind } from './types';

type Movement = 'lane' | 'post' | 'radius' | 'leap' | 'pool';
type Rig = 'biped' | 'quadruped' | 'turret' | 'rotor' | 'piston' | 'swimmer' | 'glider';
export type Attack = 'spin' | 'stomp' | 'slide' | 'slam';
const all: Attack[] = ['spin','stomp','slide','slam'];
function role(name:string, rig:Rig, size:[width:number,height:number], start:string,
    movement:Movement, range:number, speed:number, attacks:Attack[], counter:string, timed=false) {
  return {name,rig,size,start,movement,range,speed,attacks,counter,timed};
}

// Dimensions are metres from the floor to the landing surface. The same values
// drive the procedural bind mesh, placement presets and gameplay volumes.
// Attacks describe the default opening. State and facing can close it.
export const ENEMY_ROSTER = {
  grunt:role('Walker','biped',[1.22,1.1],'patrol','lane',5,3,all,
    'Crosses a fixed lane. Any attack works. Stomp for height or spin into the next target.'),
  spiker:role('Walker · spin only','quadruped',[1.24,1.12],'patrol','lane',4,2.6,['spin'],
    'Spin from the side. The spikes punish landings, even during a spin. Sliding into the feet hurts.'),
  stompOnly:role('Walker · stomp only','quadruped',[1.36,1.18],'patrol','lane',3.5,2.1,['stomp'],
    'Spin to stop it briefly, then land on the pad. Side hits and ground shock do no damage.'),
  slider:role('Walker · slide only','biped',[1.1,1.8],'patrol','lane',3,1.8,['slide'],
    'Slide through the exposed legs. The upper armour rejects spins and punishes landings.'),
  turtle:role('Mobile spring','quadruped',[1.3,.9],'patrol','lane',4,2.4,all,
    'Any hit leaves a spring. Bounce repeatedly or launch the spring with another spin.'),
  airlane:role('Aerial crossing','glider',[1.18,.68],'patrol','lane',4,3.1,['spin','stomp'],
    'Crosses at a fixed height. Run below, jump-spin, or use the top to chain a second jump.'),
  guard:role('Directional guard','biped',[1.36,1.65],'watch','post',0,0,all,
    'Bait the shield thrust. Flank after the turn locks, stomp from above or hit during recovery.'),
  shover:role('Shove · no damage','biped',[1.2,1.67],'watch','post',0,0,all,
    'Plants both feet and pushes once. Dodge sideways or interrupt. Only the landing can cost a life.'),
  striker:role('Reach patrol','biped',[1.22,2.06],'patrol','lane',3,1.65,all,
    'Patrols until approached. Back out of the long punch, duck the fist or attack the open body.'),
  hunter:role('Pursue and strike','biped',[1.14,1.86],'watch','radius',7,3.6,all,
    'Follows within its leash. Break sight to shake it or sidestep its committed lunge. The fist is dangerous.'),
  burrower:role('Ground ambush','piston',[1.28,1.58],'buried','post',0,0,['slide'],
    'Clear the shaking floor. Slide through the base once fully extended, before it sinks.'),
  dropper:role('Vertical trap','piston',[1.44,1.35],'raised','post',0,0,all,
    'Cross its fixed footprint to trigger a drop. Reverse out, then hit the grounded block before it retracts.'),
  sentry:role('Direct fire','turret',[1.12,1.22],'track','post',0,0,all,
    'Tracks a visible target, then freezes its aim. Break sight behind cover or change direction after lock.',true),
  burst:role('Burst fire','turret',[1.24,1.36],'track','post',0,0,all,
    'Fires three shots down one locked line. Stay out of that line until the last shot, then close in.',true),
  mortar:role('Indirect fire','turret',[1.4,1.52],'track','post',0,0,all,
    'Leads your movement and lobs over low cover. Leave the marked impact or rush inside its minimum range.',true),
  pulse:role('Ground wave','piston',[1.18,1.21],'idle','post',0,0,all,
    'The piston compresses before a low ring expands. Jump across the front into the safe centre. Strike between waves.',true),
  spinner:role('Timed denial','rotor',[1.06,1.16],'out','post',0,0,all,
    'Wait for the arms to retract, then hit the hub. The extension tell marks the end of the opening.',true),
  sweeper:role('Alternating sweep','rotor',[.92,.96],'low','lane',3,2.1,all,
    'Jump the low pass, crouch under the high pass. Hit the folded hub as it changes height.',true),
  carrier:role('Crate carrier','biped',[1,1.48],'patrol','lane',4,2,all,
    'Attack the rear or top. Breaking the shield pushes it back. Ride spring cargo or bait a lit fuse.'),
  leaper:role('Timed breach','swimmer',[.85,.85],'under','leap',3,0,['spin','stomp'],
    'The spout warns of a vertical crossing. Spin in flight or land on the back as it turns down.',true),
  skimmer:role('Surface intercept','swimmer',[.98,.88],'swim','pool',3.3,2.65,['spin'],
    'Circles a pool. When it rises, move off the locked rush line or jump-spin its back.'),
} satisfies Record<EnemyKind,ReturnType<typeof role>>;
export const ENEMY_NAMES = Object.fromEntries(ENEMY_KINDS.map(k=>[k,ENEMY_ROSTER[k].name])) as Record<EnemyKind,string>;
export const BOARD_OPPONENTS = {
  grindosaurus:{name:'Moving grind rail',counter:'Grind the full length. Stay clear of the body below the rail.'},
} as const;
