import * as THREE from 'three';
import { kineticPose } from './kineticPlatforms';
import { rebuildLoop, resizeSheet, sheetSize } from './editorElements';
import { LADDER, RIGGING } from './ladder';
import { LOOP_TURN, sampleLoop } from './loopRide';
import { SHELL_BODY, SPINE_RAIL } from './enemies/grindosaurus';
import { CRATE_SIZE } from './crateDimensions';
import { finishGlowBounds, FINISH_DOOR_DEPTH } from './warpPad';
import type { CustomComponent } from './level';
import { KITE_PICKUP, KITE_SWING, type KiteRoute } from './kiteRoute';
import { ROAD_TRAFFIC, type RoadTraffic } from './downhill/traffic';
import type { DownhillRoad } from './downhill/road';
import type { BoulderChase } from './boulderChase';
import type { Minefields } from './minefields';
import { FOOT_REACH } from './buriedCharges';

// Pressure rules have no art of their own. Draw one non-pickable overlay
// from the live contact data, including safe margins and shared plate seams.
export function minefieldGuide(mines: Minefields): THREE.LineSegments {
  const positions: number[] = [], colors: number[] = [];
  const danger = new THREE.Color(0xff544e), safe = new THREE.Color(0x56ffc4);
  const border = new THREE.Color(0xf8c35c), wire = new THREE.Color(0xb997ff);
  const path = (color: THREE.Color, y: number, points: number[][]) => {
    let a = points[points.length - 1];
    for (const b of points) {
      positions.push(a[0], y + .065, a[1], b[0], y + .065, b[1]);
      colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
      a = b;
    }
  };
  const box = (color: THREE.Color, x: number, y: number, z: number, w: number, d: number) =>
    path(color, y, [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]);
  const circle = (color: THREE.Color, x: number, y: number, z: number, r: number) =>
    path(color, y, Array.from({length: 32}, (_, i) => [x + Math.cos(i*Math.PI/16)*r, z + Math.sin(i*Math.PI/16)*r]));
  for (const f of mines.data) {
    box(f.charges ? border : danger, ...f.p, ...f.s);
    for (const [x,z,r] of f.spots ?? []) circle(safe, x, f.p[1], z, r);
    for (const [x,z,w,d] of f.rectangles ?? []) box(safe, x, f.p[1], z, w, d);
  }
  for (const c of mines.buried.list) {
    const [x,y,z] = c.data.p;
    const color = c.dud && !c.rotten ? safe : danger;
    if (c.data.deep) circle(wire, x, y, z, .2);
    else if (c.data.plate) {
      const [left,right,ahead,behind] = c.live;
      box(color, x+(right-left)/2, y, z+(behind-ahead)/2, left+right, ahead+behind);
    } else circle(color, x, y, z, FOOT_REACH);
  }
  return courseLines(positions, colors);
}

/** Wheel boundaries follow the rounded camera lane, including the width
 * changes at individual nodes. Hazards come from the real meeting layout. */
export function downhillGuide(road: DownhillRoad, traffic?: RoadTraffic): THREE.LineSegments {
  const positions: number[] = [], colors: number[] = [];
  const edge = new THREE.Color(0x79f871), free = new THREE.Color(0x9e92ff);
  const cart = new THREE.Color(0xfbd053), cones = new THREE.Color(0xff7637), stones = new THREE.Color(0xff727f);
  const point = (s:number, u:number, h=.05) => {
    const p = new THREE.Vector3();
    road.place(s,u,p);
    p.y += h;
    return p;
  };
  const line = (a:THREE.Vector3,b:THREE.Vector3,c:THREE.Color) => {
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z);
    colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
  };
  const steps = Math.min(4096,Math.max(2,road.stations.length*2,Math.ceil(road.length/3)));
  const step = road.length/steps;
  for (const side of [-1,1]) {
    let start=point(0,side*road.halfWidthAt(0));
    for (let i=1;i<=steps;i++) {
      const at=i*step, p=point(at,side*road.halfWidthAt(at));
      line(start,p,road.ridesAt(p.x,p.z)?edge:free);
      start=p;
    }
  }
  for (const [x0,z0,x1,z1] of road.data.freeSkate ?? []) {
    const {s}=road.locate((x0+x1)/2,(z0+z1)/2,-1,{s:0,u:0});
    const y=road.height(s)+.08;
    for (const x of [x0,x1]) line(new THREE.Vector3(x,y,z0),new THREE.Vector3(x,y,z1),free);
    for (const z of [z0,z1]) line(new THREE.Vector3(x0,y,z),new THREE.Vector3(x1,y,z),free);
  }
  for (const {meeting:m} of traffic?.carts ?? []) {
    const way=m.way==="up"?-1:1, u=m.lane ?? way*ROAD_TRAFFIC.lane*road.halfWidth;
    const half=ROAD_TRAFFIC.cart.wide/2, front=m.at+way*ROAD_TRAFFIC.cart.long/2;
    const back=m.at-way*ROAD_TRAFFIC.cart.long/2;
    line(point(back,u-half),point(back,u+half),cart);
    for (const sign of [-1,1]) {
      line(point(back,u+sign*half),point(front,u+sign*half),cart);
      line(point(front,u+sign*half),point(front+way,u),cart);
    }
  }
  for (const fall of traffic?.stones ?? []) for (const r of fall.stones) {
    line(point(r.s0,r.from),point(r.s1,r.to),stones);
    line(point(r.s1,r.to-r.r),point(r.s1,r.to+r.r),stones);
  }
  for (const cone of traffic?.cones ?? []) for (const sign of [-1,1])
    line(point(cone.s0,cone.u0+sign*.24),point(cone.s0,cone.u0,.85),cones);
  return courseLines(positions,colors);
}

/** Show the actual handoff volume, release line and swing clearance in
 * world space. No helper participates in picking or in native contact. */
export function kiteGuide(kite: KiteRoute): THREE.LineSegments {
  const positions: number[] = [], colors: number[] = [];
  const tow = new THREE.Color(0x56efff), air = new THREE.Color(0xfd8eed), end = new THREE.Color(0xffc056);
  const line = (a: THREE.Vector3,b: THREE.Vector3,c: THREE.Color) => {
    positions.push(...a.toArray(),...b.toArray());
    colors.push(c.r,c.g,c.b,c.r,c.g,c.b);
  };
  const across = (at: number) => {
    const f = kite.sample(at);
    return (side: number, up = 0, along = 0) => new THREE.Vector3(
      f.x - side*f.fz + along*f.fx, f.y + up, f.z + side*f.fx + along*f.fz);
  };
  const {pickup = 0, release, flights = []} = kite.data;
  const stops = [pickup,release,...kite.stations,...flights.flatMap(f => f.at)].sort((a,b) => a-b);
  for (let i=1;i<stops.length;i++) {
    const a=stops[i-1], b=stops[i];
    if (a<pickup || b>release || b<=a) continue;
    const mid=(a+b)/2, color=kite.flightAt(mid) ? air : tow;
    line(across(a)(0),across(b)(0),color);
    if (b-a>2) {
      const p=across(mid);
      for (const sign of [-1,1]) line(p(0),p(sign*.6,0,-1),color);
    }
  }
  if (kite.handed) {
    const p=across(pickup), {side,short,past,above,below}=KITE_PICKUP;
    for (const d of [-short,past]) for (const h of [-below,above]) {
      line(p(-side,h,d),p(side,h,d),tow);
      if (h===above) for (const s of [-side,side]) line(p(s,-below,d),p(s,above,d),tow);
      if (d===past) for (const s of [-side,side]) line(p(s,h,-short),p(s,h,past),tow);
    }
  }
  const finish=across(release);
  line(finish(-3),finish(3),end);
  for (const s of [-3,3]) line(finish(s),finish(s,2),end);
  for (const f of flights) {
    const from=Math.max(pickup,f.at[0]), to=Math.min(release,f.at[1]);
    if (from>=to) continue;
    const p=across((from+to)/2), rope=f.rope ?? KITE_SWING.rope;
    const arc=(step:number) => {
      const angle=THREE.MathUtils.degToRad((f.swing ?? KITE_SWING.swing)*step/12);
      return p(rope*Math.sin(angle),rope*(1-Math.cos(angle)));
    };
    for (let i=-12;i<12;i++) line(arc(i),arc(i+1),air);
    for (const i of [-12,12]) line(arc(i),p(0,rope),air);
  }
  return courseLines(positions,colors);
}

/** Use the runtime's projected stations, including the reserved refuge
 * intervals. Keep the overlay independent of the visible rolling stones. */
export function chaseGuide(chase: BoulderChase): THREE.LineSegments {
  const positions: number[] = [], colors: number[] = [];
  const road = new THREE.Color(0xff924c), refuge = new THREE.Color(0x54ffe5), fork = new THREE.Color(0xffce69);
  const line = (a: THREE.Vector3, b: THREE.Vector3, color: THREE.Color) => {
    positions.push(a.x,a.y+.08,a.z,b.x,b.y+.08,b.z);
    for (let i=0;i<2;i++) colors.push(color.r,color.g,color.b);
  };
  const stations = [...chase.lengths,chase.finish,...chase.shelters.flatMap(room=>[room.entry,room.exit])].sort((a,b)=>a-b);
  for (let i=1;i<stations.length;i++) {
    const start=stations[i-1], end=stations[i];
    if (start===end || start>=chase.finish) continue;
    const safe = chase.shelters.some(room => start >= room.entry && end <= room.exit);
    const a = chase.sample(start), b = chase.sample(end), color = safe ? refuge : road;
    line(a,b,color);
    if (end-start<2) continue;
    const mid = a.clone().lerp(b,.5), back = a.clone().sub(b).normalize();
    for (const sign of [-1,1]) line(mid,mid.clone().add(back).add(new THREE.Vector3(-back.z,0,back.x).multiplyScalar(sign*.5)),color);
  }
  for (const branch of chase.forks) for (const path of branch.paths)
    for (let i=1;i<path.points.length;i++) line(path.points[i-1],path.points[i],fork);
  for (const actor of chase.actors) {
    const base=chase.sample(actor.start), r=actor.stone.r, centre=base.clone().setY(base.y+r+actor.hang);
    line(base,centre,road);
    const at = (i:number,axis:'x'|'z') => {
      const angle=i*Math.PI/12;
      const p=centre.clone();
      p[axis]+=r*Math.cos(angle);
      p.y+=r*Math.sin(angle);
      return p;
    };
    for (const axis of ['x','z'] as const) for (let i=0;i<24;i++) line(at(i,axis),at(i+1,axis),road);
  }
  return courseLines(positions,colors);
}

/** Use the actual rounded rails in travel order, including the joins.
 * Place arrows above the chrome so both the fork and direction read in plan. */
export function railForkGuide(forks: import('./railChoices').RailChoices): THREE.LineSegments {
  const positions:number[]=[], colors:number[]=[];
  const stroke = (a: THREE.Vector3,b: THREE.Vector3,color: THREE.Color) => {
    positions.push(a.x,a.y+.25,a.z,b.x,b.y+.25,b.z);
    colors.push(color.r,color.g,color.b,color.r,color.g,color.b);
  };
  const draw = (path: typeof forks.course, color: THREE.Color) => {
    let a = path.sample(0);
    for (const knot of path.knots.slice(1)) {
      const b = new THREE.Vector3(knot[0],knot[1],knot[2]);
      stroke(a,b,color);
      a = b;
    }
    // Keep guide geometry bounded even on a very long course.
    const step = Math.max(6,path.length/64);
    for (let s=Math.min(3,path.length/2);s<path.length;s+=step) {
      const head=path.sample(s);
      for (const side of [-.5,.5]) stroke(head,path.sample(Math.max(0,s-1),side),color);
    }
  };
  draw(forks.course,new THREE.Color(0xd7dedf));
  for (const {course,index} of forks.paths)
    draw(course,new THREE.Color().setHSL((index*.38+.43)%1,.98,.62));
  return courseLines(positions,colors);
}

function courseLines(positions:number[], colors:number[]) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const guide = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: .95, depthTest: false, depthWrite: false, toneMapped: false,
  }));
  guide.renderOrder = 42;
  guide.raycast = () => {};
  return guide;
}

/** Work-view only. Sample the same displacement as gameplay, and show the
 * footprint at either end so an off-screen or retracted deck can be lined up. */
type Wiring = { from: THREE.Vector3; to: THREE.Vector3[]; nitro: boolean };

export function platformGuide(c: CustomComponent, links?: Wiring): THREE.LineSegments | undefined {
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
  const stops = (range: number) => {
    const axis = new THREE.Vector3();
    axis[c.axis ?? 'x'] = range;
    const a = base.clone().sub(axis), b = base.clone().add(axis);
    line(a,b);
    return [a,b];
  };
  const path = (point: (t: number) => THREE.Vector3, steps = 32) => {
    let last = point(0);
    for (let i = 1; i <= steps; i++) {
      const next = point(i / steps);
      line(last, next);
      last = next;
    }
  };
  if (c.t === 'platform' && c.stepDepth !== undefined) {
    const [w,h,d] = c.s ?? [8,1,8];
    const bottom = new THREE.Vector3(c.p[0], c.p[1] - h/2 - c.stepDepth, c.p[2]);
    outline(bottom, w, d);
    for (const x of [-w/2,w/2]) for (const z of [-d/2,d/2]) {
      const corner = local(x,z,bottom);
      line(corner, corner.clone().setY(c.p[1] + h/2 - .2));
    }
  }
  const wireBox = (center: THREE.Vector3, w: number, h: number, d: number, angle: number) => {
    const y = center.y;
    const corners = (height: number) => [-1,1].flatMap(s => [-1,1].map(t =>
      local(s*w/2,t*d/2,center,angle).setY(y+height)));
    const top = corners(h/2), bottom = corners(-h/2);
    top.forEach((point,i) => {
      line(point,bottom[i]);
      for (const bit of [1,2]) if (!(i&bit)) {
        line(point,top[i|bit]);
        line(bottom[i],bottom[i|bit]);
      }
    });
  };
  if (links) {
    for (const end of links.to) {
      const apex = links.from.clone().lerp(end, .5).setY(Math.max(links.from.y, end.y) + 1);
      line(links.from, apex);
      line(apex, end);
      outline(end, .42, .42);
    }
  }
  if (c.t === 'crate' && c.invisible && c.kind === 'nitro')
    wireBox(new THREE.Vector3(...c.p).addScaledVector(THREE.Object3D.DEFAULT_UP,CRATE_SIZE/2),
      CRATE_SIZE, CRATE_SIZE, CRATE_SIZE, 0);
  if (c.cue?.zone) {
    const [x,y,z,w,h,d,a=0] = c.cue.zone;
    const center = new THREE.Vector3(x,y,z);
    wireBox(center, w, h, d, THREE.MathUtils.degToRad(a));
    line(base,center);
  }
  if (c.t === 'gate') {
    const opening = c.invisible ? c.w : undefined;
    const box = finishGlowBounds(c.p, c.yaw, opening);
    const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    if (opening !== undefined) wireBox(center, Math.max(1, opening), size.y, FINISH_DOOR_DEPTH, yaw);
    else wireBox(center, size.x, size.y, size.z, 0);
  }
  if (c.t === 'stone' && c.cue && c.pts) {
    for (let i=1; i<c.pts.length; i++)
      line(new THREE.Vector3().fromArray(c.pts[i-1]),new THREE.Vector3().fromArray(c.pts[i]));
  }
  if (c.t === 'mesh' && c.cue) {
    for (const pose of [c.cue.from,c.cue.to]) if (pose?.move && !pose.turn) {
      const end = base.clone().add(new THREE.Vector3(...pose.move));
      line(base,end);
    }
  }
  if (c.drift) {
    const route = [base, ...c.drift.stops.map(([x,z]) => local(x,z,base,0))];
    route.forEach((point,i) => {
      outline(point, CRATE_SIZE, CRATE_SIZE);
      const next = route[(i+1)%route.length];
      line(point, next);
      const d = next.clone().sub(point);
      if (d.length() < CRATE_SIZE) return;
      const arrow = point.clone().lerp(next,.6);
      for (const sign of [-1,1])
        line(arrow,arrow.clone().addScaledVector(d.clone().normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, sign*.45),-.37));
    });
  } else if (c.bridgeSpan) {
    const [a,b] = c.bridgeSpan.map(p => new THREE.Vector3(...p).add(new THREE.Vector3(0,.08,0)));
    line(a,b);
    for (const p of [a,b]) line(p,p.clone().setY(p.y+.65));
  } else if (c.loopRadius !== undefined) {
    const shape = {radius:c.loopRadius, width:c.w!, offset:c.loopOffset!, kind:c.loopKind};
    const at = (t: number, across = 0) => {
      const [x,y,z] = sampleLoop(shape, t * LOOP_TURN, across).point;
      return local(x,z).setY(base.y + y);
    };
    path(t => at(t), 96);
    for (const t of [0,1]) {
      const foot = at(t), tip = local(0,t ? -2 : 0,foot);
      line(at(t,-shape.width/2),at(t,shape.width/2));
      line(local(0,t ? 0 : 2,foot),tip);
      for (const sign of [-1,1]) line(tip,local(sign*.5,.7,tip));
    }
  } else if (c.t === 'ropeswing' || c.t === 'pendulum' || c.t === 'ladder' || c.t === 'ropeladder' || c.t === 'rigging') {
    const climb = c.t === 'ladder' || c.t === 'ropeladder' || c.t === 'rigging';
    const len = c.len ?? (climb ? LADDER.length : c.t === 'pendulum' ? 5 : 6);
    const amp = c.t === 'ladder' ? 0 : c.amp ?? (c.t === 'rigging' ? RIGGING.swing :
      c.t === 'ropeladder' ? LADDER.swing : c.t === 'pendulum' ? 1 : .85);
    const half = c.t === 'rigging' ? (c.w ?? RIGGING.width)/2 : climb ? LADDER.halfWidth : 0;
    if (climb) {
      // +Z is the mount face, +X is the traverse / swing direction.
      line(local(-half,0),local(half,0));
      const approach = local(0,1.4);
      line(approach,base);
      for (const sign of [-1,1]) line(base,local(sign*.3,.45));
    }
    for (const anchor of c.t === 'ropeswing' && c.range ? stops(c.range) : [base]) {
      const end = (angle: number) => local(len*Math.sin(angle),0,anchor).setY(anchor.y-len*Math.cos(angle));
      if (amp) path(t => end((2*t-1)*amp));
      for (const angle of amp ? [-amp,amp] : [0]) {
        const tip = end(angle);
        line(anchor,tip);
        if (half) line(local(-half,0,tip),local(half,0,tip));
      }
    }
  } else if (c.t === 'grindosaurus') {
    const range = c.speed === 0 ? 0 : c.range ?? 4;
    if (range) line(local(-range,0),local(range,0));
    for (const x of range ? [-range,range] : [0]) {
      outline(local(x,0), SHELL_BODY.length, SHELL_BODY.width);
      const spine = local(x,0).setY(c.p[1]+SPINE_RAIL.height);
      line(local(-SPINE_RAIL.half,0,spine),local(SPINE_RAIL.half,0,spine));
    }
  } else if (c.t === 'rail' && c.amp && !c.pts) {
    const half = (c.len ?? 12)/2;
    for (const stop of stops(c.amp)) line(local(0,-half,stop),local(0,half,stop));
  } else if (c.t === 'rope') {
    // The unloaded posts stay put while the loaded span can sag.
    path(t => local(0,(t-.5)*(c.len ?? 12)).setY(base.y - (c.amp ?? 1.2)*4*t*(1-t)));
  } else if (c.t === 'vertramp' && c.sideOn && c.axis === 'y' && c.amp) {
    for (const stop of stops(c.amp)) outline(stop, 2*(c.w ?? 3), c.len ?? 30);
  } else if ((c.outOfBounds || c.t === 'returnportal' || c.t === 'bonusplatform') && c.to) {
    const exit = new THREE.Vector3(...c.to);
    line(base,exit);
    if (c.t === 'returnportal' || c.exitYaw !== undefined) {
      // Exit headings use +X at 90 degrees, opposite a mesh's local yaw.
      const angle = -THREE.MathUtils.degToRad(c.exitYaw ?? 0);
      const end = local(0,-1.5,exit,angle);
      line(exit,end);
      for (const sign of [-1,1]) line(end,local(.45*sign,-.8,exit,angle));
    } else {
      line(local(-.5,0,exit),local(.5,0,exit));
      line(local(0,-.5,exit),local(0,.5,exit));
    }
  } else if (c.checkpointTrip) {
    const half = (c.s?.[0] ?? 6)/2;
    line(local(-half,0),local(half,0));
    line(local(0,1.5),local(0,-1.5));
    for (const sign of [-1,1]) line(local(0,-1.5),local(.55*sign,-.7));
  } else if (c.t === 'camnode' && c.cameraView && c.s) {
    const [w,,d] = c.s;
    const inset = (c.radius ?? 4) * 2;
    if (w > inset && d > inset) outline(base, w-inset, d-inset);
    if (!c.cameraPresentationOnly) {
      line(base, local(0,-3));
      for (const sign of [-1,1]) line(local(0,-3),local(.6*sign,-2));
    }
    if (c.cameraPosition && c.cameraTarget) {
      const eye = new THREE.Vector3(...c.cameraPosition), target = new THREE.Vector3(...c.cameraTarget);
      const right = new THREE.Vector3().subVectors(target,eye).cross(THREE.Object3D.DEFAULT_UP).normalize();
      line(eye,target);
      for (const side of [-1,1]) {
        const ray = target.clone().addScaledVector(right, side * eye.distanceTo(target) *
          Math.tan(THREE.MathUtils.degToRad((c.cameraFov ?? 46) / 2)) * (c.cameraAspect ?? 16/9));
        line(eye,ray);
        line(target,ray);
      }
    }
  } else if (c.t === 'zone') {
    const dir = c.dir ?? 'E', alongX = dir === 'E' || dir === 'W';
    const v = alongX ? new THREE.Vector3(dir === 'E' ? 1 : -1,0,0) : new THREE.Vector3(0,0,dir === 'S' ? 1 : -1);
    const extent = (c.s?.[alongX ? 0 : 2] ?? 10)/2;
    const end = base.clone().addScaledVector(v,extent);
    line(base.clone().addScaledVector(v,-extent),end);
    for (const sign of [-1,1]) line(end,end.clone().addScaledVector(v,-1).add(new THREE.Vector3(v.z*sign*.5,0,-v.x*sign*.5)));
  } else if (c.t === 'slotstep') {
    const [w,,d] = c.s ?? [3,.5,5];
    outline(base,w,d);
    line(local(0,-d/2),local(0,d/2));
    for (const sign of [-1,1]) line(local(0,-d/2),local(sign * Math.min(.4,w/2),-d/2+Math.min(.6,d)));
  } else if (c.t === 'spinbridge') {
    const [span,,width] = c.s ?? [5,.36,1.2];
    outline(local(span/2,0),span,width);
  } else if (c.t === 'mover') {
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
    new THREE.LineDashedMaterial({color: links ? links.nitro ? 0x91ed65 : 0xffce54 : 0x67e5ff, dashSize: .32, gapSize: .15, transparent: true, opacity: .9, depthWrite: false}));
  guide.computeLineDistances();
  guide.raycast = () => {};
  return guide;
}

// Use the same profile setters as the inspector. Radius changes move the
// opposite side of a loop twice as far, with the entry fixed in space.
export function traversalHandles(c: CustomComponent) {
  const handles = [];
  const origin = new THREE.Vector3(...c.p);
  const yaw = THREE.MathUtils.degToRad(c.yaw ?? 0);
  const local = (x: number,y: number,z: number) =>
    new THREE.Vector3(x,y,z).applyAxisAngle(THREE.Object3D.DEFAULT_UP,yaw);
  if (c.drift) {
    for (const [i,[x,z]] of c.drift.stops.entries()) for (const axis of [0,1] as const) {
      const dir = new THREE.Vector3(1-axis,0,axis);
      const pos = origin.clone().add(new THREE.Vector3(x,.06,z)).addScaledVector(dir,CRATE_SIZE/2);
      handles.push({ pos, dir, motion:true,
        apply(orig: CustomComponent, target: CustomComponent, delta: number) {
          const stop = orig.drift!.stops[i];
          const limit = Math.sqrt(Math.max(0, 96*96 - stop[1-axis] ** 2));
          target.drift!.stops[i][axis] = THREE.MathUtils.clamp(stop[axis]+delta, -limit, limit);
        } });
    }
  }
  if (c.loopRadius !== undefined) {
    const wall = c.loopKind === 'wall', w = c.w!, offset = c.loopOffset!;
    const up = wall ? local(1,0,0) : local(0,1,0);
    const out = wall ? local(0,1,0) : local(1,0,0);
    const far = origin.clone().addScaledVector(up,2*c.loopRadius).addScaledVector(out,offset/2);
    handles.push({ pos: far, dir: up,
      apply(orig: CustomComponent, target: CustomComponent, delta: number) {
        target.loopRadius = orig.loopRadius! + delta/2;
        rebuildLoop(target);
      } });
    for (const sign of [-1,1]) {
      const dir = local(sign,0,0);
      handles.push({ pos: origin.clone().addScaledVector(dir,w/2), dir,
        apply(orig: CustomComponent, target: CustomComponent, delta: number) {
          target.w = orig.w! + 2*delta;
          target.loopOffset = orig.loopOffset;
          rebuildLoop(target);
        } });
    }
    handles.push({ pos: origin.clone().addScaledVector(out,offset), dir: out, motion:true,
      apply(orig: CustomComponent, target: CustomComponent, delta: number) {
        target.loopOffset = orig.loopOffset! + delta;
        rebuildLoop(target);
      } });
  }
  const rectangle = sheetSize(c);
  if (rectangle?.[1]) {
    const dir = new THREE.Vector3(0,1,0);
    handles.push({ pos: origin.clone().addScaledVector(dir, rectangle[1]*(c.s?.[1] ?? 1)), dir,
      apply(orig: CustomComponent, target: CustomComponent, delta: number) {
        resizeSheet(target, 1, rectangle[1]*(orig.s?.[1] ?? 1)+delta, rectangle[1]);
      } });
  }
  if (rectangle) for (const axis of [0,2] as const) for (const sign of [-1,1]) {
    if (!rectangle[axis]) continue;
    const dir = axis === 0 ? local(sign,0,0) : local(0,0,sign);
    const size = rectangle[axis]*(c.s?.[axis] ?? 1);
    handles.push({ pos: origin.clone().addScaledVector(dir,size/2).addScaledVector(THREE.Object3D.DEFAULT_UP,rectangle[1]*(c.s?.[1] ?? 1)/2), dir,
      apply(orig: CustomComponent, target: CustomComponent, delta: number) {
        const start = rectangle[axis]*(orig.s?.[axis] ?? 1);
        resizeSheet(target, axis, start+delta, rectangle[axis]);
        const shift = (target.s![axis]*rectangle[axis]-start)/2;
        target.p = [orig.p[0]+dir.x*shift,orig.p[1],orig.p[2]+dir.z*shift];
      } });
  }
  if (c.t === 'ropeswing' || (c.t === 'rail' && !c.pts) || (c.t === 'vertramp' && c.sideOn && c.axis === 'y')) {
    const field = c.t === 'ropeswing' ? 'range' : 'amp';
    const range = c[field];
    if (range) for (const sign of [-1,1]) {
      const dir = new THREE.Vector3();
      dir[c.axis ?? 'x'] = sign;
      handles.push({ pos: origin.clone().addScaledVector(dir, range), dir, motion: true,
        apply(orig: CustomComponent, target: CustomComponent, delta: number) {
          const value = Math.max(orig.floating ? .1 : 0, orig[field]! + delta);
          target[field] = orig.t === 'vertramp' ? Math.min(value, 60) : value;
        } });
    }
  }
  return handles;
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
