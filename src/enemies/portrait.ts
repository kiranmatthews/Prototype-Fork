import * as THREE from 'three';
import type { EnemyVisual } from './types';

// Orthographic portrait of the real, posed training rig. One snapshot per
// form, without a second renderer, a GPU readback, or a pose change in play.
const side=192;
const view=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.34,.59,0,'XYZ'));
const sun=new THREE.Vector3(-.42,.76,.54).normalize();
export function rigPortrait(visual:EnemyVisual):HTMLCanvasElement {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side;
  const ctx=canvas.getContext('2d')!, image=ctx.createImageData(side,side);
  const depth=new Float32Array(side*side).fill(-Infinity);
  const meshes:{positions:Float32Array;geo:THREE.BufferGeometry}[]=[];
  const v=new THREE.Vector3(), min=new THREE.Vector3(Infinity,Infinity,Infinity), max=min.clone().negate();
  visual.group.updateWorldMatrix(true,true);
  const camera=view.clone().multiply(visual.group.matrixWorld.clone().invert());
  visual.group.traverseVisible(node=>{
    if(!(node instanceof THREE.Mesh)||!node.geometry.attributes.color)return;
    const geo=node.geometry, matrix=camera.clone().multiply(node.matrixWorld);
    const positions=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<positions.length;i+=3){
      node.getVertexPosition(i/3,v).applyMatrix4(matrix);
      min.min(v);max.max(v);v.toArray(positions,i);
    }
    meshes.push({positions,geo});
  });
  const scale=(side-18)/Math.max(.01,max.x-min.x,max.y-min.y);
  const x0=(side-(min.x+max.x)*scale)/2, y0=(side+(min.y+max.y)*scale)/2;
  const a=new THREE.Vector3(), b=a.clone(), c=a.clone(), normal=a.clone(), colour=new THREE.Color();
  for(const {positions:p,geo} of meshes){
    for(let i=0;i<p.length;i+=3){
      p[i]=x0+p[i]*scale;
      p[i+1]=y0-p[i+1]*scale;
      p[i+2]*=scale;
    }
    const indices=geo.index?.array;
    for(let i=0;i<(indices?.length??p.length/3);i+=3){
      const first=indices?.[i]??i;
      a.fromArray(p,first*3);b.fromArray(p,(indices?.[i+1]??i+1)*3);c.fromArray(p,(indices?.[i+2]??i+2)*3);
      const x1=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))), x2=Math.min(side-1,Math.ceil(Math.max(a.x,b.x,c.x)));
      const y1=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))), y2=Math.min(side-1,Math.ceil(Math.max(a.y,b.y,c.y)));
      b.sub(a);c.sub(a);normal.crossVectors(b,c);
      if(normal.z>=-.0001)continue;
      const inverse=1/normal.z;
      normal.normalize();normal.set(-normal.x,normal.y,-normal.z);
      const light=.5+.75*Math.max(0,normal.dot(sun)), rim=.07*(1-normal.z)**3;
      colour.fromBufferAttribute(geo.attributes.color,first).multiplyScalar(light).addScalar(rim).convertLinearToSRGB();
      for(let y=y1;y<=y2;y++)for(let x=x1;x<=x2;x++){
        const dx=x+.5-a.x, dy=y+.5-a.y;
        const u=(dx*c.y-dy*c.x)*inverse, w=(dy*b.x-dx*b.y)*inverse;
        if(u<0||w<0||u+w>1)continue;
        const k=y*side+x, z=a.z+b.z*u+c.z*w;
        if(z<=depth[k])continue;
        depth[k]=z;
        image.data[k*4]=colour.r*255;image.data[k*4+1]=colour.g*255;
        image.data[k*4+2]=colour.b*255;image.data[k*4+3]=255;
      }
    }
  }
  ctx.putImageData(image,0,0);
  return canvas;
}
