import {TouchControls} from '../touch';
import type {SkateControls} from './controls';

/** BoneMan's face-button diamond, without replacing Shopify's left stick. */
export function createTouchPad(controls:SkateControls):{refresh(active:boolean):void} {
  const root=document.createElement('div');root.id='boneman-touch';root.hidden=true;
  root.setAttribute('role','group');root.setAttribute('aria-label','BoneMan action controls');
  const pad = new TouchControls(undefined, root, key => {
    if (key !== 'x') controls.trickPress(key === 'sq' ? 'spin' : key === 'o' ? 'grab' : 'grind', 'touch');
  });
  controls.facePad = pad;
  for (const [key, action] of [['x','jump'],['o','grab'],['sq','spin'],['tri','grind']]) {
    const button = root.querySelector<HTMLButtonElement>(`[data-touch-button="${key}"]`);
    if (button) { button.classList.add('bm-face'); button.dataset.action = action; }
  }
  const trigger = root.querySelector<HTMLButtonElement>('[data-touch-trigger="transfer"]');
  if (trigger) {
    trigger.classList.add('bm-trigger'); trigger.dataset.action = 'transfer';
    trigger.style.left = '81%'; trigger.style.top = '-20%';
  }
  const style=document.createElement('style');
  style.textContent=`
    #boneman-touch {
      --bm-size: min(clamp(144px, 40dvh, 176px), calc((100vw - 48px) / 2));
      display:none;position:fixed;z-index:850;
      right:max(16px,calc(env(safe-area-inset-right) + 8px));
      bottom:max(18px,calc(env(safe-area-inset-bottom) + 10px));
      width:var(--bm-size);height:var(--bm-size);pointer-events:auto;touch-action:none;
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
    #boneman-touch .tc-glyph{font:700 clamp(22px,5vw,28px)/1 system-ui,sans-serif;pointer-events:none}
    #boneman-touch .tc-label{font:700 9px/11px system-ui,sans-serif;pointer-events:none}
    #boneman-touch .bm-trigger{height:48px;border-radius:14px}
    #boneman-touch .bm-trigger .tc-glyph{font-size:17px}
    @media(pointer:coarse),(any-pointer:coarse){
      #boneman-touch:not([hidden]){display:block}
      #boneman-controls{bottom:auto;top:max(12px,env(safe-area-inset-top))}
    }
  `;
  document.head.append(style);document.body.append(root);
  return {refresh(active){
    if (root.hidden === !active) return;
    root.hidden = !active;
    if (pad.enabled) pad.syncAvailability();
  }};
}
