import { PerspectiveCamera, Scene, WebGLRenderer, MathUtils } from 'three';
import { createCoconutJoe } from '../character/coconutJoe';

/** Native resolution with the same geometry through a zoom or a turn. */
export async function makeStage(canvas:HTMLCanvasElement, redraw:()=>void) {
  const renderer = new WebGLRenderer({canvas,antialias:true,alpha:true});
  const camera = new PerspectiveCamera(17.7,1,.05,50);
  const scene = new Scene();
  const joe = await createCoconutJoe();
  scene.add(joe.root);
  const {clamp, degToRad} = MathUtils;
  let heading = 0, tilt = 0, magnification = 1;
  let width = 0, height = 0;
  const angles = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-angle]'));

  function view(yaw:number,pitch=0,zoom=magnification) {
    heading = (yaw%360 + 540)%360 - 180;
    tilt = clamp(pitch,-84,84);
    magnification = clamp(zoom,.62,3.4);
    joe.root.rotation.set(degToRad(tilt),degToRad(heading),0,'YXZ');
    for (const el of angles) {
      el.setAttribute('aria-pressed',String(!tilt && heading===Number(el.dataset.angle)));
    }
    redraw();
  }
  const fit = () => view(0,0,1);
  const zoomBy = (scale:number) => view(heading,tilt,magnification*scale);
  for (const btn of angles) btn.onclick = () => view(Number(btn.dataset.angle));
  document.getElementById('closer')!.onclick = () => zoomBy(1.28);
  document.getElementById('wider')!.onclick = () => zoomBy(1/1.28);
  document.getElementById('fit')!.onclick = fit;
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    zoomBy(Math.exp(-.0014*clamp(e.deltaY,-300,300)));
  },{passive:false});

  const pointers = new Map<number,PointerEvent>();
  const span = () => {
    const [a,b] = pointers.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  };
  canvas.onpointerdown = e => {
    if (e.button!==0) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  canvas.onpointermove = e => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const length = pointers.size===2 ? span() : 0;
    pointers.set(e.pointerId,e);
    if (length>1) zoomBy(span()/length);
    else if (pointers.size===1) {
      const units = 250/Math.min(width,height);
      view(heading+units*(e.clientX-prev.clientX),tilt+units*(e.clientY-prev.clientY));
    }
  };
  canvas.onlostpointercapture = e=>{ pointers.delete(e.pointerId); };
  canvas.addEventListener('webglcontextrestored',redraw);
  new ResizeObserver(redraw).observe(canvas);
  window.addEventListener('resize',redraw);
  view(0);
  return {
    joe, camera, view, fit, zoomBy,
    draw() {
      if (!canvas.clientWidth || !canvas.clientHeight) return;
      if (width!==canvas.clientWidth || height!==canvas.clientHeight || renderer.getPixelRatio()!==devicePixelRatio) {
        width = canvas.clientWidth;
        height = canvas.clientHeight;
        renderer.setPixelRatio(devicePixelRatio);
        renderer.setSize(width,height,false);
        camera.aspect = width/height;
      }
      // Orbit the centre of the full silhouette, moving down to the
      // lips as we zoom. At an oblique tilt a swept lock can travel well
      // past the side of the shell. Reserve that room from the view angle
      // alone, so the camera never pumps along with Joe's acting.
      const y = .675/Math.max(1,magnification**1.9);
      joe.root.position.set(0,-y,0).applyQuaternion(joe.root.quaternion);
      joe.root.position.y += y;
      const slope = Math.abs(tilt);
      const vertical = 1-.106*MathUtils.smoothstep(slope,3,32);
      const extent = Math.min(1,2*Math.sin(degToRad(slope)));
      const fit = Math.min(vertical,camera.aspect*(1.28-.404*extent));
      camera.zoom = magnification*fit;
      camera.position.set(0,y,12.91);
      camera.lookAt(0,y,0);
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    },
    dispose() {
      canvas.removeEventListener('webglcontextrestored',redraw);
      joe.dispose();
      renderer.dispose();
    },
  };
}
