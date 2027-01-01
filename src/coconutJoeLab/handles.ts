import { Vector3, type PerspectiveCamera } from 'three';
import { clamp, type Control, type Weights } from '../character/coconutJoe/controls';
import type { CoconutJoe } from '../character/coconutJoe';
import type { rigPanel } from './controls';

type Side = 'Left' | 'Right';
type Point = 'brow' | 'lid' | 'corner' | 'lip' | 'jaw';
const guide = {
  brow:'Brow · Lift or lower. Slide out to arch the tip.',
  lid:'Lid · Drag down to blink, up to widen or across to glance.',
  corner:'Corner · Drag up to smile, down to frown or out to stretch.',
  lip:'Lip · Drag up to lift, down to roll in or right to purse.',
  jaw:'Jaw · Drag down to open, up to close or across to slide.',
};

// Opposing actions follow one signed axis. Keep the contribution of
// the rest of the take, including the unrelated half of a one-sided edit.
function drag(start:Weights, part:Point, side:Side, link:boolean, dx:number, dy:number) {
  const pins:Weights = {};
  const change = (key:Control, amount:number) => {
    if (!amount) return;
    const value = start[key]??0;
    const weight = clamp(value+amount);
    if (weight!==value || value) pins[key]=weight;
  };
  const pair = (a:Control,b:Control,amount:number) => {
    if (!amount) return;
    const add = amount>0 ? a : b, subtract = amount>0 ? b : a;
    const opposing = start[subtract]??0;
    change(subtract,-Math.abs(amount));
    change(add,Math.max(0,Math.abs(amount)-opposing));
  };
  const out = side==='Left' ? dx : -dx;
  const both:Side[] = ['Right','Left'];
  const sides = link || part==='lip' ? both : [side];
  for (const s of sides) {
    if (part==='brow') {
      pair(`browInnerUp${s}`,`browDown${s}`,dy);
      change(`browOuterUp${s}`,out);
    } else if (part==='lid') {
      pair(`eyeWide${s}`,`eyeBlink${s}`,dy);
      pair(`eyeLookOut${s}`,`eyeLookIn${s}`,s==='Left' ? dx : -dx);
    } else if (part==='corner') {
      pair(`mouthSmile${s}`,`mouthFrown${s}`,dy);
      change(`mouthStretch${s}`,out);
    } else if (part==='lip') {
      change(`mouthUpperUp${s}`,dy);
      change('mouthRollUpper',-dy);
      change('mouthPucker',dx);
    }
  }
  if (part==='jaw') {
    pair('jawLeft','jawRight',dx);
    pair('mouthClose','jawOpen',dy);
    // A consonant locks the mouth, even with a wide-open jaw.
    if (dy<0) change('viseme_A',dy);
  }
  return pins;
}

export function faceHandles(joe:CoconutJoe, camera:PerspectiveCamera, canvas:HTMLCanvasElement,
  panel:ReturnType<typeof rigPanel>, redraw:()=>void) {
  const layer = document.getElementById('pins')!;
  const toggle = document.getElementById('handles')!;
  const mirror = document.querySelector<HTMLButtonElement>('#mirror')!;
  const hint = document.getElementById('guide')!;
  let enabled = false, link = false, span = 80;
  toggle.onclick = () => {
    enabled = !enabled;
    toggle.setAttribute('aria-pressed',String(enabled));
    mirror.disabled = !enabled;
    panel.updateGuide();
    redraw();
  };
  mirror.onclick = () => {
    link = !link;
    mirror.setAttribute('aria-pressed',String(link));
  };
  const pins:{button:HTMLButtonElement; index:number}[] = [];
  function add(part:Point, name:string, u:number, v:number, side?:Side) {
    const region = joe.skin.regions.find(r=>r.name===name)!;
    const index = region.first + Math.round(u*region.cols) + Math.round(v*region.rows)*(region.cols+1);
    const button = document.createElement('button');
    button.dataset.part = part;
    button.dataset.side = side??'';
    button.setAttribute('aria-label',(side ? side+' ' : '')+part+' handle');
    button.setAttribute('aria-describedby','guide');
    button.onpointerenter = button.onfocus = () => { hint.textContent = guide[part]; };
    button.onpointerleave = button.onblur = panel.updateGuide;
    let move:((e:PointerEvent)=>void) | undefined;
    button.onpointerdown = e=>{
      if (e.button!==0 || move) return;
      button.setPointerCapture(e.pointerId);
      const {pose,set} = panel.beginDrag();
      const scale = span, paired = link;
      const axis = (d:number) => Math.sign(d)*Math.max(0,Math.abs(d)-2)/scale;
      let started = false;
      move = p=>{
        if (p.pointerId!==e.pointerId) return;
        const dx = axis(p.clientX-e.clientX), dy = axis(e.clientY-p.clientY);
        if (!started && !dx && !dy) return;
        started = true;
        set(drag(pose,part,side??'Left',paired,dx,dy));
      };
    };
    button.onpointermove = e=>move?.(e);
    button.onlostpointercapture = () => { move=undefined; };
    button.onkeydown = e=>{
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const {pose,set} = panel.beginDrag();
      const unit = e.shiftKey?.01:.05;
      const x = e.key==='ArrowLeft' ? -unit : e.key==='ArrowRight' ? unit : 0;
      const y = e.key==='ArrowDown' ? -unit : e.key==='ArrowUp' ? unit : 0;
      set(drag(pose,part,side??'Left',link,x,y));
    };
    pins.push({button,index});
    layer.append(button);
  }
  // Sample the actual moving grids, including asymmetry, squash and tilt.
  for (const side of ['Right','Left'] as const) {
    add('brow',side.toLowerCase()+' brow',0,.42,side);
    add('lid',side.toLowerCase()+' socket cut',.25,0,side);
    add('corner','lips',side==='Left'?.25:.75,.5,side);
  }
  add('lip','lips',0,.5);
  add('jaw','lips',.5,.5);

  const eye = new Vector3(), vertex = new Vector3();
  return () => {
    layer.hidden = !panel.isOpen || !enabled;
    if (layer.hidden) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    span = clamp(Math.min(w,h)*.12,46,112);
    joe.pivot.worldToLocal(eye.copy(camera.position)).normalize();
    for (const {button,index} of pins) {
      vertex.fromBufferAttribute(joe.skin.geometry.attributes.position,index);
      // Suppress far-side handles and all controls on the back of the husk.
      button.hidden = eye.z<.32 || vertex.dot(eye)<.19;
      if (button.hidden) continue;
      vertex.applyMatrix4(joe.pivot.matrixWorld).project(camera);
      button.style.left = (1+vertex.x)*w*.5+'px';
      button.style.top = (1-vertex.y)*h*.5+'px';
    }
  };
}
