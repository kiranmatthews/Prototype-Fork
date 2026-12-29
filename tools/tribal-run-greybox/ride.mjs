import { inlay, inside, outside } from './bends.mjs';
import { home } from './crown.mjs';
import { turns } from './canopy.mjs';
import { sample } from './course.mjs';
import { opening, ear, jaw } from './entry.mjs';
import { cuts, shoal, seam } from './river.mjs';
// The rider follows the lane with the stick. All actions are in normal game controls.
export function ride(plan, p, level, options = {}) {
  const { all = false, delay = 0, from = 0, straight, trial, low, earlyGrind, skipPop, keys, missFinish } = options;
  const vinePop = 1806 + (options.vineShift ?? 0);
  const popToRail = options.popToRail && !earlyGrind && !low;
  const clamp = (x, k) => Math.max(-k, Math.min(k, x));
  let s = from;
  const buffer = [];
  let hang = 0,
    onRail = 0,
    stalls = 0;
  let droppedIn = false,
    braked = 0;
  const input = () => {
    const a = plan.at(s),
      d = (a.h * Math.PI) / 180;
    const across = (p.pos.x - a.x) * Math.cos(d) + (p.pos.z - a.z) * Math.sin(d);
    const side = level.zoneAt(p.pos.x, p.pos.z)?.dir === 'E';
    let target = sample(s < 1500 ? cuts : s < 2040 ? turns : home, s + 5);
    if (all && s < 123) target = sample(opening, s + 4);
    if (!all && s >= 177 && s < 299) target = sample(jaw, s + 6);
    if (all && s >= 133 && s < 305) target = sample(ear, s + 4);
    if (all && s >= 388 && s < 447) target = sample(seam, s + 5);
    if (all && s >= 474 && s < 538) target = sample(shoal, s + 4);
    if (s >= 1370 && s < 1500) target = sample(all ? outside : inside, s + 5);
    if (all && s >= 1500 && s < 1580) target *= -1;
    if (all && s >= 607 && s < 695) target = sample(inlay, s + 4);
    // On the return from the high seam begin the turn even before
    // striking the last stack. That speed carries the board outwards.
    if (options.vault && s >= 455 && s < 531)
      target = sample(
        [
          [455, 2], [461, 3], [466, 7.8], [476, 10], [489, 7.3], [518, 7.92],
        ],
        s + 5,
      );
    if (trial && s < 7) target = -4;
    // Release the key as the board turns. A downhill carve keeps its lateral
    // component for several frames after the rider centres the stick.
    const carry = p.speed * (p.axisF.x * Math.cos(d) + p.axisF.z * Math.sin(d));
    let coast = 0;
    if (keys) {
      if (s < 96) coast = 0.18 * carry;
      else if (s >= 316 && s < 478) coast = 0.13 * carry;
      else if (s >= 478 && s < 538) coast = 0.23 * carry;
      else if (s >= 1988 && s < 2064) coast = 0.25 * carry;
    }
    let stick = clamp((target - across - coast) * 0.26, 0.8);
    if (keys) stick = Math.abs(stick) < 0.15 ? 0 : Math.sign(stick);
    const go = side ? { x: 1, y: 0 } : { x: p.grounded ? stick : 0, y: 1 };
    // Ride the banks like a D-pad. Change at the diagonal in the
    // picture by default. The probes can move either change earlier
    // or later, independently of when depth steering is released.
    if (s >= 835 && s <= 880) {
      go.x = s < 857 ? 0 : 1;
      go.y = s < 857 ? 1 : 0;
    }
    if (s > 1160 && s <= 1216) {
      go.x = s < 1186 ? 1 : 0;
      go.y = s < 1186 ? 0 : 1;
    }
    if (options.enter && s >= 820 && s < 958) {
      const before = s < options.enter;
      go.x = before ? 0 : 1;
      go.y = before ? 1 : 0;
    }
    if (options.crosswind && s > 831 && s < (options.enter || 905) && p.grounded) go.x = options.crosswind;
    // A left input means brake after the axis change. Come to a stop,
    // wait a beat, then push Right without restarting the checkpoint.
    if (options.recover && side && s < 933) {
      if (braked || (p.grounded && Math.abs(p.speed) < 0.25)) braked++;
      if (braked) {
        go.x = braked > 16 ? 1 : 0;
        go.y = 0;
      }
    }
    if (options.exit && s > 1126 && s < 1233) {
      go.x = s < options.exit ? 1 : 0;
      go.y = s < options.exit ? 0 : 1;
    }
    if (straight) return side ? { x: 1, y: 0 } : { x: 0, y: 1 };
    const over = (lo, hi) => s >= lo && s < hi;
    go.jump = over(52, 61) || over(2148, 2175) || (!low && over(2339, 2350));
    if (all && (over(1047.5, 1056) || over(1796, vinePop))) go.jump = true;
    if ((all || missFinish) && over(2600, 2613)) go.jump = true;
    if (all && !skipPop && !missFinish && over(2626, 2641)) go.jump = true;
    for (const edge of [760, 790, 820]) if (over(edge - (options.windup ?? 12), edge - (options.lead ?? 2))) go.jump = true;
    hang = p.vertAir ? hang + 1 : 0;
    if ((over(969, 980) || ((low || popToRail) && over(1011, 1020))) && hang >= 4 && hang < 8) go.jump = true;
    // Aim the arc between the resting carriage and its extended buffer.
    const testHammer = options.hammer && (over(1235, 1286) || over(2314, 2397));
    const hurdle = over(1235, 1286) ? 1261.5 : over(1299, 1350) ? 1324 : 0;
    const pop = hurdle && s > hurdle - 16 && s < hurdle - Math.max(4, p.speed * 0.32);
    if (pop) go.jump = true;
    go.spin = [186, 220, 614, 1441, 1545, 1974, 2070, 2487, 2690].some(q => over(q - Math.max(3.7, 0.26 * p.speed), q - 0.5));
    go.grind =
      (all && (over(86, 121.5) || over(206, 256.2) || over(268, 305.2) || over(403, 446.5) || over(625, 679.5))) ||
      (options.vault && over(486, 516)) ||
      over(1014.5, 1047.5) ||
      (s === 1014 && p.pos.y > -15) ||
      !!hurdle ||
      (all && over(1533, 1580.5)) ||
      over(1773, 1842.5) ||
      (!low && (over(1900, 1932.5) || over(1944, 1988.5))) ||
      over(2314, 2350) ||
      over(2354, 2396.5) ||
      over(2560, 2600.5) ||
      (all && (over(2614, 2641) || over(2645, 2698.5)));
    // Repeat the first cup's pop. Give the deck time to level out
    // over the gold block before committing to the descending rail.
    if (popToRail && p.state !== 'grind' && over(1011, 1015.5)) go.grind = false;
    if (all && over(vinePop, vinePop + 4)) go.grind = false;
    // Pressing Grind on the way up deliberately stalls on the lip.
    // Either step over it with Transfer or ride back for another swing.
    if (earlyGrind && over(1006, 1014.5) && !droppedIn) {
      go.grind = true;
      if (p.lipStallT > 0 && ++stalls >= 19) {
        if (!options.dropIn) go.transfer = true;
        droppedIn = true;
      }
    }
    if (earlyGrind && droppedIn && s < 1014) go.grind = false;
    if (low && (over(1004, 1048) || over(2350, 2397))) go.grind = false;
    if ((low && over(85, 126)) || (missFinish && s >= 2613)) go.grind = false;
    if (skipPop && over(2638, 2648)) go.grind = true;
    // An ollie needs a fresh Grind press in the air to arm the catch.
    if (hurdle && s > hurdle - 2 && s < hurdle + 1) go.grind = false;
    onRail = p.state === 'grind' ? onRail + 1 : 0;
    if (onRail) {
      const lean = p.balance + p.balanceVel * 0.12;
      go.x = onRail < 4 || Math.abs(lean) < 0.05 ? 0 : -Math.sign(lean);
      go.y = 0;
      if ((hurdle && !testHammer && over(hurdle - 16, hurdle - 1)) || (all && (over(vinePop - 2, vinePop + 2) || over(2639, 2642)))) go.x = 0;
      // The lateral flick and the release are one gesture. Holding Right
      // for the entire charge would throw the rider off balance.
      go.right = !low && over(2349, 2354);
    }
    if (testHammer) {
      // Balance straight through the warning. Let go of Grind so a hit
      // has to reach the deck instead of snapping back to the same bar.
      const at = hurdle ? 1263 : 2356.4;
      go.jump = go.right = false;
      go.spin = options.hammer === 'spin' && over(at - Math.max(5.6, p.speed * 0.31), at);
      if (s >= at - 5) go.grind = false;
    }
    return go;
  };
  return {
    get s() {
      return s;
    },
    update() {
      s = plan.station(p.pos.x, p.pos.z, s);
      return s;
    },
    next() {
      const want = input();
      buffer.push(want);
      const { jump, grind, spin, right, transfer } = buffer.length > delay ? buffer.shift() : {};
      // Match Input.update's unit-length limit and two decimal places. In
      // particular, W+D gives (.71, .71) even when charging a jump.
      const x = right && onRail ? 1 : want.x,
        y = want.y;
      const scale = Math.max(1, Math.hypot(x, y));
      return { x: Math.round((x / scale) * 100) / 100, y: Math.round((y / scale) * 100) / 100, jump, grind, spin, transfer };
    },
  };
}
