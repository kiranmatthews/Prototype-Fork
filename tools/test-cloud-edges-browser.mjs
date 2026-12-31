import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.argv[2]||'http://127.0.0.1:5187/';
const browser=await chromium.launch(process.env.CHROMIUM_PATH
  ?{executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--enable-unsafe-swiftshader']}
  :{channel:'chrome',headless:true});
try{
  const errors=[];
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/__cloud-edges',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Cloud edges</title>'}));
  await page.goto(new URL('__cloud-edges',base).href);
  const result=await page.evaluate(async()=>{
    const src=await (await fetch('/src/cloudPathPass.ts')).text();
    const T=await import(src.match(/import\s+\*\s+as\s+THREE\s+from\s+["']([^"']+)/)[1]);
    const {CloudPathPass}=await import('/src/cloudPathPass.ts');
    const {createCloudPlatform}=await import('/src/cloudPlatform.ts');
    const renderer=new T.WebGLRenderer({antialias:false}),gl=renderer.getContext();
    const w=innerWidth,h=innerHeight,pass=new CloudPathPass();
    renderer.setSize(w,h);renderer.outputColorSpace=T.LinearSRGBColorSpace;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,w/h,.1,100);
    scene.background=new T.Color(0);camera.position.z=10;
    const plane=(width,height,z,color,cloud)=>{
      const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color,transparent:cloud}));
      mesh.position.z=z;mesh.userData.cloudRoadVisual=cloud;scene.add(mesh);return mesh;
    };
    // A white cloud cuts diagonally across a blue one. The black wall
    // between them must hide the blue without clipping the white fringe.
    const near=plane(7.5,15,0,0xffffff,true);near.rotation.z=.39;
    const far=plane(48,34,-6,0x0000ff,true),wall=plane(40,30,-3,0,false);
    const post=plane(.09,6,1,0xff0000,false);post.rotation.z=.22;
    function draw(native=false){
      if(native)renderer.render(scene,camera);else pass.render(renderer,scene,camera,null);
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;
    }
    function sample(background,opaque){
      far.visible=background;wall.visible=opaque;
      const p=draw();
      let peak=0,rows=0,blue=0;
      for(let y=120;y<h-120;y++){
        let drop=0;
        for(let x=Math.ceil(w*.6);x<w-1;x++){
          const i=(y*w+x)*4;
          drop=Math.max(drop,p[i+1]-p[i+5]);
          if(p[i+2]>p[i+1]+2)blue++;
        }
        if(drop>0)rows++;
        peak=Math.max(peak,drop);
      }
      return {peak,rows,blue};
    }
    try{
      const air=sample(false,false),solid=sample(false,true),overlap=sample(true,true);
      const clear=sample(true,false);
      pass.featherEdges=false;
      const raw=sample(true,true);
      pass.featherEdges=true;
      const native=draw(true),filtered=draw();
      let foreground=0,changed=0;
      for(let i=0;i<native.length;i+=4)if(native[i]===255&&!native[i+1]){
        foreground++;
        if(filtered[i]!==255||filtered[i+1]||filtered[i+2])changed++;
      }
      // Move one cloud texel across the wall in half-pixel increments.
      // A hard depth mask can flash between frames even on a soft outline.
      const pixel=2*camera.position.z*Math.tan(camera.fov*Math.PI/360)/h;
      let previous=filtered,flashes=0,moving=0,leaks=0;
      const frames=Math.round(2*h/pass.diagnostics.height);
      for(let step=1;step<=frames;step++){
        near.position.x=step*pixel/2;
        const next=draw();
        for(let y=120;y<h-120;y++)for(let x=Math.ceil(w*.6);x<w;x++){
          const i=(y*w+x)*4,delta=Math.abs(next[i+1]-previous[i+1]);
          if(delta) moving++;
          if(delta>200) flashes++;
          if(next[i+2]>next[i+1]+2) leaks++;
        }
        previous=next;
      }
      near.position.x=0;
      // A steep cloud cut by a wall needs fractional coverage along
      // the contact. Put the crossing at the centre of the image.
      far.visible=post.visible=false;
      near.rotation.set(0,1.27,0);wall.position.z=0;
      const contact=draw();
      let softened=0,clipped=0;
      for(let y=180;y<h-180;y++){
        let blend=false;
        for(let x=w/2-12;x<w/2+12;x++){
          const v=contact[(y*w+x)*4+1];
          if(v>10&&v<245)blend=true;
        }
        if(blend)softened++;
        if(contact[(y*w+w/2-12)*4+1]<245||contact[(y*w+w/2+11)*4+1]>10)clipped++;
      }
      // Zeroing the distance field forces every original ray step. Cover a
      // grazing view as well as the landing surface, using the actual shader.
      scene.children.forEach(o=>o.visible=false);
      const volume=createCloudPlatform(11,7,37,true);scene.add(volume);
      const texture=volume.material.uniforms.uVolume.value,data=texture.image.data,copy=data.slice();
      let mismatched=0,visible=0;
      for(const y of [9,.5]){
        camera.position.set(-3,y,11);camera.lookAt(0,-1,0);
        data.set(copy);texture.needsUpdate=true;const fast=draw();
        for(let i=3;i<data.length;i+=4)data[i]=0;
        texture.needsUpdate=true;const reference=draw();
        for(let i=0;i<fast.length;i+=4){
          if(reference[i]>0)visible++;
          if(Math.max(Math.abs(fast[i]-reference[i]),Math.abs(fast[i+1]-reference[i+1]),
            Math.abs(fast[i+2]-reference[i+2]))>1)mismatched++;
        }
      }
      return {air,solid,overlap,clear,raw,foreground,changed,flashes,moving,leaks,frames,softened,clipped,visible,mismatched,
        height:pass.diagnostics.height,glError:gl.getError()};
    }finally{
      pass.dispose();
      for(const mesh of scene.children){mesh.geometry.dispose();mesh.material.dispose();}
      renderer.dispose();
    }
  });
  assert.deepEqual(errors,[]);assert.equal(result.glError,0);assert.equal(result.height,360);
  for(const edge of [result.air,result.solid,result.overlap,result.raw]){
    assert.ok(edge.rows>800&&edge.peak<110,'the cloud edge should span multiple native pixels '+JSON.stringify(edge));
    assert.equal(edge.blue,0,'a rear cloud leaks through opaque geometry');
  }
  assert.ok(Math.abs(result.air.peak-result.solid.peak)<=2);
  assert.ok(result.clear.blue>100000,'the rear cloud must still be visible without the wall');
  assert.ok(result.foreground>10000);assert.equal(result.changed,0,'a foreground edge was softened');
  assert.ok(result.moving>result.overlap.rows,'the silhouette must move across the wall');
  assert.equal(result.leaks,0,'motion exposed the rear layer');
  assert.ok(result.flashes<result.frames*result.overlap.rows*.1,'moving edge flickered against the wall');
  assert.ok(result.softened>700,'a wall cut a hard seam into a steep cloud');
  assert.equal(result.clipped,0,'soft contact spread beyond the crossing');
  assert.ok(result.visible>100000);assert.equal(result.mismatched,0,'empty-space skipping changed a cloud');
  console.log('PASS cloud silhouettes, separated layers, foreground and ray coverage',result);
}finally{await browser.close();}
