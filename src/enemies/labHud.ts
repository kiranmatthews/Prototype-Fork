import type { AngryBall, Enemy, Grindosaurus, Level } from '../level';
import { BOARD_OPPONENTS, enemyThumbnail, ENEMY_ROSTER, TRIBAL_VARIANT } from './catalog';
import { isTribalGuardian } from './tribalGuardian';
import { ENEMY_KINDS } from './types';

type Opponent = Enemy | Grindosaurus | AngryBall;
/** The wharf runs down -Z. Keep the approaching lesson in focus until
 * the player passes it, including attacks that started a few steps behind. */
export function wharfOpponent(level: Pick<Level,'enemies'|'grindosauri'|'angryBalls'>, z:number): Opponent | undefined {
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
      e.state === 'follow' || e.state === 'rush' || e.state === 'dash' || e.state === 'impact' || e.state === 'flight';
    consider(e, e.fish ? e.homePosition!.z : e.group.position.z, attacking ? 6 : 2.8);
  }
  for (const e of level.grindosauri) consider(e,e.position.z,4);
  for (const e of level.angryBalls) consider(e,e.mesh.position.z,2.8);
  return opponent;
}

const labels: Record<string, string> = {
  swim:'Circling', flare:'Sail up', rush:'Rushing', stir:'Waking up', follow:'Pursuing', frozen:'Frozen', stunned:'Stunned',
  out:'Open', in:'Folded', turn:'Turning', track:'Tracking', bank:'Banking', high:'High pass', low:'Low pass',
  raise:'Guard', gather:'Windup', buried:'Hidden', tremor:'Warning', exposed:'Exposed', brake:'Braking', wake:'Waking up', roll:'Rolling', tuck:'Tucked',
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
    // Only the open debug lab requests the portraits. The next approach
    // or a checkpoint warp can then paint its lesson on the first frame.
    for (const file of [...ENEMY_KINDS.map(kind=>enemyThumbnail(kind)),enemyThumbnail('grunt',true),
      enemyThumbnail('grindosaurus'),enemyThumbnail('angryball')]) {
      const image=new Image();
      image.src=file;
      this.portraits.set(file,image);
    }
  }

  update(enemy?: Opponent): void {
    if (!enemy) {
      if (this.active) this.canvas.style.display = 'none';
      this.active = false;
      return;
    }
    const board = enemy.kind==='grindosaurus' || enemy.kind==='angryball';
    const guardian = !board && isTribalGuardian(enemy);
    const role = board ? BOARD_OPPONENTS[enemy.kind] : guardian ? TRIBAL_VARIANT : ENEMY_ROSTER[enemy.kind];
    const portrait = this.portraits.get(enemyThumbnail(enemy.kind, guardian))!;
    const action = !board && enemy.asleep ? 'Waiting' : labels[enemy.state] ?? enemy.state;
    const warning = board ? enemy.state==='wake' || enemy.state==='roll'
      : enemy.mind.warning > 0 || !!enemy.attackBox && !enemy.attackBox.isEmpty();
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
    else {
      c.fillStyle = '#cdf7e9'; c.font = '900 23px system-ui'; c.textAlign = 'center';
      c.fillText(name.split(' ').map(word=>word[0]).join(''),54,65);
      c.textAlign = 'left';
    }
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
