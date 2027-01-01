// Same device samples for the headless player and the MAX browser run.
// Only release Jump on the selected forks. The firebox is a run-off.
export function* runTorchlightBonus(r, { route = 'full', offset = 0, start = 16 } = {}) {
  const { p, l } = r, deaths = p.totalDeaths;
  const pops = new Map();
  if (route !== 'straight') {
    if (route !== 'skipWick') pops.set('First climb', 37 + offset);
    if (route === 'shortcut') pops.set('Torch tongue', 111);
    if (route !== 'lowCrown') pops.set('Crown run', 177 + offset);
    if (route !== 'skipSparks') pops.set('Pendulum rail', 239 + offset);
  }

  let wait = 0, wasCharging = false, grindFrames = 0, mounted = true;
  const bars = [];
  for (let t = 0; t < 1900 && p.state !== 'finished' && p.state !== 'dead'; t++) {
    const grinding = p.state === 'grind', bar = p.grindRail?.object.userData.sourceName;
    if (grinding) {
      if (r.report.stage !== bar) bars.push(bar);
      grindFrames++;
    }
    if (!p.freeSkate || p.isBailing) mounted = false;
    r.report.stage = grinding ? bar : p.state;

    const x = p.pos.x, pop = pops.get(bar);
    const jumpHeld = grinding && pop !== undefined && x >= pop - 7 && x < pop;
    // A rail ollie requires a new Grind press to catch the receiving bar.
    if (wasCharging && !jumpHeld) wait = 3;
    wasCharging = jumpHeld;
    const grindHeld = !wait && !(route === 'missCatch' && x >= 177);
    if (wait) wait--;

    // Let go of Right on entry before balancing the needle.
    const lean = p.grindTime < .06 ? 0 : Math.max(-1, Math.min(1, -p.balance * 5 - p.balanceVel * .7));
    yield { moveX: t < start ? 0 : grinding ? lean : p.grounded ? 1 : 0, grindHeld, jumpHeld };
  }
  return { id: r.id, state: p.state, gemEarned: p.gemEarned, totalCrates: l.totalCrates,
    cratesBroken: p.cratesBroken, deaths: p.totalDeaths - deaths, grindFrames, bars, mounted };
}
