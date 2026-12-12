// The deck turns once on the existing attack clock. Integrate a smoothstep
// velocity ramp at each end so the last few degrees settle back into riding.
function turn(phase: number, ramp: number): number {
  const t = Math.min(phase, 1 - phase), u = t / ramp;
  const arc = (t < ramp ? ramp * u ** 3 * (1 - .5 * u) : t - .5 * ramp) / (1 - ramp);
  return phase < .5 ? arc : 1 - arc;
}

export const GROUND_SPINS = ['windmill', 'tail sweep', 'high hook', 'nose sweep'] as const;
export type GroundSpinMotion = ReturnType<typeof sampleGroundSpin>;

export function sampleGroundSpin(variant: number, progress: number, stance: number) {
  const phase = Math.max(0, Math.min(1, progress));
  const ease = (a: number, b: number) => {
    const x = Math.max(0, Math.min(1, (phase - a) / (b - a)));
    return x * x * (3 - 2 * x);
  };
  const beat = (a: number, b: number, c: number, d: number) => ease(a, b) * (1 - ease(c, d));
  const name = GROUND_SPINS[variant];
  const tail = name === 'tail sweep', hook = name === 'high hook', nose = name === 'nose sweep';
  const low = tail || nose;
  const end = nose ? 1 : -1;
  const dragHand: 'left' | 'right' | null = low ? (end * stance > 0 ? 'right' : 'left') : null;

  // Knees load first. Reach leads the bottom of the arc, while the open
  // arm trails the shoulders on the way back up.
  const load = beat(0, .18, .19, .41);
  const shape = beat(0, low ? .39 : .35, low ? .61 : .55, 1);
  const arms = hook ? beat(0, .46, .56, 1) : beat(.02, .39, .63, 1);
  const sweep = nose ? ease(.11, .68) : ease(.18, .82);
  const contact = low ? beat(.22, .39, .61, .79) : 0;
  const rebound = beat(.64, .85, .86, 1);
  const tuck = beat(.24, .5, .53, .8);
  const knee = low ? 2.02 + .10 * tuck : hook ? .56 + .42 * tuck : .38 + .10 * sweep;
  const twist = low ? (tail ? -.12 : .66) + .48 * (sweep - .5)
    : hook ? .78 - 1.05 * sweep : -.32 + .97 * sweep;

  return {
    name, variant, phase, dragHand, contact, shape, arms, sweep, load, rebound,
    rock: name === 'windmill' ? .09 * shape : 0,
    angle: 2 * Math.PI * turn(phase, low ? .19 : hook ? .26 : .22),
    knee, hipAlong: (low ? -end * .105 : hook ? .12 : -.145) * shape,
    hipAcross: (nose ? -.19 : tail ? -.135 : -.05) * shape,
    // World-space bank along the board, and bow toward the toes.
    bank: (low ? end * ((nose ? .89 : 1.06) + .07 * tuck) : hook ? .44 - .42 * sweep : -.32 + .48 * sweep) * shape,
    bow: (low ? (nose ? .82 : .51) : hook ? .08 : -.15) * shape - .06 * rebound,
    twist: twist * shape - .21 * load + .12 * rebound,
    spot: .44 * beat(0, .25, .35, .65) - .28 * beat(.46, .75, .77, .99),
  };
}

/** Free arm rays in the rotating riding frame. The forearm follows the
 * upper arm, bending up at the elbow and sweeping in toward the rider. */
export function groundSpinArm(m: GroundSpinMotion, lead: number) {
  const arc = 2 * m.sweep - 1;
  const rays = (lift: number, across: number, bend = -.22, curl = .41, draw = 0) => ({
    upper: { out: 1, up: lift, toe: across },
    lower: { out: 1 - draw, up: lift + bend, toe: across + curl },
    wrist: .18 * arc,
  });
  switch (m.name) {
    case 'windmill': return rays(-lead * (.48 + 1.04 * arc), .47 * arc * lead);
    case 'tail sweep': return rays(.42 + .42 * arc, -.36 + .46 * arc);
    case 'nose sweep': return rays(1.32 - .58 * arc, -.8, .30, .41, .68);
    case 'high hook': return lead < 0
      ? rays(.85 - .32 * arc, .32, .95, .81, .79 - .36 * arc)
      : rays(-.86 + .44 * arc, .43, .84, .81);
  }
}
