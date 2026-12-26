import * as THREE from 'three';
import {ProceduralFire} from './procedural-fire';
import {FireCourtyard} from './courtyard';
import {coalGlow} from './coal-glow';
import {COURT_FIRES,COURT_EXTRA_TORCHES} from './court-layout';
import {EXHIBITS} from './exhibits';

/** Level-owned art only. Player, collision, camera, input and post effects are
 * all owned by the ordinary game runtime. */
export class EmberCourtPresentation {
  readonly group=new THREE.Group();
  private readonly court=new FireCourtyard({drawSolids:false,includeLights:false,gameCamera:true});
  private readonly fires:ProceduralFire[]=[];
  private readonly coals:THREE.ShaderMaterial[]=[];
  private readonly fixed:{light:THREE.PointLight;fire:ProceduralFire;intensity:number}[]=[];
  private readonly nearby:{fire:ProceduralFire;colour:THREE.Color;distance:number}[]=[];
  private readonly pool=[new THREE.PointLight(0,0,8),new THREE.PointLight(0,0,8)];

  constructor(parent:THREE.Group){
    this.group.name='Ember Court fire exhibition';this.group.add(this.court);parent.add(this.group);
    EXHIBITS.forEach((spec,i)=>{
      const placement=COURT_FIRES[i],fire=new ProceduralFire(spec.arrangement,i+1);
      fire.position.set(...placement.p);fire.scale.setScalar(placement.scale);this.fires.push(fire);this.group.add(fire);
      const bed=this.court.coalBeds[spec.arrangement];
      if(bed&&fire.coals)this.coals.push(coalGlow(bed,fire.coals,fire.lengthScale,spec.hue));
      if(spec.arrangement==='wisp'||spec.arrangement==='embers'){
        this.nearby.push({fire,colour:new THREE.Color(spec.colour),distance:0});
      }else{
        // Preserve the six permanent lights, including their authored ranges.
        const intensity=spec.arrangement==='wall'?12:spec.arrangement==='bonfire'?10:7;
        const light=new THREE.PointLight(spec.colour,intensity,Math.max(8,intensity),2);
        light.position.copy(fire.position).y+=.6;
        this.fixed.push({light,fire,intensity});
        this.group.add(light);
      }
    });
    COURT_EXTRA_TORCHES.forEach(([x,y,z],i)=>{
      const fire=new ProceduralFire('torch',20+i);
      fire.position.set(x,y+2.1,z);fire.scale.setScalar(.43);this.fires.push(fire);this.group.add(fire);
      this.nearby.push({fire,colour:new THREE.Color(EXHIBITS[0].colour),distance:0});
    });
    this.group.add(...this.pool);
  }

  view(time:number,player:THREE.Vector3){
    for(const fire of this.fires)fire.update(time);
    for(const {light,fire,intensity} of this.fixed)light.intensity=intensity*fire.lightScale;

    // Share two more lights between the hearth, lantern and perimeter torches.
    // Fade to zero before a slot changes hands. Keeping the count constant
    // avoids recompiling every lit material while walking through the court.
    for(const source of this.nearby)source.distance=source.fire.position.distanceTo(player);
    this.nearby.sort((a,b)=>a.distance-b.distance);
    const cutoff=Math.min(12,this.nearby[this.pool.length].distance);
    for(let i=0;i<this.pool.length;i++){
      const {fire,colour,distance}=this.nearby[i],light=this.pool[i];
      light.position.copy(fire.position).y+=.6;
      light.color.copy(colour);
      light.intensity=7*fire.lightScale*(1-THREE.MathUtils.smoothstep(distance,cutoff-2,cutoff));
    }
  }

  dispose(){
    this.group.removeFromParent();this.court.dispose();
    this.fires.forEach(fire=>fire.dispose());
    this.coals.forEach(material=>material.dispose());
    this.fixed.forEach(({light})=>light.dispose());
    this.pool.forEach(light=>light.dispose());
  }
}
