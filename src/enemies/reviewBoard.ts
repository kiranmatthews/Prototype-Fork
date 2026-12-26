import * as THREE from 'three';
import {AngryBall, BALL_SKIN, Grindosaurus, SHELL_BODY} from './board';
import {ENEMY_REVIEW_CYCLES as CYCLES, type BoardKey} from './reviewCycles';

/** Play the actual board opponents against a scripted approach. The studio
 * moves the floor under the actor, keeping the live model and rail together.
 * A solo scrub replays the lead-in, including angular travel and braking. */
export class BoardPreview {
  readonly root = new THREE.Group();
  readonly ready:Promise<void>;
  readonly home = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly shell?:Grindosaurus;
  private readonly skull?:AngryBall;
  private readonly contact:THREE.Object3D;
  private skeleton?:THREE.SkeletonHelper;
  private disposed=false;
  private readonly length:number;
  private readonly starts:Record<string,number> = {};
  private readonly url:string;
  private readonly actor;
  private readonly body;
  private frame=-1;

  constructor(readonly id:BoardKey, siteRoot:URL, scene:THREE.Object3D,
              readonly label:HTMLButtonElement, readonly status:HTMLTableCellElement){
    let index=0;
    for(const part of CYCLES[id]){
      this.starts[part.state]??=index;
      index+=part.frames;
    }
    this.length=index;
    if(id==='grindosaurus'){
      this.url=new URL('enemies/turtle.glb',siteRoot).href;
      const {width,height,length}=SHELL_BODY;
      // Stop on exactly the sixtieth step even after integrating 1/40 metre.
      this.actor=this.shell=new Grindosaurus(new THREE.Vector3(),new THREE.Vector3(0,0,1),
        1.5-1e-7,1.5,.65,this.url);
      this.body=this.shell.group;
      this.root.add(this.body,this.shell.rail.object);
      this.contact=new THREE.Box3Helper(new THREE.Box3(new THREE.Vector3(-width/2,0,-length/2),
        new THREE.Vector3(width/2,height,length/2)),0xff635e);
      this.body.add(this.contact);
      this.ready=this.shell.visual.ready.then(()=>{
        if(this.disposed||this.assetStatus!=='ready')return;
        this.skeleton=new THREE.SkeletonHelper(this.body);
        this.skeleton.visible=false;
        (this.skeleton.material as THREE.LineBasicMaterial).depthTest=false;
        this.skeleton.renderOrder=10;
        // SkeletonHelper already uses the actor's world matrix. Keep it
        // outside the stage offset so that matrix is applied exactly once.
        scene.add(this.skeleton);
      });
    }else{
      this.url=new URL(BALL_SKIN,siteRoot).href;
      this.actor=this.skull=new AngryBall(new THREE.Vector3(),new THREE.Vector3(1,0,0),5,3,.8,12,7,0,this.url);
      this.body=this.skull.mesh;
      this.root.add(this.body);
      const geometry=new THREE.SphereGeometry(this.skull.ballRadius,16,10);
      this.contact=new THREE.LineSegments(new THREE.WireframeGeometry(geometry),new THREE.LineBasicMaterial({
        color:0xff635e,transparent:true,opacity:.38,depthTest:false}));
      geometry.dispose();
      this.body.add(this.contact);
      this.ready=this.skull.ready;
    }
    this.contact.visible=false;
  }

  private step(frame:number,audible:boolean):void{
    const dt=frame?1/60:0;
    if(this.shell)this.shell.step(dt,frame/60,this.target.set(0,0,5),audible);
    else if(this.skull){
      // A first approach from the right, then a crossing and a full stop.
      const at=frame<this.starts.wake?25:frame<this.starts.brake?8:frame<this.starts.wait?-8:this.skull.u;
      this.skull.step(dt,this.target.set(at,0,0),audible);
    }
  }

  sample(active:boolean, solo:boolean, frame:number, motion:string, audible:boolean):void{
    this.root.visible=active;
    this.label.hidden=solo;
    if(!active)return;
    const defeat=motion==='defeat';
    const index=defeat?frame:motion==='cycle'?frame%this.length:motion==='idle'||!solo?0:(this.starts[motion]??0)+frame;
    if(frame===0||index<this.frame||defeat===this.actor.alive){
      this.actor.reset();
      if(defeat)this.actor.defeat();
      this.frame=-1;
    }
    while(this.frame<index)this.step(++this.frame,audible&&this.frame===index);
    if(defeat)this.body.visible=true; // Keep the terminal pose for inspection.
    if(solo)this.root.position.set(0,0,0);else this.root.position.copy(this.home);
    this.root.position.x-=this.body.position.x;
    this.root.position.z-=this.body.position.z;
  }

  bounds(boxes:boolean,bones:boolean):void{
    this.contact.visible=boxes&&this.actor.alive;
    if(this.skeleton)this.skeleton.visible=this.root.visible&&bones;
  }

  get assetStatus(){
    return this.shell?.visual.diagnostics.status??(this.body.userData.assetReady?'ready':this.body.userData.assetError?'error':'loading');
  }

  diagnostics(){
    return {...this.shell?.visual.diagnostics,kind:this.id,status:this.assetStatus,url:this.url,
      state:this.actor.alive?this.actor.state:'defeated',stateTime:this.actor.stateT,grounded:true,alive:this.actor.alive,
      rootPosition:this.body.position.toArray(),rootScale:this.body.scale.toArray(),
      railLength:this.shell?.rail.totalLength,arc:this.skull?.u,ballRadius:this.skull?.ballRadius};
  }

  dispose():void{
    this.disposed=true;
    this.contact.removeFromParent();
    if(this.contact instanceof THREE.LineSegments){
      this.contact.geometry.dispose();
      this.contact.material.dispose();
    }
    this.shell?.visual.dispose();
    this.skull?.dispose();
  }
}
