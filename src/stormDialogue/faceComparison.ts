import { label as localize } from '../i18n';
import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { CutsceneActorSpec } from '../cutscene/schema';

export function faceComparisonControls(root: HTMLElement, actors: readonly CutsceneActorSpec[],
  voice: HTMLAudioElement, duration: number, play: () => void, replay: () => void,
  refresh: () => void, exit: () => void, cameras?: {label(): string; next(): void}) {
  root.classList.add('storm-face-study');
  const labels = actors.map(actor => {
    const label = document.createElement('span');
    label.className = 'storm-face-label';
    label.textContent = localize(actor.displayName);
    root.append(label);
    return {anchor: 'actor:' + actor.id + ':head', label};
  });
  const panel = document.createElement('div');
  panel.className = 'storm-face-transport';
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'Face comparison playback');
  const button = (text: string, action: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = localize(text); b.onclick = action;
    panel.append(b);
    return b;
  };
  let scrubTime: number | null = null;
  const seekAudio = () => {
    if (scrubTime !== null && voice.readyState >= HTMLMediaElement.HAVE_METADATA) voice.currentTime = scrubTime;
  };
  const restart = () => { scrubTime = null; replay(); };
  const toggle = button('Play', () => {
    if (voice.ended) restart();
    else if (voice.paused) play();
    else voice.pause();
  });
  button('Replay', restart);
  const scrub = document.createElement('input');
  scrub.type = 'range'; scrub.min = '0'; scrub.max = String(duration); scrub.step = '0.001'; scrub.value = '0';
  scrub.setAttribute('aria-label', 'Dialogue time');
  scrub.oninput = () => {
    voice.pause();
    scrubTime = scrub.valueAsNumber;
    seekAudio();
    refresh();
  };
  panel.append(scrub);
  const clock = document.createElement('output');
  clock.className = 'storm-face-time'; panel.append(clock);
  const angles = [{name: 'Front view', yaw: 0}, {name: '¾ view', yaw: -32}, {name: 'Profile', yaw: -78}];
  let angle = 0;
  const view = button(angles[0].name, () => {
    angle = (angle + 1) % angles.length;
    view.textContent = localize(angles[angle].name);
    refresh();
  });
  view.setAttribute('aria-label', 'Change viewing angle');
  // A sequence shot from several cameras can hold on any one of them.
  const shot = cameras && button(cameras.label(), () => { cameras.next(); refresh(); });
  if (shot) {
    shot.className = 'storm-face-camera';
    shot.setAttribute('aria-label', 'Change camera');
  }
  button('Exit', exit);
  root.append(panel);
  const projected = new Vector3();
  const updatePlay = () => { toggle.textContent = localize(voice.paused || voice.ended ? 'Play' : 'Pause'); };
  const resume = () => { scrubTime = null; };
  voice.addEventListener('loadedmetadata', seekAudio);
  voice.addEventListener('playing', resume);
  voice.addEventListener('play', updatePlay);
  voice.addEventListener('pause', updatePlay);
  voice.addEventListener('ended', updatePlay);
  window.addEventListener('resize', refresh);
  return {
    get yaw() { return MathUtils.degToRad(angles[angle].yaw); },
    get pausedTime() { return scrubTime ?? voice.currentTime; },
    update(time: number, anchors: ReadonlyMap<string, Vector3>, camera: PerspectiveCamera, headHeight: number) {
      for (const {anchor, label} of labels) {
        const position = anchors.get(anchor);
        if (!position) continue;
        projected.copy(position); projected.y += headHeight * .57; projected.project(camera);
        label.style.left = `${(1 + projected.x) * 50}%`;
        label.style.top = `max(6px, ${(1 - projected.y) * 50}% - 25px)`;
      }
      scrub.value = String(time);
      clock.value = `${time.toFixed(1)} / ${duration.toFixed(1)} s`;
      if (shot && cameras) {
        const name = localize(cameras.label());
        if (shot.textContent !== name) shot.textContent = name;
      }
    },
    dispose() {
      window.removeEventListener('resize', refresh);
      voice.removeEventListener('loadedmetadata', seekAudio); voice.removeEventListener('playing', resume);
      voice.removeEventListener('play', updatePlay); voice.removeEventListener('pause', updatePlay);
      voice.removeEventListener('ended', updatePlay);
    },
  };
}
