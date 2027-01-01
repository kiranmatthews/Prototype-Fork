import * as THREE from 'three';
import { orbPathBlocked } from './orbPath';
import type { Enemy, Level, Projectile } from '../level';
import { STRIKER } from './highPunch';
import { SHOVER } from './shover';
import { DROPPER } from './dropper';
import { MORTAR } from './mortar';
import { PULSE, PulseFootprint } from './pulse';
import { SPINNER } from './spinner';
import { FUSE } from './fuse';
import { LASER, laserRim, laserVisible } from './laser';
import { skimmerRushEnd } from './skimmer';
import { ease } from './motion';

const HOT = new THREE.Color(0xff6331), GOLD = new THREE.Color(0xffc332), LIGHT = new THREE.Color(0xfff6ba);
const INK = new THREE.Color(0x552132);
const FOAM = new THREE.Color(0xb8fffa);
const RUBY = new THREE.Color(0xff1749), WHITE = new THREE.Color(0xfffdf6);
const TAU = Math.PI * 2;

// A pair of paper darts flanking the bearing. The open space between them
// keeps the actual orb, solid disc or hollow ring readable. The raised outer
// edges still read in a nearly level side view.
function bearingGeometry() {
  const positions:number[]=[], colours:number[]=[];
  for(const side of [-1,1]){
    const point=(x:number,y:number,z:number,colour:THREE.Color,alpha:number)=>{
      positions.push(x*side,y,z);
      colours.push(colour.r,colour.g,colour.b,alpha);
    };
    for(const face of [-1,1]){
      point(.59,0,.26,INK,.96);point(1.21,.16*face,-.23,INK,.86);point(.80,0,-.13,INK,.96);
      point(.65,0,.19,LIGHT,1);point(1.12,.12*face,-.16,GOLD,1);point(.82,0,-.085,HOT,1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,4));
  return geometry;
}

type Bearing={mesh:THREE.Mesh;shot?:Projectile};
const sightFrom=new THREE.Vector3(), sightTo=new THREE.Vector3();
const AIM_HEIGHT=.7, WARNING_LEAD=.86;

/** One world-space draw per stripe, impact area or incoming shot.
 * A tightening broken circle locks into a solid rim. The wave fills the
 * ground inside its growing edge. Both work without text or a HUD. */
export class EnemySignal {
  private readonly positions = new THREE.BufferAttribute(new Float32Array(900 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  private readonly colours = new THREE.BufferAttribute(new Float32Array(900 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  private readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  }));
  private count = 0;
  private extent = 0;
  private footprint?: PulseFootprint;
  private readonly guide=new THREE.Vector3();
  private bearings?:Bearing[];
  private sight?:Bearing;

  constructor(root: THREE.Object3D) {
    this.mesh.name = 'Enemy ground signal';
    this.mesh.userData.enemySignal = true;
    this.mesh.raycast = () => {}; // a transient projection has no selectable surface
    this.mesh.visible = false;
    this.mesh.geometry.boundingSphere = new THREE.Sphere();
    this.mesh.geometry.setAttribute('position', this.positions);
    this.mesh.geometry.setAttribute('color', this.colours);
    root.add(this.mesh);
  }

  private point(theta: number, radius: number, height: number, colour: THREE.Color, alpha: number): void {
    this.extent=Math.max(this.extent,Math.abs(radius)+Math.abs(height));
    this.positions.setXYZ(this.count, radius * Math.sin(theta),
      height, radius * Math.cos(theta));
    this.colours.setXYZW(this.count++, colour.r, colour.g, colour.b, alpha);
  }

  private band(inner: number, outer: number, colour: THREE.Color, opacity: number,
    phase = 0, gaps = false, rise = 0, fade = 1, limit?: Float32Array): void {
    for (let i = 0; i < 36; i++) {
      if ((gaps && i % 6 === 0) || limit && limit[i] < outer - 1e-5) continue;
      const a = i * TAU / 36 + phase, b = a + TAU / 36;
      this.point(a, inner, 0, colour, opacity * fade);
      this.point(a, outer, rise, colour, opacity);
      this.point(b, outer, rise, colour, opacity);
      this.point(a, inner, 0, colour, opacity * fade);
      this.point(b, outer, rise, colour, opacity);
      this.point(b, inner, 0, colour, opacity * fade);
    }
  }

  /** Keep the centre line fixed between the two locked endpoints. Across
   * its width, follow the road so the near edge cannot sink into a bank. */
  private tracks(to:THREE.Vector3, width:number, active:boolean, normal?:Readonly<THREE.Vector3>):void {
    const p=this.mesh.position, dx=to.x-p.x, dz=to.z-p.z;
    const length=Math.hypot(dx,dz);
    if(length<.05)return;
    const s=dx/length, c=dz/length, rise=(to.y-p.y)/length;
    const bank=normal&&normal.y>.001?(s*normal.z-c*normal.x)/normal.y:0;
    this.extent=Math.max(this.extent,length+Math.abs(to.y-p.y)+width*Math.hypot(1,bank)+.16);
    const point=(x:number,z:number,colour:THREE.Color,alpha:number)=>{
      this.positions.setXYZ(this.count,c*x+s*z,z*rise+x*bank,c*z-s*x);
      this.colours.setXYZW(this.count++,colour.r,colour.g,colour.b,alpha);
    };
    const bar=(left:number,right:number,a:number,b:number,colour:THREE.Color,alpha:number)=>{
      point(left,a,colour,alpha);point(right,a,colour,alpha);point(right,b,colour,alpha);
      point(left,a,colour,alpha);point(right,b,colour,alpha);point(left,b,colour,alpha);
    };
    const ink=active?HOT:GOLD;
    bar(-width,width,0,length,INK,.36);
    for(const side of [-1,1]) {
      const x=side*width;
      bar(x-.045,x+.045,0,length,ink,1);
      bar(x-.014,x+.014,0,length,LIGHT,.9);
    }
    bar(-width,width,length-.045,length,LIGHT,1);
    const first=length-.28;
    for(let z=first;z>.28&&this.count<860;z-=1.24){
      for(const side of [-1,1]){
        point(0,z,LIGHT,1);point(side*width*.59,z-.28,ink,1);point(0,z-.14,ink,1);
      }
    }
  }

  /** Broken focus rings close around a thin sight. Only the solid,
   * white-cored tube is dangerous. Both use the actual pitched socket
   * and the same twelve-sided section and clipped ends as contact. */
  private laser(m:Enemy['mind'],t:number,live:boolean):void {
    const d=m.velocity, rim=laserRim(d), end=m.origin.distanceTo(m.target);
    this.extent=end+.5;
    const point=(i:number,z:number,r:number,colour:THREE.Color,alpha:number)=>{
      const v=rim[i], k=r/LASER.radius;
      this.positions.setXYZ(this.count,z*d.x+k*v.x,z*d.y+k*v.y,z*d.z+k*v.z);
      this.colours.setXYZW(this.count++,colour.r,colour.g,colour.b,alpha);
    };
    const shell=(a:number,b:number,r:number,s:number,colour:THREE.Color,alpha:number,gaps=false)=>{
      for(let i=0;i<rim.length;i++){
        if(gaps&&i%3===0)continue;
        const j=(i+1)%rim.length;
        point(i,a,r,colour,alpha);point(j,a,r,colour,alpha);point(j,b,s,colour,alpha);
        point(i,a,r,colour,alpha);point(j,b,s,colour,alpha);point(i,b,s,colour,alpha);
      }
    };
    if(!live){
      const u=ease((t-LASER.lock)/(LASER.charge-LASER.lock));
      const r=.38-.22*u;
      shell(0,end,.055,.055,m.locked?RUBY:GOLD,.29);
      shell(0,end,.021,.021,m.locked?HOT:LIGHT,.95);
      for(let z=.45;z<end;z+=4.1)shell(z,z,r-.052,r,m.locked?HOT:GOLD,1,!m.locked);
      return;
    }
    const r=LASER.radius, core=.059+.006*Math.cos(t*39);
    shell(0,end,r*1.53,r*1.53,RUBY,.12);
    shell(0,end,r,r,RUBY,.91);
    shell(0,end,core,core,WHITE,1);
    shell(0,0,core,.27,WHITE,.88);
    shell(end,end,0,r,WHITE,1);
    const travel=t*15%5;
    for(let z=travel;z<end;z+=5)shell(z,Math.min(z+.10,end),r,r*1.15,LIGHT,.82);
  }

  // A post can charge a second round before the first has left the level.
  // Reuse geometry and slots up to the peak number of simultaneous shots.
  private bearing(shot?:Projectile):Bearing {
    const slots=this.bearings??=[];
    let free: Bearing|undefined;
    for(const slot of slots){
      if(shot&&slot.shot===shot)return slot;
      if(!slot.shot&&slot!==this.sight)free=slot;
    }
    if(!free){
      const mesh=new THREE.Mesh(slots[0]?.mesh.geometry??bearingGeometry(),this.mesh.material);
      mesh.name='Incoming shot';
      mesh.userData.enemySignal=true;
      mesh.raycast=this.mesh.raycast;
      this.mesh.parent!.add(mesh);
      free={mesh};
      slots.push(free);
    }
    free.shot=shot;
    return free;
  }

  /** Project the rider onto the sight line. Even while closing at a run
   * the cue cannot veer off the locked line or jump at the handoff. */
  private mark(at:THREE.Vector3,v:THREE.Vector3,player:THREE.Vector3,limit:number,level?:Level,shot?:Projectile):void {
    const speed=Math.hypot(v.x,v.z);
    if(speed<1e-6)return;
    const ahead=((player.x-at.x)*v.x+(player.z-at.z)*v.z)/speed;
    if(shot&&ahead<-.75){this.endFlight(shot);return;}
    const lead=THREE.MathUtils.clamp((ahead-WARNING_LEAD)/speed,0,limit);
    // The darts sit short of the rider to clear their silhouette.
    // Test the rest of the projected path to the rider too. A wall
    // immediately in front of them can stop a shot after it passes a dart.
    if(shot&&limit>0&&ahead>0&&level){
      sightTo.copy(at).addScaledVector(v,Math.min(ahead/speed,limit));
      if(shot.mode?level.projectilePathBlocked(at,sightTo):orbPathBlocked(level,at,sightTo)){
        this.endFlight(shot);
        return;
      }
    }
    const slot=this.bearing(shot);
    if(!shot)this.sight=slot;
    slot.mesh.position.copy(at).addScaledVector(v,lead);
    slot.mesh.rotation.y=Math.atan2(v.x,v.z);
    slot.mesh.scale.setScalar(.92);
    slot.mesh.visible=true;
  }

  /** The stripe ends on the deck. The darts show the actual shot height,
   * including when it crosses a step or aims at a jumping player. */
  private aim(m:Enemy['mind'], sentry:boolean, level?:Level):void {
    const p=this.mesh.position;
    const {target,locked}=m;
    const origin=sentry?m.origin:sightFrom.copy(p).setY(p.y+AIM_HEIGHT);
    if(level&&(!level.enemyTargetLive||(sentry?orbPathBlocked(level,origin,target):level.projectilePathBlocked(origin,target))))return;
    const floor=target.y-AIM_HEIGHT;
    const y=level&&Math.abs(floor-p.y)>.015 ? level.nearbyFloorY(target.x,target.z,floor)??p.y : p.y;
    this.tracks(this.guide.copy(target).setY(y),locked?.30:.43,locked);
    this.mark(origin,this.guide.subVectors(target,origin),level?.playerPos??target,1);
    if(!locked)this.sight?.mesh.scale.setScalar(1);
  }

  /** After release only the two separated darts remain. Slide them along
   * the actual velocity, never sideways towards a dodging player. A homing
   * shot can only promise the direction it is travelling this instant. */
  flight(pr:Projectile,level:Level):void {
    if(pr.lob||pr.mode==='return'||!pr.owner.alive||!level.enemyTargetLive){
      this.endFlight(pr);
      return;
    }
    this.mark(pr.mesh.position,pr.vel,level.playerPos,pr.mode==='seeker'?0:pr.life,level,pr);
  }

  endFlight(pr:Projectile):void {
    if(this.bearings)for(const slot of this.bearings)if(slot.shot===pr){
      slot.mesh.visible=false;
      slot.shot=undefined;
    }
  }

  hide(): void {
    this.mesh.visible = false;
    this.sight=undefined;
    if(this.bearings)for(const slot of this.bearings){
      slot.mesh.visible=false;
      slot.shot=undefined;
    }
  }
  get visible(): boolean { return this.mesh.visible; }
  dispose(): void {
    if(this.bearings){
      for(const slot of this.bearings)slot.mesh.removeFromParent();
      this.bearings[0].mesh.geometry.dispose();
    }
    this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose();
  }

  private show(at: THREE.Vector3, y: number, lift=.036): void {
    this.mesh.visible = this.count > 0;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(at).setY(y + lift);
    this.mesh.geometry.setDrawRange(0, this.count);
    this.mesh.geometry.boundingSphere!.radius=this.extent+.001;
    // Invisible marks can go many frames between draws. Keep only the
    // latest range and exclude unused vertices left by a longer mark.
    this.positions.clearUpdateRanges();
    this.colours.clearUpdateRanges();
    this.positions.addUpdateRange(0,this.count*3);
    this.colours.addUpdateRange(0,this.count*4);
    this.positions.needsUpdate = this.colours.needsUpdate = true;
  }

  update(e: Pick<Enemy,'kind'|'state'|'stateT'|'mind'|'baseY'|'group'|'alive'|'asleep'|'attackBox'|'footing'>, level?: Level): void {
    const p = this.mesh.position.copy(e.group.position).setY(e.baseY);
    if (!e.alive || e.asleep) { this.hide(); return; }
    if(this.sight){this.sight.mesh.visible=false;this.sight=undefined;}
    this.count = this.extent = 0;
    const { kind, state, stateT: t, mind: m } = e;
    if(kind==='railRider'&&m.locked&&!m.spent){
      p.copy(m.origin);
      this.tracks(m.target,.32,state==='rush');
    }else if((kind==='roadblock'||kind==='sideswipe')&&m.locked&&!m.spent){
      p.copy(m.origin);
      this.tracks(m.target,kind==='roadblock'?.24:.55,state==='block'||state==='cut',e.footing?.normal);
    }else if(kind==='jet'&&m.locked){
      this.guide.copy(m.target).setY(p.y);
      this.tracks(this.guide,.21,state==='live');
    } else if (kind==='burst'&&laserVisible(e)){
      this.laser(m,t,state==='fire');
      this.show(m.origin,m.origin.y,0);
      return;
    } else if ((kind==='sentry'||kind==='disc'||kind==='seeker') && state==='charge') {
      this.aim(m,kind==='sentry',level);
    } else if(kind==='airlane'&&m.locked){
      p.y=m.origin.y;
      this.band(0,.57,INK,.30,0,false,0,.3);
      this.band(.52,.59,FOAM,.85);
    } else if (kind === 'intercept' && m.locked) {
      if(state==='plant'||m.origin.distanceToSquared(m.target)<.0025){
        p.copy(m.target);
        this.band(.5,.65,state==='load'?GOLD:HOT,.9);
      }else{
        p.copy(m.origin);
        this.tracks(m.target,.64,state==='cut');
      }
    } else if (kind === 'swoop' && m.locked) {
      p.copy(m.origin);
      this.tracks(m.target,.67,state==='dive'||state==='pass');
    } else if ((kind==='shover'||kind==='striker')&&!m.spent&&m.locked&&(state==='brace'||state==='strike')){
      const yaw=e.group.rotation.y, strike=kind==='shover'?SHOVER:STRIKER;
      this.guide.set(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(strike.reach).add(p);
      this.tracks(this.guide,strike.halfWidth,m.sweeping);
    } else if (kind==='duelist'&&m.locked){
      this.tracks(m.target,.30,state==='counter');
    } else if (kind==='fuse'&&(state==='charge'||state==='burst')){
      const r=FUSE.radius, flash=state==='burst', a=flash?Math.max(0,1-t/FUSE.fade):1;
      const inner=Math.max(.06,r*(1-m.warning));
      this.band(0,r,flash?LIGHT:INK,(flash?.66:.26)*a,0,false,0,.36*a);
      this.band(r-.13,r,HOT,.95*a);
      this.band(r-.04,r,LIGHT,.85*a);
      if(!flash)this.band(inner-.06,inner,GOLD,.96,-t*2,true);
    } else if (kind==='nest'&&(state==='orbit'||state==='lock'||state==='dive')){
      p.copy(m.target);
      const r=.76, colour=state==='dive'?HOT:GOLD;
      this.band(0,r,INK,.38,0,false,0,.28);
      this.band(r-.09,r,colour,.98,-t*2,!m.locked);
      this.band(r-.03,r,LIGHT,.9);
      const u=state==='dive'?m.pathPhase:state==='lock'?1:m.warning;
      const radius=state==='dive'?r*(1-u*.9):r+(1-u)*.36;
      this.band(radius-.04,radius+.025,colour,.86,t,true);
    } else if (kind === 'pounce' && (state==='gather'||state==='pounce')) {
      p.copy(m.target);
      const phase=state==='pounce'?m.pathPhase:0;
      this.band(0,.65,INK,.42,0,false,0,.3);
      this.band(.55,.65,phase>.72?HOT:GOLD,.98,-t*3,!m.locked);
      this.band(1.07,1.12,LIGHT,.95,0,!m.locked);
      this.band(1.11-.85*phase,1.17-.85*phase,GOLD,.88,-t*2,true,.04);
    } else if (kind === 'bounder' && m.locked) {
      p.copy(m.target);
      const u=state==='vault'?m.pathPhase:0;
      this.band(0,.6,INK,.45,0,false,0,.26);
      this.band(.51,.61,u>.75?HOT:GOLD,.98,t*2,state!=='vault');
      this.band(.58,.63,LIGHT,.9);
      const r=1.18-u*.56;
      this.band(r-.062,r,LIGHT,.9,-t,true,.035);
    } else if (kind === 'skimmer') {
      const flare = state === 'flare';
      if(m.locked&&(flare||state==='rush')){
        this.tracks(skimmerRushEnd(m,this.guide).setY(p.y),.42,state==='rush');
      }
      if (flare&&!m.locked) {
        p.copy(m.target);
        const r = .68 + .46 * (1 - m.warning);
        this.band(r - .1, r, GOLD, .97, -t * 3, true, .07);
        this.band(.67, .72, LIGHT, .86);
      } else {
        const u = (t * (state === 'rush' ? 3 : 1.45)) % 1;
        const r = .49 + .67 * u;
        this.band(r - .062, r, FOAM, .9 * (1 - u), t, true, .03);
        this.band(.38, .44, FOAM, .6, -t * 2, true, .055);
      }
    } else if(kind==='spinner'&&m.warning>0){
      const edge=SPINNER.radius, r=.54+(edge-.54)*m.warning;
      this.band(edge-.08,edge,GOLD,.82,t,true);
      this.band(r-.12,r,m.warning>.8?HOT:GOLD,.96,-t,true,.045);
      this.band(r-.025,r,LIGHT,.94);
    } else if(kind==='spinner'&&m.radius>0){
      const r=m.radius;
      for(let i=0;i<4;i++){
        const a=m.pathPhase+e.group.rotation.y+i*Math.PI/2;
        for(let k=-3;k<3;k++){
          const u=a+k*.064,v=u+.064;
          this.point(u,r-.08,.012,HOT,.84);
          this.point(u,r,.018,LIGHT,.9);
          this.point(v,r,.018,LIGHT,.9);
          this.point(u,r-.08,.012,HOT,.84);
          this.point(v,r,.018,LIGHT,.9);
          this.point(v,r-.08,.012,HOT,.84);
        }
      }
    } else if(kind==='pulse'&&state==='brace'){
      const r=PULSE.radius, u=PULSE.start+(r-PULSE.start)*(1-m.warning);
      const limit=level?(this.footprint??=new PulseFootprint()).sample(level,p,t===0):undefined;
      this.band(r-.065,r,GOLD,.76,0,true,0,1,limit);
      this.band(u-.15,u,m.warning>.78?HOT:GOLD,.93,0,true,.045,1,limit);
      this.band(u-.035,u,LIGHT,.93,0,false,0,1,limit);
    } else if(kind==='pulse'&&state==='wave'&&m.radius>0){
      const r=m.radius, inner=Math.max(0,r-PULSE.band);
      const limit=level?(this.footprint??=new PulseFootprint()).sample(level,p,false):undefined;
      // Keep the interior visible right up to the cover on each spoke,
      // even where the brighter outer edge has long since been clipped.
      for(let i=0;i<36;i++){
        const reach=limit?Math.min(r,limit[i]):r;
        if(reach<=0)continue;
        const a=TAU*i/36,b=TAU*(i+1)/36;
        this.point(a,0,.012,HOT,.52);
        this.point(a,reach,.018,HOT,.63);
        this.point(b,reach,.018,HOT,.63);
      }
      this.band(inner,r,HOT,.95,0,false,.05,.3,limit);
      this.band(Math.max(inner,r-.07),r,LIGHT,.96,0,false,.08,1,limit);
      for(let i=0;i<36;i++){
        if(limit&&limit[i]<r-1e-5)continue;
        const a=TAU*(i+.5)/36, h=i%2?PULSE.height*.58:PULSE.height;
        this.point(a-.07,inner,.04,HOT,.72);
        this.point(a,r,h,LIGHT,.96);
        this.point(a+.07,inner,.04,HOT,.72);
      }
    } else if (kind === 'mortar' && state === 'burst') {
      p.copy(m.target);
      const r = m.radius;
      if (r > 0) {
        this.band(0, r, HOT, .92, 0, false, .12, .12);
        this.band(r * .94, r, LIGHT, .95, 0, false, .13);
        this.band(r, r + .05, GOLD, .45, t * 2, true, .26);
      }
    } else {
      const mortar = kind === 'mortar' && (state === 'charge' || state === 'fire' || state === 'flight');
      const trap = kind === 'dropper' && (state === 'lock' || state === 'drop');
      if (mortar || trap) {
        p.copy(m.target);
        const r = mortar ? MORTAR.radius : DROPPER.radius;
        const u = state === 'charge' || state === 'lock' ? m.warning : 1;
        const inside = (mortar ? state === 'charge' ? .91-.27*u : .64-.57*m.pathPhase : .72-.62*u) * r;
        const fixed=mortar?m.locked:u>.8;
        this.band(0, r, INK, .32, 0, false, 0, .2);
        this.band(r - .13, r, fixed ? HOT : GOLD, .97, t * 2, !fixed);
        this.band(r - .04, r, LIGHT, .9);
        this.band(inside - .035, inside + .035, LIGHT, .85, -t, true);
      }
    }
    this.show(p, p.y);
  }
}
