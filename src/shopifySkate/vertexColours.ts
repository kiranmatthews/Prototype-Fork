import * as THREE from 'three';

type Paint = THREE.Material & {color?:THREE.Color;map?:THREE.Texture|null;vertexColors?:boolean};
type Pixels = {data:ArrayLike<number>;width:number;height:number;scale:number};
type Entry = {geometry:THREE.BufferGeometry;signature:string;ready:boolean};

/** Bake the authored albedo into the existing vertices once the source image
 * arrives. Only the proxy owns these colours: native assets/materials remain
 * intact. Rendering then needs no colour texture or fragment texture sample. */
export class VertexColours {
  private cache = new WeakMap<THREE.BufferGeometry,Map<string,Entry>>();
  private images = new WeakMap<object,Pixels>();
  private uv = new THREE.Vector2();
  private tint = new THREE.Color();

  private pixels(texture:THREE.Texture):Pixels|null {
    const image=texture.image;
    if(!image?.width||!image?.height)return null;
    let pixels=this.images.get(image);
    if(pixels)return pixels;
    if(image.data){
      pixels={data:image.data,width:image.width,height:image.height,
        scale:image.data instanceof Float32Array?1:1/255};
    }else{
      const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
      const context=canvas.getContext('2d',{willReadFrequently:true});
      if(!context)return null;
      context.drawImage(image,0,0);
      const imageData=context.getImageData(0,0,canvas.width,canvas.height);
      pixels={data:imageData.data,width:imageData.width,height:imageData.height,scale:1/255};
    }
    this.images.set(image,pixels);return pixels;
  }

  private index(value:number,size:number,wrap:THREE.Wrapping):number {
    if(wrap===THREE.RepeatWrapping)return (value%size+size)%size;
    if(wrap===THREE.MirroredRepeatWrapping){const period=(value%(size*2)+size*2)%(size*2);return period<size?period:size*2-1-period;}
    return Math.max(0,Math.min(size-1,value));
  }

  private sample(texture:THREE.Texture,pixels:Pixels,u:number,v:number):THREE.Color {
    this.uv.set(u,v);texture.transformUv(this.uv);
    const x=this.uv.x*pixels.width-.5,y=this.uv.y*pixels.height-.5;
    const x0=Math.floor(x),y0=Math.floor(y),fx=x-x0,fy=y-y0;
    const component=(channel:number)=>{
      let value=0;
      for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
        const offset=(this.index(y0+dy,pixels.height,texture.wrapT)*pixels.width+this.index(x0+dx,pixels.width,texture.wrapS))*4+channel;
        let colour=pixels.data[offset]*pixels.scale;
        // Filter in the same linear space used by the renderer's sRGB sampler.
        if(texture.colorSpace===THREE.SRGBColorSpace)colour=colour<=.04045?colour/12.92:Math.pow((colour+.055)/1.055,2.4);
        value+=colour*(dx?fx:1-fx)*(dy?fy:1-fy);
      }
      return value;
    };
    return this.tint.setRGB(component(0),component(1),component(2),THREE.LinearSRGBColorSpace);
  }

  get(source:THREE.BufferGeometry,material:THREE.Material|THREE.Material[]):Entry {
    const materials=(Array.isArray(material)?material:[material]) as Paint[];
    const pixels=materials.map(value=>value.map?this.pixels(value.map):null);
    const ready=materials.every((value,i)=>!value.map||pixels[i]!==null);
    for(const value of materials)if(value.map?.matrixAutoUpdate)value.map.updateMatrix();
    const version=(attribute:THREE.BufferAttribute|THREE.InterleavedBufferAttribute)=>
      `${attribute.count}:${'isInterleavedBufferAttribute' in attribute?attribute.data.version:attribute.version}`;
    const split=materials.length>1&&source.index!==null;
    const signature=[...Object.entries(source.attributes).map(([key,value])=>
      key+(split||key==='color'||key.startsWith('uv')?version(value):value.count)),
      source.index?.version,JSON.stringify(source.groups),
      ...materials.map((value,i)=>[value.color?.r,value.color?.g,value.color?.b,value.vertexColors,
        value.map?.id,value.map?.version,value.map?.channel,value.map?.flipY,value.map?.colorSpace,
        value.map?.wrapS,value.map?.wrapT,value.map?.matrix.elements.join(','),pixels[i]?.width,pixels[i]?.height].join(':'))].join('|');
    let variants=this.cache.get(source);
    if(!variants){variants=new Map();this.cache.set(source,variants);source.addEventListener('dispose',()=>{for(const entry of variants!.values())entry.geometry.dispose();});}
    const key=materials.map(value=>value.uuid).join('|'),cached=variants.get(key);
    if(cached?.signature===signature){
      if(!split){
        for(const [name,attribute] of Object.entries(source.attributes))if(name!=='color')cached.geometry.setAttribute(name,attribute);
        cached.geometry.morphAttributes=source.morphAttributes;
        cached.geometry.boundingBox=source.boundingBox;cached.geometry.boundingSphere=source.boundingSphere;
      }
      return cached;
    }
    cached?.geometry.dispose();
    // A material boundary can share an index. Splitting those references keeps
    // both colours without moving, simplifying or dropping any triangle.
    const geometry=split?source.toNonIndexed():new THREE.BufferGeometry();
    if(!split){
      geometry.attributes={...source.attributes};geometry.setIndex(source.index);
      geometry.morphAttributes=source.morphAttributes;geometry.morphTargetsRelative=source.morphTargetsRelative;
      geometry.groups=source.groups.map(group=>({...group}));
    }
    geometry.name=source.name;geometry.drawRange={...source.drawRange};
    geometry.boundingBox=source.boundingBox;geometry.boundingSphere=source.boundingSphere;
    const position=geometry.getAttribute('position'),colours=new Float32Array(position.count*3);
    const existing=geometry.getAttribute('color');
    const paint=(vertex:number,materialIndex:number)=>{
      const value=materials[materialIndex]??materials[0],map=value.map;
      const uv=geometry.getAttribute(map?.channel?'uv'+map.channel:'uv');
      const colour=map&&pixels[materialIndex]&&uv?this.sample(map,pixels[materialIndex]!,uv.getX(vertex),uv.getY(vertex)):this.tint.setRGB(1,1,1);
      if(value.color)colour.multiply(value.color);
      if(value.vertexColors&&existing){colour.r*=existing.getX(vertex);colour.g*=existing.getY(vertex);colour.b*=existing.getZ(vertex);}
      colour.toArray(colours,vertex*3);
    };
    for(let vertex=0;vertex<position.count;vertex++)paint(vertex,0);
    if(materials.length>1)for(const group of geometry.groups)
      for(let index=group.start;index<Math.min(position.count,group.start+group.count);index++)paint(index,group.materialIndex??0);
    geometry.setAttribute('color',new THREE.BufferAttribute(colours,3));
    const entry={geometry,signature,ready};variants.set(key,entry);return entry;
  }
}
