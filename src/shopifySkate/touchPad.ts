import type {SkateControls} from './controls';

/** BoneMan's face-button diamond, without replacing Shopify's left stick. */
export function createTouchPad(controls:SkateControls):{refresh(active:boolean):void} {
  const root=document.createElement('div');root.id='boneman-touch';root.hidden=true;
  root.setAttribute('role','group');root.setAttribute('aria-label','BoneMan action controls');
  const buttons=new Map<string,HTMLButtonElement>(),owners=new Map<number,string>();
  for(const [action,glyph,label,x,y] of [
    ['grind','△','Grind',50,19],['grab','○','Grab',81,50],
    ['jump','×','Jump',50,81],['spin','□','Spin',19,50],
    ['transfer','R2','Transfer',81,-20],
  ] as const){
    const button=document.createElement('button');button.type='button';button.dataset.action=action;
    button.className=action==='transfer'?'bm-trigger':'bm-face';
    button.style.left=x+'%';button.style.top=y+'%';
    button.setAttribute('aria-label',label);button.setAttribute('aria-pressed','false');
    for(const [className,text] of [['bm-glyph',glyph],['bm-label',label]]){
      const span=document.createElement('span');span.className=className;span.textContent=text;
      span.setAttribute('aria-hidden','true');button.append(span);
    }
    button.addEventListener('pointerdown',event=>{
      if(root.hidden||event.button!==0)return;
      event.preventDefault();event.stopPropagation();
      owners.set(event.pointerId,action);controls.setTouch(action,true);
      button.setPointerCapture(event.pointerId);paint();
    });
    const release=(event:PointerEvent,cancelled:boolean)=>{
      if(!owners.has(event.pointerId))return;
      event.preventDefault();event.stopPropagation();owners.delete(event.pointerId);
      if(![...owners.values()].includes(action))controls.setTouch(action,false,cancelled);
      paint();
    };
    button.addEventListener('pointerup',event=>release(event,false));
    button.addEventListener('pointercancel',event=>release(event,true));
    button.addEventListener('lostpointercapture',event=>release(event,true));
    button.addEventListener('contextmenu',event=>event.preventDefault());
    button.addEventListener('click',event=>{
      event.preventDefault();button.blur();
      // Accessibility/keyboard activation still emits a complete short tap.
      if(event.detail===0&&!root.hidden){controls.setTouch(action,true);controls.setTouch(action,false);}
    });
    buttons.set(action,button);root.append(button);
  }
  function paint():void {
    for(const [action,button] of buttons){const down=controls.touch.has(action);
      button.classList.toggle('on',down);button.setAttribute('aria-pressed',String(down));}
  }
  function cancel():void {
    for(const action of new Set(owners.values()))controls.setTouch(action,false,true);
    owners.clear();paint();
  }
  addEventListener('blur',cancel);document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  const style=document.createElement('style');
  style.textContent=`
    #boneman-touch {
      --bm-size: min(clamp(144px, 40dvh, 176px), calc((100vw - 48px) / 2));
      display:none;position:fixed;z-index:850;
      right:max(16px,calc(env(safe-area-inset-right) + 8px));
      bottom:max(18px,calc(env(safe-area-inset-bottom) + 10px));
      width:var(--bm-size);height:var(--bm-size);pointer-events:none;
    }
    #boneman-touch[hidden]{display:none!important}
    #boneman-touch button {
      box-sizing:border-box;position:absolute;transform:translate(-50%,-50%);
      width:max(48px,38%);height:max(48px,38%);padding:0;margin:0;
      border-radius:50%;border:2px solid rgba(241,237,222,.8);
      background:rgba(19,32,41,.78);box-shadow:0 2px 6px rgba(0,0,0,.35);color:#f5f0e3;
      display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
      pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;
      -webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;appearance:none;
    }
    #boneman-touch button.on{background:#ffd278;border-color:#fff2ce;color:#202e36}
    #boneman-touch button:focus-visible{outline:3px solid #ffd278;outline-offset:3px}
    #boneman-touch .bm-glyph{font:700 clamp(22px,5vw,28px)/1 system-ui,sans-serif;pointer-events:none}
    #boneman-touch .bm-label{font:700 9px/11px system-ui,sans-serif;pointer-events:none}
    #boneman-touch .bm-trigger{height:48px;border-radius:14px}
    #boneman-touch .bm-trigger .bm-glyph{font-size:17px}
    @media(pointer:coarse),(any-pointer:coarse){
      #boneman-touch:not([hidden]){display:block}
      #boneman-controls{bottom:auto;top:max(12px,env(safe-area-inset-top))}
    }
  `;
  document.head.append(style);document.body.append(root);
  return {refresh(active){if(!active&&!root.hidden)cancel();root.hidden=!active;paint();}};
}
