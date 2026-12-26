import * as THREE from 'three';
import type { Enemy } from '../level';
import { BEATS } from './tactics';
import { ease } from './motion';

const HOT = new THREE.Color(0xff6331), GOLD = new THREE.Color(0xffc332), LIGHT = new THREE.Color(0xfff6ba);
const SAND = new THREE.Color(0xda8c46), INK = new THREE.Color(0x552132);
const FOAM = new THREE.Color(0xb8fffa);
const TAU = Math.PI * 2;

/** One world-space draw, only for the duration of a tell or ground strike.
 * A tightening broken circle locks into a solid rim. Expanding shock fronts
 * leave a hollow centre. Neither needs a HUD, text or colour recognition. */
export class EnemySignal {
  private readonly positions = new THREE.BufferAttribute(new Float32Array(900 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly colours = new THREE.BufferAttribute(new Float32Array(900 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  }));
  private count = 0;

  constructor(root: THREE.Object3D) {
    this.mesh.name = 'Enemy ground signal';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.geometry.setAttribute('position', this.positions);
    this.mesh.geometry.setAttribute('color', this.colours);
    root.add(this.mesh);
  }

  private point(theta: number, radius: number, height: number, colour: THREE.Color, alpha: number): void {
    this.positions.setXYZ(this.count, radius * Math.sin(theta), height, radius * Math.cos(theta));
    this.colours.setXYZW(this.count++, colour.r, colour.g, colour.b, alpha);
  }

  private band(inner: number, outer: number, colour: THREE.Color, opacity: number,
    phase = 0, gaps = false, rise = 0, fade = 1): void {
    for (let i = 0; i < 36; i++) {
      if (gaps && i % 6 === 0) continue;
      const a = i * TAU / 36 + phase, b = a + TAU / 36;
      this.point(a, inner, 0, colour, opacity * fade);
      this.point(a, outer, rise, colour, opacity);
      this.point(b, outer, rise, colour, opacity);
      this.point(a, inner, 0, colour, opacity * fade);
      this.point(b, outer, rise, colour, opacity);
      this.point(b, inner, 0, colour, opacity * fade);
    }
  }

  hide(): void { this.mesh.visible = false; }
  get visible(): boolean { return this.mesh.visible; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }

  private show(at: THREE.Vector3, y: number): void {
    this.mesh.visible = this.count > 0;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(at).setY(y + .036);
    this.mesh.geometry.setDrawRange(0, this.count);
    this.positions.needsUpdate = this.colours.needsUpdate = true;
  }

  update(e: Pick<Enemy,'kind'|'state'|'stateT'|'mind'|'baseY'|'group'|'fish'|'alive'|'asleep'>): void {
    if (!e.alive || e.asleep) { this.hide(); return; }
    this.count = 0;
    const { kind, state, stateT: t, mind: m } = e;
    const p = this.mesh.position;
    p.copy(e.group.position).setY(e.baseY);
    if (kind === 'leaper' && state==='spout' && e.fish) {
      p.y=e.fish.water;
      this.band(.18,.43,FOAM,.95,t*6,true,t*3);
      this.band(.42,.79,FOAM,.6,t*4,true,.1);
    } else if (kind === 'skimmer') {
      const flare = state === 'flare';
      if (flare) {
        p.copy(m.target);
        const r = .68 + .46 * (1 - m.warning);
        this.band(r - .1, r, GOLD, .97, -t * 3, true, .07);
        this.band(.67, .72, LIGHT, .86);
      } else {
        const u = (t * (state === 'rush' ? 3 : 1.45)) % 1;
        const r = .49 + .67 * u;
        this.band(r - .062, r, FOAM, .9 * (1 - u), t, true, .03);
        this.band(.38, .44, FOAM, .6, -t * 2, true, .055);
      }
    } else if (kind === 'burrower' && (state === 'buried' || state === 'tremor' || state === 'erupt' || state === 'sink')) {
      const erupts = state === 'erupt', strength = m.warning;
      const r = erupts ? .85 + t * 2 : .76 + strength * .22;
      const alpha = erupts ? 1 - ease(t / BEATS.burrower.erupt) : 1;
      this.band(0, r, INK, .45 * alpha, 0, false, 0, .25);
      this.band(r - .18, r, SAND, .94 * alpha, 0, true, .065);
      for (let i = 0; i < 12; i++) {
        const a = TAU * i / 12, lift = erupts ? .65 * Math.sin(t * 8.6) : .08 + strength * (.26 + .14 * Math.sin(i * 4 + t * 22));
        this.point(a - .22, r - .21, .02, SAND, alpha);
        this.point(a, r - .03, lift, LIGHT, alpha);
        this.point(a + .17, r, .02, SAND, alpha);
      }
    } else if (kind === 'pulse' && state === 'wave' || kind === 'mortar' && state === 'burst') {
      if (kind === 'mortar') p.copy(m.target);
      const r = m.radius;
      if (r > 0) {
        this.band(Math.max(0, r - (kind === 'mortar' ? r : .35)), r, HOT, .92, 0, false, .12, .12);
        this.band(r * .94, r, LIGHT, .95, 0, false, .13);
        this.band(r, r + .05, GOLD, .45, t * 2, true, .26);
      }
    } else {
      const mortar = kind === 'mortar' && (state === 'charge' || state === 'fire' || state === 'flight');
      const pulse = kind === 'pulse' && state === 'brace';
      const trap = kind === 'dropper' && (state === 'lock' || state === 'drop');
      if (mortar || pulse || trap) {
        p.copy(m.target);
        const r = mortar ? BEATS.mortar.radius : pulse ? 1.08 : .76;
        const u = state === 'charge' || state === 'brace' || state === 'lock' ? m.warning : 1;
        const inside = (.72 - u * .62) * r;
        this.band(0, r, INK, .32, 0, false, 0, .2);
        this.band(r - .13, r, u > .8 ? HOT : GOLD, .97, t * 2, u < .8);
        this.band(r - .04, r, LIGHT, .9);
        this.band(inside - .035, inside + .035, LIGHT, .85, -t, true);
      }
    }
    this.show(p, p.y);
  }
}
