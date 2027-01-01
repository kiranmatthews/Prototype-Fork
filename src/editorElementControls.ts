import { CARRIED_KINDS, FOLLOWS_LANE_FLOOR, type CustomComponent, type CustomLevelData } from './level';
import { deckPins, loopProfile, poolCycle, selfPinned, setLoopProfile } from './editorElements';
import { deckAction, setDeckAction } from './editorCues';
import { ENEMY_KINDS } from './enemies/types';
import { ENEMY_ROSTER } from './enemies/catalog';
import { corridorLane } from './enemies/corridor';
import { COLOURED_GEMS, isColouredGemColour } from './colouredGems';
import { ICE_SURFACE, SLIPPERY_COMPONENT_TYPES } from './surfaceBehavior';
import { DECK_TRICKS } from './skateTricks';
import { meshScenerySolid } from './worldSurfaceBinding';

// Keep the order explicit. A selector can reveal a flag, and a flag can
// reveal numeric rows. The inspector and the page API share these setters.
export const elementChoices = ['surface','waterUse','waterMotion','tidePool','minefieldTrap','landings','breakable','loopKind','vkind','dir','trick','turnAxis','gemColour','foe','carry',
  'patrolAxis','deckAction','trigger','visit','ease','leaves','finishStyle','structureStyle'] as const;
export const elementFlags = [
  'solidCollision','outline','strapped','concealed','sticky','slippery','customIceGrip','gravitySlide','ledgeGrab','feetOnly','crawlUnder','stepBlock','edgeGrinding',
  'lethal','outOfBounds','fixedReturn','slopedTop','checkpointTrip','solidSides','sweptLanding','ridgeGrinding',
  'gravityTrack','skateCamera','loopSide','suspended','floating','carvedLog','trip',
  'vert','sideOn','pipeLift','separateWalls','fatalOnFoot','hangLock',
  'scaffold','supports','rails','berms','boards','airOnly','omni','aloft','terrainSupports',
  'fixedFoot','cameraCutaway','coping','beachSand','doubleSided','fog','castShadow',
  'changeMovement','cameraFollowCourse','cameraKeepDistance','cameraTelephoto','cameraEaseSteps',
  'cold','hiddenUntilTriggered','stayInZone','gone','timedExit','openFloor',
] as const;
export type ElementFlag = typeof elementFlags[number];
export type ElementChoice = typeof elementChoices[number];
type Toggle = { value: boolean; set: (on: boolean) => void };
type Selector = { value: string; choices: string[]; set: (choice: string) => void };
function selector<T extends string>(value: T, choices: T[], set: (value: T) => void): Selector {
  return { value, choices, set(input) {
    const match = choices.find(key => key === input);
    if (!match) throw new Error('Choose one of ' + choices.join(', '));
    set(match);
  } };
}

function clearIce(c: CustomComponent) {
  delete c.slip;
  delete c.iceGrip;
  delete c.slipGravity;
}
function setFloor(c: CustomComponent, mode: 'normal' | 'slow' | 'sticky' | 'ice') {
  if (mode !== 'ice') clearIce(c);
  if (mode === 'normal' || mode === 'ice') delete c.groundSpeedLimit;
  if (mode === 'sticky') {
    c.groundSpeedLimit = 1.4;
    c.tex = 'goo';
    c.color = '#ffffff';
  } else if (mode === 'ice') {
    c.slip = true;
    c.tex = 'ice';
    c.color = ICE_SURFACE.color;
  } else {
    if (mode === 'slow') c.groundSpeedLimit ??= 2.4;
    if (c.tex === 'goo' || c.tex === 'ice') {
      if (c.tex === 'ice' && c.color === ICE_SURFACE.color) delete c.color;
      delete c.tex;
    }
  }
}

// A loop's analytical contact is always active. Preserve the authored
// triangles when converting to an outline or scenery, releasing the ride.
function clearLoopProfile(c: CustomComponent) {
  delete c.loopRadius; delete c.loopOffset; delete c.loopSide; delete c.loopKind;
}

/** A material change and a collision edit must clear the same contact rules. */
export function makeMeshScenery(c: CustomComponent) {
  c.solid = false;
  delete c.outline; delete c.solidSides; delete c.sweptLanding; delete c.ridgeGrinding;
  delete c.groundSpeedLimit; delete c.slip; delete c.iceGrip; delete c.slipGravity; delete c.feetOnly;
  delete c.gravityTrack; delete c.skateCamera; delete c.outOfBounds; delete c.lethal;
  delete c.burns; delete c.to; delete c.exitYaw;
  if (c.materialStyle !== 'water' && c.materialStyle !== 'jungle-stream') delete c.swimDepth;
  clearLoopProfile(c);
}

function makeMeshSolid(c: CustomComponent) {
  c.solid = true; c.scenerySolid = true;
  delete c.burns; delete c.swimDepth;
  if (['water','jungle-stream','lime-water'].includes(c.materialStyle ?? '')) delete c.materialStyle;
}

export function canUseSidePipe(c: CustomComponent): boolean {
  const turn = c.vkind === 'half' && !c.lipRise ? 90 : 180;
  return !c.pts && c.vert !== false && (c.arc ?? 90) === 90 && !c.outerBank && (c.yaw ?? 0) % turn === 0;
}

export function tideCrateKind(kind: CustomComponent['kind']): boolean {
  return !kind || kind === 'wood' || kind === 'nitro' || kind === 'tnt';
}

// Stops are offsets from the dry home. Keep new stops close to that home,
// first downstream, then around it. Re-linking never resets authored stops.
function setLandings(drift: NonNullable<CustomComponent['drift']>, count: number, pools: CustomComponent[]) {
  const spec = pools.find(c => c.tide?.id === drift.pool)!.tide!;
  const [x, z] = spec.current;
  const length = Math.hypot(x, z);
  const dx = length ? 2 * x / length : 2, dz = length ? 2 * z / length : 0;
  const offsets = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
  drift.stops.splice(count - 1);
  while (drift.stops.length < count - 1) {
    const [along, across] = offsets[drift.stops.length];
    drift.stops.push([along * dx - across * dz, along * dz + across * dx]);
  }
}

export function elementControls(c: CustomComponent, data?: Partial<Pick<CustomLevelData,'toonPark'|'skatepark'|'components'|'minefields'|'encounter'|'downhill'>>) {
  const flags: Partial<Record<ElementFlag, Toggle>> = {};
  if (c.t === 'decor' && (c.dkind === 'roofedtemple' || (c.dkind === 'hollowcavebore' && c.pts?.length)))
    flags.openFloor = { value: !!c.openFloor, set(on) { if (on) c.openFloor = true; else delete c.openFloor; } };
  const choices: Partial<Record<ElementChoice, Selector>> = {};
  if (c.t === 'rail' && !c.turning && data?.minefields?.length) {
    choices.minefieldTrap = selector(c.minefieldTrap ? String(c.minefieldTrap) : 'off',
      ['off', ...data.minefields.map(f => String(f.id))], value => {
        if (value === 'off') delete c.minefieldTrap;
        else c.minefieldTrap = Number(value);
      });
  }
  if (c.t === 'stone' && !c.cue)
    choices.patrolAxis = selector(c.axis === 'x' ? 'x' : 'z', ['x','z'], value => { c.axis = value; });
  if (c.t === 'mesh' && c.cue) {
    const cue = c.cue, action = deckAction(c);
    if (action) choices.deckAction = selector(action, ['arrive','withdraw','temporary','burst'], value => setDeckAction(c,value));
    if (!cue.holds) choices.trigger = selector(cue.by, ['runner','boulder','blast','checkpoint'], value => {
      cue.by = value;
      if (!cue.zone && (value === 'runner' || value === 'checkpoint'))
        cue.zone = [c.p[0],c.p[1]+1,c.p[2],6,5,4];
    });
    if (cue.from || cue.to) choices.ease = selector(cue.ease ?? 'fall', ['fall','slide','launch','linear'], value => { cue.ease = value; });
    if (cue.from && cue.to)
      choices.leaves = selector(cue.leaves ?? cue.ease ?? 'fall', ['fall','slide','launch','linear'], value => { cue.leaves = value; });
    if (cue.from && (cue.to || cue.burst !== undefined))
      flags.timedExit = { value: cue.lasts !== undefined, set(on) {
        if (on) cue.lasts ??= 3; else delete cue.lasts;
      }};
    if ((cue.from || c.solid === false) && !cue.holds)
      flags.hiddenUntilTriggered = { value: !!cue.hidden, set(on) {
        if (on) cue.hidden = true; else delete cue.hidden;
      }};
    if (cue.to && !c.invisible) flags.gone = { value: !!cue.gone, set(on) {
      if (on) cue.gone = true; else delete cue.gone;
    }};
  }
  if (c.cue && c.t !== 'stone')
    choices.visit = selector(c.cue.visit ?? 'every', ['every','first','again'], value => {
      if (value === 'every') delete c.cue!.visit;
      else c.cue!.visit = value;
    });
  if (c.t === 'bolt' || c.t === 'torch' || (c.t === 'stone' && c.cue)) {
    const bolt = c.bolt;
    const options: ('runner'|'boulder'|'beat'|'always')[] = ['runner','boulder'];
    if (bolt) options.push('beat');
    if (c.t === 'torch') options.unshift('always');
    choices.trigger = selector(c.cue?.by === 'runner' || c.cue?.by === 'boulder' ? c.cue.by : bolt ? 'beat' : 'always',
      options, value => {
        if (value === 'always' || value === 'beat') {
          delete c.cue;
          delete c.cold;
          if (bolt) { delete bolt.still; bolt.every = 4; }
          return;
        }
        if (bolt) {
          delete bolt.every; delete bolt.phase; delete bolt.reach;
          if (value !== 'runner') delete bolt.still;
        }
        c.cue ??= { by: value, zone: [c.p[0],c.p[1]+1,c.p[2],6,5,4] };
        c.cue.by = value;
      });
    if (c.cue && c.t === 'torch') flags.cold = { value: !!c.cold, set(on) {
      if (on) c.cold = true; else delete c.cold;
    }};
    if (c.cue && c.t === 'stone') flags.hiddenUntilTriggered = { value: c.cue.hidden !== false, set(on) {
      if (on) delete c.cue!.hidden; else c.cue!.hidden = false;
    }};
    if (bolt && c.cue?.by === 'runner') flags.stayInZone = { value: !!bolt.still, set(on) {
      if (on) { bolt.still = true; if (!c.cue!.delay) c.cue!.delay = 1; }
      else delete bolt.still;
    }};
  }
  if (c.t === 'camnode' && c.cameraView) {
    if (c.cameraPosition || c.cameraFov !== undefined || c.cameraPresentationOnly)
      flags.changeMovement = { value: !c.cameraPresentationOnly, set(on) {
        if (on) { delete c.cameraPresentationOnly; delete c.cameraFollowCourse; }
        else c.cameraPresentationOnly = true;
      }};
    if (c.cameraPosition && c.cameraPresentationOnly)
      flags.cameraFollowCourse = { value: !!c.cameraFollowCourse, set(on) {
        if (on) c.cameraFollowCourse = true; else delete c.cameraFollowCourse;
      }};
    if (c.cameraFollowDistance !== undefined) {
      flags.cameraKeepDistance = { value: !!c.cameraKeepDistance, set(on) {
        if (on) c.cameraKeepDistance = true;
        else { delete c.cameraKeepDistance; delete c.cameraTelephoto; }
      }};
      if (c.cameraKeepDistance) flags.cameraTelephoto = { value: !!c.cameraTelephoto, set(on) {
        if (on) c.cameraTelephoto = true; else delete c.cameraTelephoto;
      }};
      flags.cameraEaseSteps = { value: !!c.cameraEaseSteps, set(on) {
        if (on) c.cameraEaseSteps = true; else delete c.cameraEaseSteps;
      }};
    }
  }
  if (c.t === 'crate' && !c.drift && !c.bridgeSpan && c.kind !== 'bang' && c.kind !== 'nitrobang') {
    if (!c.invisible) flags.outline = { value: !!c.outline, set(on) {
      if (on) c.outline = true; else delete c.outline;
    } };
    if ((c.kind ?? 'wood') === 'wood') flags.strapped = { value: !!c.strapped, set(on) {
      if (on) c.strapped = true; else delete c.strapped;
    } };
    if (c.kind === 'nitro' && !c.outline) flags.concealed = { value: !!c.invisible, set(on) {
      if (on) c.invisible = true; else delete c.invisible;
    } };
  }
  if (c.t === 'crate' && tideCrateKind(c.kind) && !c.strapped && !c.outline && !c.invisible && !c.bridgeSpan) {
    const pools = data?.components?.filter(p => p.tide) ?? [];
    if (pools.length) {
      choices.tidePool = selector(c.drift ? String(c.drift.pool) : 'off',
        ['off', ...pools.map(p => String(p.tide!.id))], value => {
          if (value === 'off') delete c.drift;
          else if (c.drift) c.drift.pool = Number(value);
          else {
            c.drift = { pool: Number(value), stops: [] };
            setLandings(c.drift, 2, pools);
          }
        });
      if (c.drift) choices.landings = selector(String(c.drift.stops.length + 1),
        ['2','3','4','5','6','7','8'], value => setLandings(c.drift!, Number(value), pools));
    }
  }
  if (c.t === 'colouredgem') choices.gemColour = selector(c.gemColour ?? 'yellow',
    Object.keys(COLOURED_GEMS).filter(isColouredGemColour), colour => { c.gemColour = colour; });
  if (c.t === 'enemy') {
    const foe = c.foe ?? 'grunt', role = ENEMY_ROSTER[foe];
    choices.foe = selector(foe, [...ENEMY_KINDS], value => {
      if (value === foe) return;
      const next = ENEMY_ROSTER[value], start = corridorLane(foe);
      if (next.movement !== role.movement || (c.range === role.range && c.speed === role.speed) ||
          (c.range === start.range && c.speed === start.speed) || (c.range === undefined && c.speed === undefined)) {
        Object.assign(c, corridorLane(value));
      }
      c.foe = value;
      delete c.windup; delete c.recovery;
      if (value !== 'carrier') delete c.carry;
      if (value !== 'sentry' && value !== 'burst') { delete c.omni; delete c.fireRange; }
      if (!next.timed) delete c.cycle;
      if (next.movement === 'pool' || value === 'railRider') delete c.aloft;
      if (!FOLLOWS_LANE_FLOOR.has(value) && value !== 'airlane' && value !== 'sweeper') delete c.terrainSupports;
    });
    if (foe === 'carrier') choices.carry = selector(c.carry ?? 'wood', [...CARRIED_KINDS], value => { c.carry = value; });
    if (foe === 'sentry' || foe === 'burst')
      flags.omni = { value: !!c.omni, set(on) { if (on) c.omni = true; else delete c.omni; } };
    if (role.movement !== 'pool' && foe !== 'railRider') {
      flags.aloft = { value: !!c.aloft, set(on) { if (on) c.aloft = true; else delete c.aloft; } };
      if (!c.aloft && (FOLLOWS_LANE_FLOOR.has(foe) || foe === 'airlane' || foe === 'sweeper'))
        flags.terrainSupports = { value: !!c.terrainSupports, set(on) {
          if (on) c.terrainSupports = true; else delete c.terrainSupports;
        } };
    }
  }
  const painted = data?.toonPark !== undefined && c.t === 'mesh' && c.paint !== undefined;
  const loop = c.loopRadius !== undefined;
  if (c.t === 'mesh' && !c.tide && !c.breakable && !c.cue && !c.bridgeSpan) {
    flags.solidCollision = { value: meshScenerySolid(c), set(on) {
      if (on) makeMeshSolid(c);
      else { c.scenerySolid = false; makeMeshScenery(c); }
    } };
    if (!painted && !c.turning && !c.seen && !c.wreck && c.solid !== false)
      flags.outline = { value: !!c.outline, set(on) {
        if (on) { makeMeshSolid(c); clearLoopProfile(c); c.outline = true; }
        else delete c.outline;
      } };
  }
  if (c.t === 'gate' && !data?.encounter && !data?.downhill)
    choices.finishStyle = selector(c.invisible ? c.w === undefined ? 'hiddenPad' : 'doorway' : 'pad',
      ['pad','hiddenPad','doorway'], value => {
        if (value === 'pad') delete c.invisible; else c.invisible = true;
        if (value === 'doorway') c.w ??= 6; else delete c.w;
      });
  if (c.t === 'decor' || c.t === 'wall' || c.t === 'mesh' && !painted)
    flags.cameraCutaway = { value: !!c.cameraCutaway, set(on) {
      if (on) c.cameraCutaway = true; else delete c.cameraCutaway;
    } };
  if (c.t === 'mesh') {
    if (!painted) {
      flags.beachSand = { value: !!c.beachSand, set(on) { c.beachSand = on; } };
      flags.doubleSided = { value: c.doubleSided ?? (c.materialStyle === 'jungle-stream' || c.materialStyle === 'water'),
        set(on) { c.doubleSided = on; } };
      flags.fog = { value: c.fog ?? true, set(on) { c.fog = on; } };
    }
    if (c.materialStyle !== 'jungle-stream')
      flags.castShadow = { value: c.castShadow ?? true, set(on) { c.castShadow = on; } };
  }
  if (c.t === 'rail' && data?.toonPark)
    flags.coping = { value: !!c.coping, set(on) { if (on) c.coping = true; else delete c.coping; } };
  if (c.t === 'tumblezone') flags.checkpointTrip = { value: !!c.checkpointTrip, set(on) {
    if (on) c.checkpointTrip = true;
    else { delete c.checkpointTrip; delete c.yaw; }
  } };
  if (c.t === 'wallpath' && c.pts?.length === 2 && !c.closed && c.curve !== 'spline' &&
      !c.pts.some(p => p[2]) && c.collisionHeight === undefined)
    flags.slopedTop = { value: !!c.wallHeights, set(on) {
      if (on) c.wallHeights = [c.rise ?? 5, c.rise ?? 5];
      else delete c.wallHeights;
    } };
  if (c.t === 'mesh' && c.solid !== false && !c.copies && !c.wreck && !loop) {
    const clearReturn = () => { delete c.to; delete c.exitYaw; };
    flags.lethal = { value: !!c.lethal, set(on) {
      if (on) { c.lethal = true; delete c.outOfBounds; clearReturn(); }
      else delete c.lethal;
    } };
    flags.outOfBounds = { value: !!c.outOfBounds, set(on) {
      if (on) { c.outOfBounds = true; delete c.lethal; }
      else { delete c.outOfBounds; clearReturn(); }
    } };
    if (c.outOfBounds) flags.fixedReturn = { value: !!c.to, set(on) {
      if (on) c.to = [...c.p]; else clearReturn();
    } };
  }
  if (c.breakable && c.breakGroup === undefined)
    choices.breakable = selector(c.breakable, ['glass','sign'], kind => {
      c.breakable = kind;
      if (kind === 'glass') { c.opacity = .55; c.color = '#71d6f5'; delete c.tex; }
      else { delete c.opacity; c.color = '#ffc46f'; c.tex = 'plank'; }
    });
  const linked = c.tide && (c.tide.channels || data?.components?.some(item => item.drift?.pool === c.tide!.id));
  if (c.t === 'mesh' && c.solid === false && !c.burns && !linked &&
      (c.materialStyle === 'water' || c.materialStyle === 'jungle-stream'))
    choices.waterUse = selector(c.lethal ? 'deadly' : c.swimDepth !== undefined ? 'swim' : 'scenery',
      ['swim','deadly','scenery'], mode => {
        if (mode === 'swim') c.swimDepth ??= 4;
        else { delete c.swimDepth; delete c.tide; }
        if (mode === 'deadly') c.lethal = true; else delete c.lethal;
      });
  if (c.t === 'mesh' && c.swimDepth !== undefined && c.materialStyle === 'water' && !c.turning &&
      !c.bridgeSpan && !c.invisible && !c.outline && (c.tex ?? 'solid') === 'solid' &&
      c.vertices?.every((v,i,a) => i % 3 !== 1 || v === a[1])) {
    choices.waterMotion = selector(c.tide ? c.tide.start ?? 'low' : 'still',
      linked ? ['low','crest','drain'] : ['still','low','crest','drain'], mode => {
        if (mode === 'still') { delete c.tide; return; }
        if (!c.tide) {
          const used = new Set(data?.components?.map(p => p.tide?.id));
          let id = 1;
          while (used.has(id)) id++;
          c.tide = poolCycle(id);
        }
        if (mode === 'low') delete c.tide.start;
        else c.tide.start = mode;
      });
  }
  if ((c.t === 'platform' || c.t === 'mesh') && c.solid !== false && !painted && !loop && !c.materialStyle) {
    const mode = c.slip ? 'ice' : c.groundSpeedLimit === undefined ? 'normal' : c.tex === 'goo' ? 'sticky' : 'slow';
    choices.surface = selector(mode, ['normal','slow','sticky','ice'], value => setFloor(c, value));
    flags.sticky = { value: mode === 'sticky', set: on => setFloor(c, on ? 'sticky' : 'normal') };
  }
  if (SLIPPERY_COMPONENT_TYPES.includes(c.t) && c.solid !== false && !c.materialStyle && !painted) {
    flags.slippery = { value: !!c.slip, set(on) {
      if (on) { c.slip = true; delete c.groundSpeedLimit; }
      else clearIce(c);
    } };
    if (c.slip) {
      flags.customIceGrip = { value: c.iceGrip !== undefined, set(on) {
        if (on) c.iceGrip ??= ICE_SURFACE.grip; else delete c.iceGrip;
      } };
      flags.gravitySlide = { value: c.slipGravity !== undefined, set(on) {
        if (on) c.slipGravity ??= 1; else delete c.slipGravity;
      } };
    }
  }
  if (['platform','mesh','vertramp','ramp','terrain','woodpath'].includes(c.t) && c.solid !== false && !painted)
    flags.feetOnly = { value: !!c.feetOnly, set(on) {
      if (on) c.feetOnly = true; else delete c.feetOnly;
    } };
  if (c.t === 'platform' && !c.pts && !c.bridgeSpan && !c.dkind && !c.cloudRoad &&
      (c.yaw ?? 0) % 90 === 0 && (c.s?.[1] ?? 1) > .25) {
    if (!c.crawlUnder && !c.shoreProfile && c.solid !== false)
      flags.stepBlock = { value: c.stepDepth !== undefined, set(on) {
        if (on) c.stepDepth ??= 1; else delete c.stepDepth;
      } };
    if (c.stepDepth === undefined)
      flags.crawlUnder = { value: !!c.crawlUnder, set(on) {
        if (on) c.crawlUnder = true; else delete c.crawlUnder;
      } };
  }
  if (c.t === 'platform') flags.ledgeGrab = { value: c.ledgeGrab !== false, set(on) {
    if (on) delete c.ledgeGrab; else c.ledgeGrab = false;
  } };
  if (c.t === 'platform' && !c.pts && !c.crawlUnder && c.stepDepth === undefined && !c.dkind && !c.cloudRoad && !c.shoreProfile &&
      !c.tide && !c.turning && !c.invisible && (c.s?.[2] ?? 8) >= .1 && (c.s?.[2] ?? 8) <= 2000 &&
      (!c.bridgeSpan || selfPinned(c)))
    flags.suspended = { value: !!c.bridgeSpan, set(on) {
      if (on) c.bridgeSpan = deckPins(c); else delete c.bridgeSpan;
    } };
  if (!painted && ['platform','mesh','ramp','wall','terrain','woodpath','mover','crumble','phasepad',
      'spinbridge','trampoline','speedpad','rock','metal'].includes(c.t)) {
    const normal = !(c.t === 'mesh' && c.solid === false) && !c.invisible && !(c.t === 'platform' && c.shoreProfile);
    flags.edgeGrinding = { value: c.edgeGrinding ?? normal, set(on) {
      if (on === normal) delete c.edgeGrinding; else c.edgeGrinding = on;
    } };
  }
  if (c.t === 'mesh' && c.solid !== false && meshScenerySolid(c)) {
    for (const key of ['solidSides', 'sweptLanding', 'ridgeGrinding'] as const) {
      if (key === 'ridgeGrinding' && !flags.edgeGrinding?.value) continue;
      flags[key] = { value: !!c[key], set(on) {
        if (on) c[key] = true; else delete c[key];
      } };
    }
  }
  if (!painted && (c.t === 'mesh' || c.t === 'vertramp') && c.solid !== false) {
    if (!loop) flags.gravityTrack = { value: !!c.gravityTrack, set(on) {
      if (on) c.gravityTrack = true; else delete c.gravityTrack;
    } };
    flags.skateCamera = { value: !!c.skateCamera, set(on) {
      if (on) c.skateCamera = true; else delete c.skateCamera;
    } };
  }
  if (loop) {
    choices.loopKind = selector(loopProfile(c), ['vertical','side','wall'], value => setLoopProfile(c, value));
    if (c.loopKind !== 'wall') flags.loopSide = { value: !!c.loopSide, set(on) { setLoopProfile(c, on ? 'side' : 'vertical'); } };
  }
  if (c.t === 'rail') {
    if (c.turning) {
      const index = c.turning.axis.findIndex(n => n === 1);
      if (index >= 0 && c.turning.axis.every((v, i) => i === index || v === 0))
        choices.turnAxis = selector(['x','y','z'][index], ['x','y','z'], axis => {
          c.turning!.axis = axis === 'x' ? [1,0,0] : axis === 'y' ? [0,1,0] : [0,0,1];
        });
    } else {
      flags.floating = { value: !!c.floating, set(on) {
        if (on) {
          c.floating = true;
          if (c.axis === 'y') c.axis = 'x';
          if ((c.amp ?? 0) <= 0) c.amp = 6;
          if ((c.speed ?? .6) <= 0) c.speed = .6;
        } else {
          delete c.floating;
          if (c.dkind === 'carvedlog') delete c.dkind;
        }
      } };
      if (c.floating && (!c.pts || c.pts.length === 2) && (!c.dkind || c.dkind === 'carvedlog'))
        flags.carvedLog = { value: c.dkind === 'carvedlog', set(on) {
          if (on) c.dkind = 'carvedlog'; else delete c.dkind;
        } };
    }
    flags.trip = { value: !!c.trip, set(on) { if (on) c.trip = true; else delete c.trip; } };
  }
  if (c.t === 'trickgate' || c.t === 'trickrail')
    choices.trick = selector(c.trick ?? 'kick', DECK_TRICKS.map(t => t.kind), value => { c.trick = value; });
  if (c.t === 'zone') {
    choices.dir = selector(c.dir ?? 'E', c.laneTurn ? ['E','W'] : ['E','W','N','S'], dir => {
      c.dir = dir;
      if (dir === 'N' || dir === 'S') delete c.sideOn;
    });
    if (!c.laneTurn && c.dir !== 'N' && c.dir !== 'S')
      flags.sideOn = { value: !!c.sideOn, set(on) { if (on) c.sideOn = true; else delete c.sideOn; } };
  }
  if (c.t === 'vertramp') {
    choices.vkind = selector(c.vkind ?? 'quarter', ['quarter','half'], value => {
      c.vkind = value;
      if (value !== 'half') {
        delete c.fatalOnFoot; delete c.wallRise; delete c.wallDeck;
        if (c.sideOn && !canUseSidePipe(c)) c.yaw = 0;
      }
    });
    if (!c.sideOn) flags.vert = { value: c.vert !== false, set(on) {
      if (on) delete c.vert;
      else { c.vert = false; delete c.hangLock; }
    } };
    if (canUseSidePipe(c)) flags.sideOn = { value: !!c.sideOn, set(on) {
      if (on) c.sideOn = true;
      else {
        delete c.sideOn; delete c.fatalOnFoot; delete c.wallRise; delete c.wallDeck;
        if (c.axis === 'y') { delete c.axis; delete c.amp; delete c.speed; delete c.phase; }
      }
    } };
    const lift = c.axis === 'y' && c.amp !== undefined;
    if (c.sideOn) {
      flags.pipeLift = { value: lift, set(on) {
        if (on) { c.axis = 'y'; c.amp = 2; c.speed = .6; c.rails = false; }
        else { delete c.axis; delete c.amp; delete c.speed; delete c.phase; }
      } };
      if (c.vkind === 'half') {
        flags.fatalOnFoot = { value: !!c.fatalOnFoot, set(on) {
          if (on) c.fatalOnFoot = true; else delete c.fatalOnFoot;
        } };
        flags.separateWalls = { value: !!(c.wallRise || c.wallDeck), set(on) {
          if (on) {
            c.wallRise ??= [c.rise ?? 6, c.rise ?? 6];
            c.wallDeck ??= [c.deck ?? 0, c.deck ?? 0];
          } else { delete c.wallRise; delete c.wallDeck; }
        } };
      }
    }
    if (c.vert !== false && c.pts)
      flags.hangLock = { value: c.hangLock ?? !!data?.skatepark, set(on) { c.hangLock = on; } };
    if (!lift) flags.rails = { value: c.rails ?? !c.sideOn, set(on) { c.rails = on; } };
  }
  if (c.t === 'terrain') flags.berms = { value: !!c.berms, set(on) { if (on) c.berms = true; else delete c.berms; } };
  if (c.t === 'woodpath') {
    choices.structureStyle = selector(c.structureStyle ?? 'light', ['light','island','beach'], value => { c.structureStyle = value; });
    flags.terrainSupports = { value: !!c.terrainSupports, set(on) { c.terrainSupports = on; } };
    flags.fixedFoot = { value: c.supportBaseY !== undefined, set(on) {
      if (on) c.supportBaseY ??= c.p[1] - (c.supportDepth ?? c.rise ?? 3.5);
      else delete c.supportBaseY;
    } };
    flags.scaffold = { value: !!c.scaffold, set(on) { c.scaffold = on; } };
    flags.supports = { value: c.supports ?? !!c.scaffold, set(on) { c.supports = on; } };
    flags.rails = { value: c.rails ?? !!c.scaffold, set(on) { c.rails = on; } };
  }
  if (c.t === 'speedpad' || c.t === 'checkpoint')
    flags.boards = { value: !!c.boards, set(on) { if (on) c.boards = true; else delete c.boards; } };
  if (c.t === 'returnportal') flags.airOnly = { value: !!c.airOnly, set(on) { c.airOnly = on; } };
  return { flags, choices };
}
