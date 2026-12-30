import * as THREE from 'three';

export interface CameraView {
  p: readonly number[];
  s: readonly number[];
  yaw: number;
  feather: number;
  /** Optional world-space composition, independent of the gameplay heading. */
  cameraPosition?: readonly [number, number, number];
  cameraTarget?: readonly [number, number, number];
  cameraFov?: number;
  cameraAspect?: number;
  /** Translation-only follow distance; ordinary authored views retain the close limit. */
  cameraFollowDistance?: number;
  /** Opt in to the authored scale in side views instead of the live close rig. */
  cameraKeepDistance?: boolean;
  /** Use the course rig's smoothed heading with this shot's pitch and scale. */
  cameraFollowCourse?: boolean;
  /** A long lens: the kept distance may pass the close limit, so a narrow
   * field of view holds its framing from far back and flattens the picture. */
  cameraTelephoto?: boolean;
  /** A sudden step of his (hands closing on a rope or a bar) reaches the
   * picture over a quarter of a second instead of jolting all of it. */
  cameraEaseSteps?: boolean;
  /** Relative target height keeps tall crate goals visible at a close lens. */
  cameraFollowTargetHeight?: number;
  /** Look-ahead: the subject stands this share of half the picture's width to
   * the left of its centre, so that more of what is coming is in view. */
  cameraFollowLead?: number;
  /** On a narrow lane: how much of his way to either side of the volume's middle
   * line the lens goes along with, 0 to 1. Without it, all of it. With less he
   * moves across the picture, and what stands beside the lane stays in it. */
  cameraFollowAcross?: number;
  /** Legacy authoring metadata; gameplay no longer starts with a distant establishing shot. */
  cameraIntroDistance?: number;
}

export interface CameraViewMatch { view: CameraView; weight: number; }

/** Shared render-only bonus shot. Keep it out of Level.cameraViews: legacy
 * bonus rooms already own their movement axes through cardinal travel zones. */
export const BONUS_PRESENTATION_VIEW:CameraViewMatch={weight:1,view:{
  p:[0,0,0],s:[1,1,1],yaw:0,feather:1,
  cameraPosition:[2,8.2,22],cameraTarget:[2,5.6,0],cameraFollowDistance:26,
  cameraFollowTargetHeight:5.3,cameraIntroDistance:0,cameraFov:49,cameraAspect:1.3,
}};

/** Opt-in presentation context for a side-view shot that holds the landing
 * surface while the character jumps through the frame. */
export interface CameraViewGroundFollow {
  /** Retain an explicitly storyboarded room’s authored composition. */
  authoredComposition?: boolean;
  groundY: number | null;
  grounded: boolean;
  dt: number;
}

export interface CameraSideFollow {
  travel: { x: number; z: number } | null;
  distance: number;
  dt?: number;
}

/** A side-on authored shot uses the same close scale as the gameplay rig.
 * Compare view and route directions, so rotated bonus courses and climbing
 * galleries follow the same rule without level names or world-axis guesses. */
export function cameraSideWeight(view: CameraView, travel: CameraSideFollow['travel']): number {
  if (!travel || !view.cameraPosition || !view.cameraTarget || view.cameraFollowCourse) return 0;
  const x = view.cameraTarget[0] - view.cameraPosition[0];
  const z = view.cameraTarget[2] - view.cameraPosition[2];
  const length = Math.hypot(x, z) * Math.hypot(travel.x, travel.z);
  if (length < 1e-6) return 0;
  const alignment = Math.abs((x * travel.x + z * travel.z) / length);
  return 1 - THREE.MathUtils.smoothstep(alignment, .25, .75);
}

/** The same spatial feather owns both the heading and optional framing. */
export function cameraViewAt(views: readonly CameraView[], x:number,y:number,z:number,bonus=false):CameraViewMatch|null {
  // Bonus presentation is uniform even outside authored volumes or in old saves.
  // Movement callers omit this flag and keep their existing zones/headings.
  if(bonus)return BONUS_PRESENTATION_VIEW;
  let match:CameraViewMatch|null=null;
  for(const view of views){
    const angle=THREE.MathUtils.degToRad(view.yaw),c=Math.cos(angle),s=Math.sin(angle);
    const dx=x-view.p[0],dz=z-view.p[2];
    const edge=Math.min(view.s[0]/2-Math.abs(c*dx-s*dz),view.s[1]/2-Math.abs(y-view.p[1]),view.s[2]/2-Math.abs(s*dx+c*dz));
    const weight=THREE.MathUtils.smoothstep(edge,0,Math.max(.001,view.feather));
    if(weight>(match?.weight??0))match={view,weight};
  }
  return match;
}

/** Metres a second a subject may move before `cameraEaseSteps` takes it for a jolt: a rider at full pace on a side leg, and a little more. */
const EASE_ABOVE=13.2;

/** A presentation layer over the live rig, including chase and split cameras.
 * Restore the underlying pose before its next step so a fixed shot never
 * feeds back into follow-camera damping or changes movement physics. */
export class CameraViewFraming {
  private applied=false;
  private readonly position=new THREE.Vector3();
  private readonly orientation=new THREE.Quaternion();
  private readonly up=new THREE.Vector3();
  private fov=0;
  private readonly shotEye=new THREE.Vector3();
  private readonly shotTarget=new THREE.Vector3();
  private readonly shotMatrix=new THREE.Matrix4();
  private readonly shotOrientation=new THREE.Quaternion();
  private readonly worldUp=new THREE.Vector3(0,1,0);
  private readonly followEye=new THREE.Vector3();
  private readonly followTarget=new THREE.Vector3();
  private readonly courseBack=new THREE.Vector3();
  private groundView:CameraView|null=null;
  private sideView:CameraView|null=null;
  private sideWeight=0;
  private easeView:CameraView|null=null;
  private readonly easeFrom=new THREE.Vector3();
  private readonly ease=new THREE.Vector3();
  private supportY=0;
  private anchorY=0;
  private leadX=0;
  private lastX=0;
  private direction=1;

  restore(camera:THREE.PerspectiveCamera):void {
    if(!this.applied)return;
    camera.position.copy(this.position);camera.quaternion.copy(this.orientation);camera.up.copy(this.up);
    if(camera.fov!==this.fov){camera.fov=this.fov;camera.updateProjectionMatrix();}
    this.applied=false;
  }

  apply(camera:THREE.PerspectiveCamera,match:CameraViewMatch|null,subject?:THREE.Vector3,snap=false,groundFollow?:CameraViewGroundFollow,sideFollow?:CameraSideFollow):void {
    if(!match){this.groundView=null;this.sideView=null;this.easeView=null;this.sideWeight=0;return;}
    const {view,weight}=match;
    if(!view.cameraPosition&&!view.cameraTarget&&view.cameraFov===undefined)return;
    this.position.copy(camera.position);this.orientation.copy(camera.quaternion);this.up.copy(camera.up);this.fov=camera.fov;
    this.applied=true;
    const bonus=view===BONUS_PRESENTATION_VIEW.view;
    if(bonus)sideFollow=undefined;
    const shotFov=view.cameraFov===undefined?this.fov:bonus?view.cameraFov:Math.min(this.fov,view.cameraFov);
    if(view.cameraPosition&&view.cameraTarget){
      this.shotEye.fromArray(view.cameraPosition);this.shotTarget.fromArray(view.cameraTarget);
      const composed=!bonus&&groundFollow?.authoredComposition===true;
      const closeLimit=view.cameraTelephoto&&view.cameraKeepDistance?100:18;
      const authoredDistance=bonus ? view.cameraFollowDistance! : groundFollow && !composed ? 13.4 : Math.min(closeLimit,view.cameraFollowDistance??this.shotEye.distanceTo(this.shotTarget));
      const desiredSide = !composed && sideFollow ? cameraSideWeight(view, sideFollow.travel) : 0;
      this.sideWeight = snap || this.sideView !== view || sideFollow?.dt === undefined
        ? desiredSide : THREE.MathUtils.lerp(this.sideWeight, desiredSide, 1-Math.exp(-6*Math.max(0,sideFollow.dt)));
      this.sideView = view;
      const side = this.sideWeight;
      const distance = view.cameraKeepDistance ? authoredDistance : THREE.MathUtils.lerp(authoredDistance,
        Math.min(authoredDistance, sideFollow?.distance ?? authoredDistance), side);
      // Bonus owns its lens without changing the parent's camera or controls.
      if(groundFollow){camera.fov=bonus ? shotFov : composed ? view.cameraFov??46 : 46;camera.updateProjectionMatrix();}
      if(subject){
        const targetHeight=THREE.MathUtils.lerp(groundFollow && !composed && !bonus ? 2.7 : view.cameraFollowTargetHeight??1.3,1.3,side);
        this.followTarget.copy(subject);
        if(view.cameraEaseSteps&&!bonus&&sideFollow?.dt!==undefined){
          // A catch sets him over by up to a metre in one step. He takes it at
          // once. What is faster than anybody runs or rides comes into the shot
          // as an offset that dies away.
          const dt=Math.max(0,sideFollow.dt);
          if(snap||this.easeView!==view)this.ease.set(0,0,0);
          else{
            const dx=subject.x-this.easeFrom.x,dz=subject.z-this.easeFrom.z,step=Math.hypot(dx,dz),over=step>0?Math.max(0,1-EASE_ABOVE*dt/step):0;
            this.ease.x-=dx*over;this.ease.z-=dz*over;
          }
          this.ease.multiplyScalar(Math.exp(-8*dt));
          this.easeView=view;this.easeFrom.copy(subject);this.followTarget.add(this.ease);
        }else this.easeView=null;
        if(view.cameraFollowAcross!==undefined){
          const angle=THREE.MathUtils.degToRad(view.yaw),rightX=Math.cos(angle),rightZ=-Math.sin(angle);
          // However narrow the window, he stays well inside of it.
          const most=.62*Math.tan(THREE.MathUtils.degToRad(shotFov)/2)*distance*camera.aspect;
          const held=THREE.MathUtils.clamp(((subject.x-view.p[0])*rightX+(subject.z-view.p[2])*rightZ)*(1-view.cameraFollowAcross),-most,most);
          this.followTarget.x-=rightX*held;this.followTarget.z-=rightZ*held;
        }
        if(groundFollow){
          const floor=groundFollow.groundY;
          const supported=floor!==null&&Number.isFinite(floor);
          const fresh=snap||this.groundView!==view;
          if(fresh){
            this.supportY=supported?Math.min(subject.y,floor):subject.y;
            this.anchorY=this.supportY;
            this.direction=1;this.leadX=(composed||bonus?0:.9)*Math.min(1,distance/13.4);this.lastX=subject.x;
          }else if(groundFollow.grounded)this.supportY=supported?floor:subject.y;
          this.groundView=view;
          const travel=subject.x-this.lastX;
          if(Math.abs(travel)>.012)this.direction=Math.sign(travel);
          this.lastX=subject.x;
          const desiredLead=(composed||bonus?0:this.direction)*Math.min(1.45,Math.max(.45,camera.aspect*1.05))*Math.min(1,distance/13.4);
          this.leadX=THREE.MathUtils.lerp(this.leadX,desiredLead,1-Math.exp(-3*Math.max(0,groundFollow.dt)));
          this.followTarget.x+=this.leadX;

          // A higher floor under an airborne player is a future landing, not
          // an instruction to bob the shot. Hold the last supported height;
          // the head/feet bounds below still allow tall climbs and drops.
          const fov=camera.fov;
          const tangent=Math.tan(THREE.MathUtils.degToRad(fov)/2);
          this.followEye.copy(this.shotEye).sub(this.shotTarget).normalize();
          const sine=this.followEye.y,cosine=Math.hypot(this.followEye.x,this.followEye.z);
          const frameHeight=(screenY:number)=>screenY*tangent*distance/Math.max(.1,cosine+screenY*tangent*sine);
          const maxRise=targetHeight+frameHeight(bonus ? .65 : .63)-2.5;
          const minDrop=targetHeight+frameHeight(bonus ? -.8 : -.72);
          const low=subject.y-maxRise;
          // A void fall keeps its last composition. Only follow downward
          // when the player's existing support probe sees a real receiver.
          const high=supported?subject.y-minDrop:Infinity;
          const goal=THREE.MathUtils.clamp(this.supportY,low,high);
          const blend=fresh?1:1-Math.exp(-5*Math.max(0,groundFollow.dt));
          this.anchorY=THREE.MathUtils.clamp(THREE.MathUtils.lerp(this.anchorY,goal,blend),low,high);
          this.followTarget.y=this.anchorY;
        }else this.groundView=null;
        this.followTarget.y+=targetHeight;
        this.followEye.copy(this.shotEye).sub(this.shotTarget);
        if(view.cameraFollowCourse){
          // Keep the heading of the live rig through the bend. A fixed
          // heading would catch up all at once on leaving the pool.
          const back=this.courseBack.set(0,0,1).applyQuaternion(this.orientation).setY(0);
          if(back.lengthSq()>1e-8){
            back.setLength(Math.hypot(this.followEye.x,this.followEye.z));
            this.followEye.set(back.x,this.followEye.y,back.z);
          }
        }
        if(view.cameraFollowLead){
          // In picture widths, not metres: a narrow window keeps him in view.
          const lead=view.cameraFollowLead*Math.tan(THREE.MathUtils.degToRad(shotFov)/2)*distance*camera.aspect;
          const across=Math.hypot(this.followEye.x,this.followEye.z)||1;
          this.followTarget.x+=this.followEye.z/across*lead;this.followTarget.z-=this.followEye.x/across*lead;
        }
        this.followEye.setLength(distance).add(this.followTarget);
        this.shotEye.copy(this.followEye);this.shotTarget.copy(this.followTarget);
      }else this.shotEye.sub(this.shotTarget).setLength(distance).add(this.shotTarget);
      this.shotMatrix.lookAt(this.shotEye,this.shotTarget,this.worldUp);
      this.shotOrientation.setFromRotationMatrix(this.shotMatrix);
      camera.position.lerp(this.shotEye,weight);
      camera.quaternion.slerp(this.shotOrientation,weight);
      camera.up.lerp(this.worldUp,weight).normalize();
    }
    if(view.cameraFov!==undefined&&(!groundFollow||bonus)){
      // Bonus rooms share the default lens; follow distance controls the zoom.
      camera.fov=THREE.MathUtils.lerp(camera.fov,shotFov,weight);camera.updateProjectionMatrix();
    }
  }
}

/** A fixed view inside an oriented volume, feathered only at its boundary. */
export function cameraViewDirection(views: readonly CameraView[], x:number,y:number,z:number,
  base:{x:number;z:number}):{x:number;z:number} {
  const match=cameraViewAt(views,x,y,z);
  if(!match)return base;
  const {weight,view}=match,heading=THREE.MathUtils.degToRad(view.yaw);
  const start=Math.atan2(-base.x,-base.z);
  const delta=Math.atan2(Math.sin(heading-start),Math.cos(heading-start));
  const angle=start+delta*weight;
  return {x:-Math.sin(angle),z:-Math.cos(angle)};
}

/** Camera turns cannot rotate a continuously held walking/skating intention. */
export class CameraInputFrame {
  needsSeed=true;
  private held=false;
  private stickX=0;
  private stickY=0;
  private forward={x:0,z:-1};
  reset():void {this.held=false;this.needsSeed=true;}
  sample(mx:number,my:number,camera:{x:number;z:number}):{x:number;z:number} {
    const length=Math.hypot(mx,my),active=length>.1;
    const changed=active&&this.held&&(mx*this.stickX+my*this.stickY)/length<.7;
    if(!active||!this.held||changed){
      const scale=1/(Math.hypot(camera.x,camera.z)||1);
      this.forward={x:camera.x*scale,z:camera.z*scale};
      if(active){this.stickX=mx/length;this.stickY=my/length;}
    }
    this.held=active;this.needsSeed=false;
    return this.forward;
  }
}

/** A course whose shot swings from ahead of the runner to behind them turns the stick's frame about in one step.
 * So does the step into or out of a stretch seen from the side. A stick held across such a turn (a quarter turn
 * or more) keeps its meaning until it is let go or pushed another way. Ordinary bends stay with the course. */
export class TurnedInputFrame {
  private last:{x:number;z:number}|null=null;
  private held:{x:number;z:number}|null=null;
  /** While a turn is held: the stick that was held through it. Otherwise: the stick of the step before. */
  private stickX=0;
  private stickY=0;
  reset():void {this.last=this.held=null;this.stickX=this.stickY=0;}
  sample(mx:number,my:number,frame:{x:number;z:number}):{x:number;z:number} {
    const length=Math.hypot(mx,my),active=length>.1;
    const same=active&&(mx*this.stickX+my*this.stickY)/length>=.7;
    if(this.held){if(!same)this.held=null;}
    else if(same&&this.last&&this.last.x*frame.x+this.last.z*frame.z<.35)this.held=this.last;
    if(!this.held){this.stickX=active?mx/length:0;this.stickY=active?my/length:0;}
    this.last={x:frame.x,z:frame.z};
    return this.held??frame;
  }
}
