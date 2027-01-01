import * as THREE from 'three';
import { kineticPose } from './kineticPlatforms';
import type { CustomComponent } from './level';

/** Work-view only. Sample the same displacement as gameplay, and show the
 * footprint at either end so an off-screen or retracted deck can be lined up. */
export function platformGuide(c: CustomComponent): THREE.LineSegments | undefined {
  if (c.t !== 'mover' && c.t !== 'slotstep' && c.t !== 'spinbridge') return;
  const points: THREE.Vector3[] = [];
  const line = (a: THREE.Vector3, b: THREE.Vector3) => points.push(a, b);
  const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
  const base = new THREE.Vector3(...c.p);
  base.y += .06;
  const local = (x: number, z: number, center = base, angle = yaw) =>
    new THREE.Vector3(x, 0, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle).add(center);
  const outline = (center: THREE.Vector3, w: number, d: number) => {
    const corners = [local(-w/2,-d/2,center), local(w/2,-d/2,center),
      local(w/2,d/2,center), local(-w/2,d/2,center)];
    corners.forEach((p, i) => line(p, corners[(i+1)%4]));
  };
  if (c.t === 'slotstep') {
    const [w,,d] = c.s ?? [3,.5,5];
    outline(base,w,d);
    line(local(0,-d/2),local(0,d/2));
    for (const sign of [-1,1]) line(local(0,-d/2),local(sign * Math.min(.4,w/2),-d/2+Math.min(.6,d)));
  } else if (c.t === 'spinbridge') {
    const [span,,width] = c.s ?? [5,.36,1.2];
    outline(local(span/2,0),span,width);
  } else {
    const [w,,d] = c.s ?? [6,.8,6];
    const axis = new THREE.Vector3();
    axis[c.axis ?? 'x'] = c.travelSign ?? 1;
    const pose = (angle: number) => {
      const at = new THREE.Vector3();
      kineticPose(base,axis,c.amp ?? 4,1,0,angle,c.orbit,at,THREE.MathUtils.degToRad(c.pathYaw ?? 0));
      return at;
    };
    if (c.orbit) {
      for (let i = 0; i < 64; i++) line(pose(i*Math.PI/32),pose((i+1)*Math.PI/32));
      outline(pose(c.phase ?? 0),w,d);
    } else if ((c.amp ?? 4) > 0) {
      const a = pose(-Math.PI/2), b = pose(Math.PI/2);
      line(a,b);
      outline(a,w,d); outline(b,w,d);
    }
    if (c.spin) {
      const radius = Math.hypot(w,d)/2;
      const edge = (i: number) => local(radius,0,base,i*Math.PI/32);
      for (let i = 0; i < 64; i++) line(edge(i),edge(i+1));
    }
  }
  if (!points.length) return;
  const guide = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineDashedMaterial({color: 0x67e5ff, dashSize: .32, gapSize: .15, transparent: true, opacity: .9, depthWrite: false}));
  guide.computeLineDistances();
  guide.raycast = () => {};
  return guide;
}

/** Resize the motion independently of the deck. Both ends move symmetrically
 * about the authored rest position. On a tilted orbit the second radius also
 * includes the axial travel at the quarter turn, exactly like kineticPose. */
export function moverHandles(c: CustomComponent) {
  const handles = [];
  if (c.t !== 'mover' || (!c.orbit && c.amp === 0 && !c.pickupLift)) return [];
  const base = new THREE.Vector3(...c.p);
  base.y += .06;
  if (c.pickupLift) {
    // Dragging the upper stop must not move the floor where the rider waits.
    const dir = new THREE.Vector3(0,1,0);
    return [{ pos: base.addScaledVector(dir, c.amp ?? 4), dir, motion: true,
      apply(orig: CustomComponent, target: CustomComponent, delta: number) {
        const previous = orig.amp ?? 4;
        target.amp = Math.max(0, previous + delta / 2);
        target.p = [orig.p[0], orig.p[1] + target.amp - previous, orig.p[2]];
      },
    }];
  }
  const axis = new THREE.Vector3();
  axis[c.axis ?? 'x'] = c.travelSign ?? 1;
  const yaw = THREE.MathUtils.degToRad(c.pathYaw ?? 0);
  const extent = (amp: number, angle: number, orbit?: [number,number]) => {
    const v = new THREE.Vector3();
    kineticPose(base, axis, amp, 1, 0, angle, orbit, v, yaw);
    return v;
  };
  for (const i of (c.orbit ? [0,1] : [0])) for (const sign of [-1,1]) {
    const angle = (c.orbit && !i ? 0 : Math.PI/2) + (sign === 1 ? 0 : Math.PI);
    const pos = extent(c.amp ?? 4, angle, c.orbit);
    const dir = c.orbit ? extent(0, angle, i ? [0,1] : [1,0]) : extent(1, angle);
    dir.sub(base).normalize();
    handles.push({
      pos, dir, motion: true,
      apply(orig: CustomComponent, target: CustomComponent, delta: number) {
        if (orig.orbit) {
          const next: [number, number] = [...orig.orbit];
          next[i] = THREE.MathUtils.clamp(orig.orbit[i] + delta, 0, 120);
          target.orbit = next;
        } else {
          // Keep the active pair pickable while dragging through the centre.
          target.amp = Math.max(.1, (orig.amp ?? 4) + delta);
        }
      },
    });
  }
  return handles;
}
