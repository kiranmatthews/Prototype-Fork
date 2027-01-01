import * as THREE from 'three';
import type {Rail} from './rails';
import {puffs} from './puffs';
import {sfx} from './audio';
import {BuriedCharges,validCharges,validChargeRules,MAX_CHARGES,MAX_LAMPS,type ChargeData,type ChargeRules,type Explosion} from './buriedCharges';

/** Mined ground, of one of two kinds.
 *
 * A PRESSURE FIELD: a rectangle that is all one trap. Every step outside its safe spots and rectangles sets the whole
 * of it off at once. Safe regions are gameplay data, never ground art. Ground spots use feet-centre coordinates;
 * rails remain ordinary native rails.
 *
 * A field with `charges`: explosives buried one by one (buriedCharges.ts). Only the one stepped on goes off, after a
 * click and `fuse` seconds, and takes its neighbours with it. */
export interface MinefieldData extends ChargeRules {
  id:number;
  p:[number,number,number]; // ground centre
  s:[number,number]; // width, depth
  spots?:[number,number,number][]; // world x,z,radius
  rectangles?:[number,number,number,number][]; // world centre x,z,width,depth
  charges?:ChargeData[];
  /** @deprecated Retained for round-tripping old levels. Minefields never restrict the board. */
  soft?:true;
  /** With charges: lamps over the field, where they hang (world; y is the ground under them). Each burns until he has come past it. Which
   * charges it hides the green of, they say themselves (`veil`: 1 is the first one here). */
  lamps?:[number,number,number][];
}
const tuple=(v:unknown,n:number):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=100000);
export function validMinefields(value:unknown):value is MinefieldData[]{
  if(!Array.isArray(value)||value.length>32)return false;
  const ids=new Set<number>();let area=0,charges=0;
  return value.every(f=>{
    if(!f||typeof f!=='object'||Object.keys(f).some(k=>!['id','p','s','spots','rectangles','charges','soft','lamps','fuse','stride','land','ripple','blast','shove'].includes(k))||
      !Number.isInteger(f.id)||f.id<1||f.id>1000||ids.has(f.id)||!tuple(f.p,3)||!tuple(f.s,2)||
      f.s.some((v:number)=>v<=0||v>500))return false;
    ids.add(f.id);
    // (a pressure field is filled with mines by the metre; the other kind lists its own, and may be as wide as its level)
    if(f.charges===undefined)area+=f.s[0]*f.s[1];
    // The two kinds do not mix: a field of single charges has no safe ground to list, and one trap has no fuse.
    if(f.charges!==undefined){
      if(f.spots!==undefined||f.rectangles!==undefined||!validCharges(f.charges)||!validChargeRules(f)||(charges+=f.charges.length)>MAX_CHARGES)return false;
      if(f.soft!==undefined&&f.soft!==true)return false;
      if(f.lamps!==undefined&&(!Array.isArray(f.lamps)||f.lamps.length>MAX_LAMPS||!f.lamps.every((p:unknown)=>tuple(p,3)))||f.charges.some((c:ChargeData)=>(c.veil??0)>(f.lamps?.length??0)))return false;
    }else if(['soft','lamps','fuse','stride','land','ripple','blast','shove'].some(k=>f[k]!==undefined))return false;
    return area<=50000&&(['spots','rectangles'] as const).every(key=>f[key]===undefined||
      Array.isArray(f[key])&&f[key].length<=256&&f[key].every((r:unknown)=>tuple(r,key==='spots'?3:4)&&r.slice(2).every(v=>v>0&&v<=500)));
  });
}
export function inMinefield(f:MinefieldData,x:number,z:number):boolean{
  return Math.abs(x-f.p[0])<=f.s[0]/2&&Math.abs(z-f.p[2])<=f.s[1]/2;
}
export function minefieldSafe(f:MinefieldData,x:number,z:number):boolean{
  return !!(f.spots?.some(([sx,sz,r])=>Math.hypot(x-sx,z-sz)<=r)||
    f.rectangles?.some(([sx,sz,w,d])=>Math.abs(x-sx)<=w/2&&Math.abs(z-sz)<=d/2));
}
/** How far to either side a wired rail answers for what is buried (metres). */
const WIRE_REACH=2.4;
export class Minefields {
  readonly fields:{data:MinefieldData;mines:THREE.Vector3[];detonated:boolean;age:number}[];
  readonly trappedRails:{rail:Rail;id:number}[]=[];
  /** The single charges of every field that has them. */
  readonly buried=new BuriedCharges();
  constructor(readonly data:MinefieldData[]){
    for(const field of data)if(field.charges)this.buried.add(field.id,field.charges,field,field.lamps);
    this.fields=data.filter(data=>!data.charges).map(data=>{
      const mines:THREE.Vector3[]=[];
      for(let z=data.p[2]-data.s[1]/2+.45;z<data.p[2]+data.s[1]/2;z+=1.05)
        for(let x=data.p[0]-data.s[0]/2+.45;x<data.p[0]+data.s[0]/2;x+=1.05)
          if(!minefieldSafe(data,x,z))mines.push(new THREE.Vector3(x,data.p[1]-.6,z));
      return{data,mines,detonated:false,age:0};
    });
  }
  get mineCount():number{return this.fields.reduce((n,f)=>n+f.mines.length,0);}
  trigger(id:number,origin:THREE.Vector3):boolean{
    const field=this.fields.find(f=>f.data.id===id);
    if(!field||field.detonated)return false;
    field.detonated=true;field.age=0;
    // The shared puff pool is bounded. Reserve the first, full-size blast for
    // the actual contact before distant charges can consume its particle slots.
    puffs.burst('boomTnt',origin.x,Math.max(field.data.p[1],origin.y)+.15,origin.z,{count:18});
    // All charges still detonate atomically. Smaller sampled bursts fill the
    // field from the contact outward, without flooding the shared particle pool.
    const stride=Math.max(1,Math.ceil(field.mines.length/24)),bursts:THREE.Vector3[]=[];
    for(let i=0;i<field.mines.length;i+=stride)bursts.push(field.mines[i]);
    bursts.sort((a,b)=>a.distanceToSquared(origin)-b.distanceToSquared(origin));
    for(const p of bursts)puffs.burst('boomTnt',p.x,p.y+.7,p.z,{count:2,strength:.55});
    sfx.play('tntBoom',1,.7);return true;
  }
  triggerAt(p:THREE.Vector3):void{
    for(const f of this.fields)if(inMinefield(f.data,p.x,p.z)&&Math.abs(p.y-f.data.p[1])<12)this.trigger(f.data.id,p);
  }
  /** Called after contact resolution. A grind and a tightrope walk both put weight on a rail. */
  contact(pos:THREE.Vector3,previous:THREE.Vector3,grounded:boolean,supportRail:Rail|null,tumbling=false):boolean{
    // Its blasts join the level's own explosions, and those decide who is hit.
    if(this.buried.list.length)this.buried.contact(pos,previous,grounded,tumbling);
    // A rail wired to a field of single charges clicks when he gets on it, and only what lies beside it answers.
    const wired=supportRail&&this.trappedRails.find(({rail,id})=>rail===supportRail&&this.fields.every(f=>f.data.id!==id));
    if(wired){const near=new THREE.Vector3();this.buried.wire(wired.id,at=>{const on=wired.rail.closest(near.copy(at).setY(wired.rail.points[0].y));return on.distance<WIRE_REACH;},pos);}else this.buried.unwire();
    for(const {rail,id}of this.trappedRails){
      if(this.fields.every(f=>f.data.id!==id))continue;
      if(supportRail===rail){this.trigger(id,rail.closest(pos).point);continue;}
      const chest=pos.clone().add(new THREE.Vector3(0,.45,0));
      const contact=rail.closest(chest);
      if(contact.distance<.6)this.trigger(id,contact.point);
    }
    for(const f of this.fields){
      const d=f.data;
      if(grounded&&Math.abs(pos.y-d.p[1])<.22&&!f.detonated){
        // Swept foot pressure also catches a fast board crossing a narrow unsafe
        // interval between safe cells, without applying ground rules in flight.
        const n=Math.abs(previous.y-d.p[1])<.005?Math.min(64,Math.max(1,Math.ceil(pos.distanceTo(previous)/.12))):1;
        for(let i=1;i<=n;i++){
          const t=i/n,x=THREE.MathUtils.lerp(previous.x,pos.x,t),z=THREE.MathUtils.lerp(previous.z,pos.z,t);
          if(inMinefield(d,x,z)&&!minefieldSafe(d,x,z)){this.trigger(d.id,new THREE.Vector3(x,d.p[1],z));break;}
        }
      }
      if(f.detonated&&f.age<1.15&&inMinefield(d,pos.x,pos.z)&&pos.y<d.p[1]+4.5&&pos.y>d.p[1]-2)return true;
    }
    return false;
  }
  update(dt:number,explosions?:Explosion[],eruption?:Parameters<BuriedCharges['update']>[2]):void{
    for(const f of this.fields)if(f.detonated)f.age+=dt;
    if(explosions&&this.buried.list.length)this.buried.update(dt,explosions,eruption);
  }
  inheritPlaytestState(previous: Minefields): number[] {
    for (const field of this.fields) {
      const old = previous.fields.find(f => f.data.id === field.data.id);
      if (old && JSON.stringify(old.data) === JSON.stringify(field.data)) {
        field.detonated = old.detonated;
        field.age = old.age;
      }
    }
    return this.buried.inheritPlaytestState(previous.buried);
  }
  /** `fell`: where he died. It counts for that field, whatever it was that killed him there. */
  reset(hard=true,banked?:readonly boolean[],fell?:THREE.Vector3):void{
    for(const f of this.fields){f.detonated=false;f.age=0;}
    const at=fell&&this.data.find(({charges,p,s})=>charges&&Math.abs(fell.x-p[0])<s[0]/2+3&&Math.abs(fell.z-p[2])<s[1]/2+3);
    this.buried.reset(hard,banked,at?at.id:undefined);
  }
}
