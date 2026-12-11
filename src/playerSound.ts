import type { Mesh, Object3D } from 'three';
import { sfx } from './audio';
import type { SurfaceKind } from './puffs';

export type ContactMaterial =
  | Exclude<SurfaceKind, 'generic'>
  | 'asphalt'
  | 'mud'
  | 'ice'
  | 'cloud'
  | 'water'
  | 'rubber';

interface Support {
  mesh?: Object3D;
  name?: string;
  surface?: SurfaceKind;
  crate?: { metal?: boolean; metalBounce?: boolean; bang?: boolean; nitroBang?: boolean };
  beachSand?: boolean;
  sticky?: boolean;
  iceWalk?: boolean;
  trampolineRim?: boolean;
  trampolineBounce?: number;
}

// Separate from friction and particle colours. Never interpret "office" as ice,
// "trail" as rail or a jungle-themed concrete platform as a bed of leaves.
function texture(label: string): ContactMaterial | undefined {
  const s = label.toLowerCase().replace(/[_-]/g, ' ');
  if (/\b(ice|frost|glacier|frozen|icy)\b/.test(s)) return 'ice';
  if (/\b(snow|powder)\b/.test(s)) return 'snow';
  if (/\b(mud|goo|slime|tar|sticky|swamp)\b/.test(s)) return 'mud';
  if (
    /\b(timber|boardwalk|wood\w*|planks?|bamboo|cedar|bark|raft|weave|logs?|plywood|parquet|trunk|rope|crate)\b/.test(
      s,
    )
  )
    return 'wood';
  if (/\b(steel|metal\w*|rail|iron|alloy|grate|mesh plate|tin|aluminium|copper)\b/.test(s)) return 'metal';
  if (
    /\b(stone\w*|basalt|brick\w*|rock\w*|limestone|granite|marble|flagstone|masonry|sunstone|bedrock|terracotta|cobble\w*|sandstone|cliff|slate|temple)\b/.test(
      s,
    )
  )
    return 'stone';
  if (/\b(sand|sandy|dune|beach)\b/.test(s)) return 'sand';
  if (/\b(dirt|trail|path|soil|gravel|earth|clay|dust|loam)\b/.test(s)) return 'dirt';
  if (/\b(asphalt|tarmac|blacktop)\b/.test(s)) return 'asphalt';
  if (/\b(concrete|cement|pavement|paving|plaster|stucco|checker|bath|tile\w*|fiberglass|glass)\b/.test(s))
    return 'concrete';
  if (/\b(jungle|turf|grass\w*|lawn|moss\w*|foliage|leaves|fairway|hedge)\b/.test(s)) return 'grass';
  if (/\b(rubber|cushion|trampoline|tyre|tire)\b/.test(s)) return 'rubber';
  if (/\b(cloud|clouds|cloudroad)\b/.test(s)) return 'cloud';
}

const known = new Map<string, ContactMaterial | undefined>();
function identify(name?: string) {
  if (!name) return;
  if (known.has(name)) return known.get(name);
  const result = texture(name);
  if (known.size >= 512) known.clear();
  known.set(name, result);
  return result;
}

export function contactMaterial(hit?: Support | null, wet = false): ContactMaterial {
  if (wet) return 'water';
  if (!hit) return 'concrete';
  const mesh = hit.mesh;
  if (mesh?.userData.cloudRoad) return 'cloud';
  if (hit.crate)
    return hit.crate.metal || hit.crate.metalBounce || hit.crate.bang || hit.crate.nitroBang
      ? 'metal'
      : 'wood';
  if (hit.sticky) return 'mud';
  if (hit.beachSand) return 'sand';
  if (hit.iceWalk) return 'ice';
  if (hit.trampolineRim) return 'metal';
  if (hit.trampolineBounce !== undefined) return 'rubber';
  const mat = (mesh as Mesh | undefined)?.material;
  const tag = mesh?.userData.surfaceKind;
  const painted =
    identify(typeof tag === 'string' ? tag : undefined) ??
    identify((Array.isArray(mat) ? mat.find((m) => m.userData.texKind) : mat)?.userData.texKind);
  return (
    painted ??
    identify(mesh?.userData.soundTexture) ??
    identify(hit.name ?? mesh?.name) ??
    (hit.surface === 'generic' ? undefined : hit.surface) ??
    'concrete'
  );
}

// Audio events never consume the simulation's random stream.
export class PlayerSound {
  private voice = 0;
  private impact = 0;
  private lastSupport: ContactMaterial = 'concrete';

  reset(): void {
    this.lastSupport = 'concrete';
  }

  reaction(strong: boolean): void {
    this.voice = (this.voice + 1) % 3;
    sfx.play((strong ? 'yelp' : 'grunt') + (1 + this.voice), strong ? 0.71 : 0.58, 1, 0.034);
  }

  hit(surface: ContactMaterial, force: number, heavy = false): void {
    const level = Math.min(1, Math.max(0.05, force));
    const kind = heavy ? 'fall' : 'run' + (this.impact++ % 3);
    sfx.play(surface + '.' + kind, level * 0.75, heavy ? 1.1 - level * 0.21 : 1, 0.043);
  }

  // The hero owns these channels. The caller has already excluded kart control,
  // menus and spectator actors. Coyote gaps retain the last wheel material.
  mix(frame: {
    material: ContactMaterial | null;
    speed: number;
    roll: boolean;
    braking: boolean;
    grind: 'rope' | ContactMaterial | null;
    scrape: boolean;
    wall: ContactMaterial | null;
    swim: boolean;
    wind: number;
    kite: boolean;
    mud: number;
  }): void {
    if (frame.material) this.lastSupport = frame.material;
    const s = this.lastSupport,
      speed = Math.abs(frame.speed),
      velocity = Math.min(1, speed / 32);
    const grit = frame.grind;
    sfx.setLoop('skate', s + '.roll', frame.roll, 0.14 + 0.4 * Math.sqrt(velocity), 0.68 + velocity * 0.88);
    sfx.setLoop(
      'grind',
      grit === 'rope' ? 'ropeSlide' : !grit || grit === 'metal' ? 'truckGrind' : grit + '.scrape',
      !!grit,
      0.29 + 0.26 * velocity,
      0.78 + 0.58 * velocity,
    );
    sfx.setLoop('tail-scrape', s + '.scrape', frame.braking, 0.14 + 0.29 * velocity, 0.7 + 0.46 * velocity);
    sfx.setLoop(
      'body-drag',
      s + '.scrape',
      frame.scrape && speed > 0.35,
      0.12 + 0.39 * Math.sqrt(velocity),
      0.71 + 0.64 * velocity,
    );
    sfx.setLoop(
      'wallride',
      (frame.wall ?? 'concrete') + '.roll',
      !!frame.wall,
      0.31 + 0.17 * velocity,
      1.04 + 0.45 * velocity,
    );
    sfx.setLoop('kite-scrape', 'metal.scrape', frame.kite, 0.38, 0.76);
    sfx.setLoop(
      'swim',
      'swimWake',
      frame.swim && speed > 0.35,
      0.08 + 0.045 * Math.min(5, speed),
      0.7 + velocity * 3,
    );
    sfx.setLoop('air-rush', 'windRush', frame.wind > 0, frame.wind * 0.28, 0.75 + frame.wind * 0.58);
    sfx.setLoop('mud-rev', 'mud.scrape', frame.mud > 0.04, frame.mud * 0.33, 0.62 + frame.mud * 0.93);
  }
}
