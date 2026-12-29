import * as THREE from 'three';
import type { EncounterMood } from './encounter';
import { clamp, lerp, smooth } from './gorgonKit';
import { REAP, reaping, rad, type HankFight, type Note } from './hankFight';
import type { Part, Stage } from './hankStage';
import { hisPole, MayfieldFarm, solidMaterial } from './mayfieldFarm';
import { MayfieldSky, type Hour } from './mayfieldSky';
import { FIELD, FIRST_HEDGE, MayfieldWheat, WHEAT } from './mayfieldWheat';

// MAYFIELD: the land, the sky and the light. Farm country, going by for as long as the fight lasts: a road through wheat with the
// wind on it, and an hour of the day for every stop. It is laid out in the world and not round the rider, so that what is at a place
// is always there; what has gone by is stood up again further on.
//
// The sky and the lamps are in mayfieldSky, the ground and the wheat in mayfieldWheat, and what stands in it in mayfieldFarm. Here
// they are told how the fight stands: which hour it is, who has been through the wheat, and where his pole is.
//
// His pole is seen from the first second. It is at the end of the road; the hills go down to where it is, the light is brightest over
// it, and nothing grows round it.

/** Each stop's light comes on in so many seconds; and the evening, once he has been thrown. */
const TURN = 6, CLEARS = 2.5;

export class Mayfield implements Part {
  readonly root = new THREE.Group();
  readonly sky: MayfieldSky; readonly wheat: MayfieldWheat; readonly farm: MayfieldFarm;
  /** His pole, and the light that comes down on it. */
  private readonly pole: THREE.Mesh; private readonly shaft: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly lens = new THREE.Vector3(); private readonly poleAt = new THREE.Vector3(); private poleFrom = 0; private poleT = 9; private poleWas = 0;
  /** He has been thrown: it is evening, and stays so. */
  private done = false; private doneT = 0;

  constructor(private readonly stage: Stage) {
    this.root.name = 'Mayfield'; stage.field.add(this.root);
    this.sky = new MayfieldSky(this.root); this.wheat = new MayfieldWheat(this.root, this.sky); this.farm = new MayfieldFarm(this.root, this.wheat.u);
    this.pole = new THREE.Mesh(hisPole(), solidMaterial(this.wheat.u, .45)); this.pole.name = 'His pole'; this.pole.raycast = () => { /* it is his */ }; this.root.add(this.pole);
    this.shaft = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 9.5, 120, 28, 1, true).translate(0, 60, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uLit: { value: 0 } },
      vertexShader: 'varying vec3 vN, vV; varying float vUp; void main(){ vUp = uv.y; vec4 at = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -at.xyz; gl_Position = projectionMatrix * at; }',
      fragmentShader: `uniform float uLit; varying vec3 vN, vV; varying float vUp; void main(){ vec3 n = normalize(vN), v = normalize(vV); float f = abs(dot(normalize(n.xz), normalize(v.xz))); gl_FragColor = vec4(1., .88, .62, uLit * .66 * f * f * smoothstep(1., .3, vUp) * (.5 + .5 * smoothstep(0., .05, vUp)));
        #include <colorspace_fragment>
      }` }));
    this.shaft.name = 'The light on it'; this.shaft.frustumCulled = false; this.shaft.visible = false; this.shaft.renderOrder = 3; this.shaft.raycast = () => { /* light */ }; this.shaft.userData.noShadow = true; this.shaft.rotation.set(-.20, 0, -.17); this.root.add(this.shaft);
  }

  get lighting(): EncounterMood { return this.sky.mood; }

  reset(fight: HankFight): void {
    const s = this.stage, stop = clamp(fight.stop, 0, 3) as Hour; this.sky.set(stop); this.wheat.clear(s.z, stop); this.farm.reset(); this.wheat.patch.set(stop === 1 ? s.z + 80 : -1e6, -1e6); this.poleT = 9; this.poleWas = s.pole.z - s.z; this.done = false; this.doneT = 0; this.present(1);
  }

  step(dt: number, fight: HankFight, notes: readonly Note[]): void {
    const s = this.stage, thrown = this.done ||= fight.thrown < 90, hour = (thrown ? 4 : clamp(fight.stop, 0, 3)) as Hour; if (thrown) this.doneT += dt;
    if (hour !== this.sky.hour) {
      // (the next field begins at its hedge, further on than anybody looks)
      const line = FIRST_HEDGE - Math.ceil((FIRST_HEDGE - (s.z - 170)) / (FIELD / 2)) * (FIELD / 2);
      if (hour === 1) this.wheat.patch.set(line, -1e6); else if (this.sky.hour === 1) this.wheat.patch.y = line;
      this.sky.turn(hour, thrown ? CLEARS : TURN);
    }
    this.sky.tear = clamp(this.doneT / CLEARS, 0, 1);
    for (const n of notes) if (n.say === 'bolt') this.sky.strike(n.side * 16);
    this.sky.step(dt); this.wheat.step(dt, this.sky.now.wind, s.z); this.farm.step(dt, this.sky.now.wind); this.tread(fight);
    // His pole is nearer all at once, when he is thrown at it: it is made to look like the haste he goes there in.
    const off = s.pole.z - s.z; if (off - this.poleWas > 20) { this.poleFrom = this.poleWas; this.poleT = 0; } this.poleWas = off; this.poleT += dt;
  }

  /** Who goes through the wheat, or low over it, and what they leave behind them. (The straw that flies is thrown up by whoever throws it.) */
  private tread(fight: HankFight): void {
    const s = this.stage, h = fight.hank, marks = this.wheat.marks, r = s.rider, there = (name: string, inside?: string): THREE.Object3D | null => { const o = s.carriage.getObjectByName(name); return (inside ? o?.getObjectByName(inside) : o) ?? null; };
    if (!this.done) {
      // His plank is where it is drawn, which is not always just where the rules have him.
      if (this.plank === undefined) { this.plank = there('hank plank'); this.blade = there('hank scythe', 'socket:tip'); }
      const riding = fight.act === 'ride' || fight.act === 'post' || fight.act === 'notice' || fight.act === 'cheer', soles = h.y - 1.3;
      if (this.plank?.visible && riding && soles < 1) marks.press(this.plank.position.x, s.z + this.plank.position.z, .66, 1, 0, -1);
      else if (soles < 3.4) marks.press(h.x, s.z + h.z, soles < .9 ? .62 : 1.1, soles < .9 ? 1 : .5 * (1 - soles / 3.4), 0, -1);
      // His scythe does what it was made for.
      if (fight.act === 'reap') {
        const a = rad(reaping(fight.actT / REAP.seconds)) * fight.side, tip = this.blade?.matrixWorld.elements, x = tip ? tip[12] : fight.side * REAP.out + REAP.far * Math.sin(a), y = tip ? tip[13] : REAP.high - REAP.far * Math.cos(a);
        if (y < 1.2) marks.press(x, s.z + h.z, 1, 1, -fight.side, -.5);
      }
    }
    if (Math.abs(r.x) > WHEAT - .4 && r.y < 2.6) marks.press(r.x, s.z, r.y < 1 ? .5 : .9, clamp(1.15 - r.y * .4, 0, 1), 0, -1);
  }
  private plank: THREE.Object3D | null | undefined = undefined; private blade: THREE.Object3D | null = null;

  present(alpha: number): void {
    // (the lens is where it was a moment ago; unless it has been put somewhere else since, and then it is behind him)
    const s = this.stage, near = this.done || Math.abs(s.lens.z - s.drawnZ - 13) < 40, at = this.lens.set(near ? s.lens.x : 0, near ? s.lens.y : 5, near ? s.lens.z : s.drawnZ + 12), pole = this.poleAt.copy(s.pole);
    if (this.poleT < .7) pole.z = lerp(s.drawnZ + this.poleFrom, s.pole.z, smooth(this.poleT / .7));
    this.sky.present(alpha, Math.atan2(pole.x - at.x, at.z - pole.z) * 57.29578); this.farm.present(alpha, at.z, this.wheat.patch);
    if (this.farm.moved) { this.wheat.yards(this.farm.yards); this.farm.moved = false; }
    // (while it still goes along with him, and is near enough for that to be seen, it takes no bare ground along)
    this.wheat.present(alpha, this.sky, at, pole, this.done ? smooth(this.doneT / .5) : smooth((at.z - pole.z - 115) / 40), this.done ? 3 : s.aspect);
    // (from a third of a mile off it is drawn a good deal bigger than it is, or nobody would know that it was there)
    this.pole.position.copy(pole); this.pole.scale.setScalar(1 + 2.1 * smooth((at.z - pole.z - 90) / 270));
    this.shaft.visible = this.sky.tear > 0; this.shaft.position.copy(pole); this.shaft.material.uniforms.uLit.value = smooth((this.sky.tear - .06) / .32) * smooth((Math.hypot(at.x - pole.x, at.z - pole.z) - 8) / 26);
  }

  dispose(): void { this.wheat.marks.map.dispose(); this.sky.dispose(); this.root.removeFromParent(); }
}
