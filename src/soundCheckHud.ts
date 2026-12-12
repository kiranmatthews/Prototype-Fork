import type { Input } from './input';
import type { Player } from './player';
import { FILES, sfx, type SoundEvent } from './audio';
import { SOUND_BAYS, SOUND_STOPS, soundBayIndex } from './levels/sound-check';

// K/L are regular recorded inputs. Choosing a station or a lane is a fresh
// developer take, including destructibles. The observer never starts a sound.
export function createSoundCheckHud(input: Input, inLab: boolean, restart: (index: number, x: number) => void) {
  const root = document.createElement('div');
  root.id = 'sound-check-hud';
  root.lang = 'en';
  root.translate = false;
  root.style.cssText = `
    position:fixed;top:max(10px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:10;
    width:min(388px,94vw);box-sizing:border-box;padding:7px;border-radius:14px;
    background:#10192ef5;color:white;box-shadow:0 2px 9px #06112770;
    font:700 13px/1.25 system-ui;text-align:center;user-select:none`;
  const row = (parent: HTMLElement) => {
    const el = document.createElement('div');
    el.style.cssText = 'display:flex;align-items:center;gap:5px';
    parent.append(el);
    return el;
  };
  const style = 'cursor:pointer;font:inherit;min-width:0;padding:6px 8px;color:white;background:#304365;border:0;border-radius:7px';
  function button(parent: HTMLElement, text: string, title: string, fn: () => void) {
    const el = document.createElement('button');
    el.type = 'button';
    el.style.cssText = style;
    el.textContent = text;
    el.title = title;
    el.setAttribute('aria-label', title);
    el.onclick = () => { el.blur(); fn(); };
    parent.append(el);
    return el;
  }
  function select(parent: HTMLElement, title: string) {
    const el = document.createElement('select');
    el.style.cssText = style + ';flex:1;background:#182844';
    el.setAttribute('aria-label', title);
    el.onkeydown = event => event.stopPropagation();
    parent.append(el);
    return el;
  }
  const nav = row(root);
  const back = button(nav, '‹ K', 'Previous station', () => { input.warpBackPressed = true; });
  const picker = select(nav, 'Restart at station');
  for (const [i, bay] of SOUND_STOPS.entries()) {
    picker.add(new Option(String(i+1).padStart(2,'0') + ' / ' + SOUND_STOPS.length + '  ·  ' + bay.label, String(i)));
  }
  const forward = button(nav, 'L ›', 'Next station', () => { input.warpForwardPressed = true; });
  let current = -1, lastLane = 0;
  const reset = button(nav, '↻', 'Reset props and retry lane', () => go(current, lastLane));
  picker.onchange = () => { picker.blur(); go(Number(picker.value), 0); };

  const lanes = row(root);
  lanes.style.marginTop = '5px';
  const left = button(lanes, '', 'Restart on left lane', () => go(current, -1));
  const right = button(lanes, '', 'Restart on right lane', () => go(current, 1));
  for (const el of [left,right]) el.style.cssText += ';flex:1;font-size:clamp(10px,2.7vw,12px);padding:5px 2px';
  left.style.cssText += ';color:#8ceaff;background:#13425d';
  right.style.cssText += ';color:#ffda92;background:#543928';

  const meter = row(root);
  meter.style.cssText += ';margin:5px 3px 0;font:600 11px/1.35 system-ui';
  const contact = document.createElement('span'), latest = document.createElement('span');
  contact.style.color = '#95dce8';
  latest.style.cssText = 'flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  meter.append(contact, latest);

  const drawer = document.createElement('div');
  drawer.style.cssText = 'margin:6px 2px 2px;max-height:40vh;overflow:auto';
  const details = button(meter, 'Audio ▾', 'Show event history and original files', () => {
    drawer.hidden = !drawer.hidden;
    details.textContent = drawer.hidden ? 'Audio ▾' : 'Audio ▴';
    if (drawer.hidden) stop();
  });
  details.style.padding = '3px 7px';
  drawer.hidden = true;
  root.append(drawer);
  const log = document.createElement('div');
  let frozen = false;
  const hold = button(drawer, 'Freeze history', 'Freeze or resume event history', () => {
    frozen = !frozen;
    hold.textContent = frozen ? 'Resume history' : 'Freeze history';
  });
  hold.style.cssText += ';font-size:11px;padding:3px 7px';
  log.style.cssText = 'max-height:135px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;text-align:left;color:#c3d1e3;font:11px/1.5 monospace;margin:5px 2px';
  drawer.append(log);
  const library = row(drawer);
  const file = select(library, 'Original recording');
  for (const id of Object.keys(FILES).sort()) file.add(new Option(id + ' · ' + FILES[id], id));
  file.value = 'crateBreak1';
  let generation = 0, cancel: (() => void) | undefined;
  function stop() { generation++; cancel?.(); cancel = undefined; }
  file.onchange = () => { stop(); file.blur(); };
  button(library, 'Play', 'Play original once', async () => {
    stop();
    const token = generation, id = file.value;
    sfx.unlock();
    latest.textContent = 'Loading ' + id;
    await sfx.prepare([id]);
    if (token !== generation) return;
    cancel = sfx.withGain(1, () => sfx.play(id, .65, 1, 0), 'audition');
    if (!cancel) latest.textContent = id + ' · not started';
  });
  button(library, 'Stop', 'Stop audition', stop);

  const destinations = select(row(drawer), 'Open a specialist test level');
  destinations.style.marginTop = '6px';
  destinations.add(new Option('Other test levels…', ''));
  for (const [id, label] of [
    ['coconut-cart-rally','Cart engines, crashes and boosts'], ['rooftop-relay','Rain and thunder'],
    ['carlisle-coast','Carlisle harbour'], ['nightworks-after-hours','Nightworks enemies'],
    ['ghost-train','Ghost enemies'], ['jungle-cup','Competition skating'],
    ['crab-chief','Boss phases'], ['rolling-bones','Boulder chase'],
    ['jungle-minefield','Minefields'], ['slipstream-race','Rivals and race crates'],
    ['coastal-street-run','Kite towing and scrapes'], ['cave-collapse','Cave collapse'],
    ['side-platform-lab','Moving rails and creature hazards'], ['shopify-beach','Park skating and transfers'], ['warproom','World map'],
  ]) destinations.add(new Option(label, id));
  destinations.onchange = () => {
    if (destinations.value) location.search = '?playtest&soundTrace=1&level=' + destinations.value;
  };

  // Use the actual owning game mode for contextual sounds. Keep the
  // same inspector on those routes, without installing lab warp controls.
  if (!inLab) {
    nav.remove();
    lanes.remove();
    button(meter, 'Lab', 'Back to Sound Check', () => { location.search = '?playtest&level=sound-check'; });
  }
  const history: string[] = [];
  function go(i: number, lane: number) {
    const bay = SOUND_STOPS[i];
    if (!bay) return;
    stop();
    frozen = false;
    hold.textContent = 'Freeze history';
    history.length = 0;
    log.textContent = '';
    latest.textContent = 'Listening';
    lastLane = lane;
    const x = 'material' in bay ? (lane < 0 ? -4.5 : 4.8) : lane > 0 && 'rx' in bay ? bay.rx : 7 * lane;
    restart(i, lane === 0 ? 0 : x);
  }
  function observe({ request, sound, channel, status, at }: SoundEvent) {
    if (frozen && channel !== 'audition') return;
    const actual = status === 'planned' ? 'planned · silent' : status === 'unavailable' ? 'unavailable' : sound;
    latest.textContent = request === actual ? request : request + ' → ' + actual;
    latest.title = sound ? (FILES[sound] ?? sound) : 'No approved recording';
    latest.style.color = status === 'planned' || status === 'unavailable' ? '#f6bd83' : 'white';
    if (frozen) return;
    history.unshift(at.toFixed(2) + '  ' + (channel ? channel + ' / ' : '') + latest.textContent);
    history.length = Math.min(12, history.length);
    log.textContent = history.join('\n');
  }
  sfx.onSound = observe;
  document.body.append(root);
  latest.textContent = 'Listening';
  return {
    inLab,
    dispose() {
      if (sfx.onSound === observe) sfx.onSound = undefined;
      stop();
      root.remove();
    },
    update(player: Player) {
      const value = player.soundContact ?? 'air';
      if (contact.textContent !== value) contact.textContent = value;
      if (!inLab) return;
      const i = Math.min(SOUND_STOPS.length - 1, soundBayIndex(player.pos.z));
      const bay = SOUND_STOPS[i];
      if (i !== current) {
        current = i;
        lastLane = 0;
        picker.value = String(i);
        left.textContent = 'Left · ' + ('left' in bay ? bay.left : 'Grind rail');
        right.textContent = 'Right · ' + ('right' in bay ? bay.right : 'Kicker & pad');
        lanes.title = i < SOUND_BAYS.length ? 'Outer left trip bar · Halfpipes on both sides' : bay.label;
      }
      const trial = player.ttActive || player.comboRun;
      for (const el of [picker, left, right, reset, back, forward]) {
        const disabled = trial || (el === back && !i) || (el === forward && i === SOUND_STOPS.length-1);
        if (el.disabled !== disabled) { el.disabled = disabled; el.style.opacity = disabled ? '.45' : '1'; }
      }
    },
  };
}
