// Keyboard + Gamepad API + touch overlay input, merged into one snapshot per
// frame. DualShock 4 exposes the browser "standard" mapping:
//   buttons[0] = Cross (X), buttons[1] = Circle, buttons[2] = Square,
//   buttons[3] = Triangle, buttons[4] = L1 (inventory),
//   buttons[6] = L2 (board brake), buttons[7] = R2,
//   buttons[8] = Share (reset), buttons[9] = Options (pause),
//   buttons[12..15] = d-pad,
//   axes[0/1] = left stick, axes[2/3] = presentation-only camera peek.

import { TouchControls } from './touch';
import { shapeLookStick } from './cameraLook';
import { INPUT_BINDINGS, actionButtonDown } from './inputBindings';
import { inputPrompts } from './inputPrompts';
import type { BailFeedback } from './character/bailFeedback';

export class Input {
  // Keyboard/D-pad movement is digital; analog sticks retain radial magnitude
  // so locomotion and the separate presentation-only look both ease naturally.
  moveAnalog = false; // movement came from a stick; digital controls use a slower swim ramp
  moveX = 0; // analog, -1 left .. +1 right (keyboard/d-pad = full ±1)
  moveY = 0; // analog, +1 forward .. -1 brake; (moveX, moveY) is unit-clamped
  // Presentation-only right-stick/touch camera intent. It is deliberately
  // absent from replay.ts and never feeds movement or collision state.
  lookX = 0; // +1 = peek right
  lookY = 0; // +1 = peek up

  jumpHeld = false;
  grindHeld = false;
  spinHeld = false;
  grabHeld = false;
  transferHeld = false; // R2: revert/lip actions; rail transfers use direction before Jump release
  // Presentation-only (L1): it reveals collection inventory and is deliberately
  // absent from replay.ts, whose channels are only inputs consumed by the sim.
  inventoryHeld = false;
  /** L2 brakes without dismounting. */
  brakeHeld = false;

  // Edge-triggered flags. They accumulate until a fixed-step consumes them,
  // so a press between fixed steps is never dropped.
  jumpPressed = false;
  jumpReleased = false;
  jumpCancelled = false; // interruption aborts charging; it never means a lift
  grindPressed = false;
  spinPressed = false;
  grabPressed = false;
  // A host can receive a directional face-button chord between physics
  // samples. Keep its aim with that press without steering the next tick.
  spinDirection?: {x:number; y:number};
  grabDirection?: {x:number; y:number};
  replayBail?: BailFeedback;
  transferPressed = false;
  restartPressed = false;
  /** The visible-debug checkpoint warp (K, L), asked for by main.ts and carried out by the next fixed step, so a
   * take records it on the step it happened in and plays it back there (replay.ts). */
  warpForwardPressed = false;
  warpBackPressed = false;
  enemyLabRole = 0;
  pausePressed = false;
  // World-map-only semantic edges. Gameplay ignores them; keeping them here
  // lets keyboard taps survive a render frame exactly like jump/pause edges.
  confirmPressed = false;
  mapLevelSelectPressed = false;
  mapProgressPressed = false;
  mapSaveLoadPressed = false;
  mapGreyboxPressed = false;
  mapQuitPressed = false;
  mapDirectionX = 0;
  mapDirectionY = 0;

  gamepadName = 'no controller';
  /** R3 is a presentation shortcut, read once per render poll, outside the simulation and replays. */
  liveEditPressed = false;
  private prevLiveEdit = false;

  // Pad routing is by CLAIMED SLOT, never by hardcoded slot number: one
  // physical DualShock connected over USB while still paired via Bluetooth
  // registers TWICE (two slots mirroring the same device), so "slot 1" can be
  // a copy of pad 1 while the real second controller sits at slot 2.
  // null = unclaimed. The merged input claims whatever its scan lands on; a
  // pad-only input claims by activity — see pollGamepad.
  claimedSlot: number | null = null;
  // Claim-by-activity debounce: one active frame proves nothing.
  private claimStreak = 0;
  private claimCandidate = -1;

  private keys = new Set<string>();
  private touch: TouchControls | null = null;
  private prevJump = false;
  private prevOtherJump = false;
  private otherJumpPressed = false;
  private otherJumpReleased = false;
  private prevGrind = false;
  private prevSpin = false;
  private prevGrab = false;
  private prevTransfer = false;
  private prevRestart = false;
  private prevPause = false;
  private prevLevelSelect = false;
  private prevMapGreybox = false;
  private prevMapQuit = false;
  private menuReleaseGuard = false;
  /** The keyboard was used last, whatever else is plugged in (InputPromptSystem.followHands). */
  private typing = false;

  // padOnly: one claimed gamepad only, no keyboard, no touch overlay and no
  // listeners (headless harnesses use it).
  constructor(private padOnly = false, private debugShortcutsEnabled: () => boolean = () => false) {
    if (this.padOnly) return; // pad-only: polling does everything
    this.touch = new TouchControls(() => {
      // Event-latched like keyboard pause: a quick tap between render polls
      // cannot be missed by the fixed-step edge accumulator.
      this.pausePressed = true;
    }, undefined, key => {
      if (key === 'sq') this.latchTrickDirection('spin');
      if (key === 'o') this.latchTrickDirection('grab');
    });
    inputPrompts.update(this.pollGamepad(), this.touch.enabled);
    window.addEventListener('keydown', (e) => {
      // typing in a panel field (tuner numbers, editor coordinates) must not
      // drive the game — 'p' in an input used to pause, 'r' restarted…
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      // Editing shortcuts belong to the dock. Gamepad polling and button
      // edges are independent of DOM focus and continue in every view.
      if (window.document?.body.classList.contains('ed-tools') &&
          (e.metaKey || e.ctrlKey || e.code.startsWith('Arrow') || e.code === 'Escape' ||
            (e.code === 'Space' && document.body.classList.contains('ed-active')))) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      this.typing = true;
      // Edge flags are set straight from the event so even a press shorter
      // than one frame is never dropped.
      if (!e.repeat) {
        if (e.code === INPUT_BINDINGS.jump.key) this.jumpPressed = this.otherJumpPressed = true;
        if (e.code === INPUT_BINDINGS.grind.key) this.grindPressed = true;
        if (e.code === INPUT_BINDINGS.spin.key) { this.spinPressed = true; this.latchTrickDirection('spin'); }
        if (e.code === INPUT_BINDINGS.grab.key) { this.grabPressed = true; this.latchTrickDirection('grab'); }
        if (e.code === INPUT_BINDINGS.transfer.key) this.transferPressed = true;
        if (e.code === INPUT_BINDINGS.restart.key) {
          if (this.debugShortcutsEnabled()) this.restartPressed = true;
          // Do not turn a hidden-debug key press into a fresh poll edge if M
          // exposes the tools before the next render frame.
          else this.prevRestart = true;
        }
        if (e.code === INPUT_BINDINGS.pause.key || e.code === 'Escape') this.pausePressed = true;
        if (e.code === INPUT_BINDINGS.confirm.key) this.confirmPressed = true;
        if (e.code === INPUT_BINDINGS.mapLevelSelect.key && document.body.classList.contains('world-map-active')) {
          e.preventDefault(); this.mapLevelSelectPressed = true;
        }
        if (e.code === INPUT_BINDINGS.mapProgress.key) this.mapProgressPressed = true;
        if (e.code === INPUT_BINDINGS.mapSaveLoad.key) this.mapSaveLoadPressed = true;
        if (e.code === INPUT_BINDINGS.mapGreybox.key) this.mapGreyboxPressed = true;
        if (e.code === INPUT_BINDINGS.mapQuit.key) this.mapQuitPressed = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') this.mapDirectionX = 1;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.mapDirectionX = -1;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') this.mapDirectionY = 1;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') this.mapDirectionY = -1;
      }
    });
    window.addEventListener('keyup', (e) => {
      const wasHeld = this.keys.delete(e.code);
      if (wasHeld && e.code === INPUT_BINDINGS.jump.key) this.jumpReleased = this.otherJumpReleased = true;
    });
    window.addEventListener('blur', () => {
      if (this.jumpHeld || this.keys.has(INPUT_BINDINGS.jump.key)) this.jumpCancelled = true;
      this.keys.clear();
      this.jumpPressed = this.jumpReleased = this.otherJumpPressed = this.otherJumpReleased = false;
      this.prevJump = this.prevOtherJump = false;
    });
    window.addEventListener('gamepadconnected', (e) => {
      this.gamepadName = e.gamepad.id;
    });
    window.addEventListener('gamepaddisconnected', () => {
      this.gamepadName = 'no controller';
    });
  }

  // Poll once per render frame, before the fixed-step loop runs.
  update(): void {
    const solo = this.padOnly;
    const k = this.keys;
    const allowRestart = this.debugShortcutsEnabled();
    const mapMode = typeof document !== 'undefined' && document.body.classList.contains('world-map-active');
    let moveX = solo ? 0 : (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    let moveY = solo ? 0 : (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0);
    let moveAnalog = false;
    let lookX = 0;
    let lookY = 0;

    let jump = !solo && k.has(INPUT_BINDINGS.jump.key);
    let grind = !solo && k.has(INPUT_BINDINGS.grind.key);
    let spin = !solo && k.has(INPUT_BINDINGS.spin.key);
    let grab = !solo && k.has(INPUT_BINDINGS.grab.key);
    let transfer = !solo && k.has(INPUT_BINDINGS.transfer.key);
    let inventory = !solo && k.has(INPUT_BINDINGS.inventory.key);
    let brake = !solo && k.has(INPUT_BINDINGS.brake.key);
    let restart = !solo && k.has(INPUT_BINDINGS.restart.key);
    let pause = !solo && (k.has(INPUT_BINDINGS.pause.key) || k.has('Escape'));
    let levelSelect = !solo && k.has(INPUT_BINDINGS.mapLevelSelect.key);
    // The map's Circle and Triangle. Their keys arrive as events above; only the pad is polled, on
    // its own so that the play keys for Grab and Grind (Q, E) do not open these.
    let mapGreybox = false;
    let mapQuit = false;
    let touchJumpPressed = false;
    let touchGrindPressed = false;
    let touchSpinPressed = false;
    let touchGrabPressed = false;
    let touchJumpReleased = false;
    let touchTransferPressed = false;
    let touchJumpCancelled = false;

    const pad = this.pollGamepad();
    const liveEdit = !solo && pad?.buttons[11]?.pressed === true;
    this.liveEditPressed = liveEdit && !this.prevLiveEdit;
    this.prevLiveEdit = liveEdit;
    if (pad?.buttons.some(b => b.pressed) || Math.hypot(pad?.axes[0] ?? 0, pad?.axes[1] ?? 0) > .5 || this.touch?.inUse) this.typing = false;
    if (!this.padOnly) inputPrompts.update(pad, this.touch?.enabled ?? false, this.typing);
    if (pad) {
      // ANALOG stick: radial deadzone, then rescaled so a full push is 1.
      // Passing the true direction through (not snapping to 8 ways) is what
      // keeps ground carves smooth instead of locking to 45° increments.
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const mag = Math.hypot(ax, ay);
      if (mag > 0.22) {
        const scaled = Math.min(1, (mag - 0.22) / (1 - 0.22));
        moveX = (ax / mag) * scaled;
        moveY = (-ay / mag) * scaled; // stick up = forward
        moveAnalog = true;
      }
      // D-pad stays digital, including when it overrides a held stick.
      if (pad.buttons[12]?.pressed || pad.buttons[13]?.pressed || pad.buttons[14]?.pressed || pad.buttons[15]?.pressed) moveAnalog = false;
      if (pad.buttons[12]?.pressed) moveY = 1;
      if (pad.buttons[13]?.pressed) moveY = -1;
      if (pad.buttons[14]?.pressed) moveX = -1;
      if (pad.buttons[15]?.pressed) moveX = 1;

      const look = shapeLookStick(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0));
      lookX = look.x;
      lookY = look.y;

      jump = jump || actionButtonDown(pad, 'jump');
      grab = grab || actionButtonDown(pad, 'grab');
      spin = spin || actionButtonDown(pad, 'spin');
      grind = grind || actionButtonDown(pad, 'grind');
      inventory = inventory || actionButtonDown(pad, 'inventory');
      brake = brake || actionButtonDown(pad, 'brake');
      transfer = transfer || actionButtonDown(pad, 'transfer');
      restart = restart || actionButtonDown(pad, 'restart');
      pause = pause || actionButtonDown(pad, 'pause');
      levelSelect = levelSelect || actionButtonDown(pad, 'mapLevelSelect');
      mapGreybox = actionButtonDown(pad, 'mapGreybox');
      mapQuit = actionButtonDown(pad, 'mapQuit');
    }

    // Touch overlay merges like a second gamepad: its thumb-stick only speaks
    // when pushed, and edge flags fall out of the shared prev* comparison below.
    const otherJumpHeld = jump;
    this.otherJumpPressed ||= otherJumpHeld && !this.prevOtherJump;
    this.otherJumpReleased ||= !otherJumpHeld && this.prevOtherJump;
    this.prevOtherJump = otherJumpHeld;
    const tc = this.touch;
    if (tc && tc.enabled) {
      tc.setMapMode(document.body.classList.contains('world-map-active'));
      tc.beginFrame();
      if (tc.moveX !== 0 || tc.moveY !== 0) {
        moveX = tc.moveX;
        moveY = tc.moveY;
        moveAnalog = true; // a stick: its own dead zone and ramp are applied
      }
      if (tc.lookX !== 0 || tc.lookY !== 0) {
        lookX = tc.lookX;
        lookY = tc.lookY;
      }
      jump = jump || tc.jumpHeld;
      grab = grab || tc.grabHeld;
      spin = spin || tc.spinHeld;
      grind = grind || tc.grindHeld;
      transfer = transfer || tc.transferActive(); // R2 = the upward swipe
      brake = brake || tc.brakeActive(); // L2 = the downward swipe (the inventory needs no button on a touch screen)
      touchJumpPressed = tc.consumeButtonPress('x');
      touchGrabPressed = tc.consumeButtonPress('o');
      touchSpinPressed = tc.consumeButtonPress('sq');
      touchGrindPressed = tc.consumeButtonPress('tri');
      touchJumpReleased = tc.consumeJumpRelease();
      touchTransferPressed = tc.consumeTransferPress();
      touchJumpCancelled = tc.consumeJumpCancellation();
      const mapDirection = tc.consumeDirectionTap();
      if (mapDirection) [this.mapDirectionX, this.mapDirectionY] = mapDirection;
      if (this.gamepadName === 'no controller') this.gamepadName = 'touch';
    }
    if (touchJumpCancelled && !otherJumpHeld && !this.otherJumpPressed && !this.otherJumpReleased) {
      this.jumpCancelled = true;
      // Remove edges already polled from the cancelled contact, while fresh
      // completed touch taps below retain their independent sequence owners.
      this.jumpPressed = this.jumpReleased = false;
      this.prevJump = false;
    }

    // A button used to close a modal must return to neutral before it can drive
    // the character. This covers keyboard events (which can resume between
    // frames) as well as held controller/touch actions.
    if (this.menuReleaseGuard) {
      const stillHeld =
        Math.abs(moveX) > 0.01 ||
        Math.abs(moveY) > 0.01 ||
        Math.abs(lookX) > 0.01 ||
        Math.abs(lookY) > 0.01 ||
        jump ||
        grind ||
        spin ||
        grab ||
        transfer ||
        inventory ||
        brake ||
        (restart && allowRestart) ||
        pause || (mapMode && levelSelect);
      this.moveX = 0;
      this.moveY = 0;
      this.moveAnalog = false;
      this.lookX = 0;
      this.lookY = 0;
      this.jumpHeld = false;
      this.grindHeld = false;
      this.spinHeld = false;
      this.grabHeld = false;
      this.transferHeld = false;
      this.inventoryHeld = false;
      this.brakeHeld = false;
      this.prevJump = false;
      this.prevGrind = false;
      this.prevSpin = false;
      this.prevGrab = false;
      this.prevTransfer = false;
      this.prevRestart = restart;
      this.prevPause = false;
      this.prevLevelSelect = levelSelect;
      this.prevMapGreybox = mapGreybox;
      this.prevMapQuit = mapQuit;
      this.consumeEdges(true);
      if (!stillHeld) this.menuReleaseGuard = false;
      return;
    }

    // Clamp the combined vector to unit length (keyboard diagonals become
    // 0.707/0.707) so downstream drive code can use components directly —
    // no separate diagonal normalization, and analog magnitudes survive.
    const m = Math.hypot(moveX, moveY);
    if (m > 1) {
      moveX /= m;
      moveY /= m;
    }
    // Quantise to 2dp HERE, at the source. replay.ts records these axes
    // rounded to 2dp; if the sim consumed the full-precision value instead,
    // the recorded stream was not the stream the run actually used and any
    // analog-stick take diverged on playback (keyboard, being exactly 0/±1
    // and ±0.707, was unaffected — which is why it went unnoticed). Rounding
    // before the sim sees it makes "recorded" and "consumed" identical by
    // construction. 0.01 on a normalised axis is far below the deadzone.
    this.moveAnalog = moveAnalog;
    this.moveX = Math.round(moveX * 100) / 100;
    this.moveY = Math.round(moveY * 100) / 100;
    this.lookX = lookX;
    this.lookY = lookY;

    this.jumpHeld = jump;
    this.grindHeld = grind;
    this.spinHeld = spin;
    this.grabHeld = grab;
    this.transferHeld = transfer;
    this.inventoryHeld = inventory;
    this.brakeHeld = brake;

    this.jumpPressed = this.jumpPressed || touchJumpPressed || (jump && !this.prevJump);
    // Release belongs to the merged button. A keyboard lift or a completed
    // touch tap cannot pop a jump that another input source still holds.
    this.jumpReleased = !jump && (this.jumpReleased || touchJumpReleased || this.prevJump);
    this.grindPressed = this.grindPressed || touchGrindPressed || (grind && !this.prevGrind);
    this.spinPressed = this.spinPressed || touchSpinPressed || (spin && !this.prevSpin);
    this.grabPressed = this.grabPressed || touchGrabPressed || (grab && !this.prevGrab);
    // A press the poll found (a pad button, or a key whose event carried no
    // direction) takes the stick it was polled with.
    if (!solo && this.spinPressed) this.spinDirection ??= {x: this.moveX, y: this.moveY};
    if (!solo && this.grabPressed) this.grabDirection ??= {x: this.moveX, y: this.moveY};
    this.transferPressed = this.transferPressed || touchTransferPressed || (transfer && !this.prevTransfer);
    // Drop disabled edges, but track the raw held state below. Enabling debug
    // while Share/R is held must require release + a new press, not reset.
    this.restartPressed = allowRestart &&
      (this.restartPressed || (restart && !this.prevRestart));
    this.pausePressed = this.pausePressed || (pause && !this.prevPause);
    this.mapLevelSelectPressed = this.mapLevelSelectPressed || (mapMode && levelSelect && !this.prevLevelSelect);
    this.mapGreyboxPressed = this.mapGreyboxPressed || (mapMode && mapGreybox && !this.prevMapGreybox);
    this.mapQuitPressed = this.mapQuitPressed || (mapMode && mapQuit && !this.prevMapQuit);

    this.prevJump = jump;
    this.prevGrind = grind;
    this.prevSpin = spin;
    this.prevGrab = grab;
    this.prevTransfer = transfer;
    this.prevRestart = restart;
    this.prevPause = pause;
    this.prevLevelSelect = levelSelect;
    this.prevMapGreybox = mapGreybox;
    this.prevMapQuit = mapQuit;
  }

  // Drop the claimed pad and restart the audition from scratch.
  releaseClaim(): void {
    this.claimedSlot = null;
    this.claimCandidate = -1;
    this.claimStreak = 0;
  }

  armMenuReleaseGuard(): void {
    if (this.jumpHeld || this.prevJump) this.jumpCancelled = true;
    this.menuReleaseGuard = true;
    this.moveAnalog = false;
    this.moveX = 0;
    this.moveY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.jumpHeld = false;
    this.grindHeld = false;
    this.spinHeld = false;
    this.grabHeld = false;
    this.transferHeld = false;
    this.inventoryHeld = false;
    this.brakeHeld = false;
    this.consumeEdges(true);
  }

  // Called after the first fixed step of each frame so a single press only
  // fires once.
  consumeEdges(preserveJumpCancellation = false): void {
    this.replayBail = undefined;
    this.spinDirection = this.grabDirection = undefined;
    this.jumpPressed = false;
    this.jumpReleased = false;
    if (!preserveJumpCancellation) this.jumpCancelled = false;
    this.otherJumpPressed = this.otherJumpReleased = false;
    this.grindPressed = false;
    this.spinPressed = false;
    this.grabPressed = false;
    this.transferPressed = false;
    this.restartPressed = false;
    this.warpForwardPressed = this.warpBackPressed = false;
    this.enemyLabRole = 0;
    this.pausePressed = false;
    this.confirmPressed = false;
    this.mapLevelSelectPressed = false;
    this.mapProgressPressed = false;
    this.mapSaveLoadPressed = false;
    this.mapGreyboxPressed = false;
    this.mapQuitPressed = false;
    this.mapDirectionX = 0;
    this.mapDirectionY = 0;
  }

  /** Square or Circle takes the direction held at its own press, as Shopify
   * skate's controls do: a quick chord let go before the next poll keeps its
   * diagonal, and a direction pressed after the button cannot change the
   * trick. The touch stick and a claimed pad's stick or D-pad outrank the
   * keys, as they do in the poll; a pad in use leaves it to the poll, which
   * shapes its stick. */
  private latchTrickDirection(action: 'spin' | 'grab'): void {
    if (this[`${action}Direction`]) return;
    let x = 0, y = 0;
    const tc = this.touch;
    if (tc?.enabled && (tc.moveX || tc.moveY)) {
      x = tc.moveX; y = tc.moveY;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
    } else {
      let pad: Gamepad | null | undefined = null;
      try { pad = this.claimedSlot === null ? null : navigator.getGamepads?.()[this.claimedSlot]; } catch { pad = null; }
      if (pad?.connected && (Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.22 ||
          [12, 13, 14, 15].some(i => pad!.buttons[i]?.pressed))) return;
      const k = this.keys;
      x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
      y = (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0);
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
    }
    this[`${action}Direction`] = {x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100};
  }

  private pollGamepad(): Gamepad | null {
    if (!navigator.getGamepads) return null;
    let pads: (Gamepad | null)[];
    try { pads = navigator.getGamepads(); } catch { return null; }
    if (this.claimedSlot !== null) {
      const pad = pads[this.claimedSlot];
      if (pad && pad.connected) {
        this.gamepadName = pad.id;
        return pad;
      }
      this.claimedSlot = null; // pad went away — fall through and re-claim
    }
    if (!this.padOnly) {
      // Merged input: the first connected pad.
      for (const pad of pads) {
        if (!pad || !pad.connected) continue;
        this.claimedSlot = pad.index;
        this.gamepadName = pad.id;
        return pad;
      }
      return null;
    }
    // Pad-only input: claim the first slot showing deliberate input for a few
    // consecutive polls.
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (!padActive(pad)) continue;
      if (pad.index !== this.claimCandidate) {
        this.claimCandidate = pad.index;
        this.claimStreak = 0;
      }
      if (++this.claimStreak >= 4) {
        this.claimedSlot = pad.index;
        this.gamepadName = pad.id;
        return pad;
      }
      return null; // still auditioning this slot
    }
    this.claimCandidate = -1;
    this.claimStreak = 0;
    return null;
  }
}

// Any deliberate input: a button down or the stick clearly off center.
function padActive(pad: Gamepad): boolean {
  if (pad.buttons.some((b) => b.pressed)) return true;
  return (
    Math.hypot(pad.axes[0] ?? 0, pad.axes[1] ?? 0) > 0.35 ||
    Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0) > 0.35
  );
}
