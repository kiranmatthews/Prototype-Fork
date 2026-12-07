import * as THREE from 'three';
import type {Player} from '../player';
import {DEFAULT_SKATEBOARD_SETTINGS, type SkateboardSettingsValue} from '../skateboard/settings';
import {RIDER_SCALE} from './riderScale';

/** The points of a board Shopify's effects name. */
type Contact = 'nose' | 'frontTruck' | 'center' | 'backTruck' | 'tail';
type Vec = {x:number;y:number;z:number};
/** A world matrix, column-major, from either Three build. */
type Drawn = {matrixWorld:{elements:ArrayLike<number>}};

/** What one of Shopify's board effects reads of its skater each frame: its grind
 * sparks (`hle` in the World chunk), its wire arcs (`Gle`) or its board trail (`ybe`). */
export interface BoardEffectSource {
  rig:unknown;
  contact?:string;
  position?:unknown;
  quaternion?:unknown;
  generation?:number;
  // The grind sparks' rail, as Shopify's controller reports it.
  grinding?:boolean;
  surfaceY?:number;
  railPoint?:Vec|null;
  railDir?:Vec|null;
  copingEntryLeft?:number;
  [key:string]:unknown;
}

/** The support his skate animation names, as Shopify's effects name its point. */
const CONTACTS:Record<string,Contact> = {
  'front-truck':'frontTruck', 'rear-truck':'backTruck', 'nose-tip':'nose', 'tail-tip':'tail', deck:'center', griptape:'center',
};

/** Where Shopify's board model has its wheels: hubs 9 cm either side of the
 * board's middle line and 3 cm up, on axles 19.77 cm either side of its middle.
 * Its board trail finds its four wheels from these (`$S` in the World chunk). */
const SHOPIFY_WHEEL = {x:.09, y:.03, z:.1977};

/** One of the two axle bones Shopify's effects look for on its skater, standing
 * at the middle of a pair of his wheels as they are drawn. Its x axis reaches
 * from Shopify's wheel hubs out to his. */
class AxleBone {
  readonly matrixWorld = new THREE.Matrix4();
  readonly parent = null;
  constructor(private readonly place:(bone:AxleBone)=>void, readonly end:'front'|'back'){}
  updateWorldMatrix():void {this.place(this);}
  getWorldPosition<T extends {set(x:number,y:number,z:number):unknown}>(target:T):T {
    this.place(this);
    const e=this.matrixWorld.elements;
    target.set(e[12],e[13],e[14]);
    return target;
  }
}

/** Shopify's grind sparks, wire arcs and board trail find the board on its own
 * skater. They read the rig's `Front_Axle` and `Back_Axle` bones (and, for the
 * trail, the wheels on `Board_mesh`), the contact its grind animation loads and
 * the rail point under it. While BoneMan rides, that skater stands hidden at
 * his body in a pose of its own, its axles a hand's width or more from his and
 * higher or lower. The rail point and direction come from controller state only
 * Shopify's own grind keeps, so for him they stay at the rail's first point,
 * pointing nowhere: sparks either never come or come at the height where the
 * rail began, and a trail streams from beside his board.
 *
 * This hands those effects his board as it is drawn: axles on his board's own
 * truck lines, wheels where his wheels are, the contact his grind loads, and the
 * rail at the height his board rides it. Shopify's code still decides when they
 * fire, how many and how they look. */
export class BoardSparks {
  private readonly copies = new WeakMap<BoardEffectSource,BoardEffectSource>();
  private readonly local = new THREE.Vector3();
  private readonly travel = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly reach = new THREE.Matrix4();
  private readonly scale = new THREE.Vector3();
  private readonly support = new THREE.Vector3();
  private readonly position = new THREE.Vector3();
  private readonly quaternion = new THREE.Quaternion();
  private readonly railDir = new THREE.Vector3();
  private readonly front = new AxleBone(bone=>this.place(bone),'front');
  private readonly back = new AxleBone(bone=>this.place(bone),'back');
  /** The board mesh Shopify's trail takes its wheels from: skinned to the two
   * axle bones, each bound where Shopify's own axle is. */
  private readonly mesh = {isSkinnedMesh:true, bindMatrix:new THREE.Matrix4(), skeleton:{bones:[this.front,this.back],
    boneInverses:[new THREE.Matrix4().makeTranslation(0,-SHOPIFY_WHEEL.y,-SHOPIFY_WHEEL.z),new THREE.Matrix4().makeTranslation(0,-SHOPIFY_WHEEL.y,SHOPIFY_WHEEL.z)]}};
  /** Shopify's rig as its effects look it up, by name. Each bone reports where
   * his axle is drawn when it is asked, as a bone would. */
  readonly rig = {getObjectByName:(name:string)=>name==='Front_Axle'?this.front:name==='Back_Axle'?this.back:name==='Board_mesh'?this.mesh:undefined};

  /** `drawn` is his board as the park draws it this frame: its world matrix at the park's scale. */
  constructor(private readonly player:Player,private readonly board:THREE.Object3D,private readonly drawn:()=>Drawn|undefined){}

  /** The source Shopify built from its own skater, with BoneMan's board in its place. */
  read(source:BoardEffectSource):BoardEffectSource {
    let copy=this.copies.get(source);
    if(!copy)this.copies.set(source,copy={...source});
    Object.assign(copy,source);
    copy.rig=this.rig;
    this.boardMatrix(this.matrix).decompose(this.position,this.quaternion,this.scale);
    // His board itself: the trail measures his speed from it.
    if('position' in source)copy.position=this.position;
    if('quaternion' in source)copy.quaternion=this.quaternion;
    const contact=this.board.userData.skateContact,local=contact?.local;
    if('contact' in source)copy.contact=this.contact(contact?.support);
    if('surfaceY' in source){
      const p=this.player as any,rail=p.grindRail;
      copy.grinding=source.grinding===true && p.state==='grind' && !!rail;
      if(copy.grinding){
        // Where his board meets what it rides, as his skate animation holds it:
        // on the rail's own line, at the height his board rides it.
        this.support.copy(local?this.local.fromArray(local):this.local.set(0,0,0)).applyMatrix4(this.matrix);
        copy.surfaceY=this.support.y;copy.railPoint=this.support;
        copy.railDir=this.railDir.copy(rail.tangentAt(p.grindT));
        // Shopify holds its sparks back while its own skater settles onto a coping.
        copy.copingEntryLeft=0;
      }
    }
    return copy;
  }

  /** The contact Shopify's effects would use for the support his grind loads.
   * On both trucks, the trailing one: the one Shopify's skater sparks from in a 50-50.
   * Reads his board as `read` found it. */
  private contact(support:string|undefined):Contact {
    if(support!=='both-trucks')return (support && CONTACTS[support]) || 'center';
    const p=this.player as any,rail=p.grindRail;
    if(p.state!=='grind' || !rail)return 'backTruck';
    const e=this.matrix.elements;
    this.travel.copy(rail.tangentAt(p.grindT)).multiplyScalar(p.grindDir);
    // The board's own +Z is its nose.
    return e[8]*this.travel.x+e[9]*this.travel.y+e[10]*this.travel.z>=0?'backTruck':'frontTruck';
  }

  /** An axle bone where his axle is drawn: at the middle of that pair of his
   * wheels, reaching across to their hubs. */
  private place(bone:AxleBone):void {
    const s=(this.board.userData.settings ?? DEFAULT_SKATEBOARD_SETTINGS) as SkateboardSettingsValue,scale=s.overallScale;
    const z=(bone.end==='front'?s.frontTruckLocalZ:s.rearTruckLocalZ)*scale;
    this.reach.makeScale(s.wheelTrackHalfWidth*scale/SHOPIFY_WHEEL.x,1,1).setPosition(0,s.wheelRadius*scale,z);
    this.boardMatrix(bone.matrixWorld).multiply(this.reach);
  }

  /** His board's world matrix in the park as it is drawn this frame. */
  private boardMatrix(target:THREE.Matrix4):THREE.Matrix4 {
    const drawn=this.drawn();
    if(drawn)return target.fromArray(drawn.matrixWorld.elements as number[]);
    // Not drawn yet: his board as it last stood, reduced to the park's scale.
    return target.makeScale(RIDER_SCALE,RIDER_SCALE,RIDER_SCALE).multiply(this.board.matrixWorld);
  }
}
