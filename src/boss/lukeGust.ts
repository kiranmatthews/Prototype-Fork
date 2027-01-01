import * as THREE from 'three';

// Two jets off the nose, breaking into curls of wind as they hit the pipe.
// Keep the centre of the funnel clear for the rider. Evaluate every stroke
// on the move clock so a freeze, pause or skipped frame cannot shed spray.
const fern = new THREE.Color(0x43651e), mossTip = new THREE.Color(0xbbef68);
const foam = new THREE.Color(0xc1fffd);
const STEPS = 16, STRIDE = (STEPS+1)*2, LIMIT = 136;
const smooth = THREE.MathUtils.smoothstep;
const lime = new THREE.Color(0xccff6a), air = new THREE.Color(0xe5ffff), cloud = new THREE.Color(0x91f9cb);

export class LukeGust extends THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  private readonly points = new THREE.BufferAttribute(new Float32Array(LIMIT*STRIDE*3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly tints = new THREE.BufferAttribute(new Float32Array(LIMIT*STRIDE*4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly edge = new THREE.BufferAttribute(new Float32Array(LIMIT*STRIDE*2), 2).setUsage(THREE.DynamicDrawUsage);
  private count = 0;

  constructor() {
    super(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, vertexColors: true,
      vertexShader: `
        varying vec4 pigment;
        varying vec2 edge;
        void main() {
          pigment = color;
          edge = uv;
          gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec4 pigment;
        varying vec2 edge;
        void main() {
          // One pass for both the sharp speed lines and the diffusing plume.
          float k = max(0.,1.-edge.x*edge.x);
          float fade = mix(smoothstep(0.,.46,k),k*k,edge.y);
          gl_FragColor = vec4(pigment.rgb,pigment.a*fade);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.name = 'Luke • backdraft and sneeze';
    const triangles = [];
    for (let j=0; j<LIMIT; ++j) for (let i=0; i<STEPS; ++i) {
      const k = j*STRIDE+2*i;
      triangles.push(k,k+1,k+2,k+1,k+3,k+2);
    }
    this.geometry.setIndex(triangles);
    this.geometry.setAttribute('position',this.points);
    this.geometry.setAttribute('color',this.tints);
    this.geometry.setAttribute('uv',this.edge);
    this.material.forceSinglePass = true;
    this.frustumCulled = this.visible = false;
    this.renderOrder = 8;
  }

  // Quadratic strokes with a pointed tail and a rounder leading edge.
  private stroke(ax: number, ay: number, az: number, bx: number, by: number,
    cx: number, cy: number, cz: number, size: number, opacity: number, color: THREE.Color, soft = false): void {
    if (opacity < .008 || this.count >= LIMIT) return;
    const start = STRIDE*this.count++;
    const haze = soft || color === cloud ? 1 : 0;
    for (let i=0; i<=STEPS; ++i) {
      const k = start+i*2, h = i/STEPS, g = 1-h;
      const x = g*g*ax+2*h*g*bx+h*h*cx, y = g*g*ay+2*h*g*by+h*h*cy;
      const z = az+(cz-az)*h;
      const dx = (bx-ax)*g+(cx-bx)*h, dy = (by-ay)*g+(cy-by)*h;
      const thick = size*h*Math.sqrt(g)*2.57 / Math.max(.01, Math.hypot(dx,dy));
      this.edge.setXY(k,-1,haze); this.edge.setXY(k+1,1,haze);
      this.points.setXYZ(k, x-dy*thick, y+dx*thick,z);
      this.points.setXYZ(k+1, x+dy*thick, y-dx*thick,z);
      const alpha = opacity*(.28+.72*h)*smooth(g,0,.215);
      this.tints.setXYZW(k,color.r,color.g,color.b,alpha*(color===fern || color===mossTip ? .97 : .38));
      this.tints.setXYZW(k+1,color.r,color.g,color.b,alpha);
    }
  }

  // The palms hit between gusts. Reuse the same ribbon batch. The
  // origin belongs to the deck, so the spray rides the tilt of the pipe.
  private struck = -Infinity;
  private x = 0;
  private y = 0;

  private skid = false;

  soak(time: number, x: number, y: number, skid = false): void {
    this.skid = skid;
    this.struck = time;
    this.x = x;
    this.y = y;
  }

  reset(): void {
    this.struck = -Infinity;
    this.visible = false;
  }

  private spray(age: number): void {
    const bowl = this.x === 0;
    // A rider's shoulder scuffs a few drops and blades out of the
    // moss. Reserve the rolling sheet for Luke's much heavier hands.
    const skid = this.skid, power = skid ? .326 : bowl ? 1 : .678;
    for (const side of [-1,1]) {
      // A thin sheet of water squeezes out either side of the palm.
      // In the bowl it hooks up along the wall, leaving the lip clear.
      const offset = side * (skid ? .561 : bowl ? 2.883 : 2.647);
      const start = this.x + offset;
      for (let j=0; !skid && j<7; ++j) {
        const t = age - .011*j + .016;
        if (t < 0 || t > .38) continue;
        const f = ((j*3 + (side>0 ? 2 : 0)) % 7)/6;
        const head = 1-Math.exp(-17.553*t);
        const tail = smooth(t,.014,.258);
        const dx = side * (bowl ? 3.997-.778*f : 4.827-2.057*f);
        const dy = power*(2.586+1.871*f);
        const a = start+dx*tail, b = start+dx*head;
        const lift = this.y+.249;
        const c = (bowl ? .193 : .895)*dy;
        const y = (k: number) => lift + k*(2*c*(1-k)+dy*k);
        const soft = j===0 || j===3;
        const fade = (1-smooth(t,.072,.217))*smooth(t,0,.037);
        const z = .634+j*.317;
        this.stroke(a,y(tail),z,(a+b)*.5,lift+c*(head+tail-2*head*tail)+dy*head*tail,
          b,y(head),z+.59,(soft ? .704 : .122+.16*f)*power,fade*(soft ? .422 : .956),soft ? cloud : air);
      }
      // Droplets leave the sheet and fall back. Heavier fragments
      // tumble off the mossy front edge, flashing a lighter underside.
      for (let i=0; i<(skid ? 12 : 36); ++i) {
        const phi = i*1.729+side*3.454+this.x;
        const moss = i%5 === 1;
        const t = age-.017-.075*((i*19)%41)/41+.014*Math.sin(phi);
        const life = (.386+.196*Math.cos(4.25*phi))*(moss ? 1.51 : 1);
        if (t <= 0 || t >= life) continue;
        const q = t/life;
        const high = .5+.5*Math.sin(5.69*phi);
        const vx = side*power*(11.571+6.394*(1-high)+4.113*Math.cos(phi))-(skid ? 1.526 : 0);
        const vy = (power*(7.387+12.838*high)+2.9*Math.sin(phi))*(moss ? .787 : 1);
        const x = start+vx*t/(1+.621*t)+.557*Math.sin(phi+1.508);
        const y = this.y+(skid ? .18 : .473)+(vy-20.826*t)*t;
        if (skid && y < this.y) continue;
        const z = moss ? 1.917+t*6.977 : 1.306+1.861*Math.sin(i*23.271)+t*3.507;
        const alpha = smooth(t,0,.036)*(1-smooth(q,.438,1))*(skid ? smooth(y-this.y,0,.33) : 1);
        if (moss) {
          const angle = phi+(13.62+4.332*Math.sin(phi))*t;
          const sx = .206*Math.cos(angle), sy = .168*Math.sin(angle);
          const spin = Math.sin(1.423*angle);
          this.stroke(x-sx,y-sy,z,x-.43*sy,y+.43*sx,x+sx,y+sy,z+.02,
            .134*(.42+.58*Math.abs(spin)),alpha,spin < 0 ? fern : mossTip);
        } else {
          const span = (.049+.051*(i%6)/5)*(1-.84*smooth(t,.075,.31));
          const speed = (1+.621*t)**2;
          const length = Math.hypot(vx/speed,vy-41.652*t)*span;
          const width = Math.min(length*.401,(.052+.092*high)*(skid ? .512 : 1));
          this.stroke(x-vx*span/speed,y-span*(vy-41.652*t),z,x-.32*vx*span/speed,y-.32*span*(vy-41.652*t),
            x,y,z+.067,.01+width,alpha,i%3===0 ? cloud : foam);
        }
      }
    }
  }

  private finish(): void {
    this.edge.needsUpdate = this.points.needsUpdate = this.tints.needsUpdate = true;
    this.geometry.setDrawRange(0, this.count*STEPS*6);
  }

  present(t: number, nostrils: readonly THREE.Vector3[], small: boolean, now: number): void {
    const age = now-this.struck;
    if (age >= 0 && age < .89) {
      this.count = 0;
      this.spray(age);
      this.visible = this.count > 0;
      this.finish();
      return;
    }
    this.visible = t > (small ? -.61 : -1.37) && t < (small ? .38 : 1.05);
    if (!this.visible) return;
    this.count = 0;
    for (let j=0; j<2; ++j) {
      const sign = j ? 1 : -1;
      const { x: start, y, z } = nostrils[j];
      // Two short intakes. Each wisp travels centrewards and changes
      // curvature as it accelerates. Clear the muzzle between breaths.
      for (let i=0; i<(small ? 3 : 6); ++i) {
        const lane = i%3;
        const peak = small ? -.547 : i < 3 ? -1.355 : -.721;
        const age = t-peak-.081*lane-(j === i%2 ? .053 : 0);
        const k = age/(small ? .294 : .385-.041*lane);
        if (k <= 0 || k >= 1) continue;
        const h = k*(.536+.464*k);
        const tail = Math.max(0,h-.248-.112*lane);
        const span = 6.732+lane*1.204;
        const radius = (lane === 1 ? 2.54 : -3.72)+.337*sign;
        const side = (u: number) => start+sign*(.41+(1-u)*span);
        const height = (u: number) => y+(1-u)*(radius-9.63*u)-.186*u;
        const opacity = smooth(k,0,.45)*(1-smooth(k,.662,.994));
        const mid = (tail+h)/2;
        this.stroke(side(tail),height(tail),z+1.543,side(mid),
          2*height(mid)-.5*(height(tail)+height(h)),side(h),height(h),z+.724,
          .054+.016*lane,.574*opacity,air,true);
      }
      // A short bright core stays rooted inside each nostril until the
      // last jet leaves. It should break free well before the spray lands.
      const snap = smooth(t,0,.065)*(1-smooth(t,.143,.283));
      if (snap > 0) {
        const length = snap*(small ? 2.05 : 4.58);
        this.stroke(start,y+.085,z+.09,start+sign*.36,y-length*.29,start+sign*.61,y-length,z+2.67,
          .359*snap,snap*.72,air);
        this.stroke(start,y+.057,z+.16,start+sign*.33,y-length*.32,start+sign*.63,y-length*.81,z+2.79,
          .136*snap,snap*.73,lime);
      }
      // Breath condenses around each stream. The soft wakes spread
      // with travel, curling out above the foam along the two walls.
      for (let i=0; i<17; ++i) {
        const h = t-.013*i-(j ? .009 : 0);
        if (h <= 0 || h > .435) continue;
        const fan = ((i*11+3+5*j)%17)/17;
        const age = h*(4.36+.63*fan);
        const flight = Math.min(1,age);
        const run = Math.max(0,age-1);
        const reach = small ? .29 : 1;
        const x = start + (sign*(.31+3.75*fan+3.6*run)-start)*flight*reach;
        const height = y + (.84+run*(2+4*fan)-y)*flight*reach;
        const size = (.332+1.89*flight+1.54*run)*reach;
        const alpha = smooth(h,0,.043)*(1-smooth(h,.124,.414));
        const curl = sign*(.52*fan-.23+1.63*run);
        const pz = z+(.6-z)*flight;
        this.stroke(x-curl*size,height+size*1.36,pz, x+sign*.45*size,height,
          x+curl*size,height-size*1.53,pz+.17, size, alpha*(small ? .152 : .41),
          i%3 ? air : cloud, true);
      }
      // The front of the blast reaches the ground on the impulse tick.
      for (let i=0; i<13; ++i) {
        const h = t-.012*i+(sign < 0 ? .011 : 0);
        if (h < 0) continue;
        const k = smooth(h,0,.185), tail = smooth(h,.046,.251);
        const fan = (i*7%13)/13;
        const xx = sign*(.21+5.87*fan), yy = .13+2.34*fan*fan;
        const fade = smooth(h,.04,.078)*(1-smooth(h,.158,.239));
        const dx = xx-start, dy = yy-y;
        const reach = small ? .47 : (i%3 === 0 ? .86+.126*fan : 1);
        const arc = sign*(.6+.34*Math.cos(i*4.51));
        const mist = i%3 === 0;
        this.stroke(start+tail*dx*reach, y+.118+dy*tail*reach,z+.37,
          start+dx*(tail+k)*.5*reach-arc, y+dy*(tail+k)*.5*reach-.87,
          start+dx*k*reach, y+dy*k*reach, .068,
          (mist ? 1.36 : .115+.297*fan)*reach, fade*(small ? .38 : 1)*(mist ? .287 : .917),
          mist ? cloud : i%5===0 ? lime : air);
      }
      if (small) continue;
      const splash = smooth(t,.138,.181)*(1-smooth(t,.206,.31));
      if (splash > 0) {
        const x = sign*(1.64+3.2*(t-.14));
        this.stroke(x-sign*1.63,.38,1.32,x,.5,x+sign*2.41,.636,1.48,.49,splash,air,true);
        this.stroke(x-sign*.81,.129,1.38,x,.316,x+sign*1.38,1.64,1.64,.24,splash,air);
      }
      // Spray fans up and off each wall. The low strokes bend tightly,
      // the fast ones carry on over the coping in a fine green mist.
      for (let i=0; i<18; ++i) {
        const h = t-.151-.011*i-(sign > 0 ? .016 : 0);
        const r = ((i*19+3+7*j)%17)/17, height = 7.2+r*5.9;
        const k = h/(.315+.255*r);
        if (k <= 0 || k >= 1) continue;
        const opacity = smooth(k,0,.196)*(1-smooth(k,.49,1.));
        const run = 7.61+((i*7+j*4)%13)*.47;
        const a = k*k*.74+.26*k, b = Math.sqrt(k);
        const zz = -.31+Math.sin(i*31)*1.87;
        this.stroke(sign*run*a,.29+height*a*a,zz,
          sign*run*(a+b)*.6,.335+height*a*b,sign*run*b,.28+height*b*b,
          zz+.298,i%3===0 ? .861 : .227-.122*r,opacity*(i%3===0 ? .48 : .922),i%3===0 ? cloud : air);
      }
      // Dense, fast spatters with staggered ballistic arcs.
      for (let i=0; i<12+3*j; ++i) {
        const phase = i*13.184+j*41.52;
        const h = t-.157-i*.014-.019*Math.sin(phase);
        const life = .31+((i*41+j*7)%17)*.019;
        if (h<0 || h>life) continue;
        const dx = sign*(6.34+((i+3*j)%6)*2.37), vy = 12.3+6.32*Math.cos(4.71*phase);
        const px = dx*h+sign*(2.07+1.36*Math.sin(phase*6)), py = .56+h*(vy+4-22*h);
        const dz = .019+.011*((i+j)%4);
        this.stroke(px-dx*dz, py-(vy-44*h)*dz, .93, px-dx*dz*.33,py-(vy-44*h)*dz*.33,
          px,py,1.61, .059+.033*((i*3+j*2)%5), smooth(h,0,.019)*(1-smooth(h/life,.47,1)),i%3===0?lime:air);
      }
    }
    this.finish();
  }

  dispose(): void {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
