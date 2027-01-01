import { CONTROL_GROUPS, CONTROLS, poses, type Weights, type Control } from '../character/coconutJoe';
import { clamp } from '../character/coconutJoe/controls';

function download(blob:Blob, name:string) {
  const link = document.createElement('a');
  link.download = 'coconut-joe-'+name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

async function readPose(file:File):Promise<Weights> {
  if (file.size>65536) throw new Error('Pose data too large');
  const pose = JSON.parse(await file.text());
  if (pose?.character!=='Coconut Joe' || pose.version!==1 ||
    !pose.weights || typeof pose.weights!=='object' || Array.isArray(pose.weights)) {
    throw new Error('Not a Coconut Joe pose');
  }
  const weights:Weights = {};
  for (const [key,value] of Object.entries(pose.weights)) {
    if (!CONTROLS.includes(key as Control) || typeof value!=='number' || !Number.isFinite(value)
      || value<0 || value>1) throw new Error('Invalid control');
    weights[key as Control] = value;
  }
  return weights;
}

const label = (id:string) => id.replace('Face_','').replace('viseme_', 'Viseme ')
  .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./,ch=>ch.toUpperCase());

/** The sliders are a layer over the live take. Only edits are pinned.
 * A preset instead isolates one still and stops the performance clock. */
export function rigPanel(redraw:()=>void, pause:()=>void, snapshot:()=>HTMLCanvasElement) {
  const preset = document.querySelector<HTMLSelectElement>('#preset')!;
  const channels = document.querySelector<HTMLDivElement>('#channels')!;
  const panel = document.getElementById('controls')!;
  const toggle = document.getElementById('rig')!;
  const guide = document.getElementById('guide')!;
  const chooser = document.querySelector<HTMLInputElement>('#pose-file')!;
  let revision = 0;
  const rows: {key: Control; slider:HTMLInputElement; output:HTMLOutputElement}[] = [];
  let overrides:Weights = {};
  let current:Weights = {};
  const presets:Record<string,Weights> = {Neutral:{},...poses};

  function open(show:boolean) {
    panel.hidden = !show;
    toggle.setAttribute('aria-expanded',String(show));
    document.body.classList.toggle('panel',show);
    if (show) preset.focus({preventScroll:true});
    else toggle.focus({preventScroll:true});
    redraw();
  }

  function updateGuide() {
    guide.textContent = preset.value
      ? 'Isolated pose. Play or scrub to return to the take.'
      : 'Edits hold through playback. Double-click a slider to release it.';
  }
  function choose(name:string) {
    revision++;
    if (name) pause();
    overrides = {};
    preset.value = name;
    updateGuide();
    redraw();
  }
  toggle.onclick = () => open(panel.hidden);
  document.getElementById('close')!.onclick = () => open(false);
  preset.add(new Option('Live take',''));
  for (const name of Object.keys(presets)) preset.add(new Option(name,name));
  preset.onchange = () => choose(preset.value);

  document.getElementById('release')!.onclick = () => choose('');
  const filename = () => preset.value.toLowerCase() || 'pose';
  document.getElementById('save')!.onclick = () => {
    pause();
    const weights = Object.fromEntries(CONTROLS.map(key=>[
      key, Number(clamp(overrides[key]??current[key]??0).toFixed(5)),
    ]));
    const value = {character:'Coconut Joe',version:1,weights};
    download(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}), filename()+'.json');
  };
  document.getElementById('still')!.onclick = () => {
    pause();
    const name = filename()+'.png';
    snapshot().toBlob(blob=>{
      if (blob) download(blob,name);
      else guide.textContent = 'Unable to save this frame.';
    });
  };
  document.getElementById('load')!.onclick = () => chooser.click();
  chooser.onchange = async () => {
    const file = chooser.files?.[0];
    if (!file) return;
    chooser.value = '';
    const id = ++revision;
    try {
      const weights = await readPose(file);
      if (id!==revision) return;
      if (!presets.Imported) preset.add(new Option('Imported','Imported'));
      presets.Imported = weights;
      choose('Imported');
    } catch {
      if (id===revision) guide.textContent = 'Unable to read that pose. Choose a Coconut Joe JSON file.';
    }
  };

  for (const [group,keys] of Object.entries(CONTROL_GROUPS)) {
    const section = document.createElement('details');
    const title = document.createElement('summary');
    title.textContent = group;
    section.open = group==='Expressions';
    section.append(title);
    for (const key of keys) {
      const field = document.createElement('label');
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = key;
      slider.min = '0'; slider.max = '1'; slider.step = '.001'; slider.value = '0';
      slider.setAttribute('aria-label',label(key));
      const output = document.createElement('output');
      output.htmlFor.add(key);
      output.setAttribute('aria-live','off');
      field.title = key;
      field.append(label(key),slider,output);
      section.append(field);
      rows.push({key,slider,output});
      slider.oninput = () => {
        revision++;
        overrides[key]=slider.valueAsNumber;
        redraw();
      };
      field.ondblclick = () => {
        revision++;
        delete overrides[key];
        redraw();
      };
    }
    channels.append(section);
  }
  updateGuide();
  return {
    get isOpen() { return !panel.hidden; },
    close: () => open(false),
    get isolated() { return preset.value ? {...presets[preset.value],...overrides} : null; },
    get pinned() { return overrides; },
    resume() { if (preset.value) choose(''); },
    sync(weights:Weights) {
      current = weights;
      if (panel.hidden) return;
      for (const {key,slider,output} of rows) {
        const value = weights[key]??0;
        const text = value.toFixed(2);
        if (text!==output.value || slider.valueAsNumber!==Math.round(value*1000)/1000) {
          slider.value = String(value);
          slider.style.setProperty('--value',String(value*100)+'%');
          output.value = text;
        }
        output.classList.toggle('edited',key in overrides);
      }
    },
  };
}
