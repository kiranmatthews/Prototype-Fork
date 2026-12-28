import * as THREE from 'three';

// Two jets off the nose, breaking into curls of wind as they hit the pipe.
// Keep the centre of the funnel clear for the rider. Evaluate every stroke
// on the move clock so a freeze, pause or skipped frame cannot shed spray.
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
      this.tints.setXYZW(k,color.r,color.g,color.b,alpha*.38);
      this.tints.setXYZW(k+1,color.r,color.g,color.b,alpha);
    }
  }

  present(t: number, nostrils: readonly THREE.Vector3[], small: boolean): void {
    this.visible = t > (small ? -.61 : -1.37) && t < (small ? .38 : 1.05);
    if (!this.visible) return;
    this.count = 0;
    for (let j=0; j<2; ++j) {
      const sign = j ? 1 : -1;
      const { x: start, y, z } = nostrils[j];
      // Breath pulled in from the sides, in two little spirals.
      for (let i=0; i<5; ++i) {
        const h = t+1.32-.076*i+(sign < 0 ? .09 : 0);
        if (h < 0) continue;
        const k = (h/.527)%1, d = 1-k, dy = Math.sin(i*17+sign)*3;
        const opacity = smooth(k,0,.25)*(1-smooth(k,.54,.97))*(1-smooth(t,-.209,-.075));
        this.stroke(start+sign*9*d,y+dy*d-1,z+1,start+sign*4*d,y-2.8*d,
          start+sign*3.3*d*d,y-.3-.8*d,z+.4,.074,.68*opacity,air);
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
    this.edge.needsUpdate = this.points.needsUpdate = this.tints.needsUpdate = true;
    this.geometry.setDrawRange(0, this.count*STEPS*6);
  }

  dispose(): void {
    this.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
