import * as THREE from 'three';
import { CONST } from './tuning';
import { puffs } from './puffs';
import { sfx } from './audio';

/** Explosives in the ground, one by one. A field that carries a list of these never goes up as a whole: each charge
 * answers only the foot that lands on it, the blast of a neighbour, or the click of one it is wired to.
 *
 * TNT: a click, a beep, `fuse` seconds, a blast. What has clicked is lit red, all of it: that is the ground to get off.
 * NITRO: kills at the touch. It always shows green, whatever covers it.
 *
 * This file is the rule and nothing else: no picture is made here, and nothing here depends on one. The state is a
 * pure function of the fixed step, the body's position and the level data, so a run replays the same. */
export interface ChargeData {
  /** The point of the ground over it. */
  p: [number, number, number];
  /** Absent: TNT. 'dud': nothing under the plate; it gives a little under his foot and stays down. 'rotten': nothing explosive
   * either, and nothing that bears him: what lies there breaks at the touch, and he goes through it to whatever is below. */
  kind?: 'nitro' | 'dud' | 'rotten';
  /** How much of the bundle stands out of the ground, 0..1. 0 (default): only what covers it is seen. */
  show?: number;
  /** A bed of dug earth it lies under (metres, across and along): a foot well inside sets it off, one that clips the edge
   * does not. Absent: only a foot on the charge itself. */
  plate?: [number, number];
  /** What lies over the bed: a thing, a hand thick. Picture only: the same things lie on right beds and on wrong ones. Absent:
   * freshly dug earth. */
  cover?: ChargeCover;
  /** The cover itself, where it is not as large as the ground it answers for: how far to the right of `p` its middle is, and
   * its size across and along (metres). */
  lid?: [number, number, number];
  /** Goes off by itself, once, when the player first comes this near (metres): something has fallen on it. */
  wake?: number;
  /** Charges of one field that share a number are wired together: a foot on one lights them all, and they go as one.
   * What is lit is about to blow, all of it, and what is not is where to stand. (Without this a run straight across the
   * wrong ground is never caught: a blast is slower than he is.) */
  patch?: number;
  /** No bed is drawn for its plate: the level's own ground is what lies over it. */
  bare?: true;
  /** Too deep for a foot, and never drawn: it goes with its patch, or with a blast that reaches it, and then all its patch
   * goes with it. That is a cord under the ground: it carries fire from one place to another. */
  deep?: true;
  /** Nothing is drawn for it: the level shows by its own means what lies here. */
  drawn?: false;
  /** How the ground lies there: degrees about X and about Z. Picture only, for a heap on a slope. */
  tilt?: [number, number];
  /** The number (from 1) of a lamp of its field: as long as that one burns, its light drowns the green that comes from under this cover. */
  veil?: number;
}
/** (`stump` and `pallet` are things to stand on: what bears him there is a body of the level, for a plate is only a rule.) */
export type ChargeCover = 'hatch' | 'tray' | 'iron' | 'leaves' | 'slab' | 'stump' | 'pallet';
export const CHARGE_COVERS: readonly ChargeCover[] = ['hatch', 'tray', 'iron', 'leaves', 'slab', 'stump', 'pallet'];
export interface ChargeRules {
  /** Seconds from the click to the blast. */
  fuse?: number;
  /** So many metres on from where it clicked, over the same lit ground, and it goes off under him whatever time is left
   * (0, the default: only time counts). Whoever has slipped turns back and is safe; whoever runs on over it is not. */
  stride?: number;
  /** Seconds left to whoever comes down on it from a jump (default: as for a step). A mine is no place to jump about. */
  land?: number;
  /** Seconds a charge takes to answer a blast that reaches it. A tight bed of them goes off as a wave: this sets its pace. */
  ripple?: number;
  /** Radius of one blast (metres). It kills to half a metre beyond it. */
  blast?: number;
  /** Beyond that, how far the blast still knocks a body over without killing it. 0: not at all. */
  shove?: number;
}
export const CHARGE_RULES: Readonly<Required<ChargeRules>> = Object.freeze({ fuse: .9, stride: 0, land: Infinity, ripple: .1, blast: 1.7, shove: 1.6 });
export const MAX_CHARGES = 1600, MAX_LAMPS = 8;
/** So many metres before it a lamp that has gone out burns again, for whoever is taken back to a checkpoint or walks back himself. */
const LAMP_AGAIN = 10;

/** A lamp over a field (`lamps`). It goes out when he has come past it, and burns again when he is brought back to life. */
export interface FieldLamp { readonly field: number; readonly at: THREE.Vector3; /** Seconds since it went out; less than nothing: it burns. */ out: number }
export interface Charge {
  readonly index: number;
  readonly field: number;
  readonly data: ChargeData;
  readonly rules: Readonly<Required<ChargeRules>>;
  readonly pos: THREE.Vector3;
  readonly nitro: boolean;
  /** Nothing in it that goes off; and of those, the ones that break. */
  readonly dud: boolean; readonly rotten: boolean;
  /** Of its plate, what a foot sets off, from its middle: to -X, +X, -Z, +Z (metres). */
  readonly live: readonly [number, number, number, number];
  /** 'set': waiting. 'lit': it has clicked. 'spent': a crater. */
  state: 'set' | 'lit' | 'spent';
  /** Seconds left while lit; seconds since the blast once spent (counted for a few seconds only). */
  t: number;
  /** It clicked under his own foot (or plate), not from a neighbour. */
  stepped: boolean;
  /** He set it off on an earlier try: it stays marked until the course is begun again. */
  found: boolean;
  /** The lamp that hides its green (`veil`). */
  readonly lamp?: FieldLamp;
  /** Where his foot met it, if it is Nitro that lies about unseen (`drawn: false`): there it goes off, not in the middle of its plate. */
  blow?: THREE.Vector3;
}
export interface Explosion {
  center: THREE.Vector3; t: number; radius: number; safe: boolean; shove?: number; shoved?: boolean;
  /** A bed goes up as a whole, to its corners: half its size across and along. What was red is what kills, and nothing
   * beside it: `radius` is only what it takes along with it. */
  bed?: readonly [number, number];
}
/** Whether a body with its feet here is over a bed that is going up. `standing`: he has something under them. If that is
 * clear of the ground, a trunk that lies on it, then he is not on the bed at all. */
export function onBlownBed(ex: Explosion, feet: THREE.Vector3, standing: boolean): boolean {
  if (standing && feet.y - ex.center.y > .12) return false; // (the middle of a blast is .2 over its ground)
  return ex.bed !== undefined && Math.abs(feet.x - ex.center.x) <= ex.bed[0] && Math.abs(feet.z - ex.center.z) <= ex.bed[1] && Math.abs(feet.y - ex.center.y - .4) < 1.5;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export function validCharges(value: unknown): value is ChargeData[] {
  return Array.isArray(value) && value.length <= MAX_CHARGES && value.every(c => !!c && typeof c === 'object' &&
    Object.keys(c).every(k => ['p', 'kind', 'show', 'plate', 'cover', 'lid', 'wake', 'patch', 'bare', 'deep', 'drawn', 'tilt', 'veil'].includes(k)) && (c.veil === undefined || Number.isInteger(c.veil) && c.veil >= 1 && c.veil <= MAX_LAMPS && c.kind === 'nitro' && c.cover !== undefined) &&
    Array.isArray(c.p) && c.p.length === 3 && c.p.every((n: unknown) => finite(n) && Math.abs(n) <= 100000) &&
    (c.kind === undefined || c.kind === 'nitro' || (c.kind === 'dud' || c.kind === 'rotten') && c.plate !== undefined && c.patch === undefined && c.wake === undefined) && (c.show === undefined || finite(c.show) && c.show >= 0 && c.show <= 1) &&
    (c.cover === undefined || CHARGE_COVERS.includes(c.cover) && c.plate !== undefined && c.bare === undefined) &&
    (c.lid === undefined || c.cover !== undefined && Array.isArray(c.lid) && c.lid.length === 3 && c.lid.every((n: unknown) => finite(n) && Math.abs(n) <= 14) && c.lid[1] >= .5 && c.lid[2] >= .5) &&
    (c.bare === undefined || c.bare === true && c.plate !== undefined) &&
    (c.deep === undefined || c.deep === true && c.kind === undefined && c.plate === undefined && c.show === undefined && c.wake === undefined) &&
    (c.drawn === undefined || c.drawn === false) && (c.tilt === undefined || Array.isArray(c.tilt) && c.tilt.length === 2 && c.tilt.every((n: unknown) => finite(n) && Math.abs(n) <= 80)) &&
    (c.patch === undefined || Number.isInteger(c.patch) && c.patch >= 1 && c.patch <= 1000) &&
    (c.wake === undefined || finite(c.wake) && c.wake > 0 && c.wake <= 60) &&
    (c.plate === undefined || Array.isArray(c.plate) && c.plate.length === 2 && c.plate.every((n: unknown) => finite(n) && n >= 1.2 && n <= 14)));
}
export function validChargeRules(value: ChargeRules): boolean {
  const within = (v: number | undefined, low: number, high: number): boolean => v === undefined || finite(v) && v >= low && v <= high;
  return within(value.fuse, .2, 8) && within(value.stride, 0, 40) && within(value.land, 0, 8) && within(value.ripple, 0, 2) && within(value.blast, .5, 7) && within(value.shove, 0, 4);
}

/** A foot sets a charge off within this of its middle; a bundle's own half width and half a shoe. */
export const FOOT_REACH = .78;
/** So much of a bed's edge may be trodden on for nothing, where there is good ground beside it. Two wrong beds side by side
 * have no such seam between them: there is no line to run along. */
export const BED_EDGE = .4;
/** The crack between two beds that lie against each other belongs to both of them. */
const SEAM = .1;
/** Steps off the ground before his coming down on it is a landing (a kerb is not a jump). */
const ALOFT = 8;
/** How far a blast reaches past its own front to the next charge (as it does to a crate, level.ts). */
const CHAIN_REACH = .6;
const CLICK_HEARD = 40, BLAST_HEARD = 95;

export class BuriedCharges {
  readonly list: Charge[] = [];
  readonly lamps: FieldLamp[] = [];
  /** 0..1: what the blasts of this step shook the picture by (Level.takeCameraQuake). */
  quake = 0;
  /** How many tries each field has taken from him since the course was begun. */
  readonly falls = new Map<number, number>();
  private readonly listener = new THREE.Vector3(0, 0, 1e9);
  private readonly cells = new Map<number, Charge[]>();
  private burning: Charge[] = [];
  private smoke = 0;
  private lastBeep = 0;
  /** Direct hit by a pressure plate, Nitro or a live wire, checked by Player.blastCheck. */
  touched: Charge | null = null;
  /** Right covers in a row, for the scale they knock. */
  private rung = 0;
  /** Where he set foot on ground that has clicked, for as long as he has not left it; and for how many steps he has been off the ground. */
  private readonly trod = new THREE.Vector3(); private treading = false; private aloft = 0;

  add(field: number, charges: readonly ChargeData[], rules: ChargeRules, lamps: readonly (readonly [number, number, number])[] = []): void {
    const hung = lamps.map(([x, y, z]): FieldLamp => ({ field, at: new THREE.Vector3(x, y, z), out: -1 })); this.lamps.push(...hung);
    const own = { ...CHARGE_RULES, ...Object.fromEntries(Object.entries({ fuse: rules.fuse, stride: rules.stride, land: rules.land, ripple: rules.ripple, blast: rules.blast, shove: rules.shove }).filter(([, v]) => v !== undefined)) };
    // (which sides of a wrong bed have another wrong bed against them)
    const wrong = charges.filter(c => c.plate && c.kind !== 'dud' && c.kind !== 'rotten' && !c.deep), live = (c: ChargeData): [number, number, number, number] => {
      if (!c.plate) return [0, 0, 0, 0];
      const [w, d] = [c.plate[0] / 2, c.plate[1] / 2]; if (c.kind === 'rotten') return [w, w, d, d]; // (nobody stands on the edge of what does not bear him)
      const against = (dx: number, dz: number): boolean => wrong.some(o => o !== c && Math.abs(o.p[1] - c.p[1]) < .5 &&
        Math.abs(o.p[0] - c.p[0] - dx * (w + o.plate![0] / 2)) < (dx ? .3 : Math.min(w, o.plate![0] / 2)) && Math.abs(o.p[2] - c.p[2] - dz * (d + o.plate![1] / 2)) < (dz ? .3 : Math.min(d, o.plate![1] / 2)));
      return [w + (against(-1, 0) ? SEAM : -BED_EDGE), w + (against(1, 0) ? SEAM : -BED_EDGE), d + (against(0, -1) ? SEAM : -BED_EDGE), d + (against(0, 1) ? SEAM : -BED_EDGE)];
    };
    for (const data of charges) {
      const charge: Charge = { index: this.list.length, field, data, rules: own, pos: new THREE.Vector3(...data.p), nitro: data.kind === 'nitro', dud: data.kind === 'dud' || data.kind === 'rotten', rotten: data.kind === 'rotten', live: live(data), state: 'set', t: 0, stepped: false, found: false, ...(data.veil ? { lamp: hung[data.veil - 1] } : {}) };
      this.list.push(charge);
      // Metres of the course to a cell: a step asks two or three of them, not the whole wood.
      const cell = Math.floor(charge.pos.z / CELL);
      (this.cells.get(cell) ?? this.cells.set(cell, []).get(cell)!).push(charge);
    }
  }
  /** How much of its fuse is left to a field that has been lit, 0..1; null: nobody has touched it, or it has gone. */
  fuse(field: number): number | null {
    for (const charge of this.burning) if (charge.field === field && charge.state === 'lit') return Math.min(1, charge.t / charge.rules.fuse);
    return null;
  }
  /** Whether all that was buried in a field has gone off. */
  gone(field: number): boolean {
    let any = false;
    for (const charge of this.list) if (charge.field === field && !charge.dud) { if (charge.state !== 'spent') return false; any = true; }
    return any;
  }
  private near(z: number, reach: number, visit: (charge: Charge) => void): void {
    for (let c = Math.floor((z - reach) / CELL); c <= Math.floor((z + reach) / CELL); c++) for (const charge of this.cells.get(c) ?? []) visit(charge);
  }

  /** The click. A second cause can only bring the blast forward. */
  light(charge: Charge, seconds: number, stepped = false): void {
    if (charge.state === 'spent' || charge.dud) return;
    if (charge.state === 'lit') { charge.t = Math.min(charge.t, seconds); return; }
    charge.state = 'lit'; charge.t = seconds; charge.stepped = stepped;
    this.burning.push(charge);
    if (!stepped && (seconds <= .2 || charge.data.patch !== undefined)) return;
    if (stepped || charge.data.wake !== undefined) sfx.withGain(this.gain(charge.pos, CLICK_HEARD), () => { clickSound(); sfx.play('tntCount', .8, 1.25); });
    puffs.burst('dustLand', charge.pos.x, charge.pos.y + .05, charge.pos.z, { count: 4, strength: .7, surface: 'dirt', groundY: charge.pos.y });
  }

  /** His foot is on it. */
  private step(charge: Charge, landed: boolean, pos: THREE.Vector3): void {
    if (charge.dud) {
      charge.state = 'spent'; charge.t = 0; charge.stepped = true; this.burning.push(charge);
      if (charge.rotten) {
        this.rung = 0; puffs.burst('crateSmash', charge.pos.x, charge.pos.y - .1, charge.pos.z, { count: 12, strength: .8 });
        sfx.withGain(this.gain(charge.pos, CLICK_HEARD), () => sfx.play('crateBreak1', .7, .72));
        return;
      }
      puffs.burst('dustLand', charge.pos.x, charge.pos.y + .08, charge.pos.z, { count: 3, strength: .5, surface: 'dirt', groundY: charge.pos.y });
      this.knock();
      return;
    }
    this.rung = 0;
    if (charge.nitro) { if (charge.data.drawn === false) charge.blow = pos.clone().setY(charge.pos.y); this.light(charge, 0, true); this.touched = charge; return; }
    const seconds = landed ? Math.min(charge.rules.fuse, charge.rules.land) : charge.rules.fuse;
    this.light(charge, seconds, true);
    this.wired(charge, seconds);
  }
  /** He is still on ground that has clicked. He may turn back; too far on over it, or down on it from a jump, and it goes. */
  private tread(charge: Charge, pos: THREE.Vector3, landed: boolean): void {
    if (!this.treading) { this.treading = true; this.trod.copy(pos); }
    const { stride, land } = charge.rules, left = stride > 0 && Math.hypot(pos.x - this.trod.x, pos.z - this.trod.z) >= stride ? 0 : landed ? land : Infinity;
    if (left < charge.t) for (const other of this.burning) if (other === charge || other.state === 'lit' && other.field === charge.field && other.data.patch !== undefined && other.data.patch === charge.data.patch) other.t = Math.min(other.t, left);
  }
  /** He is on a rail that is wired to its field: what lies beside it clicks, all along it, and goes as one. Hopping off it on to
   * another in time is as good as a step back; so far on along it, and it goes under him whatever time is left. */
  wire(field: number, beside: (at: THREE.Vector3) => boolean, pos: THREE.Vector3): void {
    let lit: Charge | null = null;
    for (const charge of this.list) if (charge.field === field && !charge.dud && !charge.data.deep && beside(charge.pos)) {
      // Raised footing normally shelters him from a bed. A wired pipe carries the
      // blast for as long as it is live, even if he stood still through the fuse.
      if (charge.state === 'spent') {
        if (charge.t <= CONST.blastGrow + .05) this.touched = charge;
        continue;
      }
      if (charge.state === 'set') this.light(charge, charge.rules.fuse, lit === null);
      if (!lit || charge.pos.distanceToSquared(pos) < lit.pos.distanceToSquared(pos)) lit = charge;
    }
    if (!lit) return;
    // (the catch itself draws him on to the rail by up to two metres: that is not a way he has gone)
    if (++this.wiredFor === 4) this.wiredAt.copy(pos);
    if (lit.rules.stride > 0 && this.wiredFor > 4 && this.wiredAt.distanceTo(pos) >= lit.rules.stride) { for (const charge of this.burning) if (charge.field === field && charge.state === 'lit') charge.t = 0; this.touched = lit; }
  }
  /** Where he got on to a wired rail, for as long as he is on it. */
  private readonly wiredAt = new THREE.Vector3(); private wiredFor = 0;
  unwire(): void { this.wiredFor = 0; }
  /** Lights all that hangs on the same wire. */
  private wired(charge: Charge, seconds: number): void {
    if (charge.data.patch !== undefined) for (const other of this.list)
      if (other.field === charge.field && other.data.patch === charge.data.patch && other.state === 'set') this.light(other, seconds);
  }

  /** What his feet meet on this step, along the whole of the way they went. `height` is that of his soles. */
  contact(pos: THREE.Vector3, previous: THREE.Vector3, grounded: boolean, tumbling: boolean): void {
    this.listener.copy(pos); this.touched = null;
    const landed = grounded && this.aloft >= ALOFT; this.aloft = grounded ? 0 : this.aloft + 1;
    for (const charge of this.list) if (charge.data.wake !== undefined && charge.state === 'set' &&
      Math.hypot(charge.pos.x - pos.x, charge.pos.z - pos.z) < charge.data.wake) this.light(charge, charge.rules.fuse);
    for (const lamp of this.lamps) if (lamp.out < 0 ? pos.z < lamp.at.z : pos.z > lamp.at.z + LAMP_AGAIN) { lamp.out = lamp.out < 0 ? 0 : -1; if (lamp.out === 0 && pos.z > lamp.at.z - 12) this.hiss(); }
    // A body thrown about is not a foot: a fall off a rail is not answered with a second one.
    if (tumbling) return;
    let red: Charge | null = null;
    const dx = pos.x - previous.x, dz = pos.z - previous.z, run = dx * dx + dz * dz, jumped = run > 9; // (put somewhere, not moved there)
    this.near((pos.z + previous.z) / 2, Math.abs(dz) / 2 + 7, charge => {
      if (charge.state === 'spent' || charge.data.deep || charge.state === 'lit' && (!charge.data.plate || red)) return;
      const over = pos.y - charge.pos.y, top = (charge.data.show ?? 0) * 1.1;
      if (over < -.6 || over > (grounded ? Math.max(.32, top) : top)) return;
      const plate = charge.data.plate;
      if (plate) {
        // A plate is wide: where he stands is enough, and the way there is sampled for a fast board.
        const [left, right, ahead, behind] = charge.live, on = (x: number, z: number): boolean => x >= -left && x <= right && z >= -ahead && z <= behind;
        if (charge.state === 'lit') { if (on(pos.x - charge.pos.x, pos.z - charge.pos.z)) red = charge; return; }
        const n = jumped ? 1 : Math.max(1, Math.ceil(Math.sqrt(run) / .4));
        for (let i = 1; i <= n; i++) {
          const u = jumped ? 1 : i / n;
          if (on(previous.x + dx * u - charge.pos.x, previous.z + dz * u - charge.pos.z)) { this.step(charge, landed, pos); if (!charge.dud) red = charge; return; }
        }
        return;
      }
      const u = run > 0 && !jumped ? THREE.MathUtils.clamp(((charge.pos.x - previous.x) * dx + (charge.pos.z - previous.z) * dz) / run, 0, 1) : 1;
      const x = previous.x + dx * u - charge.pos.x, z = previous.z + dz * u - charge.pos.z;
      if (x * x + z * z <= FOOT_REACH * FOOT_REACH) this.step(charge, landed, pos);
    });
    if (red) this.tread(red, pos, landed);
    else if (grounded) this.treading = false; // (in the air he may yet come down on it again)
    else if (this.treading) this.leap(pos);
  }
  /** He has jumped off ground that has clicked, and is in the air over it. Back or aside that is as good as a step; but so far on
   * over it, it goes under him as it would under his feet. */
  private leap(pos: THREE.Vector3): void {
    this.near(pos.z, 7, charge => {
      const { stride } = charge.rules, [left, right, ahead, behind] = charge.live, x = pos.x - charge.pos.x, z = pos.z - charge.pos.z;
      if (this.touched || charge.state !== 'lit' || !charge.data.plate || charge.nitro || !stride || Math.hypot(pos.x - this.trod.x, pos.z - this.trod.z) < stride || pos.y < charge.pos.y || pos.y > charge.pos.y + 12) return;
      if (x < -left || x > right || z < -ahead || z > behind) return;
      for (const other of this.burning) if (other === charge || other.state === 'lit' && other.field === charge.field && other.data.patch !== undefined && other.data.patch === charge.data.patch) other.t = 0;
      this.touched = charge;
    });
  }

  update(dt: number, explosions: Explosion[], eruption?: (charge: Charge) => void): void {
    for (const ex of explosions) {
      if (ex.t > CONST.blastGrow + .05) continue;
      const reach = ex.radius * Math.min(1, ex.t / CONST.blastGrow) + CHAIN_REACH;
      this.near(ex.center.z, reach, charge => {
        if (charge.state !== 'set' || charge.dud || charge.pos.distanceTo(ex.center) >= reach) return;
        this.light(charge, charge.rules.ripple);
        if (charge.data.deep) this.wired(charge, charge.rules.ripple);
      });
    }
    if (this.burning.length) {
      const still: Charge[] = [];
      // (in the order they were lit; one that is lit by these is seen on the next step)
      for (const charge of this.burning) {
        if (charge.state === 'spent') { if ((charge.t += dt) < 6) still.push(charge); continue; }
        const before = charge.t; charge.t -= dt;
        if (charge.t > 1e-9) {
          if (charge.stepped && before > .3 && charge.t <= .3) this.beep(charge);
          still.push(charge); continue;
        }
        charge.state = 'spent'; charge.t = 0; still.push(charge);
        explosions.push({ center: (charge.blow ?? charge.pos).clone().setY(charge.pos.y + .2), t: 0, radius: charge.rules.blast, safe: false, shove: charge.rules.shove, ...(charge.data.plate && !charge.nitro ? { bed: [charge.data.plate[0] / 2 + SEAM, charge.data.plate[1] / 2 + SEAM] as const } : {}) });
        this.boom(charge); eruption?.(charge);
      }
      this.burning = still;
    }
    for (const lamp of this.lamps) if (lamp.out >= 0) lamp.out += dt;
    this.smoke = Math.max(0, this.smoke - dt * 26); this.lastBeep = Math.max(0, this.lastBeep - dt);
  }
  /** A lamp goes out: a breath, and the glass ticks as it cools. */
  private hiss(): void {
    sfx.synth('lampOut', (ctx, out, now) => {
      const n = Math.floor(ctx.sampleRate * .5), noise = ctx.createBuffer(1, n, ctx.sampleRate), data = noise.getChannelData(0); for (let i = 0; i < n; i++) data[i] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * (1 - i / n) ** 2;
      const breath = ctx.createBufferSource(), band = ctx.createBiquadFilter(), level = ctx.createGain(); breath.buffer = noise; band.type = 'bandpass'; band.frequency.setValueAtTime(3200, now); band.frequency.exponentialRampToValueAtTime(700, now + .4); band.Q.value = .8;
      level.gain.setValueAtTime(.5, now); level.gain.exponentialRampToValueAtTime(.001, now + .48); breath.connect(band); band.connect(level); level.connect(out); breath.start(now);
      for (const [after, tone] of [[.3, 2900], [.62, 2500], [1.05, 2700]]) { const tick = ctx.createOscillator(), g = ctx.createGain(); tick.type = 'triangle'; tick.frequency.value = tone; g.gain.setValueAtTime(.12, now + after); g.gain.exponentialRampToValueAtTime(.0008, now + after + .05); tick.connect(g); g.connect(out); tick.start(now + after); tick.stop(now + after + .06); }
      return 1.2;
    }, .8);
  }
  /** How much of its green is to be seen, 0..1: next to nothing while its lamp burns, all of it half a second after that has gone out. */
  static seen({ lamp }: Charge): number { return !lamp ? 1 : lamp.out < 0 ? VEILED : Math.min(1, VEILED + lamp.out / .55); }
  /** Right ground gives a little under his foot and knocks, as a length of bamboo does: each in a row a step higher than the last. */
  private knock(): void {
    const scale = [0, 2, 5, 7, 9, 12, 14, 17], note = 246.94 * 2 ** (scale[Math.min(this.rung++, scale.length - 1)] / 12);
    sfx.synth('safeGround', (ctx, out, now) => {
      for (const [partial, loud, long] of [[1, .42, .3], [2.76, .16, .11], [5.4, .07, .045]]) {
        const tone = ctx.createOscillator(), level = ctx.createGain();
        tone.type = 'sine'; tone.frequency.setValueAtTime(note * partial * 1.04, now); tone.frequency.exponentialRampToValueAtTime(note * partial, now + .03);
        level.gain.setValueAtTime(.0001, now); level.gain.exponentialRampToValueAtTime(loud, now + .004); level.gain.exponentialRampToValueAtTime(.0004, now + long);
        tone.connect(level); level.connect(out); tone.start(now); tone.stop(now + long + .02);
      }
      return .34;
    }, .8);
  }
  private gain(at: THREE.Vector3, heard: number): number {
    return THREE.MathUtils.clamp(1 - at.distanceTo(this.listener) / heard, 0, 1) ** 1.6;
  }
  private beep(charge: Charge): void {
    if (this.lastBeep > 0) return;
    this.lastBeep = .08; sfx.withGain(this.gain(charge.pos, CLICK_HEARD), () => sfx.play('tntCount2', .8, 1.4));
  }
  private boom(charge: Charge): void {
    const { x, y, z } = charge.blow ?? charge.pos, near = Math.hypot(x - this.listener.x, y - this.listener.y, z - this.listener.z);
    // (a great one is felt further off, sounds deeper, and fills the whole of its reach with fire)
    const great = THREE.MathUtils.clamp(charge.rules.blast / 1.9, 1, 3.5);
    this.quake = Math.max(this.quake, Math.min(1, .62 * great) * THREE.MathUtils.clamp(1 - near / (26 * great), 0, 1));
    sfx.withGain(this.gain(charge.pos, BLAST_HEARD), () => sfx.play('tntBoom', .9, (charge.nitro ? 1.12 : .96) / great ** .45));
    // The puff pool is shared by everything on the screen: a wave of blasts takes less each, the first ones the most.
    const share = THREE.MathUtils.clamp(1 - this.smoke / 14, .22, 1); this.smoke += 1;
    puffs.burst(charge.nitro ? 'boomNitro' : 'boomTnt', x, y + .55 * great, z, { count: Math.round(16 * share), strength: .95 * great ** .8 });
    puffs.burst('dustLandHeavy', x, y + .1, z, { count: Math.round(7 * share), strength: 1.7, surface: 'dirt', groundY: y });
  }

  /** What has gone off by now, for a checkpoint to keep: and with it all that is bound to go in the same chain. Whoever takes
   * his checkpoint while a belt is still going up must not come back to the half of it, with nothing left to light it by.
   * (What burns on a fuse of its own has not happened yet, and is whole again.) */
  banked(explosions: readonly Explosion[]): boolean[] {
    const gone = this.list.map(charge => charge.state === 'spent'), front: { at: THREE.Vector3; reach: number }[] = [];
    const take = (charge: Charge): void => {
      if (gone[charge.index] || charge.dud) return;
      gone[charge.index] = true; front.push({ at: charge.pos, reach: charge.rules.blast + CHAIN_REACH });
      if (charge.data.deep && charge.data.patch !== undefined) for (const other of this.list) if (other.field === charge.field && other.data.patch === charge.data.patch) take(other);
    };
    for (const ex of explosions) if (ex.t <= CONST.blastGrow + .05) front.push({ at: ex.center, reach: ex.radius + CHAIN_REACH });
    for (const charge of this.burning) if (charge.state === 'lit' && charge.data.patch === undefined && charge.t <= charge.rules.ripple + .02) take(charge);
    for (let next = front.pop(); next; next = front.pop()) { const { at, reach } = next; this.near(at.z, reach, charge => { if (charge.pos.distanceTo(at) < reach) take(charge); }); }
    return gone;
  }
  /** Back to life at a checkpoint: what was a crater when it was banked still is. What he found with his feet is marked. */
  /** A live edit rebuilds the course, sometimes inserting charges before an
   * active fuse. Preserve each unchanged charge once, in ignition order, and
   * return its old index for checkpoint banks. Never reuse the old objects. */
  inheritPlaytestState(previous: BuriedCharges): number[] {
    const byPlace = new Map<string, Charge[]>();
    const key = (c: Charge) => c.field + "/" + JSON.stringify(c.data);
    for (const c of previous.list) {
      const id = key(c), entries = byPlace.get(id);
      if (entries) entries.push(c); else byPlace.set(id, [c]);
    }
    const matched = new Map<Charge, Charge>();
    const indices = this.list.map(c => {
      const old = byPlace.get(key(c))?.shift();
      if (!old) return -1;
      matched.set(old, c);
      c.state = old.state; c.t = old.t; c.stepped = old.stepped; c.found = old.found;
      c.blow = old.blow?.clone();
      if (previous.falls.has(c.field)) this.falls.set(c.field, previous.falls.get(c.field)!);
      return old.index;
    });
    for (const lamp of this.lamps) {
      const old = previous.lamps.find(l => lamp.field === l.field && lamp.at.equals(l.at));
      if (old) lamp.out = old.out;
    }
    this.burning = previous.burning.flatMap(old => matched.get(old) ?? []);
    this.touched = previous.touched && matched.get(previous.touched) || null;
    this.listener.copy(previous.listener);
    this.aloft = previous.aloft;
    if (this.burning.some(c => c.state === 'lit')) {
      this.trod.copy(previous.trod); this.treading = previous.treading;
      this.wiredAt.copy(previous.wiredAt); this.wiredFor = previous.wiredFor;
    }
    return indices;
  }

  reset(hard: boolean, banked?: readonly boolean[], fell?: number): void {
    if (hard) this.falls.clear();
    else {
      const fields = new Set(this.list.filter(charge => charge.stepped && !charge.dud && charge.state !== 'set' && !banked?.[charge.index]).map(charge => charge.field));
      if (fell !== undefined) fields.add(fell); // (he lit a box and stood too near it, or fell)
      for (const field of fields) this.falls.set(field, (this.falls.get(field) ?? 0) + 1);
    }
    this.list.forEach((charge, i) => {
      charge.found = !hard && (!charge.dud || charge.rotten) && (charge.found || charge.stepped);
      charge.stepped = false; charge.blow = undefined;
      charge.state = !hard && banked?.[i] ? 'spent' : 'set'; charge.t = charge.state === 'spent' ? 6 : 0;
    });
    this.burning = []; this.quake = 0; this.smoke = 0; this.lastBeep = 0; this.rung = 0; this.touched = null; this.treading = false; this.aloft = 0; this.wiredFor = 0; for (const lamp of this.lamps) lamp.out = -1;
  }
}
/** (never quite nothing: it always glows) */
const VEILED = .05;
const CELL = 8;
/** The plate going down under a foot: two hard ticks of a sprung lid. */
function clickSound(): void {
  sfx.synth('mineClick', (ctx, out, now) => {
    for (const [after, from, to] of [[0, 2300, 420], [.045, 1500, 240]]) {
      const tick = ctx.createOscillator(), level = ctx.createGain(), at = now + after;
      tick.type = 'square'; tick.frequency.setValueAtTime(from, at); tick.frequency.exponentialRampToValueAtTime(to, at + .028);
      level.gain.setValueAtTime(.4, at); level.gain.exponentialRampToValueAtTime(.001, at + .05);
      tick.connect(level); level.connect(out); tick.start(at); tick.stop(at + .06);
    }
    return .12;
  }, .8);
}
