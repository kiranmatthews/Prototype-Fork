import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { characterElasticityAmplitudes } from '../animation/elasticity';
import type { TitanRig } from './titanRig';

// A whole wave is one draw, including eyes and grin. Another draws every
// stretched strand and loose bead. All positions here are in the pipe's space.
const BEADS = 128;
// Give each glob a different pull and volume. Release times still
// come from the encounter, including the alternating four-finger throw.
const HEFT = [1.134,.742,1.233,.847], PULL = [1.27,.773,.954,1.075];
const [bounce, , wobble] = characterElasticityAmplitudes('jump');
const up = new THREE.Vector3(0,1,0), point = new THREE.Vector3(), size = new THREE.Vector3();
const axis = new THREE.Vector3(), rotation = new THREE.Quaternion(), matrix = new THREE.Matrix4();
const pigment = new THREE.Color();
const smooth = THREE.MathUtils.smoothstep;
const bulb = new THREE.Vector3(), tip = new THREE.Vector3(), root = new THREE.Vector3(), arc = new THREE.Vector3();

function batch(geometry: THREE.BufferGeometry, count: number, spray: boolean): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    name: spray ? 'Luke · wet beads' : 'Luke · boogers',
    vertexShader: vertex, fragmentShader: fragment,
    defines: spray ? { SPRAY: 1 } : {}, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = material.name;
  mesh.count = 0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.setColorAt(0,pigment);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

/** The nose wipe and the hot volley shed the same glossy beads. */
export function slimeDroplets(count: number): THREE.InstancedMesh {
  return batch(new THREE.SphereGeometry(1,14,18),count,true);
}

export class LukeSlime {
  readonly group = new THREE.Group();
  readonly feet = Array.from({length: 4}, () => new THREE.Vector3(0,-100,0));
  private readonly blobs: THREE.InstancedMesh;
  private readonly spray = slimeDroplets(BEADS + 16);
  private readonly drops = Array.from({length: BEADS}, () =>
    ({ at: new THREE.Vector3(), velocity: new THREE.Vector3(), start: -10, life: 0, radius: 0 }));
  private index = 0;
  private time = 0;
  private now = 0;
  private foot = 0;
  private readonly drips = Array.from({length: 4}, () => ({
    pad: new THREE.Vector3(), origin: new THREE.Vector3(), end: new THREE.Vector3(), radius: 0, age: 0,
  }));
  private readonly meshes: readonly THREE.InstancedMesh[];

  constructor(capacity: number) {
    const shell = impCrust(), face = impGlow();
    this.blobs = batch(mergeGeometries([shell,face],false)!,capacity,false);
    shell.dispose(); face.dispose();
    this.meshes = [this.blobs,this.spray];
    this.group.add(...this.meshes);
    this.group.name = 'Monkey Luke · slime';
  }

  clear(): void {
    this.index = 0;
    this.time = 0;
    for (const bead of this.drops) bead.start = -10;
  }

  step(dt: number): void { this.time += dt; }

  burst(x: number, y: number, z: number, count: number, kick: number, radius: number): void {
    // A repeatable fan in the plane of play. Never draw from gameplay's random stream.
    for (let i=0; i<count; i++) {
      const id = this.index++, bead = this.drops[id % BEADS];
      const a = id*2.39996, scale = .7+.3*Math.sin(id*4.7);
      bead.at.set(x,y,z);
      bead.velocity.set(kick*Math.sin(a), kick*(.54+.87*Math.abs(Math.cos(a))), kick*Math.cos(a)*.73);
      bead.start = this.time;
      bead.life = .19+.043*kick+.074*scale;
      bead.radius = radius*scale;
    }
  }

  begin(alpha: number, dt: number): void {
    this.blobs.count = this.spray.count = this.foot = 0;
    this.now = this.time - (1-alpha)*dt;
    for (const foot of this.feet) foot.y = -100;
    for (const drip of this.drips) drip.radius = 0;
    for (const drop of this.drops) {
      const t = this.now - drop.start;
      if (t < 0 || t >= drop.life) continue;
      const radius = drop.radius*(1-THREE.MathUtils.smoothstep(t/drop.life,.36,1));
      point.copy(drop.at).addScaledVector(drop.velocity,t);
      point.y -= 9*t*t;
      axis.copy(drop.velocity); axis.y -= 18*t;
      const stretch = 1+.113*axis.length();
      rotation.setFromUnitVectors(up,axis.normalize());
      this.bead(point,rotation,radius,radius*stretch);
    }
  }

  private bead(center: THREE.Vector3, turn: THREE.Quaternion, radius: number, length: number, sag = 0, pinch = 0): void {
    if (radius < .003) return;
    const i = this.spray.count++;
    this.spray.setMatrixAt(i, matrix.compose(center,turn,size.set(radius,length,radius)));
    this.spray.setColorAt(i,pigment.setRGB(sag/radius,pinch,0));
  }

  private strand(from: THREE.Vector3, to: THREE.Vector3, radius: number, sag = 0, pinch = 0): void {
    point.lerpVectors(from,to,.5);
    axis.subVectors(to,from);
    const length = axis.length()*.5;
    rotation.setFromUnitVectors(up,axis.normalize());
    this.bead(point,rotation,radius,Math.max(radius,length+radius*.32),sag,pinch);
  }

  /** The thumb side of the curled fist draws a string out of the nostril.
   * Let it part at its narrowest point, then roll the beads out to the tips. */
  wiping(wipe: TitanRig['wipe'], delays: readonly number[]): void {
    const t = wipe.time;
    if (t < -.842 || t > 1.17) return;
    const wet = smooth(t,-.842,-.568)*(1-smooth(t,-.207,-.151));
    const gather = smooth(t,-.63,-.306);
    root.copy(wipe.nose);
    root.z += .31;
    tip.copy(wipe.knuckle);
    tip.x -= .55; tip.z += .86;
    tip.y += .151-.715*smooth(t,-.291,-.085);
    bulb.copy(root);
    bulb.y -= .679*wet;
    this.strand(root,bulb,.381*wet);
    if (gather <= 0) return;
    for (let i=0; i<delays.length; i++) {
      const drip = this.drips[i], anchor = drip.pad;
      const age = drip.age = t-delays[i];
      // Only the first drop rolls around his index knuckle. The others
      // well up on their own pads as each fingertip turns into view.
      const spread = i === 0 ? smooth(t,-.211,-.06) : smooth(t,-.178+i*.028,-.071+i*.027);
      if (i === 0) anchor.lerpVectors(tip,wipe.pads[i],spread);
      else anchor.copy(wipe.pads[i]);
      anchor.y -= .814*spread;
      if (i === 0) {
        const roll = 4*spread*(1-spread);
        anchor.x -= 1.34*roll; anchor.z += 1.46*roll;
        if (t > -.56 && t < -.179) {
          // One continuous filament. When the nose lets go the severed
          // end springs back to the drop, including as the wrist unrolls.
          const snap = smooth(t,-.236,-.179);
          arc.lerpVectors(bulb,anchor,snap);
          arc.y += .17*wet-.433*snap*(1-snap);
          const length = arc.distanceTo(anchor);
          const r = (.452-.136*smooth(length,1.9,6.4))*smooth(t,-.56,-.408)*(1-snap);
          this.strand(arc,anchor,r,.57*smooth(length,.55,4.82));
        }
      }
      const mass = i === 0 ? gather : spread;
      const r = (.729+spread*(.591*HEFT[i]-.729))*mass*(1-smooth(age,.022,.128));
      // The elastic neck follows the finger, the heavy end lags
      // behind, and the free drop starts on the exact release pose.
      // This is also well-defined on the first draw after a skipped frame.
      const detach = smooth(age,-.047,0);
      const held = t-age*detach;
      drip.origin.copy(anchor);
      if (detach > 0) {
        arc.copy(wipe.releases[i]);
        arc.y -= .814;
        drip.origin.lerp(arc,detach);
      }
      const drag = .315*Math.sin(held*17+i*2.56)+.358*smooth(age,-.107,0);
      drip.origin.y -= 1.563*mass+(.421+1.83*(PULL[i]-1)+drag)*spread;
      drip.origin.x += spread*(.15*Math.sin(12*held+3*i)-.253*(1-smooth(held,-.041,.146)));
      drip.end.copy(drip.origin);
      drip.radius = r/Math.sqrt(1+spread*drag*.47);
    }
    // A web between the first two pads necks down as the fist opens.
    // End it before either release. A last pinhead drops off the waist.
    const wetPads = smooth(t,-.119,-.038);
    if (!wetPads || t > .144) return;
    const cut = smooth(t,-.044,.032);
    const index = this.drips[0], middle = this.drips[1];
    root.lerpVectors(index.pad,index.origin,.36);
    tip.lerpVectors(middle.pad,middle.origin,.52);
    arc.lerpVectors(root,tip,.481);
    const sag = .37+.278*cut;
    if (cut < 1) {
      const width = wetPads*(1-cut)*.338;
      this.strand(root,tip,width,sag);
    }
    if (cut > 0) {
      arc.y -= sag+47*Math.max(0,t+.016)**2;
      const r = .178*cut*(1-smooth(t,.039,.144));
      this.bead(arc,rotation.identity(),r,r*1.38);
    }
  }

  /** Ease out of the moving hand while behind the pipe. At z = -.9, where
   * a spin can first reach one, the draw and the original arc already agree. */
  release(finger: number, age: number, flight: number, across: number,
    at: THREE.Vector3, scale: THREE.Vector3): void {
    const u = Math.max(0,age/flight)/.61;
    if (u >= 1) return;
    const drip = this.drips[finger];
    const leave = smooth(u,0,1);
    const form = smooth(age,.011,.106);
    at.lerp(drip.origin,1-leave);
    // Match both the position and velocity of the original throw at the
    // join. This corrects the bend caused by blending two moving points.
    at.x += 2*.61*across*u*u*(1-u)*(1-u);
    at.y -= (1-leave)*(.039+form*.726);
    scale.multiplyScalar(.018+.982*form);
    // A long cross-stage throw pulls the strand sideways before it snaps.
    // Keep its heavy end on the moving crown through the whole separation.
    if (drip.radius > 0 && age >= 0) {
      drip.end.copy(at);
      drip.end.y += .742*scale.y;
      drip.radius /= Math.sqrt(Math.max(1,drip.end.distanceTo(drip.pad)/2.18));
    }
  }

  body(at: THREE.Vector3, turn: THREE.Quaternion, scale: THREE.Vector3,
    heat: number, speed: number, side: number, contact: boolean, finger: number): void {
    const i = this.blobs.count++;
    if (contact && this.foot < this.feet.length) this.feet[this.foot++].copy(at);
    this.blobs.setMatrixAt(i, matrix.compose(at,turn,scale));
    // The phase belongs to the character, even when a neighbour disappears.
    const jiggle = bounce*Math.sin(9*this.now+finger*2.73)*.16 - wobble*THREE.MathUtils.clamp(speed*.139,-1,1);
    this.blobs.setColorAt(i,pigment.setRGB(heat,jiggle,side));
  }

  finish(): void {
    for (const {pad,end,age,radius} of this.drips) {
      if (radius <= 0) continue;
      // The two ends separate at the thin waist. A small bead breaks
      // free as the neck recoils to the finger, with a shorter tail on
      // the falling glob. Sample the same split on a skipped frame.
      const pull = smooth(age,-.015,.041);
      const part = smooth(age,.033,.061);
      const snap = smooth(age,.039,.116);
      tip.lerpVectors(end,pad,.483*part+.46*snap);
      this.strand(pad,tip,radius,0,pull*(1-snap));
      if (part > 0) {
        const tail = smooth(age,.044,.092);
        root.lerpVectors(pad,end,.429+.552*tail);
        this.strand(root,end,radius*part*(.74+.186*tail),0,1-tail);
        arc.lerpVectors(pad,end,.478+.063*snap);
        arc.x -= .312*snap;
        const r = .153*part*(1-smooth(age,.075,.128));
        this.bead(arc,rotation.identity(),r,r*(1.44-.52*snap));
      }
    }
    this.group.visible = !!(this.blobs.count || this.spray.count);
    this.blobs.visible = this.blobs.count > 0;
    this.spray.visible = this.spray.count > 0;
    for (const mesh of this.meshes) {
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const mesh of this.meshes) {
      mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose();
    }
  }
}

// The original two imp meshes, merged into one batch. Tag their existing
// parts so the same jelly can pool at the feet and drip at the tips.
const BODY = 0, TIP = 1, BROW = 2, ARM = 3, FOOT = 4, EYE = 5, GRIN = 6;
function label(geometry: THREE.BufferGeometry, part: number): void {
  const labels = new Float32Array(geometry.attributes.position.count).fill(part);
  geometry.setAttribute('part', new THREE.BufferAttribute(labels,1));
}

function impCrust(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.SphereGeometry(.5, 28, 18);
  body.scale(1.05, 1, .95); body.translate(0, .52, 0);
  parts.push(body);
  const brow = new THREE.SphereGeometry(.36, 20, 10);
  brow.scale(1.25, .235, .75); brow.translate(0, .856, .197);
  const arch = brow.attributes.position;
  for (let i = 0; i < arch.count; i++) {
    const x = Math.abs(arch.getX(i));
    arch.setY(i, arch.getY(i) - .09*Math.exp(-45*x*x) - .49*x*x + .135*x);
    arch.setZ(i, arch.getZ(i) - .38*x*x);
  }
  brow.computeVertexNormals();
  parts.push(brow);
  label(body,BODY);
  label(brow,BROW);
  for (const sx of [-1, 1]) {
    // Round off the two little cones and bend their ends under their own weight.
    const horn = new THREE.ConeGeometry(.085, .34, 14, 19);
    const tips = horn.attributes.position;
    for (let i=0; i<tips.count; i++) {
      const u = THREE.MathUtils.clamp(.5 + tips.getY(i)/.34,0,1);
      const t = Math.sin(u*Math.PI*.5);
      const turn = t*2.862, reach = sx < 0 ? .137 : .161;
      const width = (1.49-.86*Math.sin(t*Math.PI)+.182*t) * Math.sqrt(1-t**5);
      const k = width/Math.max(.0001,1-u), x = tips.getX(i)*k;
      tips.setXYZ(i,x*Math.cos(turn)+sx*reach*(1-Math.cos(turn)),
        reach*Math.sin(turn)-sx*x*Math.sin(turn)-(sx<0 ? .13 : .038)*t*t, tips.getZ(i)*k+.046*t*t);
    }
    horn.computeVertexNormals();
    label(horn,TIP);
    horn.rotateZ(-sx*.167); horn.translate(sx*.18,.935,.02);
    parts.push(horn);
    const foot = new THREE.SphereGeometry(.16, 16, 10);
    foot.scale(1.55, .59, 1.52); foot.translate(sx * .267, .082, .103);
    label(foot,FOOT);
    parts.push(foot);
    const arm = new THREE.SphereGeometry(.12, 14, 10);
    arm.scale(.767, 1.67, .82); arm.rotateZ(sx*.33); arm.translate(sx * .5, .42, .08);
    label(arm,ARM);
    parts.push(arm);
  }
  const merged = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  return merged;
}

/** The two big eyes and the grin, still set into the same ellipsoid. */
function impGlow(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.SphereGeometry(.147, 20, 14);
    eye.scale(.935, 1.15, .7); eye.rotateZ(-sx*.216); eye.translate(sx * .18, .636, 0);
    label(eye,EYE);
    parts.push(eye);
  }
  const grin = new THREE.TorusGeometry(.17, .04, 10, 20, Math.PI);
  grin.rotateZ(Math.PI); grin.translate(0, .423, 0);
  label(grin,GRIN);
  parts.push(grin);
  const merged = mergeGeometries(parts,false)!;
  const p = merged.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)/.525, y = (p.getY(i)-.52)/.5;
    p.setZ(i,.475*Math.sqrt(Math.max(0,1-x*x-y*y)) + p.getZ(i)*.594);
  }
  merged.computeVertexNormals();
  for (const part of parts) part.dispose();
  return merged;
}

const vertex = /* glsl */`
  varying vec3 n, view, p;
  #ifndef SPRAY
    attribute float part;
    varying vec3 acting;
  #endif
  void main() {
    p = position;
    vec3 v = p;
    #include <beginnormal_vertex>
    #ifdef SPRAY
      // Under tension the neck thins and its liquid pools at the free end.
      float sag = instanceColor.r;
      float taper = .937+.462*p.y, slope = .462;
      float pinch = instanceColor.g;
      if (pinch > 0.) {
        float y2 = p.y*p.y;
        taper = mix(taper,.159+.316*p.y+y2*(1.238+1.438*y2),pinch);
        slope = mix(slope,.316+p.y*(2.476+5.752*y2),pinch);
      } else if (sag > 0.) {
        // Plump ends flow into a thin, hanging waist. Bend the normals
        // through the same curve, so the glint runs along the filament.
        float y2 = p.y*p.y;
        taper = .457+2.961*y2*y2;
        slope = 11.844*y2*p.y;
        vec2 down = sag*vec2(instanceMatrix[0].y,instanceMatrix[2].y)/length(instanceMatrix[0].xyz);
        v.xz -= down*(1.-y2)/taper;
        objectNormal.y -= 2.*p.y*dot(p.xz,down)/taper;
      }
      v.xz *= taper;
      objectNormal.y -= slope*dot(p.xz,p.xz)/taper;
      objectNormal.xz /= taper;
    #else
      // Shift the weight into the lower half, keeping the face registered
      // to the shell. Only the tips and hanging arms have delayed follow-through.
      float give = instanceColor.g;
      float w = smoothstep(.1,1.1,v.y);
      float pool = 1.-smoothstep(.02,.44,v.y);
      v.xz *= 1.123-.196*w+.084*pool;
      v.x += w*give*.31;
      if (part == ${BODY}.) v.y -= .057*pool*(1.-pool);
      if (part == ${GRIN}.) v.y += .126*max(0.,v.x-.026);
      if (part == ${TIP}.) v.y += give*smoothstep(.23,.58,abs(p.x));
      if (part == ${ARM}.) v.y -= give*(1.-smoothstep(.21,.55,v.y));
      acting = vec3(part,instanceColor.rb);
      objectNormal.y += .298*dot(objectNormal.xz,p.xz)*(1.-w);
    #endif
    #include <defaultnormal_vertex>
    n = transformedNormal;
    vec4 eye = modelViewMatrix*instanceMatrix*vec4(v,1.);
    view = -eye.xyz;
    gl_Position = projectionMatrix*eye;
  }
`;

const fragment = /* glsl */`
  varying vec3 n, view, p;
  #ifndef SPRAY
    varying vec3 acting;
  #endif
  float disc(float d, float r, float aa) { return 1.-smoothstep(r-aa,r+aa,d); }
  #ifndef SPRAY
    // A few pockets of air in the gel. Filter the rim and its glint out
    // together when they fit inside a pixel during a tumble.
    float air(vec2 uv, float radius, float aa) {
      vec2 q = uv / radius;
      float d = length(q), blur = aa/radius;
      float rim = disc(d,1.,blur)*(.419-.367*q.y-.567*disc(d,.807,blur));
      float light = disc(length(q-vec2(-.241,.503)),.254,blur);
      return (rim+light)*(1.-smoothstep(.22,.79,blur));
    }
  #endif
  void main() {
    vec3 N = normalize(n), V = normalize(view);
    vec3 key = normalize(vec3(-.56,.79,.478));
    float diffuse = clamp(.56+.52*dot(N,key),0.,1.);
    float rim = pow(1.-min(1.,abs(dot(N,V))),2.);
    vec3 c = mix(vec3(.036,.669,.023),vec3(.547,1.,.003),.5+.5*N.y);
    float wet = 1.;
    #ifndef SPRAY
      float heat = smoothstep(.68,1.49,acting.y);
      float dizzy = 1.-smoothstep(.13,.53,acting.y);
      float part = floor(acting.x+.5);
      vec2 eye = (p.xy-vec2(sign(p.x)*.18,.636))/vec2(.143,.166);
      float aa = min(.29,max(.008,.55*fwidth(eye.x)));
      // Transmitted light at the thin edges, a deep green core and darker
      // rings where the eyes, brow and the roots of the drips meet the skin.
      c = mix(vec3(.001,.133,.063),vec3(.134,.654,.003),smoothstep(.064,.651,p.y));
      c = mix(c,vec3(.582,.9,.004),smoothstep(.543,1.079,p.y));
      if (part == ${BODY}.) {
        float socket = length(vec3(abs(p.x)-.18,p.y-.66,p.z-.406));
        c *= .24+.76*smoothstep(.098,.224,socket);
        float cheek = length(vec3(abs(p.x)-.476,p.y-.433,p.z-.106));
        c *= .36+.64*smoothstep(.06,.187,cheek);
        float trail = p.y+.048*sin(8.*p.x+12.*p.z);
        c += vec3(.068,.077,.004)*smoothstep(.16,.324,trail);
        c += vec3(.021,.104,.037)*(1.-smoothstep(.183,.344,trail));
        float pixel = max(.001,.553*length(fwidth(p)));
        float fizz = air(p.xy-vec2(.291,.394),.041,pixel)
          +air(p.xy-vec2(.36,.439),.024,pixel)
          +air(p.xy-vec2(-.306,.352),.023,pixel)
          +air(p.xy-vec2(-.226,.292),.036,pixel);
        c += vec3(.36,.64,.174)*fizz*smoothstep(.05,.28,p.z);
        vec2 shine = p.xy-vec2(-.141,.937);
        shine.y -= .348*shine.x;
        float dew = disc(length(shine/vec2(.097,.022)),1.,.19+pixel*27.);
        c += vec3(1.07,.96,.764)*dew*smoothstep(.063,.124,p.z)*smoothstep(.04,.42,dot(N,V));
      } else if (part == ${ARM}. || part == ${FOOT}.) {
        c = mix(vec3(.013,.386,.047),vec3(.445,.823,.002),smoothstep(.321,.585,abs(p.x)));
        if (part == ${FOOT}.) wet = .58;
      } else if (part == ${BROW}.) {
        c = mix(vec3(.021,.193,.008),vec3(.413,.836,.005),smoothstep(.714,.914,p.y));
      }
      c += heat*vec3(.23,.109,.005);
    #endif
    c *= mix(vec3(.218,.381,.43),vec3(1.32,1.084,.76),diffuse);
    #ifndef SPRAY
      if (part == ${EYE}.) {
        vec2 q = eye-vec2(-sign(p.x)*.224 + acting.z*.091,-.036);
        c = mix(vec3(1.23,.89,.351),vec3(1.31,.283,.05),heat);
        c *= .53+.47*smoothstep(-.082,.076,.686+.375*abs(p.x)-p.y);
        c *= .139+.861*disc(length(eye),.916,aa);
        float crossEye = max(max(abs(q.x),abs(q.y))-.52,abs(abs(q.x)-abs(q.y))-.191);
        float iris = mix(disc(length(q),.45-.152*heat,aa),disc(crossEye,0.,aa),dizzy);
        c = mix(c,vec3(.016,.005,.021),iris);
        c += (1.-dizzy)*disc(length(q-vec2(-.12,.091)),.121,aa);
        wet = .19;
      } else if (part == ${GRIN}.) {
        c = mix(vec3(.018,.002,.021),vec3(.164,.014,.063),1.-smoothstep(.206,.312,p.y));
        wet = .038;
      }
    #endif
    // The sky stripe and the reflected sun travel across the wet skin as
    // the little body turns. A dark emerald edge survives against pale sand.
    vec3 R = reflect(-V,N);
    float stripe = smoothstep(.54,.786,R.y)*smoothstep(.094,.391,R.x);
    float bounce = smoothstep(.463,.722,-R.y)*smoothstep(.343,.719,R.z);
    float glint = max(0.,dot(N,normalize(V+key)));
    float soft = max(0.,dot(R,normalize(vec3(-.96,.89,-.28))));
    c += wet*(vec3(.281,.585,.764)*stripe+vec3(.029,.221,.067)*bounce+
      vec3(.964,1.,.649)*(1.38*pow(soft,39.)+.251*pow(glint,9.)+1.47*pow(glint,194.)));
    c = mix(c,vec3(.004,.056,.032)+wet*vec3(.31,.492,.016)*max(0.,dot(N,key)),rim*.938);
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
  }
`;
