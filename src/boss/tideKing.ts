import * as THREE from 'three';
import { KingActor } from './tideActing';
import { snore } from './tideActsSeat';
import { KING_RIG } from './tideKingBody';
import { KING_MEASURES, KingRig } from './tideKingRig';
import type { RigSpec } from './tideProxy';
import { BAND_RIG, Crown, HEAP_RIG, Heap, KingStaff, PIECE_RIGS, STAFF_RIG } from './tideRegalia';
import { SkinSlot } from './tideSkin';
import type { TidePart, TideScene } from './tideTypes';

/** The rigs that are made here, for the review page and for whoever models a skin. */
export const RIGS: readonly RigSpec[] = [KING_RIG, STAFF_RIG, BAND_RIG, ...PIECE_RIGS, HEAP_RIG];

/** How far over the water he is wet (m), and how long it takes him to dry (s); and how white a blow makes him, and how fast that goes (per second). */
const SPLASH = .3, DRIES = 14, WHITE = .32, FADES = 8;
/** His staff is hot for as long as it hurts, which is while it goes round: how long before that it begins to glow (s), how much of its own colour is gone then, and the two oranges it
 * beats between, those of everything here that hurts. */
const HOT = { warms: .55, all: .88, low: [1, .17, .006], high: [1, .3, .03] } as const;
/** What of him is open lights up in the colour of a chance: how far round it (m), and how brightly. */
const OPENS = { r: 2.1, light: .85 };
/** The rider is never lost behind him: how high up on the rider the middle of what has to be seen is (m), how much of the king goes for it, and how fast it does (per second). */
const THROUGH = { up: 1.15, all: .84, fast: 9 };

/** THE KING as he is seen: his body, and everything that is his. He reads the fight and nothing reads him. */
export class TideKing implements TidePart {
  readonly root = new THREE.Group();
  readonly rig = new KingRig();
  readonly ready: Promise<void>;
  private readonly slot = new SkinSlot(KING_RIG, this.rig.set);
  private readonly actor = new KingActor(this.rig);
  private readonly staff = new KingStaff(); private readonly crown = new Crown(); private readonly heap = new Heap();
  /** The water's line on him: where it is now, where it has been (level space), and how wet he still is up to there. */
  private readonly line = new THREE.Vector3(-99, -99, 0);
  /** Where he is open, and how plainly it shows. */
  private readonly open = new THREE.Vector4();
  /** How far up on him it has been, as he is measured on his feet (m). */
  private soaked = 0;
  /** The rider, a step ago and now, and how much of the king there has to be seen through (w). */
  private readonly before = new THREE.Vector4(0, 0, 0, 0); private readonly now = new THREE.Vector4(0, 0, 0, 0);

  constructor() {
    this.root.name = 'The king'; this.root.add(this.rig.set.object, this.staff.set.object, this.crown.root, this.heap.set.object); this.wets();
    this.ready = Promise.all([this.slot.ready, this.staff.slot.ready, this.crown.ready, this.heap.slot.ready]).then(() => this.wets());
  }

  update(dt: number, scene: TideScene): void { this.step(dt, scene, false); }
  cut(scene: TideScene): void { this.step(1 / 60, scene, true); }
  private step(dt: number, scene: TideScene, first: boolean): void {
    const { king: k, water } = scene, { rig, staff, slot: { flash }, line } = this; this.root.visible = k.shown;
    const cut = this.actor.step(dt, scene, first);
    staff.shown = k.staff !== 'gone' || this.actor.adrift; staff.step(dt, rig, cut); this.heats(scene); this.crown.step(dt, rig, scene, first, cut); this.heap.step(dt, scene, k.act === 'heap' ? snore(k.t) : 0, first);
    // (what is a line round his middle when he stands in it was one round his chest when he sat)
    const soles = rig.set.p[rig.set.id('pelvis')].y - KING_MEASURES.hips; if (first) this.soaked = line.z = 0;
    if (water.level > k.at.y - .05) { this.soaked = Math.max(this.soaked, water.level - soles + SPLASH); line.z = 1; } else if ((line.z = Math.max(0, line.z - dt / DRIES)) === 0) this.soaked = 0;
    line.x = water.level; line.y = soles + this.soaked;
    if (k.open !== 'no') { this.open.x = k.openAt.x; this.open.y = k.openAt.y; this.open.z = k.openAt.z; }
    // (it breathes, and flickers when it is nearly over)
    const shows = k.open === 'no' ? 0 : OPENS.light * (k.openFor > 0 && k.openFor < .6 ? .55 + .45 * Math.sin(scene.time * 30) : .7 + .3 * Math.sin(scene.time * 9));
    this.open.w = first ? shows : this.open.w + THREE.MathUtils.clamp(shows - this.open.w, -dt * 9, dt * 9);
    flash.w = first ? 0 : scene.events.some(e => e.kind === 'hit') ? WHITE : Math.max(0, flash.w - FADES * WHITE * dt);
    const { before, now } = this, { at, alive } = scene.rider, sees = alive ? THROUGH.all : 0; before.copy(now); now.set(at.x, at.y + THROUGH.up, at.z, first ? sees : now.w + THREE.MathUtils.clamp(sees - now.w, -dt * THROUGH.fast, dt * THROUGH.fast)); if (first) before.copy(now);
  }

  /** Orange from the one step to the other in which it can hurt; and by the end of his winding up it is nearly that already, so that nobody has to be hit to know. */
  private heats({ king: { act, t, span }, time }: TideScene): void {
    const heat = act === 'sweep' ? 1 : act === 'sweepUp' ? THREE.MathUtils.smoothstep(t, span - HOT.warms, span) * .85 : 0, beat = heat * (.5 + .5 * Math.sin(time * 34)), { low, high } = HOT;
    this.staff.slot.flash.set(low[0], low[1] + (high[1] - low[1]) * beat, low[2] + (high[2] - low[2]) * beat, HOT.all * heat);
  }

  present(alpha: number): void {
    if (!this.root.visible) return;
    for (const { veil } of [this.slot, this.staff.slot, ...this.crown.slots]) veil.lerpVectors(this.before, this.now, alpha);
    this.rig.set.present(alpha); if (this.staff.shown) this.staff.set.present(alpha); this.crown.present(alpha); if (this.heap.shown) this.heap.set.present(alpha);
  }

  /** Whatever he has on is darker where it is wet, and has a ragged edge there; and lights up where he is open. */
  private wets(): void {
    const { line, open } = this;
    for (const material of this.slot.meshes.flatMap(m => m.material)) {
      if (material.userData.wets) continue; material.userData.wets = true; const paint = material.onBeforeCompile, key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        paint.call(material, shader, renderer); shader.uniforms.tideLine = { value: line }; shader.uniforms.tideOpen = { value: open };
        shader.vertexShader = `varying vec3 vTide;\n${shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvTide = (modelMatrix * vec4(transformed, 1.)).xyz;')}`;
        shader.fragmentShader = `uniform vec3 tideLine; uniform vec4 tideOpen;\nvarying vec3 vTide;\n${shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float tideNear = 1. - smoothstep(0., ${OPENS.r.toFixed(1)}, distance(vTide, tideOpen.xyz)); totalEmissiveRadiance += vec3(.016, .5, .72) * tideOpen.w * tideNear * sqrt(tideNear);`).replace('#include <color_fragment>', `#include <color_fragment>
          float tideUp = vTide.y + .05 * sin(vTide.x * 6. + 1.7 * sin(vTide.z * 5.)), tideWet = max(1. - smoothstep(-.06, .06, tideUp - tideLine.x), tideLine.z * (1. - smoothstep(-.14, .14, tideUp - tideLine.y)));
          diffuseColor.rgb *= mix(vec3(1.), vec3(.55, .6, .68), tideWet);`)}`;
      };
      material.customProgramCacheKey = () => `${key}-wet`; material.needsUpdate = true;
    }
  }

  dispose(): void { this.slot.dispose(); this.rig.set.dispose(); this.staff.dispose(); this.crown.dispose(); this.heap.dispose(); this.root.removeFromParent(); }
}
