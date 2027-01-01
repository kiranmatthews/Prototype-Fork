import type { CustomComponent } from './level';
import { LADDER, RIGGING } from './ladder';
import { createLoopMeshData } from './loopRide';
import { corridorLane } from './enemies/corridor';
import { THORN_DEFAULT_SIZE } from './proceduralThorns';
import { cueDeck, deckAction, deckBlock, isDeckBlock } from './editorCues';

type Point = CustomComponent['p'];
type Shape = Omit<CustomComponent, 'p'>;
type Factory = (p: Point) => Shape;

// A preset describes how to author an ordinary level component. Coordinates in
// a file (and explicit API coordinates) always refer to the native pivot. Only
// floor placement uses the offset. Factories also handle absolute destinations.
function preset(group: string, label: string, offset: number, hint: string, shape: Shape | Factory) {
  return { group, label, offset, hint, make(p: Point): CustomComponent {
    return { ...(typeof shape === 'function' ? shape(p) : structuredClone(shape)), p: [...p] };
  } };
}

export type LoopProfile = 'vertical' | 'side' | 'wall';
export function loopProfile(c: CustomComponent): LoopProfile {
  return c.loopSide ? 'side' : c.loopKind ?? 'vertical';
}

export function rebuildLoop(c: CustomComponent): void {
  if (c.loopRadius === undefined) return;
  c.loopRadius = Math.max(4, Math.min(80, c.loopRadius));
  c.w = Math.max(2, Math.min(40, c.w!));
  c.loopOffset = Math.max(-80, Math.min(80, c.loopOffset!));
  if (c.loopSide && Math.abs(c.loopOffset) <= c.w)
    c.loopOffset = Math.sign(c.loopOffset || 1) * c.w * 1.6;
  const steps = c.vertices ? c.vertices.length / 6 - 1 : 160;
  Object.assign(c, createLoopMeshData(c.loopRadius, c.w, c.loopOffset, steps, c.loopKind));
  c.s = [1, 1, 1];
}

// A side loop needs a tangent along X for both lanes to engage. Keep the
// authored direction when it already faces west or east.
export function loopYaw(yaw: number): number {
  return Math.sin(yaw * Math.PI / 180) > 1e-6 ? 90 : -90;
}

export function setLoopProfile(c: CustomComponent, profile: LoopProfile): void {
  c.loopKind = profile === 'wall' ? 'wall' : 'vertical';
  if (profile === 'side') {
    c.loopSide = true;
    c.yaw = loopYaw(c.yaw ?? 0);
  } else delete c.loopSide;
  rebuildLoop(c);
}

// Keep metre dimensions for rectangular pools, landing zones and shatter
// panels. Irregular coastlines and compound meshes keep the vertex tools.
export function sheetSize(c: Shape) {
  const v = c.vertices;
  if (c.t !== 'mesh' || v?.length !== 12 || c.copies || c.tide?.channels || c.paint ||
      !(c.breakable || c.burns || c.lethal || c.outOfBounds ||
        c.materialStyle === 'water' || c.materialStyle === 'jungle-stream')) return;
  const panel = !!c.breakable;
  const x = Math.abs(v[0]), z = panel ? 0 : Math.abs(v[2]);
  const y = panel ? Math.max(v[1],v[4],v[7],v[10]) : 0;
  if (!x || (panel ? y <= 0 : !z)) return;
  const corners = new Set<number>();
  for (let i = 0; i < v.length; i += 3) {
    if (Math.abs(v[i]) !== x || Math.abs(v[i+2]) !== z || (v[i+1] !== 0 && v[i+1] !== y)) return;
    corners.add((v[i] > 0 ? 2 : 0) + (v[i+(panel ? 1 : 2)] > 0 ? 1 : 0));
  }
  return corners.size === 4 ? [2*x, y, 2*z] as const : undefined;
}

export function resizeSheet(c: CustomComponent, axis: 0 | 1 | 2, dimension: number, unit: number): void {
  c.s ??= [1, 1, 1];
  c.s[axis] = Math.max(.001, Math.max(.5, dimension) / unit);
}

// Single suspended decks pin their two short ends. A multi-part authored
// bridge can have shared pins far beyond an individual plank. Leave those
// anchors alone when changing the size of just that plank.
export function deckPins(c: CustomComponent): NonNullable<CustomComponent['bridgeSpan']> {
  const yaw = (c.yaw ?? 0)*Math.PI/180;
  const [,height,depth] = c.s ?? [8,1,8];
  const end = (sign: number): Point => [
    c.p[0]+sign*Math.sin(yaw)*depth/2, c.p[1]+height/2, c.p[2]+sign*Math.cos(yaw)*depth/2,
  ];
  return [end(-1),end(1)];
}

export function selfPinned(c: CustomComponent): boolean {
  if (c.t !== 'platform' || !c.bridgeSpan || c.pts) return false;
  const pins = deckPins(c);
  return c.bridgeSpan.every((p, i) => p.every((v,j) => Math.abs(v-pins[i][j]) < .001));
}

function loop(profile: LoopProfile): Shape {
  const side = profile === 'side', wall = profile === 'wall';
  const radius = wall ? 12 : 5, width = side ? 2 : 5, offset = side ? 3.2 : wall ? -5 : 7;
  const kind = wall ? 'wall' : 'vertical';
  return { t: 'mesh', w: width, loopRadius: radius, loopOffset: offset, loopKind: kind,
    ...(side ? { loopSide: true, yaw: -90 } : {}), tex: 'pavement', color: '#efc951',
    solid: true, doubleSided: true, smoothCollision: true, edgeGrinding: false,
    ...createLoopMeshData(radius, width, offset, 160, kind) };
}

const climb = 'Climbing and ropes', surface = 'Ground and water', grind = 'Rails and grinding';
const skate = 'Loops and vert', danger = 'Hazards', route = 'Course and pickups';
const ladderHint = 'XYZ marks the top rung. Click the lower floor. Face the rails toward the approach and add a landing behind them.';
const swingHint = 'XYZ marks the overhead anchor. A 6 m rope hangs 2 m above the marked floor. Speed 0 uses a natural swing.';
const railHint = 'XYZ marks the centre at grind height. Yaw 0 runs along Z. Set travel above zero to move the rail.';
const vertHint = 'XYZ marks the floor. Set wall radius, arc, lip and deck. Use the coping switch for grind edges.';
const pathHint = 'XYZ marks the start. Double-click in a work view to move nodes, change heights and bend the path.';
const leg = LADDER.length;

export function enemyOffset(foe: CustomComponent['foe']): number {
  return foe === 'skimmer' || foe === 'railRider' ? 0 : .5;
}

export function makeEnemy(foe: NonNullable<CustomComponent['foe']>, p: Point): CustomComponent {
  return { t: 'enemy', p, foe, ...corridorLane(foe),
    ...(foe === 'runner' ? { yaw: 90 } : foe === 'sideswipe' ? { yaw: 180 } : {}) };
}

export function poolCycle(id: number): NonNullable<CustomComponent['tide']> {
  return { id, rise: 2, low: 3, travel: 2, high: 3, current: [1,0], wake: 18 };
}

const sheet: Shape = {
  t: 'mesh', doubleSided: true,
  vertices: [-6,0,6, 6,0,6, -6,0,-6, 6,0,-6], indices: [0,1,2, 1,3,2], uvs: [0,0, 1,0, 0,1, 1,1],
};
const water: Shape = { ...sheet, solid: false, materialStyle: 'water', color: '#58b9df' };
const pool: Shape = { ...water, swimDepth: 4 };
const panel: Shape = {
  ...sheet, solid: false, vertices: [-3,0,0, 3,0,0, -3,3,0, 3,3,0],
};

export const elementPresets = {
  switchCrate: preset('Triggered platforms', 'Yellow ! switch', 0,
    'Place the base. Hit this switch to reveal ungrouped outlines. Group it with its own platforms or crates to wire a separate switch.',
    { t: 'crate', kind: 'bang' }),
  switchPlatform: preset('Triggered platforms', 'Switch platform', .5,
    'Place the centre. Hit a yellow ! switch to turn this outline into a solid. Group the two pieces for a separate circuit.',
    () => ({ ...deckBlock(), color: '#dfac47', outline: true })),
  nitroSwitch: preset('Triggered platforms', 'Nitro ! switch', 0,
    'Place the base. Hit this green switch to detonate the remaining Nitro crates across the course.',
    { t: 'crate', kind: 'nitrobang' }),
  arrivalPlatform: preset('Triggered platforms', 'Rising platform', .5,
    'Place the centre of the finished deck. The rider crossing the trigger brings it into position. It becomes solid when it settles.',
    p => cueDeck('arrive',p)),
  withdrawWall: preset('Triggered platforms', 'Withdrawing wall', 2,
    'Place the centre of the closed wall. The trigger opens it once. Contact ends when it starts to leave.',
    p => cueDeck('withdraw',p)),
  temporaryPlatform: preset('Triggered platforms', 'Temporary platform', .5,
    'Place the centre of the landing. Set the arrival, solid time and departure. A boulder can knock it away early.',
    p => cueDeck('temporary',p)),
  burstFloor: preset('Triggered platforms', 'Breakaway floor', .5,
    'Place the block centre. A rider crossing the box starts the warning shake. Keep the trigger close to the floor.',
    p => cueDeck('burst',p)),
  ladder: preset(climb, 'Fixed ladder', leg, ladderHint, { t: 'ladder', len: leg }),
  ropeladder: preset(climb, 'Rope ladder', leg, ladderHint, { t: 'ropeladder', len: leg }),
  rigging: preset(climb, 'Climbing net · ship rigging', leg,
    'XYZ marks the top centre. Set width for sideways climbing. Swing amplitude 0 pins the net.',
    { t: 'rigging', len: leg, w: RIGGING.width }),
  ropeswing: preset(climb, 'Rope swing', 8, swingHint, { t: 'ropeswing', len: 6, amp: .85, speed: 0, phase: 0 }),
  ferryRope: preset(climb, 'Travelling rope swing', 8,
    'XYZ marks the anchor at mid-travel. Ferry range, speed and phase move it independently of the swing.',
    { t: 'ropeswing', len: 7, amp: .7, speed: 0, phase: 0, range: 5.5, axis: 'x', cycle: .45 }),
  rope: preset(climb, 'Grind rope · breakaway', 2.5,
    'XYZ marks the centre at post height. Grind along the rope until it snaps. It restrings itself.',
    { t: 'rope', len: 12, amp: 1.2, shake: 3 }),
  suspensionBridge: preset(climb, 'Suspension bridge', -.2,
    'Click the bank to align the walking surface. Depth sets the span along local Z. Both ends stay pinned while the boards flex under load.',
    p => {
      const c: CustomComponent = { t: 'platform', p, s: [3,.4,14], tex: 'plank' };
      return { ...c, bridgeSpan: deckPins(c) };
    }),

  sticky: preset(surface, 'Sticky floor · goo', .15,
    'XYZ marks the block centre. Sticky ground limits walking, crawling and board speed. Set its pace after placing.',
    { t: 'platform', s: [8, .3, 8], tex: 'goo', color: '#ffffff', groundSpeedLimit: 1.4 }),
  slowFloor: preset(surface, 'Slow floor · brake mat', .15,
    'XYZ marks the block centre. Limits ground speed without the sticky walk.',
    { t: 'platform', s: [8, .3, 8], tex: 'solid', color: '#79c1be', groundSpeedLimit: 4 }),
  raisedStep: preset(surface, 'Raised step', 1.15,
    'Place the base on the floor. The sides extend below the block to close gaps in uneven ground. Keep yaw in 90° steps.',
    { t: 'platform', s: [6, 2.3, 5], stepDepth: 1, tex: 'stone' }),
  crawlRoof: preset(surface, 'Crawl tunnel roof', 2.2,
    'Click a floor for 1.7 m of space under the block. The player must crawl through. Raise it for a slide or a standing gap.',
    { t: 'platform', s: [8, 1, 5], crawlUnder: true, tex: 'stone' }),
  metalBlock: preset(surface, 'Steel block', 0, 'XYZ marks the base of an unbreakable, crate-sized solid.', { t: 'metal' }),
  coastwall: preset('Walls', 'Continuous safety wall', 0,
    'XYZ marks the first foot. Double-click in a work view to bend the invisible boundary along the edge of the course.',
    { t: 'coastwall', pts: [[0,0],[0,-12]], w: .5, rise: 12 }),
  slopedWall: preset('Walls', 'Sloped wall', 0,
    'XYZ marks the first foot. Change the height at each end. Set one end to zero for a triangular wall.',
    { t: 'wallpath', pts: [[0,0],[0,-10]], w: 2, rise: 4, wallHeights: [.5,4], walkableTop: true }),
  water: preset(surface, 'Swimmable water', 0,
    'XYZ marks the waterline. Place over open space and set the swimming depth. Add banks for the way out.', pool),
  tidalPool: preset(surface, 'Tidal pool', 0,
    'XYZ marks low water. Choose the starting tide, rise, hold times and current. The cycle wakes as the player approaches.',
    { ...pool, tide: poolCycle(1) }),
  terrain: preset(surface, 'Rolling ground strip', 0, pathHint,
    { t: 'terrain', w: 12, amp: .45, berms: true, pts: [[0,0],[2.5,-14],[1,-28],[-2,-42],[-2.5,-56],[0,-70]] }),
  woodpath: preset(surface, 'Wood and bamboo path', 0, pathHint,
    { t: 'woodpath', w: 6, curve: 'spline', scaffold: true, supports: true, rails: true, spacing: .55, baySpacing: 4.5,
      supportDepth: 3, pts: [[0,0,0,0,0],[2,-12,0,1,3],[-1,-24,0,2.5,-3],[0,-36,0,3,0]], widths: [6,6.5,5.5,6] }),

  loop: preset(skate, 'Vertical loop', 0, 'XYZ marks the entry at floor height. Add a board run-up and a landing at the offset exit.', () => loop('vertical')),
  sideLoop: preset(skate, 'Side-scrolling loop', 0, 'XYZ marks the first foot. Align both lanes with an east or west travel zone. Yaw −90 enters east.', () => loop('side')),
  wallLoop: preset(skate, 'Banked wall loop', 0, 'XYZ marks the entry. The exit offset sets the change in height over one banked turn.', () => loop('wall')),
  halfpipe: preset(skate, 'Halfpipe', 0, vertHint, { t: 'vertramp', len: 36, rise: 6, w: 3, vkind: 'half' }),
  sidePipe: preset(skate, 'Side-on halfpipe', 0,
    'XYZ marks the floor. Add an east or west side-on zone and tune the walls individually. A radius of zero opens one end.',
    { t: 'vertramp', len: 10, rise: 5, w: 4, sideOn: true, vkind: 'half', deck: 2, wallRise: [5,5], wallDeck: [2,2] }),
  liftPipe: preset(skate, 'Lifting halfpipe', 2,
    'Click the low stop. XYZ marks the floor at mid-travel. This side-on halfpipe carries the player vertically.',
    { t: 'vertramp', len: 10, rise: 5, w: 4, sideOn: true, vkind: 'half', deck: 2, axis: 'y', amp: 2, speed: .6, rails: false }),
  quarterpipe: preset(skate, 'Quarter pipe', 0, vertHint, { t: 'vertramp', len: 30, rise: 6, w: 3, vkind: 'quarter' }),
  bowlCorner: preset(skate, 'Bowl corner', 0, 'XYZ marks the corner layout centre. Double-click to change the curve.',
    { t: 'vertramp', pts: [[-12,-12,0,0],[12,-12,10,0],[12,12,0,0]], rise: 6, w: 2, vkind: 'quarter', arc: 60, deck: 2.3 }),
  bowl: preset(skate, 'Bowl', 0, 'XYZ marks the layout centre. Double-click to move the pool corners.',
    { t: 'vertramp', pts: [[-13,-8,5,0],[13,-8,5,0],[13,8,5,0],[-13,8,5,0]], rise: 6, w: 2, vkind: 'quarter', arc: 60, deck: 2.3, closed: true }),

  rail: preset(grind, 'Grind rail', 1, railHint, { t: 'rail', len: 12, yaw: 0 }),
  movingRail: preset(grind, 'Moving rail', 1.7, railHint, { t: 'rail', len: 14, yaw: 0, axis: 'x', amp: 5, speed: .55, phase: 0 }),
  floatingRail: preset(grind, 'Floating rail', 1, 'XYZ marks the middle of the bar. Place 1 m above water and choose the current axis.',
    { t: 'rail', len: 10, floating: true, axis: 'x', amp: 6, speed: .6 }),
  turningRail: preset(grind, 'Rotating rail', 1, 'XYZ marks the pivot. Signed turn speed sets the direction in degrees per second.',
    { t: 'rail', len: 12, turning: { axis: [0,1,0], speed: 30 } }),
  trickrail: preset(grind, 'Trick rail', 1, 'XYZ marks the centre at grind height. Choose the trick needed to ride it.',
    { t: 'trickrail', len: 12, yaw: 0, trick: 'kick' }),
  trickgate: preset(grind, 'Trick gate', 3, 'XYZ marks the opening. Choose a trick and the opening radius.',
    { t: 'trickgate', s: [12,8,.6], trick: 'kick', radius: 2.2 }),
  grindosaurus: preset(grind, 'Grindosaurus · moving spine', 0,
    'XYZ marks the patrol centre. Grind the required fraction of the spine to defeat it. The body is lethal.',
    { t: 'grindosaurus', range: 4, speed: 1.5, coverage: .65, yaw: 0 }),

  enemy: preset(danger, 'Enemy patrol', enemyOffset('grunt'), 'Choose the enemy and check its reach. Aim rail riders at a grind line and skimmers at the waterline. Other enemies start 0.5 m above the marked floor.',
    p => makeEnemy('grunt', p)),
  thorn: preset(danger, 'Thorn cluster', 0,
    'XYZ marks the base. Thorns are visual. Place a smaller death pit inside the cluster for a lethal centre.',
    { t: 'thorn', s: [...THORN_DEFAULT_SIZE] }),
  bolt: preset(danger, 'Lightning strike', 0,
    'XYZ marks the impact. The runner entering the trigger zone starts the strike. Tune the warning ring, light and timing.',
    p => ({ t: 'bolt', cue: { by: 'runner', zone: [p[0],p[1]+10,p[2],40,40,1] }, bolt: { mark: 2.5 } })),
  deepWater: preset(danger, 'Deadly water', 0,
    'XYZ marks the waterline. Falling in costs a life. Choose Swim to turn this into a pool.',
    { ...water, lethal: true, color: '#245080' }),
  lava: preset(danger, 'Lava pool', 0,
    'XYZ marks the surface. Place over open space. Falling through the surface burns the player.',
    { ...sheet, solid: false, lethal: true, burns: true, tex: 'solid', color: '#ff6621', emissive: '#d83100' }),
  // Leave a small step above a clicked floor, so its original triangles
  // cannot tie the hazard on a downward ray. Explicit Y is always exact.
  deathFloor: preset(danger, 'Lethal floor', .03,
    'XYZ marks the landing. Touching the surface costs a life. Place slightly above any other ground.',
    { ...sheet, solid: true, lethal: true, color: '#ce365a', edgeGrinding: false }),
  returnFloor: preset(danger, 'Safe return floor', .03,
    'XYZ marks the landing. Breaks the combo and returns the player to safety without a death. Optionally choose a destination.',
    { ...sheet, solid: true, outOfBounds: true, color: '#7155b8', edgeGrinding: false }),
  glass: preset(danger, 'Breakable glass', 0,
    'XYZ marks the base. Run through the pane from either side to shatter it.',
    { ...panel, breakable: 'glass', color: '#71d6f5', opacity: .55 }),
  breakableSign: preset(danger, 'Breakable sign', 0,
    'XYZ marks the base. The boards splinter on contact without stopping the player.',
    { ...panel, breakable: 'sign', tex: 'plank', color: '#ffc46f' }),
  pit: preset(danger, 'Death pit', 0, 'XYZ marks the lethal pool. Leave the floor open above it.', { t: 'pit', s: [6,1,6] }),
  crusher: preset(danger, 'Crusher', 0, 'XYZ marks the floor under the press. Cycle and phase are in seconds.', { t: 'crusher', s: [4,3,3], cycle: 3.2, phase: 0 }),
  stone: preset(danger, 'Rolling boulder', 0, 'XYZ marks the patrol centre on the floor. Range is the distance to either end.', { t: 'stone', range: 20, speed: 6, radius: .9 }),
  routedStone: preset(danger, 'Triggered boulder', 0,
    'Place the start on the floor. The rock rolls once along the nodes after the rider crosses the trigger box.',
    ([x,y,z]) => ({ t: 'stone', speed: 8, radius: 1.5, pts: [[x,y,z],[x+10,y,z]],
      cue: { by: 'runner', zone: [x+5,y+1,z+6,6,5,4] } })),
  pendulum: preset(danger, 'Pendulum · climbable chain', 7, 'XYZ marks the pivot. Leave at least 4.7 m of chain for a grab above the ball.',
    { t: 'pendulum', len: 5, amp: 1, speed: 1.6, phase: 0 }),
  firetiki: preset(danger, 'Sweeping fire head', 0, 'XYZ marks the base. Set the fire reach, sweep and timing.',
    { t: 'firetiki', range: 7.1, amp: 28, cycle: 7.8, w: 1 }),
  torch: preset(danger, 'Torch', 0, 'XYZ marks the base. Change the post height and flame size.', { t: 'torch', rise: 2.2, w: 1 }),
  boardTrip: preset(danger, 'One-way board trip', 2,
    'XYZ marks the crossing line. Following the arrow knocks a rider off the board, including during hops and grinds. On foot the crossing is safe.',
    { t: 'tumblezone', checkpointTrip: true, s: [6,4,6], yaw: 0 }),
  tumblezone: preset(danger, 'Ragdoll zone', 2, 'XYZ marks the centre of the trigger volume.', { t: 'tumblezone', s: [6,4,6] }),

  checkpoint: preset(route, 'Checkpoint', .5, 'XYZ marks the crate centre. Set whether the player returns on a board.', { t: 'checkpoint' }),
  gate: preset(route, 'Finish gate', 0, 'XYZ marks the pad base. Choose a pad or doorway in the inspector. Placing moves the existing gate.', { t: 'gate' }),
  clock: preset(route, 'Time trial clock', 0, 'XYZ marks the floor. Placing moves the existing clock.', { t: 'clock' }),
  wumpa: preset(route, 'Wumpa fruit', 1.2, 'XYZ marks the fruit centre.', { t: 'wumpa' }),
  crystal: preset(route, 'Crystal', .5, 'XYZ marks the pickup. Replaces the existing crystal outside crystal trials.', { t: 'crystal' }),
  comboorb: preset(route, 'Combo orb', 0, 'XYZ marks the floor. Placing moves the secret combo activator.', { t: 'comboorb' }),
  colouredgem: preset(route, 'Coloured gem', 0,
    'XYZ marks the floor. A discovery is saved once per colour per course. Use a different colour for each secret.',
    { t: 'colouredgem', gemColour: 'yellow' }),
  bonusplatform: preset(route, 'Bonus entrance', 0,
    'XYZ marks the floor. Set where the player returns after the bonus. Placing moves the existing entrance.',
    p => ({ t: 'bonusplatform', to: [p[0],p[1],p[2]+4] })),
  returnportal: preset(route, 'Return portal', 0, 'XYZ marks the entrance. Set the exit coordinates separately.', p =>
    ({ t: 'returnportal', s: [3,4,1.2], to: [p[0],p[1],p[2]+12], exitYaw: 180, airOnly: false })),
  zone: preset(route, 'Travel zone', 0, 'XYZ marks the zone centre. Choose east or west for side scrolling.', { t: 'zone', s: [14,1,10], dir: 'E' }),
  sideZone: preset(route, 'Side-scrolling zone', 0,
    'XYZ marks the centre. The lane runs along X. Cover both feet of a side loop and allow space for the run-up.',
    { t: 'zone', s: [40,1,12], dir: 'E', sideOn: true }),
  camnode: preset(route, 'Camera node', 1.5, 'XYZ marks a point on the camera lane. Nodes link in course order.', { t: 'camnode' }),
  cameraView: preset(route, 'Follow camera volume', 3,
    'XYZ marks the centre. Aim from the eye to the target. The view follows the rider and leaves movement unchanged.',
    ([x,y,z]) => ({ t: 'camnode', cameraView: true, cameraPresentationOnly: true, s: [16,12,24], radius: 2,
      cameraPosition: [x,y+5,z+12], cameraTarget: [x,y-1,z], cameraFollowDistance: 13,
      cameraFollowTargetHeight: 2, cameraFov: 46 })),
  cameraTurn: preset(route, 'Camera turn volume', 3,
    'XYZ marks the centre. Inside, view yaw turns steering and the camera together. Blend distance softens the boundary.',
    { t: 'camnode', cameraView: true, s: [16,12,24], radius: 2, yaw: -90 }),
};

// Compile once for the catalogue or a nearby query. Keep literal names
// and aliases searchable while accepting "sticky floors" or "moving boxes".
export function pieceSearch(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean).map(word => {
    const single = word.endsWith('ies') ? word.slice(0,-3)+'y' :
      /(?:xes|ches|shes|sses)$/.test(word) ? word.slice(0,-2) :
      word.length > 3 && /[^s]s$/.test(word) ? word.slice(0,-1) : word;
    return [word,single];
  });
  return (candidate: string) => {
    const text = candidate.toLowerCase();
    return words.every(([word,single]) => text.includes(word) || text.includes(single));
  };
}

export type ElementPreset = keyof typeof elementPresets;
export function isElementPreset(value: unknown): value is ElementPreset {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(elementPresets, value);
}

// API callers sometimes describe the activity instead of the native file
// type. Keep one canonical key for help, previews, placement and selection.
export const elementAliases = {
  fixedLadder: 'ladder', ropeLadder: 'ropeladder', climbingNet: 'rigging',
  ropeSwing: 'ropeswing', grindRope: 'rope', ropeBridge: 'suspensionBridge',
  stickyFloor: 'sticky', goo: 'sticky', crawlTunnel: 'crawlRoof', swimmingPool: 'water',
  step: 'raisedStep', stair: 'raisedStep', stepBlock: 'raisedStep',
  verticalLoop: 'loop', halfPipe: 'halfpipe', quarterPipe: 'quarterpipe',
  movingRope: 'ferryRope', rotatingRail: 'turningRail', sideOnZone: 'sideZone',
  bonusPlatform: 'bonusplatform', colouredGem: 'colouredgem', coloredGem: 'colouredgem',
  lethalWater: 'deepWater', lavaPool: 'lava', lethalFloor: 'deathFloor', safeReturn: 'returnFloor',
  breakableGlass: 'glass', wedgeWall: 'slopedWall', checkpointTrip: 'boardTrip',
  safetyWall: 'coastwall', lightning: 'bolt', thorns: 'thorn',
  followCamera: 'cameraView', cameraZone: 'cameraTurn',
  triggeredBoulder: 'routedStone', boulder: 'stone',
  bang: 'switchCrate', nitrobang: 'nitroSwitch', outlinePlatform: 'switchPlatform',
  switchBridge: 'switchPlatform', ghostPlatform: 'switchPlatform',
  triggeredPlatform: 'arrivalPlatform', triggeredWall: 'withdrawWall', collapsingFloor: 'burstFloor',
} as const satisfies Record<string, ElementPreset>;

export function elementKey(value: unknown): ElementPreset | undefined {
  if (isElementPreset(value)) return value;
  if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(elementAliases,value))
    return elementAliases[value as keyof typeof elementAliases];
}

export function elementType(c: CustomComponent): ElementPreset | undefined {
  if (c.t === 'crate') return c.kind === 'bang' ? 'switchCrate' : c.kind === 'nitrobang' ? 'nitroSwitch' : undefined;
  if (c.outline && !c.cue && isDeckBlock(c)) return 'switchPlatform';
  const action = deckAction(c);
  if (action) return ({ arrive: 'arrivalPlatform', withdraw: 'withdrawWall', temporary: 'temporaryPlatform', burst: 'burstFloor' } as const)[action];
  if (c.t === 'stone' && c.cue) return 'routedStone';
  if (c.t === 'camnode' && c.cameraView) return c.cameraPosition || c.cameraPresentationOnly ? 'cameraView' : 'cameraTurn';
  if (c.t === 'metal') return 'metalBlock';
  if (c.t === 'tumblezone' && c.checkpointTrip) return 'boardTrip';
  if (c.t === 'wallpath' && c.wallHeights) return 'slopedWall';
  if (c.t === 'mesh') {
    if (c.breakable) return c.breakable === 'glass' ? 'glass' : 'breakableSign';
    if (c.burns) return 'lava';
    if (c.lethal) return c.solid === false ? 'deepWater' : 'deathFloor';
    if (c.outOfBounds) return 'returnFloor';
  }
  if (c.t === 'platform' || c.t === 'mesh') {
    if (c.bridgeSpan) return 'suspensionBridge';
    if (c.loopRadius !== undefined) return c.loopSide ? 'sideLoop' : c.loopKind === 'wall' ? 'wallLoop' : 'loop';
    if (c.swimDepth !== undefined) return c.tide ? 'tidalPool' : 'water';
    if (c.stepDepth !== undefined) return 'raisedStep';
    if (c.groundSpeedLimit !== undefined) return c.tex === 'goo' ? 'sticky' : 'slowFloor';
    if (c.crawlUnder) return 'crawlRoof';
  }
  if (c.t === 'zone' && c.sideOn) return 'sideZone';
  if (c.t === 'vertramp' && c.sideOn && c.vkind === 'half')
    return c.axis === 'y' && c.amp !== undefined ? 'liftPipe' : 'sidePipe';
  if (c.t === 'vertramp') return c.pts ? c.closed ? 'bowl' : 'bowlCorner' : c.vkind === 'half' ? 'halfpipe' : 'quarterpipe';
  if (c.t === 'ropeswing' && c.range) return 'ferryRope';
  if (c.t === 'rail') return c.turning ? 'turningRail' : c.floating ? 'floatingRail' : c.amp ? 'movingRail' : 'rail';
  return isElementPreset(c.t) ? c.t : undefined;
}
