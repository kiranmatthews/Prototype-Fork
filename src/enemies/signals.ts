import * as THREE from 'three';
import type { Enemy, Level } from '../level';
import { BEATS } from './tactics';
import { GUARD } from './guard';
import { SHOVER } from './shover';
import { HUNTER } from './hunter';
import { HEAVY } from './heavy';
import { PURSUER } from './pursuer';
import { DROPPER } from './dropper';
import { MORTAR } from './mortar';
import { PULSE, PulseFootprint } from './pulse';
import { SPINNER } from './spinner';
import { FUSE } from './fuse';
import { ease } from './motion';

const HOT = new THREE.Color(0xff6331), GOLD = new THREE.Color(0xffc332), LIGHT = new THREE.Color(0xfff6ba);
const SAND = new THREE.Color(0xda8c46), INK = new THREE.Color(0x552132);
const FOAM = new THREE.Color(0xb8fffa);
const TAU = Math.PI * 2;

/** One world-space draw, only for the duration of a tell or ground strike.
 * A tightening broken circle locks into a solid rim. Expanding shock fronts
 * leave a hollow centre. Neither needs a HUD, text or colour recognition. */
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
  private readonly offset=new THREE.Vector3();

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
    this.extent=Math.max(this.extent,Math.abs(radius)+Math.abs(height)+this.offset.manhattanLength());
    this.positions.setXYZ(this.count, this.offset.x + radius * Math.sin(theta),
      this.offset.y + height, this.offset.z + radius * Math.cos(theta));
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

  /** A centre and a rim per hand fit in the same draw as a single tell.
   * A split strike keeps the second mark after the first weight lifts. */
  private weight(at: THREE.Vector3, clock: number, live: boolean): void {
    if (clock > HEAVY.end + 1e-6 || clock >= HEAVY.start - 1e-6 && !live) return;
    this.offset.subVectors(at, this.mesh.position);
    this.band(0, HEAVY.radius, live ? LIGHT : INK, live ? .8 : .55, 0, false, 0, .55);
    this.band(HEAVY.radius - (live ? .115 : .065), HEAVY.radius,
      live || clock >= 0 ? HOT : GOLD, 1, clock * 3, clock < 0, .035);
    this.offset.set(0,0,0);
  }

  /** Trace the committed path only as far as the first obstruction. Marks
   * are in the actor's ground plane, independent of its animated pose. */
  private tracks(to:THREE.Vector3, width:number, active:boolean, pursuit=false):void {
    const p=this.mesh.position, dx=to.x-p.x, dz=to.z-p.z;
    const length=Math.hypot(dx,dz);
    if(length<.05)return;
    this.extent=Math.max(this.extent,length+Math.abs(to.y-p.y)+width+.16);
    const s=dx/length, c=dz/length, rise=(to.y-p.y)/length;
    const point=(x:number,z:number,colour:THREE.Color,alpha:number)=>{
      this.positions.setXYZ(this.count,c*x+s*z,z*rise,c*z-s*x);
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
    // Face away from the pursuer and its arrows still advance with it.
    // The broad bar follows the leading edge of the live contact box.
    if(pursuit && active) {
      const front=Math.min(length,PURSUER.front);
      bar(-width,width,front-.12,front,LIGHT,1);
    }
    const first=pursuit ? length-.28-(length-.56)%1.24 : length-.28;
    for(let z=first;z>.28&&this.count<860;z-=1.24){
      for(const side of [-1,1]){
        point(0,z,LIGHT,1);point(side*width*.59,z-.28,ink,1);point(0,z-.14,ink,1);
      }
    }
  }

  hide(): void { this.mesh.visible = false; }
  get visible(): boolean { return this.mesh.visible; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }

  private show(at: THREE.Vector3, y: number): void {
    this.mesh.visible = this.count > 0;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(at).setY(y + .036);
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

  update(e: Pick<Enemy,'kind'|'state'|'stateT'|'mind'|'baseY'|'group'|'fish'|'alive'|'asleep'|'attackBox'>, level?: Level): void {
    const p = this.mesh.position.copy(e.group.position).setY(e.baseY);
    if (!e.alive || e.asleep) { this.hide(); return; }
    this.count = this.extent = 0;
    const { kind, state, stateT: t, mind: m } = e;
    if (kind==='pursuer'&&m.locked&&(state==='brace'||state==='chase')){
      this.tracks(m.target,PURSUER.halfWidth,state==='chase',true);
    } else if(kind==='jet'&&m.locked){
      this.guide.copy(m.target).setY(p.y);
      this.tracks(this.guide,.21,state==='live');
    } else if(kind==='heavy'&&m.locked&&(state==='hoist'||state==='pound')){
      const clock=state==='hoist'?-1:t;
      this.weight(m.origin,clock,!m.otherHand.isEmpty());
      this.weight(m.target,clock-(m.volley?HEAVY.delay:0),!!e.attackBox&&!e.attackBox.isEmpty());
    } else if ((kind==='sentry'||kind==='burst')&&
        (state==='charge'||kind==='burst'&&state==='fire'&&m.pathPhase<3&&!m.spent)){
      this.guide.copy(m.target).setY(p.y);
      this.tracks(this.guide,m.locked?.30:.43,m.locked);
    } else if ((kind==='disc'||kind==='seeker') && state==='charge') {
      // The line is a bearing preview, so it stays on the deck even
      // when the lock was taken during the player's jump.
      this.guide.copy(m.target).setY(p.y);
      this.tracks(this.guide,m.locked?.3:.42,false);
    } else if(kind==='airlane'&&m.locked){
      p.y=m.origin.y;
      this.band(0,.57,INK,.30,0,false,0,.3);
      this.band(.52,.59,FOAM,.85);
    } else if (kind === 'ram' && m.locked) {
      this.tracks(m.target,.69,state==='rush');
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
    } else if ((kind==='guard'||kind==='shover')&&!m.spent&&m.locked&&(state==='brace'||state==='strike')){
      const yaw=e.group.rotation.y, strike=kind==='guard'?GUARD:SHOVER;
      this.guide.set(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(strike.reach).add(p);
      this.tracks(this.guide,strike.halfWidth,m.sweeping);
    } else if (kind==='hunter'&&m.locked){
      p.copy(m.origin);
      this.tracks(m.target,HUNTER.halfWidth,m.sweeping);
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
    } else if (kind === 'leaper' && state==='spout' && e.fish) {
      p.y=e.fish.water;
      const spout=(.35+.65*ease(m.warning))*Math.max(1.4,e.fish.top-e.fish.water-.35);
      this.band(.18,.43,FOAM,.95,t*6,true,spout);
      this.band(.42,.79,FOAM,.6,t*4,true,.1);
    } else if (kind === 'skimmer') {
      const flare = state === 'flare';
      if(m.locked&&(flare||state==='rush')){
        this.guide.copy(m.target).setY(p.y);
        this.tracks(this.guide,.42,state==='rush');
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
    } else if (kind === 'burrower' && (state === 'buried' || state === 'tremor' || state === 'erupt' || state === 'sink')) {
      const erupts = state === 'erupt', strength = m.warning;
      const r = erupts ? .85 + t * 2 : .76 + strength * .22;
      const alpha = erupts ? 1 - ease(t / BEATS.burrower.erupt) : 1;
      this.band(0, r, INK, .45 * alpha, 0, false, 0, .25);
      this.band(r - .18, r, m.locked ? HOT : SAND, .94 * alpha, 0, true, .065);
      for (let i = 0; i < 12; i++) {
        const a = TAU * i / 12, lift = erupts ? .65 * Math.sin(t * 8.6) : .08 + strength * (.26 + .14 * Math.sin(i * 4 + t * 22));
        this.point(a - .22, r - .21, .02, SAND, alpha);
        this.point(a, r - .03, lift, LIGHT, alpha);
        this.point(a + .17, r, .02, SAND, alpha);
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
