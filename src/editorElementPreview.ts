import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildVertRampGeometry, vertRampSpine, type CustomComponent } from './level';
import { LADDER, RIGGING } from './ladder';
import { CRATE_SIZE } from './crateDimensions';
import { WARP_PAD_RADIUS, WARP_PAD_TOP } from './warpPad';
import { BONUS_PLATFORM_HEIGHT, BONUS_PLATFORM_RADIUS } from './bonusPlatform';
import { SHELL_BODY, SPINE_RAIL } from './enemies/grindosaurus';
import { ENEMY_ROSTER } from './enemies/catalog';

// Local-space, non-interactive geometry. No game objects, clocks, lights or
// contacts are registered until the user accepts a preview. Only rebuild when
// changing preset, never when moving the same preview under the pointer.
export function elementPreview(c: CustomComponent, skatepark = false): THREE.BufferGeometry {
  if (c.t === 'mesh' && c.vertices) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(c.vertices, 3));
    if (c.indices) geo.setIndex(c.indices);
    return geo;
  }
  if (c.t === 'vertramp') return buildVertRampGeometry(vertRampSpine({ ...c, p: [0,0,0], yaw: 0 }), {
    radius: c.rise ?? 6, flatHalf: c.w ?? 3, kind: c.vkind ?? 'quarter',
    arcDeg: c.arc, arcSteps: c.arcSteps ?? (skatepark ? 24 : 8), deck: c.deck, closed: c.closed, lipRise: c.lipRise, outerBank: c.outerBank,
  }).geometry;

  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) =>
    parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const ball = (r: number, y: number) => parts.push(new THREE.SphereGeometry(r, 10, 7).translate(0, y, 0));
  const bar = (x: number, y: number, z: number, length: number, radius: number) =>
    parts.push(new THREE.CylinderGeometry(radius, radius, length, 8).translate(x,y,z));

  switch (c.t) {
    case 'ladder': case 'ropeladder': case 'rigging': {
      const len = c.len ?? LADDER.length, net = c.t === 'rigging';
      const span = net ? c.w ?? RIGGING.width : LADDER.halfWidth * 2;
      const columns = net ? Math.round(span / RIGGING.cell) : 1;
      const rows = Math.max(Math.round(len / LADDER.pitch), Math.ceil(len / .75));
      for (let i = 0; i <= columns; i++) bar(span*(i/columns-.5), -len/2, 0, len, net ? .04 : .065);
      for (let i = 0; i <= rows; i++) box(span, net ? .06 : .09, .09, 0, -len*i/rows);
      break;
    }
    case 'ropeswing': case 'pendulum': {
      const len = c.len!;
      box(.8, .35, .8, 0, .18);
      bar(0, -len/2, 0, len, .105);
      if (c.t === 'pendulum') {
        ball(1, -len);
        box((len+1.2)*2+.6, .5, .7, 0, .3);
        for (const sign of [-1,1]) bar(sign*(len+1.2), -(len+2)/2, 0, len+2, .22);
      }
      break;
    }
    case 'rail': case 'rope': case 'trickrail':
      box(.16, .16, c.len!);
      if (!c.turning && !c.floating) {
        const h = c.t === 'rope' ? 1.8 : 1;
        for (const sign of [-1,1]) bar(0, -h/2, sign * c.len!/2, h, c.t === 'rope' ? .22 : .07);
      }
      break;
    case 'terrain': case 'woodpath': {
      const spine = vertRampSpine({ ...c, p: [0,0,0], yaw: 0 });
      for (let i = 1; i < spine.length; i++) {
        const a = spine[i-1], b = spine[i];
        const run = Math.hypot(b.x-a.x, b.z-a.z), dy = b.y-a.y;
        parts.push(new THREE.BoxGeometry(c.w!, .12, Math.hypot(run,dy)).rotateX(-Math.atan2(dy,run))
          .rotateY(Math.atan2(b.x-a.x,b.z-a.z)).translate((a.x+b.x)/2, (a.y+b.y)/2-.06, (a.z+b.z)/2));
      }
      break;
    }
    case 'gate': bar(0, WARP_PAD_TOP/2, 0, WARP_PAD_TOP, WARP_PAD_RADIUS); break;
    case 'trickgate': parts.push(new THREE.TorusGeometry(c.radius, .18, 6, 40)); break;
    case 'coastwall': {
      const [x,z] = c.pts![1];
      box(c.w!, c.rise!, Math.hypot(x,z), x/2, c.rise!/2, z/2);
      break;
    }
    case 'crate':
    case 'metal': box(CRATE_SIZE, CRATE_SIZE, CRATE_SIZE, 0, CRATE_SIZE/2); break;
    case 'thorn': {
      const [w,h,d] = c.s!;
      parts.push(new THREE.ConeGeometry(.5, 1, 6).scale(w,h,d).translate(0,h/2,0));
      break;
    }
    case 'bolt': {
      const radius = c.bolt!.mark!;
      parts.push(new THREE.TorusGeometry(radius, .075, 6, 40).rotateX(Math.PI/2));
      parts.push(new THREE.ConeGeometry(.7,6,5).rotateX(Math.PI).translate(0,3,0));
      break;
    }
    case 'grindosaurus': {
      const { length, width, height } = SHELL_BODY;
      box(length, height, width, 0, height/2);
      box(SPINE_RAIL.half*2, .16, .16, 0, SPINE_RAIL.height);
      break;
    }
    case 'enemy': {
      const [w,h] = ENEMY_ROSTER[c.foe!].size;
      box(w,h,w,0,h/2);
      break;
    }
    case 'colouredgem': parts.push(new THREE.OctahedronGeometry(.85).translate(0,1.65,0)); break;
    case 'bonusplatform': bar(0,BONUS_PLATFORM_HEIGHT/2,0,BONUS_PLATFORM_HEIGHT,BONUS_PLATFORM_RADIUS); break;
    case 'stone': ball(c.radius!, c.radius!); break;
    case 'wumpa': ball(.4, 0); break;
    case 'comboorb': case 'clock': ball(.6, 1); break;
    case 'crystal': parts.push(new THREE.OctahedronGeometry(.5).scale(1,2,1)); break;
    case 'camnode':
      if (c.cameraView && c.s) box(...c.s);
      else parts.push(new THREE.OctahedronGeometry(.5));
      break;
    case 'torch': bar(0,c.rise!/2,0,c.rise!,.12); ball(.36,c.rise!); break;
    case 'firetiki': box(1.6,2.6,1.6,0,1.3); box(.5,.5,1,0,1.9,1); break;
    case 'checkpoint': box(1,1,1); break;
    default: {
      const [w,h,d] = c.s!;
      box(w,h,c.checkpointTrip ? .12 : d,0,c.t === 'crusher' ? h/2 : 0);
    }
  }
  if (parts.length === 1) return parts[0];
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
}
