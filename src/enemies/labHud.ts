import type { Enemy, Grindosaurus, Level } from '../level';
import { BOARD_OPPONENTS, ENEMY_ROSTER } from './catalog';

type Opponent = Enemy | Grindosaurus;
/** The wharf runs down -Z. Keep the approaching lesson in focus until
 * the player passes it, including attacks that started a few steps behind. */
export function wharfOpponent(level: Pick<Level,'enemies'|'grindosauri'>, z:number): Opponent | undefined {
  let best = 34, opponent: Opponent | undefined;
  function consider(enemy:Opponent, at:number, reach:number):void {
    if (!enemy.alive) return;
    const distance = z - at;
    if (distance < -reach || Math.abs(distance) >= best) return;
    best = Math.abs(distance);
    opponent = enemy;
  }
  for (const e of level.enemies) {
    const attacking = e.state === 'chase' || e.state === 'swipe' ||
      e.state === 'strike' || e.state === 'rush' || e.state === 'wave' || e.state === 'drop' || e.state === 'flight';
    consider(e, e.fish ? e.homePosition!.z : e.group.position.z, attacking ? 6 : 2.8);
  }
  for (const e of level.grindosauri) consider(e,e.position.z,4);
  return opponent;
}

/** Development-only teaching card. The DOM canvas and the pre-CRT surface
 * share a single drawing. No new choice or input is required during play. */
export class EnemyLabHud {
  readonly canvas = document.createElement('canvas');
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

  update(enemy?: Opponent): void {
    if (!enemy) {
      if (this.active) this.canvas.style.display = 'none';
      this.active = false;
      return;
    }
    const board = enemy.kind==='grindosaurus';
    const role = board ? BOARD_OPPONENTS.grindosaurus : ENEMY_ROSTER[enemy.kind];
    const action = !board && enemy.asleep ? 'waiting' : enemy.state;
    const warning = !board && (enemy.mind.warning > 0 || !!enemy.attackBox && !enemy.attackBox.isEmpty());
    const moves = board ? 'grind' : enemy.mind.targetBox.isEmpty() ? 'wait' :
      [enemy.spinKill && 'spin',enemy.stompKill && 'stomp',enemy.meleeKill && 'slide',enemy.slamKill && 'slam'].filter(Boolean).join('  ') || 'evade';
    const name = role.name, hint = role.counter;
    const text = name + ' · ' + action + ' · ' + hint;
    const key = text + warning + moves;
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
    c.font = '900 13px system-ui'; c.fillStyle = warning ? '#ffbb63' : '#9ceecc';
    c.fillText((action+'   /   '+moves).toUpperCase(), 18, 24);
    c.fillStyle = '#fff7dc'; c.font = '900 21px system-ui';
    c.fillText(name, 18, 50);
    c.fillStyle = '#e8effa'; c.font = '600 14px system-ui';
    let line = '', y = 72;
    for (const word of hint.split(' ')) {
      if (c.measureText(line + word).width > 393) {
        c.fillText(line, 18, y);
        line = ''; y += 17;
      }
      line += word + ' ';
    }
    c.fillText(line, 18, y);
    c.restore();
  }

  paint(ctx: CanvasRenderingContext2D, size: Readonly<{width:number;height:number}>): void {
    if (!this.active) return;
    const width = Math.min(size.width * .5, size.height * .48, 428 * size.width / Math.max(1, window.innerWidth));
    const height = width * this.canvas.height / this.canvas.width;
    ctx.drawImage(this.canvas, size.width * .022, size.height * .96 - height, width, height);
  }
}
