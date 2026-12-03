import {Input} from '../input';
import {INPUT_BINDINGS} from '../inputBindings';

/** Uses BoneMan's existing pad claim, analog deadzone, camera shaping and
 * bindings. Keyboard/touch are merged here without creating a second HUD. */
export class SkateControls {
  readonly input = new Input(true, () => true);
  private keys = new Set<string>();
  private keyPresses = new Set<string>();
  private keyReleases = new Set<string>();
  private held = new Set<string>();
  private guarded = false;
  private focused = true;
  private previousPad: number | null = null;
  private waitingForPadRelease = false;
  private previousButtons: boolean[] = [];
  private touchJump = false;
  private deviceJump = false;
  private touchX = 0;
  private touchY = 0;
  readonly touch = new Set<string>();
  private touchPresses = new Set<string>();
  private touchReleases = new Set<string>();
  pressedButtons: boolean[] = [];
  pad: Gamepad | null = null;

  constructor() {
    addEventListener('keydown', event => {
      if ((event.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable=true]')) return;
      if(!this.keys.has(event.code))this.keyPresses.add(event.code);
      this.keys.add(event.code);
    });
    addEventListener('keyup', event => {if(this.keys.has(event.code))this.keyReleases.add(event.code);this.keys.delete(event.code);});
    addEventListener('blur', () => { this.focused = false; this.cancel(); });
    addEventListener('focus', () => { this.focused = true; this.cancel(); });
    addEventListener('gamepaddisconnected', () => {this.waitingForPadRelease=true;this.cancel();});
    document.addEventListener('visibilitychange', () => {
      this.focused = !document.hidden; this.cancel();
    });
  }

  get gamepad():Gamepad|null {
    return this.focused&&!this.guarded&&!this.waitingForPadRelease?this.pad:null;
  }

  cancel(): void {
    const charging=this.input.jumpHeld||this.held.has('jump')||this.touchJump;
    this.keys.clear(); this.touch.clear(); this.held.clear();
    this.touchPresses.clear();this.touchReleases.clear();
    this.keyPresses.clear();this.keyReleases.clear();this.pressedButtons=[];
    this.deviceJump=false;
    this.input.armMenuReleaseGuard();this.input.jumpCancelled||=charging;this.guarded = true;
  }

  setTouch(action:string,down:boolean,cancelled=false):void {
    if(down){
      if(!this.touch.has(action))this.touchPresses.add(action);
      this.touch.add(action);
    }else{
      if(this.touch.delete(action)&&!cancelled)this.touchReleases.add(action);
      if(cancelled){
        this.touchPresses.delete(action);this.touchReleases.delete(action);
        if(action==='jump'){
          this.input.jumpCancelled=true;this.input.jumpPressed=false;this.input.jumpReleased=false;
          this.input.jumpHeld=false;this.deviceJump=false;this.held.delete(action);
        }
      }
    }
  }

  mergeTouch(touch: {x:number;y:number;crouch:boolean;pressed:boolean}): void {
    this.touchX=touch.x;this.touchY=touch.y;this.touchJump=touch.crouch||touch.pressed;
    if(this.guarded||!this.focused)return;
    this.mergeTouchMovement();
    const input=this.input;
    const down=this.deviceJump||this.touchJump;
    input.jumpPressed||=down&&!this.held.has('jump');
    input.jumpReleased=!down&&(input.jumpReleased||this.held.has('jump'));
    input.jumpHeld=down;
    if(down)this.held.add('jump');else this.held.delete('jump');
  }

  private mergeTouchMovement():void {
    const length=Math.hypot(this.touchX,this.touchY);
    if(length<=.125)return;
    const magnitude=Math.min(1,(length-.125)/.8);
    this.input.moveX=this.touchX/length*magnitude;this.input.moveY=this.touchY/length*magnitude;
    this.input.moveAnalog=false;
  }

  update(): void {
    const input = this.input;
    input.update();
    const pads = navigator.getGamepads?.() ?? [];
    this.pad = input.claimedSlot === null ? null : pads[input.claimedSlot] ?? null;
    if (this.previousPad !== null && !this.pad) {this.waitingForPadRelease=true;this.cancel();}
    this.previousPad = this.pad?.index ?? null;
    const buttons = this.pad?.buttons.map(button => button.pressed) ?? [];
    this.pressedButtons = buttons.map((down, i) => down && !this.previousButtons[i]);
    this.previousButtons = buttons;
    if(this.waitingForPadRelease){
      const connected=pads.filter((pad):pad is Gamepad=>Boolean(pad?.connected));
      if(!connected.length||connected.some(pad=>pad.buttons.some(button=>button.pressed)||pad.axes.some(axis=>Math.abs(axis)>.22))){
        input.armMenuReleaseGuard();this.pressedButtons=[];return;
      }
      this.waitingForPadRelease=false;
    }
    if (!this.focused || this.guarded) {
      this.touchPresses.clear();this.touchReleases.clear();
      if (this.focused && !buttons.some(Boolean) && !this.keys.size && !this.touch.size
        && !this.touchJump && Math.hypot(this.touchX,this.touchY)<=.125) this.guarded = false;
      else { input.armMenuReleaseGuard(); this.pressedButtons=[]; return; }
    }
    this.mergeTouchMovement();
    const key = (...codes: string[]) => codes.some(code => this.keys.has(code));
    if (key('KeyA','ArrowLeft','KeyD','ArrowRight','KeyW','ArrowUp','KeyS','ArrowDown')) {
      input.moveX = Number(key('KeyD','ArrowRight')) - Number(key('KeyA','ArrowLeft'));
      input.moveY = Number(key('KeyW','ArrowUp')) - Number(key('KeyS','ArrowDown'));
      const length = Math.hypot(input.moveX,input.moveY);
      if (length > 1) { input.moveX /= length; input.moveY /= length; }
      input.moveAnalog = false;
    }
    for (const action of ['jump','grind','spin','grab','transfer'] as const) {
      const deviceDown = input[`${action}Held`] || key(INPUT_BINDINGS[action].key) || this.touch.has(action);
      if(action==='jump')this.deviceJump=deviceDown;
      // Shopify samples its touch gesture in a separate render callback.
      // Keep that source held until its next sample, including between steps.
      const down = deviceDown || action==='jump'&&this.touchJump;
      input[`${action}Pressed`] ||= (down || this.keyPresses.has(INPUT_BINDINGS[action].key) || this.touchPresses.has(action)) && !this.held.has(action);
      if (action === 'jump') {
        if(down)input.jumpReleased=false;
        else input.jumpReleased ||= this.held.has(action)||this.keyReleases.has(INPUT_BINDINGS[action].key)||this.touchReleases.has(action);
      }
      input[`${action}Held`] = down;
      if (down) this.held.add(action); else this.held.delete(action);
    }
    input.restartPressed ||= (key('KeyR')||this.keyPresses.has('KeyR')) && !this.held.has('restart');
    if (key('KeyR')) this.held.add('restart'); else this.held.delete('restart');
    this.keyPresses.clear();this.keyReleases.clear();
    this.touchPresses.clear();this.touchReleases.clear();
  }
}
