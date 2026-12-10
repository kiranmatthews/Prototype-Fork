import {Input} from '../input';
import {INPUT_BINDINGS, actionButtonDown} from '../inputBindings';
import type {TouchControls} from '../touch';

const actions = ['jump','grind','spin','grab','transfer'] as const;
type SkateAction = typeof actions[number];
type TrickButton = 'spin' | 'grab' | 'grind';
const faceKeys = {jump:'x', grind:'tri', spin:'sq', grab:'o'} as const;

/** Uses BoneMan's existing pad claim, analog deadzone, camera shaping and
 * bindings. Keyboard/touch are merged here without creating a second HUD. */
export class SkateControls {
  readonly input = new Input(true, () => true);
  facePad: TouchControls | null = null;
  liveStick?: () => {x:number;y:number};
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
  private cancelledTouchJump = false;
  private pendingPresses = new Set<SkateAction>();
  private retaps = new Set<SkateAction>();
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
      if (!document.hidden) this.focused = true;
      if(!this.keys.has(event.code)){
        this.keyPresses.add(event.code);
        for (const action of ['spin','grab','grind'] as const)
          if (event.code === INPUT_BINDINGS[action].key) this.trickPress(action, 'keyboard');
      }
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

  trickPress(action: TrickButton, source: 'keyboard' | 'touch'): void {
    if (this.guarded || !this.focused || actionButtonDown(this.gamepad,action)) return;
    const otherHeld = source === 'touch' ? this.keys.has(INPUT_BINDINGS[action].key)
      : (this.facePad?.enabled ? this.facePad[`${action}Held`] : this.touch.has(action));
    if (otherHeld) return;
    // The sole owner can lift and re-press between two polls. Joining a
    // button still down on another device never creates that catch/switch.
    if (this.held.has(action)) this.retaps.add(action);
    if (action === 'grind') return;
    const key = (a:string,b:string) => Number(this.keys.has(a) || this.keys.has(b));
    let x = key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'), y = key('KeyW','ArrowUp')-key('KeyS','ArrowDown');
    if (x || y) {
      const length = Math.hypot(x,y);
      x /= length; y /= length;
    } else {
      const stick = this.liveStick?.();
      const length = stick && Math.hypot(stick.x,stick.y);
      if (stick && length && length > .125) {
        const scale = Math.min(1,(length-.125)/.8)/length;
        x = stick.x*scale; y = stick.y*scale;
      } else if (this.gamepad) return; // its own poll supplies the same radial shaping as the game
    }
    this.input[`${action}Direction`] ??= {x,y};
  }

  cancel(): void {
    const charging=this.input.jumpHeld||this.held.has('jump')||this.touchJump;
    this.keys.clear(); this.touch.clear(); this.held.clear();
    this.touchPresses.clear();this.touchReleases.clear();this.retaps.clear();
    this.keyPresses.clear();this.keyReleases.clear();this.pressedButtons=[];
    this.deviceJump=false;
    this.cancelledTouchJump=false;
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
          this.cancelledTouchJump=true;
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

  update(gesture?: {x:number;y:number;crouch:boolean;pressed:boolean}): void {
    const input = this.input;
    if (gesture) {
      this.touchX = gesture.x; this.touchY = gesture.y;
      this.touchJump = gesture.crouch || gesture.pressed;
    }
    const face = this.facePad;
    if (face?.enabled) {
      face.beginFrame();
      const cancelled = face.consumeJumpCancellation();
      for (const action of actions) {
        const down = action === 'transfer' ? face.transferActive() : face[`${action}Held`];
        this.setTouch(action, down, action === 'jump' && cancelled);
        const pressed = action === 'transfer' ? face.consumeTransferPress() : face.consumeButtonPress(faceKeys[action]);
        if (pressed) this.touchPresses.add(action);
      }
      if (face.consumeJumpRelease()) this.touchReleases.add('jump');
    }
    this.pendingPresses.clear();
    for (const action of actions) if (input[`${action}Pressed`]) this.pendingPresses.add(action);
    if (!this.focused && !document.hidden && document.hasFocus?.()) this.focused = true;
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
      const padBusy=connected.some(pad=>pad.buttons.some(button=>button.pressed)||pad.axes.some(axis=>Math.abs(axis)>.22));
      if(connected.length&&!padBusy){
        this.waitingForPadRelease=false;
      }else{
        // Keep a disconnected or held-on-reconnect gamepad suppressed until it
        // reconnects cleanly at neutral, WITHOUT locking out keyboard or touch.
        input.armMenuReleaseGuard();
        this.pressedButtons=[];
      }
    }
    const activePadButtons = this.waitingForPadRelease ? false : buttons.some(Boolean);
    if (!this.focused || this.guarded) {
      this.touchPresses.clear();this.touchReleases.clear();
      if (this.focused && !activePadButtons && !this.keys.size && !this.touch.size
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
    for (const action of actions) {
      const deviceDown = input[`${action}Held`] || key(INPUT_BINDINGS[action].key) || this.touch.has(action);
      if(action==='jump')this.deviceJump=deviceDown;
      // Shopify samples its touch gesture in a separate render callback.
      // Keep that source held until its next sample, including between steps.
      const down = deviceDown || action==='jump'&&this.touchJump;
      // A second device joining a held button cannot issue a second flip,
      // grind switch or vert release. Pending fixed-step edges still survive.
      input[`${action}Pressed`] = this.pendingPresses.has(action) || this.retaps.has(action) ||
        (!this.held.has(action) && (down || this.keyPresses.has(INPUT_BINDINGS[action].key) || this.touchPresses.has(action)));
      if (input[`${action}Pressed`] && (action === 'spin' || action === 'grab'))
        input[`${action}Direction`] ??= {x:input.moveX,y:input.moveY};
      if (action === 'jump') {
        if(this.cancelledTouchJump && !down && !this.touchReleases.has('jump') && !this.keyReleases.has(INPUT_BINDINGS.jump.key)) {
          input.jumpCancelled=true; input.jumpPressed=false; input.jumpReleased=false;
        } else if(down)input.jumpReleased=false;
        else input.jumpReleased ||= this.held.has(action)||this.keyReleases.has(INPUT_BINDINGS[action].key)||this.touchReleases.has(action);
      }
      input[`${action}Held`] = down;
      if (down) this.held.add(action); else this.held.delete(action);
    }
    input.inventoryHeld ||= key(INPUT_BINDINGS.inventory.key) || Boolean(face?.enabled && face.inventoryActive());
    input.restartPressed ||= (key('KeyR')||this.keyPresses.has('KeyR')) && !this.held.has('restart');
    if (key('KeyR')) this.held.add('restart'); else this.held.delete('restart');
    this.keyPresses.clear();this.keyReleases.clear();
    this.touchPresses.clear();this.touchReleases.clear();this.retaps.clear();
    this.cancelledTouchJump=false;
  }
}
