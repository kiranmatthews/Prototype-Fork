import type { Enemy } from '../level';
import { enemyThumbnail, ENEMY_ROSTER, TRIBAL_VARIANT } from './catalog';
import { isTribalGuardian } from './tribalGuardian';

/** The wharf runs down -Z. Keep the approaching lesson in focus until
 * the player passes it, including attacks that started a few steps behind. */
export function wharfOpponent(enemies: readonly Enemy[], z: number): Enemy | undefined {
  let best = 34, opponent: Enemy | undefined;
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const distance = z - (enemy.fish ? enemy.homePosition!.z : enemy.group.position.z);
    const attacking = enemy.state === 'chase' || enemy.state === 'swipe' ||
      enemy.state === 'dash' || enemy.state === 'impact' || enemy.state === 'flight';
    if (distance < (attacking ? -6 : -2.8) || Math.abs(distance) >= best) continue;
    best = Math.abs(distance);
    opponent = enemy;
  }
  return opponent;
}

const labels: Record<string, string> = {
  out:'Open', in:'Folded', turn:'Turning', track:'Tracking', bank:'Banking', high:'High pass', low:'Low pass',
  raise:'Guard', gather:'Windup', buried:'Hidden', tremor:'Warning', expose:'Exposed', tuck:'Tucked',
  perch:'Watching', under:'Underwater', flight:'In flight', recover:'Recovering', return:'Returning',
};

/** Development-only teaching card. The DOM canvas and the pre-CRT surface
 * share a single drawing. No new choice or input is required during play. */
export class EnemyLabHud {
  readonly canvas = document.createElement('canvas');
  private readonly portraits = new Map<string, HTMLImageElement>();
  private last = '';
  active = false;
  constructor(layer: HTMLElement) {
    this.canvas.width = 856;
    this.canvas.height = 228;
    this.canvas.id = 'enemy-lab-hud';
    this.canvas.lang = 'en';
    this.canvas.translate = false;
    this.canvas.setAttribute('role', 'img');
    this.canvas.style.cssText = 'display:none;position:fixed;pointer-events:none;left:2.2vw;bottom:4vh;width:min(50vw,48vh,428px)';
    layer.append(this.canvas);
  }

  update(enemy?: Enemy): void {
    if (!enemy) {
      if (this.active) this.canvas.style.display = 'none';
      this.active = false;
      return;
    }
    const guardian = isTribalGuardian(enemy);
    const role = guardian ? TRIBAL_VARIANT : ENEMY_ROSTER[enemy.kind];
    const file = enemyThumbnail(enemy.kind, guardian);
    let portrait = this.portraits.get(file);
    if (!portrait) {
      portrait = new Image();
      portrait.src = file;
      this.portraits.set(file, portrait);
    }
    const action = enemy.asleep ? 'Waiting' : labels[enemy.state] ?? enemy.state;
    const warning = enemy.mind.warning > 0 || !!enemy.attackBox && !enemy.attackBox.isEmpty();
    const name = role.name, hint = role.counter;
    const text = name + ' · ' + action + ' · ' + hint;
    const key = text + warning + portrait.naturalWidth;
    this.active = true;
    this.canvas.style.display = 'block';
    if (this.last === key) return;
    this.last = key;
    this.canvas.setAttribute('aria-label', text);

    const c = this.canvas.getContext('2d')!;
    c.save();
    c.scale(2, 2);
    c.clearRect(0, 0, 428, 114);
    c.beginPath(); c.roundRect(2, 2, 424, 110, 16);
    c.fillStyle = 'rgba(15,27,42,.92)'; c.fill();
    c.strokeStyle = '#06121d'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(54, 57, 41, 0, Math.PI * 2);
    c.fillStyle = '#375268'; c.fill();
    c.strokeStyle = '#7eaaaf'; c.lineWidth = 1.5; c.stroke();
    if (portrait.naturalWidth) c.drawImage(portrait, 6, 9, 96, 96);
    c.font = '900 13px system-ui'; c.fillStyle = warning ? '#ffbb63' : '#9ceecc';
    c.fillText(action.toUpperCase(), 108, 25);
    c.fillStyle = '#fff7dc'; c.font = '900 21px system-ui';
    c.fillText(name, 108, 50);
    c.fillStyle = '#e8effa'; c.font = '600 14px system-ui';
    let line = '', y = 72;
    for (const word of hint.split(' ')) {
      if (c.measureText(line + word).width > 301) {
        c.fillText(line, 108, y);
        line = ''; y += 17;
      }
      line += word + ' ';
    }
    c.fillText(line, 108, y);
    c.restore();
  }

  paint(ctx: CanvasRenderingContext2D, size: Readonly<{width:number;height:number}>): void {
    if (!this.active) return;
    const width = Math.min(size.width * .5, size.height * .48, 428 * size.width / Math.max(1, window.innerWidth));
    const height = width * this.canvas.height / this.canvas.width;
    ctx.drawImage(this.canvas, size.width * .022, size.height * .96 - height, width, height);
  }
}
