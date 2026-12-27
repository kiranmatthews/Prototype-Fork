import { home } from './crown.mjs';
import { turns } from './canopy.mjs';
import { sample } from './course.mjs';
import { cuts, pocket, shoal } from './river.mjs';
// The rider follows the lane with the stick. All actions are in normal game controls.
export function ride(plan, p, level, options = {}) {
  const { all = false, delay = 0, from = 0, straight, trial, low, earlyGrind, skipPop, keys, missFinish } = options;
  const clamp = (x, k) => Math.max(-k, Math.min(k, x));
  let s = from;
  const buffer = [];
  let hang = 0, onRail = 0;
  const input = () => {
    const a = plan.at(s), d = a.h * Math.PI / 180;
    const across = (p.pos.x - a.x) * Math.cos(d) + (p.pos.z - a.z) * Math.sin(d);
    const side = level.zoneAt(p.pos.x, p.pos.z)?.dir === 'E';
    let target = sample(s < 1400 ? cuts : s < 1940 ? turns : home, s + 5);
    if (all && s > 134 && s < 163) target = sample(pocket, s + 4);
    if (all && s >= 474 && s < 538) target = sample(shoal, s + 4);
    if (all && s >= 1400 && s < 1480) target *= -1;
    if (trial && s < 7) target = -4;
    let stick = clamp((target - across) * .26, .8);
    if (keys) stick = Math.abs(stick) < .15 ? 0 : Math.sign(stick);
    const go = side ? { x: 1, y: 0 } : { x: p.grounded ? stick : 0, y: 1 };
    if (straight) return go;
    const over = (lo, hi) => s >= lo && s < hi;
    go.jump = over(52, 61) || over(194, 203) || over(2048, 2075) || (!low && over(2239, 2250));
    if (all && (over(1007.5, 1016) || over(1696, 1706) || over(2500, 2513) || (!skipPop && over(2526, 2541)))) go.jump = true;
    for (const edge of [760, 790, 820]) if (over(edge - 12, edge - 1)) go.jump = true;
    hang = p.vertAir ? hang + 1 : 0;
    if ((over(929, 940) || low && over(971, 980)) && hang >= 4 && hang < 8) go.jump = true;
    const hurdle = over(1070, 1121) ? 1094 : over(1130, 1182) ? 1158 : 0;
    const pop = hurdle && s > hurdle - 16 && s < hurdle - Math.max(4, p.speed * .32);
    if (pop) go.jump = true;
    go.spin = [38, 183, 614, 1970, 2349, 2387].some(q => over(q - Math.max(3.7, .26 * p.speed), q - .5));
    go.grind = over(87, 124.2) || over(222, 257.2) || over(268, 304.2) || over(627, 711.2)
      || over(974.5, 1007.5) || (s === 974 && p.pos.y > -15) || !!hurdle || over(1284, 1387.5)
      || over(1433, 1480.5) || over(1673, 1742.5) || over(1800, 1832.5) || over(1844, 1923.5)
      || over(2214, 2250) || over(2254, 2296.5) || over(2460, 2500.5)
      || (all ? over(2514, 2541) || over(2545, 2583.5) : over(2514, 2583.5));
    if (all && over(1706, 1710)) go.grind = false;
    if (earlyGrind && over(966, 974.5)) go.grind = true;
    if (low && (over(964, 1008) || over(2250, 2297))) go.grind = false;
    if ((low && over(85, 126)) || (missFinish && s >= 2513)) go.grind = false;
    if (skipPop && over(2538, 2548)) go.grind = true;
    if (hurdle && s > hurdle - 2 && s < hurdle + 1) go.grind = false;
    onRail = p.state === 'grind' ? onRail + 1 : 0;
    if (onRail) {
      const lean = p.balance + p.balanceVel * .12;
      go.x = onRail < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean);
      go.y = 0;
      if (pop || all && (over(1704, 1708) || over(2539, 2542))) go.x = 0;
      // The lateral flick and the release are one gesture. Holding Right
      // for the entire charge would throw the rider off balance.
      go.right = !low && over(2249, 2254);
    }
    return go;
  };
  return {
    get s() { return s; },
    update() { s = plan.station(p.pos.x, p.pos.z, s); return s; },
    next() {
      const want = input();
      buffer.push(want);
      const { jump, grind, spin, right } = buffer.length > delay ? buffer.shift() : {};
      // Match Input.update's unit-length limit and two decimal places. In
      // particular, W+D gives (.71, .71) even when charging a jump.
      const x = right && onRail ? 1 : want.x, y = want.y;
      const scale = Math.max(1, Math.hypot(x, y));
      return { x: Math.round(x / scale * 100) / 100, y: Math.round(y / scale * 100) / 100, jump, grind, spin };
    },
  };
}
