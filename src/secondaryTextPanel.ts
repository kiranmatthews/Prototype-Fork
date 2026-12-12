import {getMenuPngFocusSettings,setMenuPngFocusSettings,resetMenuPngFocusSettings,MENU_PNG_FOCUS_RANGES,MENU_PNG_FOCUS_EVENT,type MenuPngFocusSettings} from './menuPngFocusSettings';
import { getRooAppearance, setRooAppearance, ROO_APPEARANCE_EVENT } from './roo-type/settings';

export function createSecondaryTextPanel(): HTMLDetailsElement {
  const existing = document.querySelector<HTMLDetailsElement>(".secondary-text-tuner");
  if (existing) return existing;
  const root = document.createElement("details");
  root.className = "secondary-text-tuner";
  root.innerHTML = `<summary>TEXT TUNING</summary><div class="secondary-text-tuner-body"><header><b>Text tuning</b><button type="button" aria-label="Close text tuning">×</button></header></div>`;
  const body = root.querySelector<HTMLElement>(".secondary-text-tuner-body")!;
  for (const event of ["keydown", "keyup", "pointerdown", "pointerup", "touchstart", "touchend", "wheel"])
    root.addEventListener(event, event => {
      // M remains the shared debug-chrome toggle outside text/number editing.
      if (event instanceof KeyboardEvent && event.code === "KeyM" &&
          (!(event.target instanceof HTMLInputElement) || ["checkbox", "range", "button"].includes(event.target.type))) return;
      event.stopPropagation();
    });
  root.querySelector("header button")!.addEventListener("click", () => { root.open = false; });
  const roo = document.createElement('section');
  roo.className = 'roo-debug-controls';
  roo.innerHTML = `<b>Roo HUD & menu text</b><label><span>Text shimmer</span><input type="checkbox" data-roo-setting="shimmer"></label><label><span>Edge light strength</span><input type="range" min="0" max="1" step="0.01" data-roo-setting="lightStrength"></label><label><span>Letter spacing (em)</span><input type="number" min="-.16" max=".16" step=".005" data-roo-setting="tracking"></label><button type="button" data-roo-studio>Open text appearance studio</button><hr>`;
  body.querySelector('header')!.after(roo);
  const syncRoo = () => {
    const value = getRooAppearance();
    for (const input of roo.querySelectorAll<HTMLInputElement>('[data-roo-setting]')) {
      if (input.dataset.rooSetting === 'shimmer') input.checked = value.shimmer;
      else input.value = String(value[input.dataset.rooSetting as 'tracking' | 'lightStrength']);
    }
  };
  roo.addEventListener('input', event => {
    const input = event.target as HTMLInputElement, key = input.dataset.rooSetting;
    if (key === 'shimmer') setRooAppearance({ shimmer: input.checked });
    else if ((key === 'tracking' || key === 'lightStrength') && Number.isFinite(input.valueAsNumber)) setRooAppearance({ [key]: input.valueAsNumber });
  });
  roo.querySelector('[data-roo-studio]')!.addEventListener('click', () => window.open(new URL(`${import.meta.env.BASE_URL}roo-type-lab.html`, location.href).href, 'roo-font-appearance'));
  const pairs=document.createElement('button');pairs.type='button';pairs.textContent='Adjust individual Roo letter pairs';
  pairs.addEventListener('click',()=>window.open(new URL(`${import.meta.env.BASE_URL}roo-type-lab.html?tab=kerning`,location.href).href,'roo-font-appearance'));
  roo.querySelector('hr')!.before(pairs);
  window.addEventListener(ROO_APPEARANCE_EVENT, syncRoo); syncRoo();
  const focus=document.createElement('section');focus.className='menu-png-tuning';
  focus.innerHTML='<hr><b>Menu PNG focus filters</b><p>Orange is the untouched neutral PNG. Reference: one white frame, three orange frames at 30 fps.</p>';
  const focusLabels:Record<keyof MenuPngFocusSettings,string>={rateHz:'Flash rate (Hz; 0 = still)',whitePercent:'White duration (%)',whiteBrightness:'White flash brightness',whiteDesaturation:'White flash desaturation',inactiveSaturation:'Inactive saturation',inactiveBrightness:'Inactive brightness'};
  const focusSync:(()=>void)[]=[];
  for(const key of Object.keys(focusLabels) as (keyof MenuPngFocusSettings)[]){
    const[min,max,step]=MENU_PNG_FOCUS_RANGES[key],row=document.createElement('label');
    row.innerHTML=`<span>${focusLabels[key]}</span><input type="range" min="${min}" max="${max}" step="${step}" data-menu-png-setting="${key}" aria-label="${focusLabels[key]}"><input type="number" min="${min}" max="${max}" step="${step}" aria-label="${focusLabels[key]} value">`;
    const[slider,number]=[...row.querySelectorAll('input')];
    for(const input of [slider,number])input.addEventListener('input',()=>{if(input.value!==''&&Number.isFinite(input.valueAsNumber))setMenuPngFocusSettings({[key]:input.valueAsNumber});});
    focusSync.push(()=>{slider.value=number.value=String(getMenuPngFocusSettings()[key]);});focus.append(row);
  }
  const focusReset=document.createElement('button');focusReset.type='button';focusReset.textContent='Reset focus filters';focusReset.dataset.menuPngReset='';focusReset.addEventListener('click',resetMenuPngFocusSettings);focus.append(focusReset);
  const updateFocus=()=>focusSync.forEach(sync=>sync());window.addEventListener(MENU_PNG_FOCUS_EVENT,updateFocus);updateFocus();roo.before(focus);
  const style = document.createElement("style");
  style.textContent = `
    .secondary-text-tuner { display:none; position:fixed; z-index:130; left:16px; top:16px; color:#e9eff3; font:13px/1.4 system-ui,sans-serif; }
    body:not(.game-shell-transitioning):not(.game-debug-hidden) .secondary-text-tuner { display:block; }
    .secondary-text-tuner summary { cursor:pointer; width:max-content; padding:7px 11px; border:1px solid #a6b6c4; border-radius:5px; background:#15212bea; font-size:11px; font-weight:800; }
    .secondary-text-tuner-body { width:310px; max-width:calc(100vw - 32px); max-height:calc(100dvh - 150px); overflow:auto; box-sizing:border-box; padding:12px; background:#15212bf5; border:1px solid #8194a2; border-radius:0 8px 8px; }
    .secondary-text-tuner header { display:flex; align-items:center; justify-content:space-between; gap:8px; }
    .secondary-text-tuner p { color:#aebdc8; font-size:11px; margin:8px 0; }
    .secondary-text-tuner label { display:grid; grid-template-columns:1fr 62px; align-items:center; gap:4px 8px; margin:10px 0; }
    .secondary-text-tuner label span { grid-column:1/-1; font-size:12px; }
    .secondary-text-tuner input[type=range] { width:100%; accent-color:#b7d6ed; }
    .secondary-text-tuner input[type=number] { width:60px; box-sizing:border-box; }
    .secondary-text-tuner input,.secondary-text-tuner button { font:inherit; color:#ecf2f7; background:#273747; border:1px solid #6b8294; border-radius:4px; padding:4px; }
    .secondary-text-tuner button { cursor:pointer; padding:6px 10px; }
    @media(pointer:coarse) { .secondary-text-tuner { left:70px; top:12px; } .secondary-text-tuner-body { max-width:calc(100vw - 84px); } }
  `;
  document.head.appendChild(style); document.body.appendChild(root);
  // Keep the body reference owned by this details panel, not a fullscreen modal.
  body.setAttribute("aria-label", "Text tuning");
  return root;
}
