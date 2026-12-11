import type { Input } from './input';
import type { Player } from './player';
import { SOUND_BAYS, soundBayIndex } from './levels/sound-check';

// Developer controls for the sound course. Both taps and keys use the same
// fixed-step warp input, so they also work in recorded playtests.
export function createSoundCheckHud(input: Input) {
  const root = document.createElement('div');
  root.id = 'sound-check-hud';
  root.lang = 'en';
  root.translate = false;
  root.style.cssText = `
    position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:10;
    display:flex;align-items:center;gap:8px;padding:6px 7px;border-radius:13px;
    background:#10192ef2;color:white;box-shadow:0 2px 7px #06112766;
    font:700 clamp(12px,2vw,15px)/1.25 system-ui;text-align:center;
    pointer-events:none;white-space:nowrap;user-select:none`;
  const name = document.createElement('strong');
  const detail = document.createElement('div');
  detail.style.cssText = 'font-size:11px;color:#a2e8eb;margin-top:2px';
  const info = document.createElement('div');
  info.style.minWidth = 'min(180px,52vw)';
  info.append(name, detail);

  function button(forward: boolean) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = forward ? 'L ›' : '‹ K';
    el.title = forward ? 'Next surface (L)' : 'Previous surface (K)';
    el.setAttribute('aria-label', el.title);
    el.style.cssText = `
      pointer-events:auto;cursor:pointer;font:inherit;width:42px;height:38px;
      background:#324365;border:none;border-radius:8px;color:#ffffff`;
    el.onclick = () => {
      if (forward) input.warpForwardPressed = true;
      else input.warpBackPressed = true;
      el.blur();
    };
    return el;
  }

  const previous = button(false);
  const next = button(true);
  root.append(previous, info, next);
  document.body.append(root);

  return {
    root,
    update(player: Player) {
      const i = soundBayIndex(player.pos.z);
      const bay = SOUND_BAYS[i];
      const title = bay ? `${i + 1} / ${SOUND_BAYS.length} · ${bay.label}` : 'Finish';
      const contact = player.soundContact;
      const hint = !contact ? 'Airborne' : player.state === 'grind' ? 'Grind · ' + contact :
        contact !== bay?.material ? 'Contact · ' + contact : 'Rail left · Ramp right';
      if (name.textContent !== title) {
        name.textContent = title;
        previous.disabled = i === 0;
        next.disabled = i >= SOUND_BAYS.length - 1;
        for (const el of [previous, next]) el.style.opacity = el.disabled ? '.4' : '1';
      }
      if (detail.textContent !== hint) detail.textContent = hint;
    },
  };
}
